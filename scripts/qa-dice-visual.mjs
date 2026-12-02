import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const root=process.env.GAME_SOURCE_ROOT||process.cwd();
const html='__dice-roll-fixture.html',source='src/__dice-roll-fixture.ts';
const htmlPath=join(root,html),sourcePath=join(root,source);
const url='http://127.0.0.1:4182/hex-island-game/'+html+'?qa3d=1';
const evidence=process.env.DICE_EVIDENCE||'dice-evidence';
await mkdir(evidence,{recursive:true});
const fixture=`
import {drawIndex as fixtureDraw} from './game/rules/state.ts';
(window as any).__diceFixture={
 load(variant:'normal'|'blocked'|'seven'|'multiple'='normal'){
  clearBotTimer();boardRenderer?.clearRoll();remote=null;projection=null;networkRevision=0;localBotIds=new Set();
  targetMode=null;localUndoState=null;localUndoPlayerId='';localUndoDeadlines=null;pendingLocalUndo=null;pendingRollPresentation=null;
  localPaused=false;localPauseAt=0;localActionDeadlines.clear();pendingClockCommand=null;
  const next=createGame(24680,['Player 1','Player 2'],()=>0);
  const tile=next.board.hexes.find(h=>h.token===(variant==='multiple'?9:8)&&h.resource!==null)!;
  const hex=createIslandBoard(next.board.layout).hexes.find(h=>h.id===tile.hexId)!;
  let verts=[hex.vertexIds[0],hex.vertexIds[2]];
  let secondResource=null;
  if(variant==='multiple'){
   const neighbor=hex.neighborIds.map(id=>({
    geometry:createIslandBoard(next.board.layout).hexes.find(h=>h.id===id),
    tile:next.board.hexes.find(h=>h.hexId===id)
   })).find(p=>p.tile?.resource&&p.tile.resource!==tile.resource);
   if(!neighbor)throw new Error('No neighboring second resource type in fixture');
   const shared=hex.vertexIds.find(v=>neighbor.geometry.vertexIds.includes(v));
   if(!shared)throw new Error('Tiles are not adjacent');
   verts=[shared,hex.vertexIds.find(v=>v!==shared&&!neighbor.geometry.vertexIds.includes(v))||hex.vertexIds[2]];
   neighbor.tile.token=tile.token;
   secondResource=neighbor.tile.resource;
  }
  next.buildings[verts[0]]={playerId:'Player 1',kind:'city'};
  next.buildings[verts[1]]={playerId:'Player 2',kind:'settlement'};
  next.currentSeat=0;next.phase='roll';next.turn=9;next.dice=null;
  if(variant==='blocked')next.board={...next.board,robberHexId:tile.hexId};
  const total=variant==='seven'?7:tile.token!;
  let matched=false;
  for(let seed=0;seed<10000;seed++){
   const a=fixtureDraw(seed,6),b=fixtureDraw(a.state,6);
   if(a.index+b.index+2===total){next.randomState=seed;matched=true;break;}
  }
  if(!matched)throw new Error('No matching deterministic dice stream');
  state=next;viewer='Player 1';activeLocalRoom=createLocalRoomSettings(24680,2,0);syncLocalActionClock();
  log=[];publicActivity='Dice visual fixture';lastTurnCue='9:0';pendingActivityAlert='';pendingRollPresentation=null;
  el('pass').hidden=true;el('game').hidden=false;enterGame();render();
  (window as any).__diceExpected={total,resource:tile.resource,secondResource,hexId:tile.hexId,city:verts[0],settlement:verts[1]};
 },
 expected(){return (window as any).__diceExpected;},
 getDice(){return state?.dice;},
 redraw(){render();},
};
`;
let browser,server,active;
const pageErrors=[];
try{
 const ui=await readFile(join(root,'src/game-ui.ts'),'utf8');
 const index=await readFile(join(root,'index.html'),'utf8');
 await writeFile(sourcePath,ui+'\n'+fixture);
 await writeFile(htmlPath,index.replace('/src/game-ui.ts','/src/__dice-roll-fixture.ts'));
 server=spawn(process.execPath,[join(root,'node_modules/vite/bin/vite.js'),'--host','127.0.0.1','--port','4182','--strictPort'],{cwd:root,stdio:'ignore'});
 for(let i=0;i<100;i++){try{if((await fetch(url)).ok)break;}catch{}await delay(200);}
 browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const camera=async page=>page.evaluate(()=>{
  const x=window.__hex3D.inspect();
  return {position:x.camera,target:x.target,zoom:x.zoom,quaternion:x.quaternion,mapBuilds:x.mapBuilds,instanceId:x.instanceId};
 });
 const sameCamera=(before,after)=>{
  for(const k of ['position','target','quaternion'])assert.ok(before[k].every((v,i)=>Math.abs(v-after[k][i])<1e-6),'Camera changed: '+k);
  assert.equal(before.zoom,after.zoom);assert.equal(before.instanceId,after.instanceId);assert.equal(before.mapBuilds,after.mapBuilds);
 };
 active=await browser.newPage({viewport:{width:1600,height:900}});active.on('pageerror',e=>pageErrors.push(String(e)));
 await active.goto(url,{waitUntil:'networkidle'});
 await active.evaluate(()=>window.__diceFixture.load());
 await active.waitForFunction(()=>window.__hex3D?.inspect().mode==='3d');
 const expected=await active.evaluate(()=>window.__diceFixture.expected());
 const before=await camera(active);
 const rollingWait=active.waitForFunction(()=>{const view=window.__hex3D.inspect(),e=view.rollEffect;return e?.phase==='dice'&&!e.landed?view:null;},null,{timeout:8000});
 await active.getByRole('button',{name:'Roll dice',exact:true}).click();
 const rolling=await (await rollingWait).jsonValue();
 assert.equal(rolling.rollEffect.trayVisible,true);
 assert.equal(rolling.rollEffect.gainLabels.length,0);assert.deepEqual(rolling.productionHexes,[]);
 await active.waitForFunction(()=>window.__hex3D.inspect().rollEffect?.landed===true,null,{timeout:8000});
 const result=await active.evaluate(()=>window.__hex3D.inspect());
 assert.deepEqual(result.rollEffect.top,result.rollEffect.dice);
 assert.ok(result.rollEffect.visibleFaces.every((faces,index)=>
   faces.length===3&&faces.includes(result.rollEffect.top[index])), 'dice must have two real visible side faces from the default oblique camera');
 assert.deepEqual(result.rollEffect.dice,await active.evaluate(()=>window.__diceFixture.getDice()));
 assert.equal(result.rollEffect.top[0]+result.rollEffect.top[1],expected.total);
 assert.equal(result.rollEffect.phase,'dice');assert.equal(result.rollEffect.trayVisible,true);
 assert.equal(result.rollEffect.gainLabels.length,0);assert.deepEqual(result.productionHexes,[]);
 await active.evaluate(()=>window.__diceFixture.redraw());
 sameCamera(before,await camera(active));
 const redrawn=await active.evaluate(()=>window.__hex3D.inspect());
 assert.equal(redrawn.rollEffect.phase,'dice');assert.equal(redrawn.rollEffect.trayVisible,true);
 await active.screenshot({path:`${evidence}/3d-dice-tray-settled.png`});
 await active.waitForFunction(()=>window.__hex3D.inspect().rollEffect?.phase==='gains',null,{timeout:8000});
 const payout=await active.evaluate(()=>window.__hex3D.inspect());
 assert.equal(payout.rollEffect.trayVisible,false);assert.ok(payout.rollEffect.shown.every(x=>!x));
 assert.ok(payout.productionHexes.includes(expected.hexId));
 assert.equal(payout.rollEffect.gainLabels.length,2);
 const city=payout.rollEffect.gainLabels.find(x=>x.vertexId===expected.city);
 const settlement=payout.rollEffect.gainLabels.find(x=>x.vertexId===expected.settlement);
 assert.ok(city&&settlement);
 assert.deepEqual(city.gains,[{resource:expected.resource,count:2}]);
 assert.deepEqual(settlement.gains,[{resource:expected.resource,count:1}]);
 assert.notEqual(city.color,settlement.color);
 assert.equal(await active.locator('.activity-alert.activity-dice').count(),0);
 sameCamera(before,await camera(active));
 await active.waitForFunction(()=>{const e=window.__hex3D.inspect().rollEffect;return e?.phase==='gains'&&e.elapsed>=2200;},null,{timeout:8000});
 await active.screenshot({path:`${evidence}/3d-city-payout-after-tray.png`});
 const latePayout=await (await active.waitForFunction(()=>{const e=window.__hex3D.inspect().rollEffect;return e?.phase==='gains'&&e.elapsed>=3300?e:null;},null,{timeout:8000})).jsonValue();
 assert.equal(latePayout.trayVisible,false);assert.equal(latePayout.gainLabels.length,2);
 console.log('PASS 3D two real dice finish with authoritative faces, live props react, and +2/+1 float over color-matched buildings');

 await active.evaluate(()=>window.__diceFixture.load('multiple'));
 await active.locator('#board-view-top').click();
 const cameraBeforeTopRoll=await camera(active);
 const multiExpected=await active.evaluate(()=>window.__diceFixture.expected());
 await active.getByRole('button',{name:'Roll dice',exact:true}).click();
 await active.waitForFunction(()=>window.__hex3D.inspect().rollEffect?.landed===true,null,{timeout:8000});
 const multi=await active.evaluate(()=>window.__hex3D.inspect());
 assert.ok(multi.rollEffect.visibleFaces.every((faces,index)=>
   faces.length===3&&faces.includes(multi.rollEffect.top[index])),'even when the user selects Top view, dice must still show upper plus two side faces');
 sameCamera(cameraBeforeTopRoll,await camera(active));
 await active.screenshot({path:`${evidence}/3d-dice-isometric-from-top-view.png`});
 await active.waitForFunction(()=>window.__hex3D.inspect().rollEffect?.phase==='gains',null,{timeout:8000});
 const multiPayout=await active.evaluate(()=>window.__hex3D.inspect());
 const cityMulti=multiPayout.rollEffect.gainLabels.find(x=>x.vertexId===multiExpected.city);
 assert.ok(cityMulti);
 assert.ok(multiExpected.secondResource);
 assert.deepEqual(cityMulti.gains.map(x=>[x.resource,x.count]).sort(),
  [[multiExpected.resource,2],[multiExpected.secondResource,2]].sort());
 assert.equal(cityMulti.gains.reduce((sum,x)=>sum+x.count,0),4);
 console.log('PASS neighboring equal dice tokens award distinct per-resource icons +2/+2 to the same city');

 await active.evaluate(()=>window.__diceFixture.load('blocked'));
 await active.getByRole('button',{name:'Roll dice',exact:true}).click();
 await active.waitForFunction(()=>window.__hex3D.inspect().rollEffect?.landed===true,null,{timeout:8000});
 await active.waitForFunction(()=>window.__hex3D.inspect().rollEffect?.phase==='gains',null,{timeout:8000});
 const blocked=await active.evaluate(()=>window.__hex3D.inspect());
 assert.ok(!blocked.productionHexes.includes(expected.hexId));
 assert.equal(blocked.rollEffect.gainLabels.length,0);
 console.log('PASS robber blocks resource animation and reward labels');

 await active.evaluate(()=>window.__diceFixture.load('seven'));
 await active.getByRole('button',{name:'Roll dice',exact:true}).click();
 await active.waitForFunction(()=>window.__hex3D.inspect().rollEffect?.landed===true,null,{timeout:8000});
 const seven=await active.evaluate(()=>window.__hex3D.inspect());
 assert.equal(seven.rollEffect.top.reduce((a,b)=>a+b,0),7);
 await active.waitForFunction(()=>window.__hex3D.inspect().rollEffect?.phase==='gains',null,{timeout:8000});
 const sevenPayout=await active.evaluate(()=>window.__hex3D.inspect());
 assert.equal(sevenPayout.rollEffect.gainLabels.length,0);
 assert.deepEqual(sevenPayout.productionHexes,[]);
 console.log('PASS seven displays exactly seven without tile or building production');

 await active.close();
 const phone=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 active=phone;phone.on('pageerror',e=>pageErrors.push(String(e)));
 await phone.goto(url,{waitUntil:'networkidle'});
 await phone.evaluate(()=>window.__diceFixture.load());
 await phone.getByRole('button',{name:'Roll dice',exact:true}).tap();
 const mobile=await (await phone.waitForFunction(()=>{
  const view=window.__hex3D.inspect();
  return view.rollEffect?.phase==='dice' && view.rollEffect.landed ? view : null;
 },null,{timeout:8000})).jsonValue();
 const [,,top,bottom]=mobile.frustum,cssPxPerUnit=mobile.canvasSize[1]*mobile.zoom/(top-bottom);
 assert.ok(mobile.canvasSize[0]<600);
 assert.equal(mobile.rollEffect.trayVisible,true);assert.equal(mobile.rollEffect.gainLabels.length,0);assert.deepEqual(mobile.productionHexes,[]);
 await phone.screenshot({path:`${evidence}/3d-mobile-tray.png`});
 await phone.waitForFunction(()=>window.__hex3D.inspect().rollEffect?.phase==='gains',null,{timeout:8000});
 const mobilePayout=await phone.evaluate(()=>window.__hex3D.inspect());
 assert.equal(mobilePayout.rollEffect.trayVisible,false);
 assert.ok(mobilePayout.rollEffect.gainLabels.every(badge=>badge.heightWorld*cssPxPerUnit>=33.9),'phone payout badges have space for a legible quantity');
 assert.equal(mobilePayout.rollEffect.gainLabels.length,2);
 await phone.waitForFunction(()=>{const e=window.__hex3D.inspect().rollEffect;return e?.phase==='gains'&&e.elapsed>=2200;},null,{timeout:8000});
 await phone.screenshot({path:`${evidence}/3d-mobile-payout.png`});
 await phone.close();
 for(const [label,viewport] of [['desktop',{width:1600,height:900}],['mobile',{width:390,height:844}]]){
  const fallback=await browser.newPage({viewport,hasTouch:label==='mobile',isMobile:label==='mobile'});active=fallback;
  fallback.on('pageerror',e=>pageErrors.push(String(e)));
  await fallback.goto(url+'&renderer=2d',{waitUntil:'networkidle'});
  await fallback.evaluate(()=>window.__diceFixture.load());
  await fallback.getByRole('button',{name:'Roll dice',exact:true}).click();
  assert.equal(await fallback.locator('.board-roll-overlay .board-rolled-die').count(),2);
  let roll=await fallback.evaluate(()=>window.__hex3D.inspect().rollEffect);
  assert.equal(roll.phase,'dice');assert.equal(roll.trayVisible,true);
  assert.equal(await fallback.locator('.board-roll-gain, .roll-producing-hex').count(),0);
  await fallback.waitForFunction(()=>window.__hex3D.inspect().rollEffect?.landed===true,null,{timeout:8000});
  const faceDetails=await fallback.locator('.board-rolled-die').evaluateAll(nodes=>nodes.map(n=>({value:Number(n.getAttribute('data-value')),pips:n.querySelectorAll('.board-roll-pip').length,color:getComputedStyle(n.querySelector('.board-roll-pip')).backgroundColor})));
  const faceValues=faceDetails.map(x=>x.value);
  for(const face of faceDetails){assert.equal(face.pips,face.value);assert.equal(face.color,face.value===1||face.value===4?'rgb(215, 53, 65)':'rgb(40, 121, 200)');}
  const tray=await fallback.locator('.board-roll-dice-row').boundingBox();
  assert.ok(tray&&tray.width>0&&tray.height>0&&tray.x>=0&&tray.x+tray.width<=viewport.width,'tray is visible within viewport');
  assert.deepEqual(faceValues,await fallback.evaluate(()=>window.__diceFixture.getDice()));
  assert.equal(faceValues[0]+faceValues[1],expected.total);
  await fallback.evaluate(()=>window.__diceFixture.redraw());
  roll=await fallback.evaluate(()=>window.__hex3D.inspect().rollEffect);
  assert.equal(roll.phase,'dice');assert.equal(roll.trayVisible,true);
  assert.equal(await fallback.locator('.board-roll-gain, .roll-producing-hex').count(),0);
  await fallback.screenshot({path:`${evidence}/2d-${label}-tray.png`});
  await fallback.waitForFunction(()=>window.__hex3D.inspect().rollEffect?.phase==='gains',null,{timeout:8000});
  roll=await fallback.evaluate(()=>window.__hex3D.inspect().rollEffect);
  assert.equal(roll.trayVisible,false);
  assert.equal(await fallback.locator('.board-rolled-die').count(),0);
  // A guest snapshot can replace the SVG during production without losing badges.
  const restored=await fallback.evaluate(()=>{
   window.__diceFixture.redraw();
   const root=document.querySelector('.board-roll-overlay').getBoundingClientRect();
   const badges=[...document.querySelectorAll('.board-roll-gain')];
   return {badges:badges.length,tiles:document.querySelectorAll('.roll-producing-hex').length,
    inside:badges.every(badge=>{const r=badge.getBoundingClientRect();return r.left>=root.left-1&&r.right<=root.right+1&&r.top>=root.top-1&&r.bottom<=root.bottom+1;})};
  });
  assert.equal(restored.badges,2);assert.ok(restored.tiles>=1);assert.ok(restored.inside,'SVG gains remain on the board after a redraw');
  await fallback.waitForFunction(()=>{const e=window.__hex3D.inspect().rollEffect;return e?.phase==='gains'&&e.elapsed>=2200;},null,{timeout:8000});
  await fallback.screenshot({path:`${evidence}/2d-${label}-payout.png`});
  if(label==='desktop'){
   const late=await (await fallback.waitForFunction(()=>{const e=window.__hex3D.inspect().rollEffect;const badges=[...document.querySelectorAll('.board-roll-gain')];return e?.phase==='gains'&&e.elapsed>=3000?{elapsed:e.elapsed,opacities:badges.map(node=>Number(getComputedStyle(node).opacity))}:null;},null,{timeout:8000})).jsonValue();
   assert.equal(late.opacities.length,2);
   assert.ok(late.opacities.every(opacity=>opacity>.25),'payout is still visible late in its 1.8-second presentation');
  }
  await fallback.close();
 }
 // Exercise the real renderer lifecycle without changing the roll event.
 const lifecycle=await browser.newPage({viewport:{width:1600,height:900}});active=lifecycle;
 lifecycle.on('pageerror',e=>pageErrors.push(String(e)));
 await lifecycle.goto(url,{waitUntil:'networkidle'});
 await lifecycle.evaluate(()=>window.__diceFixture.load());
 await lifecycle.waitForFunction(()=>window.__hex3D?.inspect().mode==='3d');
 const originalCamera=await camera(lifecycle);
 await lifecycle.getByRole('button',{name:'Roll dice',exact:true}).click();
 await lifecycle.waitForFunction(()=>{const e=window.__hex3D.inspect().rollEffect;return e?.phase==='gains'&&e.elapsed>=2050;},null,{timeout:8000});
 const originalDice=await lifecycle.evaluate(()=>window.__hex3D.inspect().rollEffect.dice);
 await lifecycle.evaluate(()=>{document.querySelector('#board').style.transform='translateY(3000px)';});
 await lifecycle.waitForTimeout(250); // allow IntersectionObserver to suspend rendering
 await lifecycle.evaluate(()=>{document.querySelector('#board').style.transform='';});
 await lifecycle.waitForFunction(()=>{const e=window.__hex3D.inspect().rollEffect;return e?.phase==='gains'&&e.gainOpacities?.every(opacity=>opacity>.25);},null,{timeout:1500});
 let resumed=await lifecycle.evaluate(()=>window.__hex3D.inspect());
 assert.equal(resumed.rollEffect.trayVisible,false);assert.deepEqual(resumed.rollEffect.dice,originalDice);
 assert.equal(resumed.rollEffect.gainLabels.length,2);sameCamera(originalCamera,await camera(lifecycle));
 // A late 3D-to-2D handoff preserves both phase and already-elapsed fade-in.
 await lifecycle.waitForFunction(()=>window.__hex3D.inspect().rollEffect?.elapsed>=2600,null,{timeout:3000});
 await lifecycle.locator('#board-render-toggle').click();
 const switched=await lifecycle.evaluate(async()=>{
  await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);
  const view=window.__hex3D.inspect();
  return {view,opacity:[...document.querySelectorAll('.board-roll-gain')].map(node=>Number(getComputedStyle(node).opacity)),dice:document.querySelectorAll('.board-rolled-die').length};
 });
 assert.equal(switched.view.mode,'2d');assert.equal(switched.view.rollEffect.phase,'gains');
 assert.equal(switched.view.rollEffect.trayVisible,false);assert.deepEqual(switched.view.rollEffect.dice,originalDice);
 assert.equal(switched.dice,0);assert.equal(switched.opacity.length,2);
 assert.ok(switched.opacity.every(opacity=>opacity>.25),'late 2D handoff must retain the visible payout animation age');
 await lifecycle.close();
 const preference=await browser.newPage({viewport:{width:1600,height:900}});active=preference;
 preference.on('pageerror',e=>pageErrors.push(String(e)));
 await preference.goto(url,{waitUntil:'networkidle'});
 await preference.evaluate(()=>window.__diceFixture.load());
 await preference.waitForFunction(()=>window.__hex3D?.inspect().mode==='3d');
 await preference.getByRole('button',{name:'Roll dice',exact:true}).click();
 await preference.emulateMedia({reducedMotion:'reduce'});
 const duringPreferenceChange=await preference.evaluate(()=>window.__hex3D.inspect());
 assert.equal(duringPreferenceChange.rollEffect.phase,'dice');assert.equal(duringPreferenceChange.rollEffect.trayVisible,true);
 assert.equal(duringPreferenceChange.rollEffect.gainLabels.length,0);assert.deepEqual(duringPreferenceChange.productionHexes,[]);
 assert.deepEqual(duringPreferenceChange.rollEffect.top,duringPreferenceChange.rollEffect.dice,'static reduced-motion dice show the authoritative faces');
 const preferencePayout=await (await preference.waitForFunction(()=>{const view=window.__hex3D.inspect();return view.rollEffect?.phase==='gains'?view:null;},null,{timeout:8000})).jsonValue();
 assert.ok(preferencePayout.rollEffect.elapsed>=1800,'changing motion preference must not start payout early');
 assert.equal(preferencePayout.rollEffect.trayVisible,false);assert.equal(preferencePayout.rollEffect.gainLabels.length,2);
 assert.ok(preferencePayout.rollEffect.gainOpacities.every(opacity=>opacity>.25),'reduced-motion payout must be visible');
 await preference.close();
 for(const renderer of ['3d','2d']){
  const reduced=await browser.newPage({viewport:{width:1600,height:900},reducedMotion:'reduce'});active=reduced;
  reduced.on('pageerror',e=>pageErrors.push(String(e)));
  await reduced.goto(url+(renderer==='2d'?'&renderer=2d':''),{waitUntil:'networkidle'});
  await reduced.evaluate(()=>window.__diceFixture.load());
  await reduced.getByRole('button',{name:'Roll dice',exact:true}).click();
  let view=await reduced.evaluate(()=>window.__hex3D.inspect());
  assert.equal(view.rollEffect.phase,'dice');assert.equal(view.rollEffect.trayVisible,true);assert.equal(view.rollEffect.landed,true);
  assert.equal(renderer==='3d'?view.rollEffect.gainLabels.length:view.rollEffect.gainLabels,0);
  if(renderer==='3d')assert.deepEqual(view.productionHexes,[]);
  else assert.equal(await reduced.locator('.board-roll-gain, .roll-producing-hex').count(),0);
  await reduced.waitForFunction(()=>window.__hex3D.inspect().rollEffect?.phase==='gains',null,{timeout:8000});
  view=await reduced.evaluate(()=>window.__hex3D.inspect());
  assert.equal(view.rollEffect.trayVisible,false);
  assert.equal(renderer==='3d'?view.rollEffect.gainLabels.length:view.rollEffect.gainLabels,2);
  await reduced.close();
 }
 console.log('PASS desktop/mobile and reduced-motion renderers sequence tray before production');
 assert.deepEqual(pageErrors,[]);
}catch(error){
 console.error(error?.stack||error);
 process.exitCode=1;
 try{await active?.screenshot({path:`${evidence}/failure.png`});}catch{}
}finally{
 await browser?.close();server?.kill('SIGTERM');
 await rm(sourcePath,{force:true});await rm(htmlPath,{force:true});
}
