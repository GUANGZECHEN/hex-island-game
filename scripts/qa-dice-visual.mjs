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
import {ThreeBoardRenderer as fixtureRenderer} from './game/board/three/renderer.ts';
// Record the actual scene immediately before the renderer disposes it. The
// original method still controls completion and is called with its receiver.
const diceRendererPrototype=fixtureRenderer.prototype as any;
// Only the isolated preference pages instrument RAF provenance. The underlying
// scheduler, IDs, timestamps and cancellation remain untouched.
if(new URLSearchParams(location.search).has('motionqa')){
 const nativeRaf=window.requestAnimationFrame.bind(window);
 window.requestAnimationFrame=(callback:FrameRequestCallback)=>nativeRaf(timestamp=>{
  const instance=(boardRenderer as any)?.instance;
  const isMotion=!!instance&&callback===instance.motionTick;
  if(isMotion)(window as any).__diceInsideMotionRaf=true;
  try{callback.call(window,timestamp);}finally{if(isMotion)(window as any).__diceInsideMotionRaf=false;}
 });
}
const originalStaticRoll=diceRendererPrototype.scheduleStaticRoll;
diceRendererPrototype.scheduleStaticRoll=function(...args:any[]){
 const result=originalStaticRoll.apply(this,args),trace=(window as any).__diceMotionChange;
 if(trace){
  const controller=boardRenderer as any;
  trace.applies.push({at:performance.now(),started:controller?.activeRoll?.started??null,
   insideMotionRaf:!!(window as any).__diceInsideMotionRaf,matches:this.reducedMotion.matches,
   inspect:(window as any).__hex3D.inspect(),authoritativeDice:state?.dice?[...state.dice]:null});
 }
 return result;
};
const originalFinishRoll=diceRendererPrototype.finishRoll;
diceRendererPrototype.finishRoll=function(...args:any[]){
 const trace=(window as any).__diceTrace;
 if(trace&&this.rollScene)trace.beforeDispose={elapsed:performance.now()-this.rollStarted,effect:this.rollScene.inspect()};
 const motion=(window as any).__diceMotionChange;
 if(motion&&this.rollScene)motion.finishes.push({at:performance.now(),started:this.rollStarted});
 return originalFinishRoll.apply(this,args);
};
// Start sampling in the click capture phase, before the application handles the roll.
// Keep only one bounded trace and record actual renderer state, including after disposal.
let diceTraceTimer:number|undefined;
document.addEventListener('click',event=>{
 const target=event.target as Element|null;
 if(!target?.closest('#actions [data-action="dice"]'))return;
 if(diceTraceTimer!==undefined)clearInterval(diceTraceTimer);
 const trace:any={started:performance.now(),samples:[],maxGapMs:0,sawRoll:false};
 (window as any).__diceTrace=trace;
 let previous=trace.started;
 diceTraceTimer=window.setInterval(()=>{
  const now=performance.now(),view=(window as any).__hex3D?.inspect(),effect=view?.rollEffect??null;
  trace.maxGapMs=Math.max(trace.maxGapMs,now-previous);previous=now;
  if(effect)trace.sawRoll=true;
  if(trace.samples.length<250)trace.samples.push({at:now-trace.started,hidden:document.hidden,effect,
   phase:effect?.phase??null,elapsed:effect?.elapsed??null,landed:effect?.landed??null,
   trayVisible:effect?.trayVisible??null,labels:effect?.gainLabels??null,
   productionHexes:view?.productionHexes??[],domGains:[...document.querySelectorAll('.board-roll-gain')].map(node=>({text:node.textContent,opacity:Number(getComputedStyle(node).opacity)}))});
  if((trace.sawRoll&&!effect)||now-trace.started>6500){clearInterval(diceTraceTimer);diceTraceTimer=undefined;}
 },20);
},{capture:true});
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
 rollStarted(){return (boardRenderer as any)?.activeRoll?.started??null;},
 armMotionChange(){
  const controller=boardRenderer as any,instance=controller?.instance,media=instance?.reducedMotion;
  if(!instance||!media)throw new Error('A 3D renderer and its motion media query are required.');
  const snapshot=()=>({at:performance.now(),matches:media.matches,started:controller.activeRoll?.started??null,
   authoritativeDice:state?.dice?[...state.dice]:null,inspect:(window as any).__hex3D.inspect()});
  const trace:any={armed:{...snapshot(),hidden:document.hidden,pendingFrame:instance.motionFrame,staticTimer:instance.rollTimeout},event:null,error:null,applies:[],finishes:[],completionCalls:0};
  const complete=instance.rollComplete;
  if(typeof complete!=='function')throw new Error('An active completion callback is required.');
  instance.rollComplete=function(this:any,...args:any[]){trace.completionCalls++;return complete.apply(this,args);};
  (window as any).__diceMotionChange=trace;
  // The renderer registered its listener when it was created. Listen on that
  // exact MediaQueryList, so this captures the immediately subsequent state.
  media.addEventListener('change',(event:MediaQueryListEvent)=>{
   try{trace.event={eventMatches:event.matches,...snapshot()};}
   catch(error){trace.error=String(error);}
  },{once:true});
  return trace.armed;
 },
 removeMotionListener(){
  const instance=(boardRenderer as any)?.instance;
  if(!instance)throw new Error('A 3D renderer is required.');
  instance.reducedMotion.removeEventListener('change',instance.onMotionPreferenceChange);
 },
 gameSnapshot(){return structuredClone({dice:state?.dice,hands:state?.players.map(player=>player.hand),bank:state?.bank,randomState:state?.randomState,lastRollPayout:state?.lastRollPayout,log});},
 redraw(){render();},
};
`;
let browser,browser2d,server,active,lastCaptureDiagnostics;
const pageErrors=[];
const bounded=(promise,ms,label)=>{let timer;return Promise.race([
 promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(label+' timed out after '+ms+'ms')),ms);})
]).finally(()=>clearTimeout(timer));};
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
 // Screenshots use fresh deterministic rolls. Their capture time cannot consume
 // the payout or late-phase windows of the assertions on the main roll.
 const capturePhase=async(page,{path,phase,variant='normal'})=>{
  const is2d=new URL(page.url()).searchParams.get('renderer')==='2d';
  let session;
  try{
  if(is2d){
   await page.bringToFront();
   session=await bounded(page.context().newCDPSession(page),3000,'2D CDP session');
  }
  await page.evaluate(variant=>window.__diceFixture.load(variant),variant);
  // The action button is below the board on phones. Position the board first;
  // a normal Playwright click would scroll it away before the screenshot.
  await page.locator('#board').evaluate(node=>node.scrollIntoView({block:'center',inline:'nearest'}));
  await page.waitForFunction(()=>{const r=document.querySelector('#board').getBoundingClientRect();return r.width>0&&r.height>0&&r.top<innerHeight&&r.bottom>0;});
  if(is2d)await bounded(page.evaluate(async()=>{await document.fonts.ready;await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);}),1500,'2D screenshot fonts and paint');
  else await page.evaluate(async()=>{await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);});
  // Screenshot-only pass: the real touch/click and phase checks run separately.
  await page.getByRole('button',{name:'Roll dice',exact:true}).evaluate(node=>node.click());
  await page.waitForFunction(phase=>{
   const view=window.__hex3D.inspect(),e=view.rollEffect;
   if(phase==='dice')return e?.phase==='dice'&&e.landed;
   if(e?.phase!=='gains'||e.trayVisible)return false;
   if(view.mode==='3d')return e.gainLabels.length===2&&e.gainOpacities.length===2&&e.gainOpacities.every(opacity=>opacity>.5);
   const badges=[...document.querySelectorAll('.board-roll-gain')];
   return badges.length===2&&badges.every(node=>Number(getComputedStyle(node).opacity)>.5);
  },phase,{timeout:8000});
  if(is2d){
   lastCaptureDiagnostics=await bounded(page.evaluate(()=>{
    const rect=node=>{if(!node)return null;const r=node.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height};};
    const view=window.__hex3D.inspect();
    return {mode:view.mode,hidden:document.hidden,visibility:document.visibilityState,viewport:[innerWidth,innerHeight],scroll:[scrollX,scrollY],
     board:rect(document.querySelector('#board')),tray:rect(document.querySelector('.board-roll-dice-row')),
     phase:view.rollEffect?.phase??null,elapsed:view.rollEffect?.elapsed??null,fonts:document.fonts.status};
   }),1500,'2D pre-capture diagnostics');
   console.log('2D capture:',JSON.stringify(lastCaptureDiagnostics));
   const shot=await bounded(session.send('Page.captureScreenshot',{format:'png',fromSurface:false,captureBeyondViewport:false}),8000,'2D screenshot');
   await writeFile(path,Buffer.from(shot.data,'base64'));
  }else await page.screenshot({path});
  }finally{if(session)void session.detach().catch(()=>{});}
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
 assert.equal(result.rollEffect.trayShape,'circle');assert.equal(result.rollEffect.trayOccludesBoard,true);
 assert.equal(result.rollEffect.gainLabels.length,0);assert.deepEqual(result.productionHexes,[]);
 await active.evaluate(()=>window.__diceFixture.redraw());
 sameCamera(before,await camera(active));
 const redrawn=await active.evaluate(()=>window.__hex3D.inspect());
 assert.equal(redrawn.rollEffect.phase,'dice');assert.equal(redrawn.rollEffect.trayVisible,true);
 const payoutSample=await (await active.waitForFunction(()=>window.__diceTrace?.samples.find(sample=>sample.phase==='gains')??null,null,{timeout:8000})).jsonValue();
 assert.ok(payoutSample.elapsed>=1800,'payout must follow the full dice phase');
 const payout={rollEffect:payoutSample.effect,productionHexes:payoutSample.productionHexes};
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
 const completed=await (await active.waitForFunction(()=>window.__diceTrace?.beforeDispose??null,null,{timeout:8000})).jsonValue();
 assert.ok(completed.elapsed>=3600,'normal roll must retain the full payout duration');
 assert.equal(completed.effect.phase,'gains');assert.equal(completed.effect.trayVisible,false);
 assert.equal(completed.effect.gainLabels.length,2);
 assert.deepEqual(completed.effect.gainLabels.find(x=>x.vertexId===expected.city)?.gains,[{resource:expected.resource,count:2}]);
 assert.deepEqual(completed.effect.gainLabels.find(x=>x.vertexId===expected.settlement)?.gains,[{resource:expected.resource,count:1}]);
 await capturePhase(active,{path:`${evidence}/3d-dice-tray-settled.png`,phase:'dice'});
 await capturePhase(active,{path:`${evidence}/3d-city-payout-after-tray.png`,phase:'gains'});
 console.log('PASS 3D two real dice finish with authoritative faces, live props react, and +2/+1 float over color-matched buildings');

 await active.evaluate(()=>window.__diceFixture.load('multiple'));
 await active.locator('#board-view-top').click();
 const cameraBeforeTopRoll=await camera(active);
 const multiExpected=await active.evaluate(()=>window.__diceFixture.expected());
 await active.getByRole('button',{name:'Roll dice',exact:true}).click();
 await active.waitForFunction(()=>window.__hex3D.inspect().rollEffect?.landed===true,null,{timeout:8000});
 const multi=await active.evaluate(()=>window.__hex3D.inspect());
 assert.equal(multi.rollEffect.trayShape,'circle');assert.equal(multi.rollEffect.trayOccludesBoard,true);
 assert.ok(multi.rollEffect.visibleFaces.every((faces,index)=>
   faces.length===3&&faces.includes(multi.rollEffect.top[index])),'even when the user selects Top view, dice must still show upper plus two side faces');
 sameCamera(cameraBeforeTopRoll,await camera(active));
 await active.waitForFunction(()=>window.__hex3D.inspect().rollEffect?.phase==='gains',null,{timeout:8000});
 const multiPayout=await active.evaluate(()=>window.__hex3D.inspect());
 const cityMulti=multiPayout.rollEffect.gainLabels.find(x=>x.vertexId===multiExpected.city);
 assert.ok(cityMulti);
 assert.ok(multiExpected.secondResource);
 assert.deepEqual(cityMulti.gains.map(x=>[x.resource,x.count]).sort(),
  [[multiExpected.resource,2],[multiExpected.secondResource,2]].sort());
 assert.equal(cityMulti.gains.reduce((sum,x)=>sum+x.count,0),4);
 await capturePhase(active,{path:`${evidence}/3d-dice-isometric-from-top-view.png`,phase:'dice',variant:'multiple'});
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
 assert.equal(mobile.rollEffect.trayVisible,true);assert.equal(mobile.rollEffect.trayShape,'circle');assert.equal(mobile.rollEffect.trayOccludesBoard,true);assert.equal(mobile.rollEffect.gainLabels.length,0);assert.deepEqual(mobile.productionHexes,[]);
 await phone.waitForFunction(()=>window.__hex3D.inspect().rollEffect?.phase==='gains',null,{timeout:8000});
 const mobilePayout=await phone.evaluate(()=>window.__hex3D.inspect());
 assert.equal(mobilePayout.rollEffect.trayVisible,false);
 assert.ok(mobilePayout.rollEffect.gainLabels.every(badge=>badge.heightWorld*cssPxPerUnit>=33.9),'phone payout badges have space for a legible quantity');
 assert.equal(mobilePayout.rollEffect.gainLabels.length,2);
 await capturePhase(phone,{path:`${evidence}/3d-mobile-tray.png`,phase:'dice'});
 await capturePhase(phone,{path:`${evidence}/3d-mobile-payout.png`,phase:'gains'});
 await phone.close();
 // Match the existing standalone 2D SVG QA: do not share SwiftShader's 3D process.
 browser2d=await chromium.launch({headless:true,args:['--disable-gpu']});
 for(const [label,viewport] of [['desktop',{width:1600,height:900}],['mobile',{width:390,height:844}]]){
  const fallback=await browser2d.newPage({viewport,hasTouch:label==='mobile',isMobile:label==='mobile'});active=fallback;
  fallback.on('pageerror',e=>pageErrors.push(String(e)));
  await fallback.goto(url+'&renderer=2d',{waitUntil:'networkidle'});
  await fallback.bringToFront();
  await fallback.evaluate(()=>window.__diceFixture.load());
  await bounded(fallback.evaluate(async()=>{await document.fonts.ready;await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);}),1500,'2D fonts and paint');
  await fallback.getByRole('button',{name:'Roll dice',exact:true}).click();
  assert.equal(await fallback.locator('.board-roll-overlay .board-rolled-die').count(),2);
  let roll=await fallback.evaluate(()=>window.__hex3D.inspect().rollEffect);
  assert.equal(roll.phase,'dice');assert.equal(roll.trayVisible,true);
  assert.equal(roll.trayShape,'circle');assert.equal(roll.trayOccludesBoard,true);
  assert.equal(await fallback.locator('.board-roll-gain, .roll-producing-hex').count(),0);
  await fallback.waitForFunction(()=>window.__hex3D.inspect().rollEffect?.landed===true,null,{timeout:8000});
  const faceDetails=await fallback.locator('.board-rolled-die').evaluateAll(nodes=>nodes.map(n=>({value:Number(n.getAttribute('data-value')),pips:n.querySelectorAll('.board-roll-pip').length,color:getComputedStyle(n.querySelector('.board-roll-pip')).backgroundColor})));
  const faceValues=faceDetails.map(x=>x.value);
  for(const face of faceDetails){assert.equal(face.pips,face.value);assert.equal(face.color,face.value===1||face.value===4?'rgb(215, 53, 65)':'rgb(40, 121, 200)');}
  const tray=await fallback.locator('.board-roll-dice-row').boundingBox();
  assert.ok(tray&&tray.width>0&&tray.height>0&&tray.x>=0&&tray.x+tray.width<=viewport.width,'tray is visible within viewport');
  assert.ok(Math.abs(tray.width-tray.height)<1,'2D tray must have equal width and height');
  const trayStyle=await fallback.locator('.board-roll-dice-row').evaluate(node=>{const style=getComputedStyle(node);return {radius:style.borderTopLeftRadius,background:style.backgroundColor,opacity:style.opacity};});
  const radius=parseFloat(trayStyle.radius);
  assert.ok(trayStyle.radius.endsWith('%')?radius>=50:radius>=tray.width/2-1,'2D tray has a circular outline');
  assert.ok(/^rgb\(/.test(trayStyle.background)&&Number(trayStyle.opacity)===1,'2D tray surface must be opaque');
  assert.deepEqual(faceValues,await fallback.evaluate(()=>window.__diceFixture.getDice()));
  assert.equal(faceValues[0]+faceValues[1],expected.total);
  await fallback.evaluate(()=>window.__diceFixture.redraw());
  roll=await fallback.evaluate(()=>window.__hex3D.inspect().rollEffect);
  assert.equal(roll.phase,'dice');assert.equal(roll.trayVisible,true);
  assert.equal(await fallback.locator('.board-roll-gain, .roll-producing-hex').count(),0);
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
  if(label==='desktop'){
   const late=await (await fallback.waitForFunction(()=>window.__diceTrace?.samples.find(sample=>sample.phase==='gains'&&sample.elapsed>=3000)??null,null,{timeout:8000})).jsonValue();
   assert.equal(late.domGains.length,2);
   assert.ok(late.domGains.every(gain=>gain.opacity>.25),'payout is still visible late in its 1.8-second presentation');
  }
  await capturePhase(fallback,{path:`${evidence}/2d-${label}-tray.png`,phase:'dice'});
  await capturePhase(fallback,{path:`${evidence}/2d-${label}-payout.png`,phase:'gains'});
  await fallback.close();
 }
 // Dedicated controlled-clock page tests lifecycle boundary semantics. The
 // earlier real-time rolls, screenshots and independent completion check remain
 // wall-clock tests; this does not measure real GPU teardown speed.
 const lifecycle=await browser.newPage({viewport:{width:1600,height:900}});active=lifecycle;
 lifecycle.on('pageerror',e=>pageErrors.push(String(e)));
 const lifecycleEpoch=Date.parse('2024-02-02T08:00:00Z');
 await lifecycle.clock.install({time:new Date(lifecycleEpoch)});
 await lifecycle.goto(url,{waitUntil:'networkidle'});
 await lifecycle.clock.pauseAt(new Date(lifecycleEpoch+60000));
 // IntersectionObserver is native, whereas page timers/RAF are paused. Poll
 // from Node with real time and bound each probe as well as the overall wait.
 const waitLifecycle=async(predicate,label)=>{
  const deadline=Date.now()+8000;
  while(Date.now()<deadline){
   const result=await bounded(lifecycle.evaluate(predicate),1500,label+' probe');
   if(result)return result;
   await delay(50);
  }
  throw new Error(label+' did not occur within 8000ms');
 };
 await lifecycle.evaluate(()=>window.__diceFixture.load());
 await waitLifecycle(()=>window.__hex3D?.inspect().mode==='3d','lifecycle 3D renderer');
 const originalCamera=await camera(lifecycle);
 await lifecycle.evaluate(()=>document.querySelector('#actions [data-action="dice"]').click());
 await lifecycle.clock.fastForward(2050);
 await lifecycle.clock.runFor(32);
 const initial=await lifecycle.evaluate(()=>window.__hex3D.inspect());
 assert.equal(initial.rollEffect.phase,'gains');assert.equal(initial.rollEffect.gainLabels.length,2);
 const originalDice=initial.rollEffect.dice;
 const originalStarted=await lifecycle.evaluate(()=>window.__diceFixture.rollStarted());
 assert.notEqual(originalStarted,null,'offscreen test requires an active presentation');
 await lifecycle.evaluate(()=>{document.querySelector('#board').style.transform='translateY(3000px)';});
 await waitLifecycle(()=>!document.hidden&&window.__hex3D.inspect().ambientMotion.enabled===false,'board leaving viewport');
 await lifecycle.clock.runFor(250);
 const offscreen=await lifecycle.evaluate(()=>({view:window.__hex3D.inspect(),started:window.__diceFixture.rollStarted()}));
 assert.equal(offscreen.started,originalStarted,'offscreen presentation retains its original start time');
 assert.equal(offscreen.view.rollEffect.phase,'gains');assert.equal(offscreen.view.rollEffect.trayVisible,false);
 assert.equal(offscreen.view.rollEffect.gainLabels.length,2);
 assert.ok(offscreen.view.rollEffect.gainOpacities.every(opacity=>opacity>.25),'offscreen board retains visible payout');
 await lifecycle.evaluate(()=>{document.querySelector('#board').style.transform='';});
 await waitLifecycle(()=>!document.hidden&&window.__hex3D.inspect().ambientMotion.enabled===true,'board returning to viewport');
 await lifecycle.clock.runFor(32);
 const resumed=await lifecycle.evaluate(()=>window.__hex3D.inspect());
 assert.equal(await lifecycle.evaluate(()=>window.__diceFixture.rollStarted()),originalStarted,'returned presentation retains its original start time');
 assert.equal(resumed.rollEffect.phase,'gains');assert.equal(resumed.rollEffect.trayVisible,false);
 assert.deepEqual(resumed.rollEffect.dice,originalDice);assert.equal(resumed.rollEffect.gainLabels.length,2);
 assert.ok(resumed.rollEffect.gainOpacities.every(opacity=>opacity>.25),'returned board retains visible payout');
 sameCamera(originalCamera,await camera(lifecycle));
 // Use another fresh normal-motion roll for the active 3D-to-2D handoff.
 // The paused clock keeps the actual age stable through synchronous teardown;
 // the actual controller handler, scene state, DOM and opacity are observed.
 await lifecycle.evaluate(()=>window.__diceFixture.load());
 await waitLifecycle(()=>window.__hex3D?.inspect().mode==='3d'&&!document.hidden&&window.__hex3D.inspect().ambientMotion.enabled,'visible handoff renderer');
 const handoffExpected=await lifecycle.evaluate(()=>window.__diceFixture.expected());
 await lifecycle.evaluate(()=>{
  const button=document.querySelector('#board-render-toggle');
  window.__diceHandoff={pre:null,post:null};
  button.addEventListener('click',()=>{
   const started=window.__diceFixture.rollStarted(),now=performance.now();
   window.__diceHandoff.pre={at:now,started,age:started===null?null:now-started,hidden:document.hidden,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,view:window.__hex3D.inspect(),dice:window.__diceFixture.getDice()};
  },{capture:true,once:true});
  button.addEventListener('click',()=>{
   const started=window.__diceFixture.rollStarted(),view=window.__hex3D.inspect();
   const gains=[...document.querySelectorAll('.board-roll-gain')].map(node=>({vertex:node.dataset.rollBuilding,
    items:[...node.querySelectorAll('.board-roll-gain-resource')].map(item=>({resource:item.dataset.resource,text:item.textContent.trim()})),
    opacity:Number(getComputedStyle(node).opacity),delay:node.style.animationDelay}));
   const now=performance.now();
   window.__diceHandoff.post={at:now,started,age:started===null?null:now-started,view,gains,
    dice:document.querySelectorAll('.board-rolled-die').length,
    producing:[...document.querySelectorAll('.roll-producing-hex')].map(node=>node.dataset.hexId)};
  },{once:true});
  document.querySelector('#actions [data-action="dice"]').click();
 });
 await lifecycle.clock.fastForward(2600);
 await lifecycle.clock.runFor(32);
 await lifecycle.evaluate(()=>document.querySelector('#board-render-toggle').click());
 const handoff=await lifecycle.evaluate(()=>window.__diceHandoff);
 const handoffDiagnostic=JSON.stringify(handoff);
 assert.ok(handoff.pre?.view?.rollEffect,'handoff requires an active 3D roll: '+handoffDiagnostic);
 assert.equal(handoff.pre.hidden,false);assert.equal(handoff.pre.reduced,false);assert.equal(handoff.pre.view.ambientMotion.enabled,true);
 assert.equal(handoff.pre.view.mode,'3d');assert.equal(handoff.pre.view.rollEffect.phase,'gains');
 assert.ok(handoff.pre.age>=2600&&handoff.pre.age<3600,'handoff must begin during late payout: '+handoffDiagnostic);
 assert.deepEqual(handoff.pre.view.rollEffect.dice,handoff.pre.dice);
 assert.ok(handoff.post?.view?.rollEffect,'handoff expired before 2D rendering: '+handoffDiagnostic);
 assert.equal(handoff.post.view.mode,'2d');assert.equal(handoff.post.view.rollEffect.phase,'gains');
 assert.ok(handoff.post.age<3600,'handoff must finish before payout expires: '+handoffDiagnostic);
 assert.equal(handoff.post.started,handoff.pre.started,'handoff must preserve original start time');
 assert.ok(Math.abs(handoff.post.view.rollEffect.elapsed-handoff.post.age)<100,'2D uses the original presentation clock: '+handoffDiagnostic);
 assert.equal(handoff.post.view.rollEffect.trayVisible,false);
 assert.deepEqual(handoff.post.view.rollEffect.dice,handoff.pre.dice);
 assert.equal(handoff.post.dice,0);assert.equal(handoff.post.gains.length,2);
 const handoffCity=handoff.post.gains.find(gain=>gain.vertex===handoffExpected.city);
 const handoffSettlement=handoff.post.gains.find(gain=>gain.vertex===handoffExpected.settlement);
 assert.deepEqual(handoffCity?.items,[{resource:handoffExpected.resource,text:'+2'}]);
 assert.deepEqual(handoffSettlement?.items,[{resource:handoffExpected.resource,text:'+1'}]);
 assert.ok(handoff.post.producing.includes(handoffExpected.hexId),'the producing tile must be highlighted');
 for(const gain of handoff.post.gains){
  assert.ok(gain.opacity>.25,'handoff payout must remain visible: '+handoffDiagnostic);
  const delayMs=parseFloat(gain.delay)*(gain.delay.endsWith('ms')?1:1000);
  assert.ok(delayMs<0&&Math.abs(-delayMs-(handoff.post.age-1800))<150,'payout animation must preserve its age: '+handoffDiagnostic);
 }
 await lifecycle.close();
 // An independent completed roll must not replay or award resources again
 // when the rendering mode changes and ordinary redraws occur later.
 const expired=await browser.newPage({viewport:{width:1600,height:900}});active=expired;
 expired.on('pageerror',e=>pageErrors.push(String(e)));
 await expired.goto(url,{waitUntil:'networkidle'});
 await expired.evaluate(()=>window.__diceFixture.load());
 await expired.waitForFunction(()=>window.__hex3D?.inspect().mode==='3d');
 await expired.getByRole('button',{name:'Roll dice',exact:true}).click();
 const awarded=await expired.evaluate(()=>window.__diceFixture.gameSnapshot());
 assert.ok(awarded.dice&&awarded.lastRollPayout,'completed-roll baseline includes the actual award');
 await expired.waitForFunction(()=>window.__diceTrace?.beforeDispose?.elapsed>=3600&&window.__hex3D.inspect().rollEffect===null,null,{timeout:8000});
 assert.equal(await expired.locator('.board-roll-overlay,.board-rolled-die,.board-roll-gain,.roll-producing-hex').count(),0);
 await expired.locator('#board-render-toggle').click();
 const afterExpiry=await expired.evaluate(()=>{
  window.__diceFixture.redraw();window.__diceFixture.redraw();
  return {view:window.__hex3D.inspect(),visible:document.querySelectorAll('.board-roll-overlay,.board-roll-dice-row,.board-rolled-die,.board-roll-gain,.roll-producing-hex').length,
   game:window.__diceFixture.gameSnapshot()};
 });
 assert.equal(afterExpiry.view.mode,'2d');assert.equal(afterExpiry.view.rollEffect,null);
 assert.equal(afterExpiry.visible,0,'expired presentation must not return');
 assert.deepEqual(afterExpiry.game,awarded,'switching or redrawing must not re-award or change game state');
 await expired.close();
 // Isolated clock: exercise the real queued RAF and native media emulation,
 // independent of wall-clock GPU teardown; all earlier visual cases remain real-time.
 for(const fallback of [false,true]){
  const preference=await browser.newPage({viewport:{width:1600,height:900}});active=preference;
  preference.on('pageerror',e=>pageErrors.push(String(e)));
  const epoch=Date.parse('2024-02-03T08:00:00Z');
  await preference.clock.install({time:new Date(epoch)});
  await preference.goto(url+'&motionqa=1',{waitUntil:'networkidle'});
  const pauseTime=await preference.evaluate(()=>Date.now()+1000);
  await preference.clock.pauseAt(new Date(pauseTime));
  await preference.evaluate(()=>window.__diceFixture.load());
  const expected=await preference.evaluate(()=>window.__diceFixture.expected());
  const readyDeadline=Date.now()+8000;
  while(Date.now()<readyDeadline&&!await preference.evaluate(()=>window.__hex3D?.inspect().mode==='3d'&&window.__hex3D.inspect().ambientMotion.enabled))await delay(50);
  await preference.evaluate(()=>document.querySelector('#actions [data-action="dice"]').click());
  const awarded=await preference.evaluate(()=>window.__diceFixture.gameSnapshot());
  await preference.clock.fastForward(300);
  const armed=await preference.evaluate(()=>window.__diceFixture.armMotionChange());
  const armedDetail='motion observer armed: '+JSON.stringify(armed);
  assert.equal(armed.matches,false,armedDetail);assert.equal(armed.hidden,false,armedDetail);
  assert.equal(armed.inspect.mode,'3d',armedDetail);assert.equal(armed.inspect.ambientMotion.enabled,true,armedDetail);
  assert.notEqual(armed.started,null,armedDetail);assert.notEqual(armed.pendingFrame,null,armedDetail);
  assert.equal(armed.staticTimer,null,armedDetail);assert.equal(armed.inspect.rollEffect?.phase,'dice',armedDetail);
  assert.equal(armed.inspect.rollEffect?.landed,false,armedDetail);
  assert.ok(armed.at-armed.started<800,'observer must arm before natural landing: '+armedDetail);
  if(fallback)await preference.evaluate(()=>window.__diceFixture.removeMotionListener());
  await preference.emulateMedia({reducedMotion:'reduce'});
  await preference.clock.runFor(32);
  const motionTrace=await preference.evaluate(()=>window.__diceMotionChange);
  const detail='motion change fallback='+fallback+': '+JSON.stringify(motionTrace);
  assert.equal(motionTrace.error,null,detail);
  assert.ok(motionTrace.applies.length>0,'static path must actually run: '+detail);
  const applied=motionTrace.applies[0],view=applied.inspect;
  if(fallback)assert.equal(applied.insideMotionRaf,true,'fallback must originate in the queued motion RAF: '+detail);
  assert.equal(applied.matches,true,detail);assert.equal(applied.started,armed.started,detail);
  assert.equal(view.mode,'3d',detail);assert.equal(view.instanceId,armed.inspect.instanceId,detail);
  assert.deepEqual(view.rollEffect?.dice,armed.inspect.rollEffect.dice,detail);
  assert.deepEqual(view.rollEffect?.dice,armed.authoritativeDice,detail);
  assert.deepEqual(view.rollEffect?.dice,applied.authoritativeDice,detail);
  assert.equal(view.rollEffect?.phase,'dice',detail);assert.equal(view.rollEffect.trayVisible,true,detail);
  assert.equal(view.rollEffect.gainLabels.length,0,detail);assert.deepEqual(view.productionHexes,[],detail);
  assert.equal(view.rollEffect.landed,true,detail);assert.deepEqual(view.rollEffect.top,view.rollEffect.dice,detail);
  // Original started time and the full 1800/3600ms boundaries are preserved.
  const advanceTo=async target=>{
   const age=await preference.evaluate(()=>performance.now()-window.__diceFixture.rollStarted());
   assert.ok(age<=target,'clock already passed target '+target+': '+age);
   if(target>age)await preference.clock.runFor(target-age);
   return preference.evaluate(()=>({age:performance.now()-window.__diceFixture.rollStarted(),view:window.__hex3D.inspect(),trace:window.__diceMotionChange}));
  };
  const beforePayout=await advanceTo(1799);
  assert.equal(beforePayout.view.rollEffect.phase,'dice');assert.equal(beforePayout.view.rollEffect.trayVisible,true);
  assert.equal(beforePayout.view.rollEffect.gainLabels.length,0);assert.deepEqual(beforePayout.view.productionHexes,[]);
  const payout=await advanceTo(1800);
  assert.equal(payout.view.rollEffect.phase,'gains');assert.equal(payout.view.rollEffect.trayVisible,false);
  assert.equal(payout.view.rollEffect.gainLabels.length,2);
  const city=payout.view.rollEffect.gainLabels.find(label=>label.vertexId===expected.city);
  const settlement=payout.view.rollEffect.gainLabels.find(label=>label.vertexId===expected.settlement);
  assert.deepEqual(city?.gains,[{resource:expected.resource,count:2}]);
  assert.deepEqual(settlement?.gains,[{resource:expected.resource,count:1}]);
  assert.ok(payout.view.productionHexes.includes(expected.hexId));
  assert.ok(payout.view.rollEffect.gainOpacities.every(opacity=>opacity===1));
  const beforeEnd=await advanceTo(3599);
  assert.equal(beforeEnd.view.rollEffect.phase,'gains');assert.equal(beforeEnd.view.rollEffect.gainLabels.length,2);
  await preference.clock.runFor(1);
  const ended=await preference.evaluate(()=>({view:window.__hex3D.inspect(),trace:window.__diceMotionChange,game:window.__diceFixture.gameSnapshot()}));
  assert.equal(ended.view.rollEffect,null);assert.equal(ended.trace.finishes.length,1);
  assert.equal(ended.trace.completionCalls,1,'completion callback runs exactly once');
  assert.deepEqual(ended.game,awarded,'static completion must not award resources again');
  await preference.evaluate(()=>{window.__diceFixture.redraw();window.__diceFixture.redraw();});
  await preference.clock.runFor(32);
  const redrawn=await preference.evaluate(()=>({view:window.__hex3D.inspect(),trace:window.__diceMotionChange,game:window.__diceFixture.gameSnapshot()}));
  assert.equal(redrawn.view.rollEffect,null);assert.equal(redrawn.trace.finishes.length,1);
  assert.equal(redrawn.trace.completionCalls,1);assert.deepEqual(redrawn.game,awarded);
  console.log('PASS motion preference',JSON.stringify({fallback,nativeEventObserved:!!redrawn.trace.event,
   firstApplyMotionRaf:applied.insideMotionRaf,firstApplyAge:applied.at-armed.started,
   completionCalls:redrawn.trace.completionCalls}));
  await preference.close();
 }
 for(const renderer of ['3d','2d']){
  const reduced=await (renderer==='2d'?browser2d:browser).newPage({viewport:{width:1600,height:900},reducedMotion:'reduce'});active=reduced;
  reduced.on('pageerror',e=>pageErrors.push(String(e)));
  await reduced.goto(url+(renderer==='2d'?'&renderer=2d':''),{waitUntil:'networkidle'});
  if(renderer==='2d')await reduced.bringToFront();
  await reduced.evaluate(()=>window.__diceFixture.load());
  if(renderer==='2d')await bounded(reduced.evaluate(async()=>{await document.fonts.ready;await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);}),1500,'2D reduced fonts and paint');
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
 try{
  const diagnostics=await active?.evaluate(()=>({hidden:document.hidden,view:window.__hex3D?.inspect(),trace:window.__diceTrace??null,handoff:window.__diceHandoff??null}));
  if(diagnostics)diagnostics.capture=lastCaptureDiagnostics??null;
  await writeFile(`${evidence}/dice-diagnostics.json`,JSON.stringify(diagnostics,null,2));
  console.error('Dice diagnostics:',JSON.stringify({hidden:diagnostics?.hidden,view:diagnostics?.view,trace:diagnostics?.trace?{sawRoll:diagnostics.trace.sawRoll,maxGapMs:diagnostics.trace.maxGapMs,samples:diagnostics.trace.samples.length,last:diagnostics.trace.samples.at(-1)}:null}));
 }catch(diagnosticError){console.error('Dice diagnostics unavailable:',String(diagnosticError));}
 try{await active?.screenshot({path:`${evidence}/failure.png`});}catch{}
}finally{
 await browser2d?.close();await browser?.close();server?.kill('SIGTERM');
 await rm(sourcePath,{force:true});await rm(htmlPath,{force:true});
}
