import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { readFile, writeFile, rm } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import {clickBoardTarget} from './qa-board-targets.mjs';

const root=process.env.GAME_SOURCE_ROOT || process.cwd();
const html=join(root,'__trade-camera-fixture.html');
const source=join(root,'src/__trade-camera-fixture.ts');
const fixture=[
 "import { GENERATOR_VERSION as fixtureLegacyBoardVersion } from './game/board/setup.ts';",
 "(window as any).__tradeCameraFixture = {",
 " load(mode: 'classic'|'harbor-coop'='classic') {",
 "  clearBotTimer(); remote=null; projection=null; networkRevision=0;localBotIds=new Set();",
 "  localPaused=false;localPauseAt=0;localActionDeadlines.clear();pendingClockCommand=null;localUndoDeadlines=null;",
 "  localUndoState=null;localUndoPlayerId='';pendingLocalUndo=null;targetMode=null;",
 "  const next=createGame(24680,['Player 1','Player 2'],()=>0,{mode});",
 "  next.phase='action';next.currentSeat=0;next.turn=7;",
 "  for(const [index,player] of next.players.entries()) for(const resource of RESOURCES){",
 "   const value=index===0?6:4;next.bank[resource]+=player.hand[resource]-value;player.hand[resource]=value;",
 "  }",
 "  if(mode==='harbor-coop'){",
 "   const board=createIslandBoard();",
 "   const junction=board.vertices.find(v=>board.edges.filter(e=>e.vertexIds.includes(v.id)).length===3)!;",
 "   const roads=board.edges.filter(e=>e.vertexIds.includes(junction.id));",
 "   next.roads[roads[0].id]='Player 1';next.roads[roads[1].id]='Player 2';",
 "   next.harbor!.stations={[junction.id]:{vertexId:junction.id,builtBy:'Player 1',lastSentTurns:{}}};",
 "  }",
 "  state=next;viewer='Player 1';activeLocalRoom=createLocalRoomSettings(24680,2,0,mode);syncLocalActionClock();",
 "  log=[];publicActivity='Trade camera test';lastTurnCue='';pendingActivityAlert='';pendingRollPresentation=null;",
 "  el('pass').hidden=true;el('game').hidden=false;enterGame();render();",
 " },",
 " view(id:string){viewer=id;render();},",
 " loadBotRejection(){",
 "  clearBotTimer();remote=null;projection=null;networkRevision=0;localBotIds=new Set();",
 "  localPaused=false;localPauseAt=0;localActionDeadlines.clear();pendingClockCommand=null;localUndoDeadlines=null;",
 "  localUndoState=null;localUndoPlayerId='';pendingLocalUndo=null;targetMode=null;",
 "  const settings=createLocalRoomSettings(24680,2,1,'classic');",
 "  const next=createGame(24680,[...settings.ids],()=>0,{rules:settings.rules});",
 "  next.phase='action';next.currentSeat=0;next.turn=7;next.players[0].hand={lumber:5,brick:5,wool:0,grain:0,ore:0};",
 "  next.players[1].hand={lumber:0,brick:0,wool:0,grain:0,ore:0};",
 "  next.buildings[createIslandBoard(next.board.layout).vertices[0].id]={playerId:'Player 1',kind:'settlement'};",
 "  state=next;viewer='Player 1';activeLocalRoom=settings;log=[];lastTurnCue='7:0';pendingActivityAlert='';pendingRollPresentation=null;",
 "  syncLocalActionClock();el('pass').hidden=true;el('game').hidden=false;enterGame(true);render();",
 " },",
 " queueBotRejection(){",
 "  const cards=(resource:Resource)=>Object.fromEntries(RESOURCES.map(r=>[r,r===resource?1:0])) as Hand;",
 "  state=localEconomy(state!,{type:'offer',playerId:'Player 1',id:'bot-reject-fixture',targets:['Bot'],give:cards('lumber'),receive:cards('brick')});",
 "  localBotIds=new Set(['Bot']);botTurnKey='';botActionCount=0;render();",
 " },",
 " logs(){return log.map(entry=>typeof entry==='string'?entry:entry.text);},",
 " prepareRobber(){state!.phase='robber';state!.resumePhase='action';targetMode=null;render();},",
 " loadLegacyPirate(){",
 "  clearBotTimer();localBotIds=new Set();targetMode=null;localPaused=false;localActionDeadlines.clear();",
 "  const settings=createLocalRoomSettings(24680,2,0,'classic',undefined,'twin-capes');",
 "  const next=createGame(24680,[...settings.ids],()=>0,{boardLayout:'twin-capes',rules:settings.rules});",
 "  next.board=generateBoardSetup(24680,'twin-capes',fixtureLegacyBoardVersion);next.phase='pirate';next.resumePhase='action';next.currentSeat=0;next.turn=7;",
 "  state=next;viewer='Player 1';activeLocalRoom=settings;syncLocalActionClock();el('pass').hidden=true;el('game').hidden=false;render();",
 " },",
 " boardState(){return structuredClone(state!.board);},",
 " hand(id:string){return {...state!.players.find(p=>p.id===id)!.hand};},",
 " offer(){return state?.offer?.id??null;}",
 "};"
].join('\n');
let server,browser;
const origin='http://127.0.0.1:4181/hex-island-game/__trade-camera-fixture.html?qa3d=1';
const dist=(a,b)=>Math.max(...a.map((v,i)=>Math.abs(v-b[i])));
const inspect=p=>p.evaluate(()=>({
 camera:(window).__hex3D.inspect(),
 height:document.querySelector('.board-stage').style.getPropertyValue('--board-fit-height'),
 pageScroll:window.scrollY,
 board:(()=>{const r=document.querySelector('#board').getBoundingClientRect();return [r.width,r.height];})()
}));
function unchanged(a,b,label){
 const camA=a.camera,camB=b.camera;
 for(const name of ['camera','target','quaternion','frustum','projection'])
  assert.ok(dist(camA[name],camB[name])<1e-5,label+' camera '+name+' shifted: '+JSON.stringify([camA[name],camB[name]]));
 assert.ok(Math.abs(camA.zoom-camB.zoom)<1e-6,label+' zoom');
 assert.equal(camB.instanceId,camA.instanceId,label+' scene instance changed');
 assert.equal(camB.mapBuilds,camA.mapBuilds,label+' static scene rebuilt');
 assert.equal(b.height,a.height,label+' board-stage height shifted');
 assert.ok(dist(b.board,a.board)<1e-4,label+' board dimensions shifted');
}
const clockSeconds=async p=>{
 const [minutes,seconds]=(await p.locator('#turn-action-clock-seconds').textContent()).split(':').map(Number);
 return minutes*60+seconds;
};
const settle=p=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
async function orbit(p){
 const b=await p.locator('#board canvas').boundingBox();
 await p.mouse.move(b.x+b.width*.55,b.y+b.height*.5);
 await p.mouse.down({button:'middle'});
 await p.mouse.move(b.x+b.width*.55+74,b.y+b.height*.5-26,{steps:10});
 await p.mouse.up({button:'middle'});
 await settle(p);
}
try{
 const ui=await readFile(join(root,'src/game-ui.ts'),'utf8');
 const markup=await readFile(join(root,'index.html'),'utf8');
 await writeFile(source,ui+'\n'+fixture);
 await writeFile(html,markup.replace('/src/game-ui.ts','/src/__trade-camera-fixture.ts'));
 server=spawn(process.execPath,[join(root,'node_modules/vite/bin/vite.js'),'--host','127.0.0.1','--port','4181','--strictPort'],{cwd:root,stdio:'ignore'});
 for(let i=0;i<120;i++){try{if((await fetch(origin)).ok)break;}catch{}await delay(200);}
 browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1600,height:900}});
 const errors=[];page.on('pageerror',error=>errors.push(String(error)));
 await page.goto(origin,{waitUntil:'networkidle'});
 await page.evaluate(()=>window.__tradeCameraFixture.load());
 await page.waitForFunction(()=>window.__hex3D?.inspect().mode==='3d');
 await settle(page);
 await orbit(page);
 await page.evaluate(()=>{document.body.style.minHeight='1900px';window.scrollTo(0,180);});
 await settle(page);
 const before=await inspect(page);
 assert.ok(before.camera.manualView);
 await delay(1500);
 const beforeBankClock=await clockSeconds(page);assert.ok(beforeBankClock<60);
 const oldHand=await page.evaluate(()=>window.__tradeCameraFixture.hand('Player 1'));
 await page.locator('#trade-actions [aria-label="Trade 4 lumber for 1 brick"]').click();
 await settle(page);
 let after=await inspect(page);
 unchanged(before,after,'Bank trade');
 const newHand=await page.evaluate(()=>window.__tradeCameraFixture.hand('Player 1'));
 assert.equal(newHand.lumber,oldHand.lumber-4);assert.equal(newHand.brick,oldHand.brick+1);
 assert.ok(await clockSeconds(page)>=59,'completed bank trade resets the clock');
 console.log('PASS bank trade preserves zoom, angle, fit, map and canvas',JSON.stringify({height:after.height,scroll:after.pageScroll}));
 await delay(1500);
 const beforeOfferClock=await clockSeconds(page);assert.ok(beforeOfferClock<60);
 const offerBefore=await inspect(page);
 await page.locator('#trade-actions .domestic-trade-card summary').click();
 await page.locator('#trade-actions .domestic-trade-card fieldset').nth(0).getByRole('button',{name:'Add one lumber'}).click();
 await page.locator('#trade-actions .domestic-trade-card fieldset').nth(1).getByRole('button',{name:'Add one grain'}).click();
 await page.getByRole('button',{name:'Make offer'}).click();
 await settle(page);
 const offerAfter=await inspect(page);
 unchanged(offerBefore,offerAfter,'Domestic offer');
 assert.ok(await page.evaluate(()=>window.__tradeCameraFixture.offer()));
 assert.ok(await clockSeconds(page)<=beforeOfferClock,'proposal and draft interactions do not reset the clock');
 await page.evaluate(()=>window.__tradeCameraFixture.view('Player 2'));
 await settle(page);
 await delay(1500);
 const beforeAcceptClock=await clockSeconds(page);assert.ok(beforeAcceptClock<60);
 const acceptBefore=await inspect(page);
 await page.getByRole('button',{name:'Accept trade'}).click();
 await settle(page);
 unchanged(acceptBefore,await inspect(page),'Domestic trade acceptance');
 assert.equal(await page.evaluate(()=>window.__tradeCameraFixture.offer()),null);
 assert.ok(await clockSeconds(page)>=59,'other-seat acceptance resets the active proposer clock');
 console.log('PASS domestic offer and acceptance preserve the 3D view');
 await page.evaluate(()=>window.__tradeCameraFixture.load('harbor-coop'));
 await settle(page);
 await orbit(page);
 await delay(1500);
 assert.ok(await clockSeconds(page)<60);
 const transferBefore=await inspect(page);
 const prevHand=await page.evaluate(()=>window.__tradeCameraFixture.hand('Player 1'));
 await page.locator('#harbor-panel [data-send-resource]').first().click();
 await settle(page);
 unchanged(transferBefore,await inspect(page),'Co-op station resource transfer');
 const remaining=await page.evaluate(()=>window.__tradeCameraFixture.hand('Player 1'));
 assert.equal(Object.values(prevHand).reduce((a,b)=>a+b,0)-Object.values(remaining).reduce((a,b)=>a+b,0),1);
 assert.ok(await clockSeconds(page)>=59,'completed Harbor gift resets the clock');
 console.log('PASS co-op station gift preserves the 3D view');
 assert.deepEqual(errors,[]);
 for(const mode of ['2d','3d'])for(const viewport of [{width:1600,height:900},{width:390,height:844}]){
  const testPage=await browser.newPage({viewport,reducedMotion:'reduce'}),errors=[];
  try{
   testPage.on('pageerror',error=>errors.push(String(error)));
   await testPage.goto(origin+(mode==='2d'?'&renderer=2d':''),{waitUntil:'networkidle'});
   await testPage.evaluate(()=>window.__tradeCameraFixture.loadBotRejection());
   if(mode==='3d'){
    await testPage.waitForFunction(()=>window.__hex3D?.inspect().mode==='3d');
    if(viewport.width<=1100)await testPage.locator('#board-adjust-view').check();
    await testPage.locator('#board').scrollIntoViewIfNeeded();await orbit(testPage);
    const box=await testPage.locator('#board canvas').boundingBox();await testPage.mouse.move(box.x+box.width/2,box.y+box.height/2);await testPage.mouse.wheel(0,-120);
    if(viewport.width<=1100)await testPage.locator('#board-adjust-view').uncheck();
   }
   await testPage.getByRole('button',{name:'Build road',exact:true}).click();
   await testPage.locator('#trade-actions').scrollIntoViewIfNeeded();
   await testPage.evaluate(()=>window.__tradeCameraFixture.queueBotRejection());
   await settle(testPage);
   const before=await testPage.evaluate(()=>{
    const board=document.querySelector('#board'),node=board.querySelector('canvas,svg.island-board');window.__tradeBoardNode=node;
    window.__tradeHexNode=board.querySelector('[data-hex-id]');window.__tradePortNode=board.querySelector('[data-port-edge]');
    const rect=board.getBoundingClientRect(),scene=window.__hex3D.inspect();
    return {rect:[rect.width,rect.height],pageScroll:window.scrollY,sideScroll:document.querySelector('.board-command-column').scrollTop,
     targets:board.querySelectorAll('[data-target-id]').length,scene,offer:window.__tradeCameraFixture.offer()};
   });
   assert.equal(before.offer,'bot-reject-fixture');
   if(mode==='2d')assert.ok(before.targets>0,'road targets are visible before bot response');
   else{assert.equal(before.scene.targetMode,'road');assert.equal(before.scene.manualView,true,'camera was manually adjusted');assert.ok(before.scene.zoom>1,'camera was zoomed');}
   await testPage.waitForFunction(()=>window.__tradeCameraFixture.logs().some(line=>line.includes('Bot rejected a trade.')),null,{timeout:10000});
   await settle(testPage);
   const after=await testPage.evaluate(()=>{
    const board=document.querySelector('#board'),rect=board.getBoundingClientRect();
    return {sameNode:window.__tradeBoardNode===board.querySelector('canvas,svg.island-board'),rect:[rect.width,rect.height],
     pageScroll:window.scrollY,sideScroll:document.querySelector('.board-command-column').scrollTop,
     targets:board.querySelectorAll('[data-target-id]').length,scene:window.__hex3D.inspect(),offer:window.__tradeCameraFixture.offer()};
   });
   assert.equal(after.offer,null,'the actual bot rejected the offer');assert.equal(after.sameNode,true,'board node survives rejection');
   assert.ok(dist(before.rect,after.rect)<1e-4,'board dimensions survive rejection');
   assert.ok(Math.abs(before.pageScroll-after.pageScroll)<1,'page scroll survives rejection');
   assert.ok(Math.abs(before.sideScroll-after.sideScroll)<1,'control scroll survives rejection');
   if(mode==='2d'){
    assert.equal(after.targets,before.targets,'road targets survive rejection');
    assert.equal(await testPage.evaluate(()=>window.__tradeHexNode===document.querySelector('#board [data-hex-id]')&&window.__tradePortNode===document.querySelector('#board [data-port-edge]')),true,'bot rejection preserves terrain and port nodes');
   }
   else{
    assert.equal(after.scene.targetMode,'road');assert.equal(after.scene.instanceId,before.scene.instanceId);assert.equal(after.scene.mapBuilds,before.scene.mapBuilds);
    for(const key of ['camera','target','quaternion','frustum','projection'])assert.ok(dist(before.scene[key],after.scene[key])<1e-5,'bot rejection preserves '+key);
    assert.equal(after.scene.zoom,before.scene.zoom);
   }
   assert.deepEqual(errors,[]);console.log('PASS '+mode+' '+viewport.width+' real bot rejection preserves board, targets, camera and scroll');
   // Ordinary target and piece updates, then a real robber move, must retain
   // the same map nodes while still changing the visible gameplay markers.
   await clickBoardTarget(testPage);
   if(mode==='2d'){
    assert.ok(await testPage.locator('#board [data-road-id]').count()>0,'selected road is built');
    assert.equal(await testPage.evaluate(()=>window.__tradeBoardNode===document.querySelector('#board svg.island-board')&&window.__tradeHexNode===document.querySelector('#board [data-hex-id]')&&window.__tradePortNode===document.querySelector('#board [data-port-edge]')),true,'building preserves SVG, terrain and port nodes');
   }
   await testPage.evaluate(()=>window.__tradeCameraFixture.prepareRobber());
   const oldRobber=(await testPage.evaluate(()=>window.__tradeCameraFixture.boardState())).robberHexId;
   await testPage.getByRole('button',{name:'Move robber',exact:true}).click();
   const moved=await clickBoardTarget(testPage);assert.notEqual(moved,oldRobber);
   assert.equal((await testPage.evaluate(()=>window.__tradeCameraFixture.boardState())).robberHexId,moved,'robber really moves');
   if(mode==='2d'){
    assert.equal(await testPage.locator('#board [data-robber="true"]').getAttribute('data-hex-id'),moved,'2D robber marker updates');
    assert.equal(await testPage.locator('#board [data-robber-marker="true"]').count(),1,'exactly one robber marker remains');
    assert.match(await testPage.locator('#board > ul.sr-only').first().innerText(),/robber/i,'accessible terrain description names the robber');
    assert.equal(await testPage.evaluate(()=>window.__tradeBoardNode===document.querySelector('#board svg.island-board')&&window.__tradeHexNode===document.querySelector('#board [data-hex-id]')&&window.__tradePortNode===document.querySelector('#board [data-port-edge]')),true,'robber move preserves SVG, terrain and port nodes');
   }else{
    const view=await testPage.evaluate(()=>window.__hex3D.inspect());assert.equal(view.robber,moved);assert.equal(view.instanceId,before.scene.instanceId);assert.equal(view.mapBuilds,before.scene.mapBuilds);
   }
   console.log('PASS '+mode+' '+viewport.width+' road and robber updates retain static board');
   if(mode==='2d'){
    await testPage.evaluate(()=>window.__tradeCameraFixture.loadLegacyPirate());
    const oldPirate=(await testPage.evaluate(()=>window.__tradeCameraFixture.boardState())).piratePortEdgeId;
    await testPage.evaluate(()=>{const b=document.querySelector('#board');window.__tradeBoardNode=b.querySelector('svg.island-board');window.__tradeHexNode=b.querySelector('[data-hex-id]');window.__tradePortNode=b.querySelector('[data-port-edge]');});
    await testPage.getByRole('button',{name:'Move pirate',exact:true}).click();const pirate=await clickBoardTarget(testPage);
    assert.notEqual(pirate,oldPirate);assert.equal((await testPage.evaluate(()=>window.__tradeCameraFixture.boardState())).piratePortEdgeId,pirate);
    assert.equal(await testPage.locator('#board [data-port-closed="true"]').getAttribute('data-port-edge'),pirate,'pirate closes its destination');
    assert.equal(await testPage.locator('#board [data-port-edge]').filter({has:testPage.locator('.pirate-boat')}).count(),1,'exactly one pirate boat remains');
    assert.match(await testPage.locator('#board > ul.sr-only').nth(1).innerText(),/pirate blockade/i,'accessible port list reports blockade');
    assert.equal(await testPage.evaluate(()=>window.__tradeBoardNode===document.querySelector('#board svg.island-board')&&window.__tradeHexNode===document.querySelector('#board [data-hex-id]')&&window.__tradePortNode===document.querySelector('#board [data-port-edge]')),true,'pirate move preserves static map and ports');
    console.log('PASS 2d '+viewport.width+' legacy pirate moves without rebuilding the map');
   }
   assert.deepEqual(errors,[]);
  }finally{await testPage.close();}
 }
}finally{
 await browser?.close();server?.kill('SIGTERM');
 await rm(source,{force:true});await rm(html,{force:true});
}
