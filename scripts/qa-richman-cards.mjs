// Disposable browser fixture; real buttons and board hit targets exercise the UI.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile,writeFile,rm,mkdir} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {join} from 'node:path';
import {boardTargetIds,clickBoardTarget} from './qa-board-targets.mjs';
const root=process.env.GAME_SOURCE_ROOT||process.cwd(),source='src/__richman-qa.ts',html='__richman-qa.html';
const fixtureUrl='http://127.0.0.1:4196/hex-island-game/'+html;
const url=fixtureUrl+'?renderer=2d&qa3d=1';
const fixture=`
import { createIslandBoard as fixtureGeometry } from './game/board/geometry.ts';
(window as any).__richmanFixture={
 load(card:Development){
  clearBotTimer();clearSupplement();boardRenderer?.clearRoll();remote=null;projection=null;networkRevision=0;localBotIds.clear();
  localUndoState=null;pendingLocalUndo=null;targetMode=null;specialTarget=null;localPaused=false;localActionDeadlines.clear();
  const s=createGame(24680,['Player 1','Player 2','Player 3'],()=>0,{rules:{catchUp:false,ships:false,richmanCards:true}});
  s.currentSeat=0;s.turn=10;s.phase=card==='controlled-roll'?'roll':'action';s.playedDevelopment=false;s.players[0].cards=[{type:card,boughtTurn:0}];
  if(card==='earthquake'){const h=fixtureGeometry(s.board.layout,s.board.version).hexes[0];s.roads[h.edgeIds[0]]='Player 1';s.players[0].roads--;}
  state=s;viewer='Player 1';activeLocalRoom=createLocalRoomSettings(24680,3,0,'classic',{catchUp:false,ships:false,richmanCards:true});
  log=[];publicActivity='';lastTurnCue='10:0';pendingActivityAlert='';pendingRollPresentation=null;
  el('pass').hidden=true;el('game').hidden=false;syncLocalActionClock();enterGame(true);render();
 },
 sleeping(){
  localBotIds.add('Player 3');const s=state!;s.phase='roll';s.sleepMarks={'Player 1':'Player 2'};s.currentSeat=0;s.playedDevelopment=false;
  let total=0;for(let seed=1;seed<1000;seed++){s.randomState=seed;const result=applyTurnCommand(s,{type:'roll',playerId:'Player 1'});total=result.dice![0]+result.dice![1];if(total!==7&&s.board.hexes.some(h=>h.token===total&&h.hexId!==s.board.robberHexId))break;}
  const h=s.board.hexes.find(h=>h.token===total&&h.hexId!==s.board.robberHexId)!;const vertex=fixtureGeometry(s.board.layout,s.board.version).hexes.find(x=>x.id===h.hexId)!.vertexIds[0];s.buildings[vertex]={playerId:'Player 1',kind:'settlement'};render();
 },
 read(){return {state:structuredClone(state),camera:boardRenderer?.cameraView()??null,remaining:[...localActionDeadlines.values()][0]-Date.now()};},
};`;
const evidence=join(root,'richman-evidence'),report={checks:[],captures:[],error:null};
let server,browser2d,browser3d,page;
const bounded=(promise,ms,label)=>Promise.race([promise,delay(ms).then(()=>{throw new Error(label+' timed out');})]);
async function capture(name){
 await page.bringToFront();
 await bounded(page.evaluate(async()=>{await document.fonts.ready;await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);}),3000,'Fonts and paint for '+name);
 const diagnostics=await bounded(page.evaluate(()=>{const board=document.querySelector('#board')?.getBoundingClientRect();return {hidden:document.hidden,visibility:document.visibilityState,viewport:[innerWidth,innerHeight],scroll:[scrollX,scrollY],board:board?{x:board.x,y:board.y,width:board.width,height:board.height}:null,fonts:document.fonts.status,mode:window.__hex3D?.inspect().mode,phase:window.__hex3D?.inspect().rollEffect?.phase??null};}),3000,'Diagnostics for '+name);
 report.captures.push({name,...diagnostics});console.log('Capture',name,JSON.stringify(diagnostics));
 if(name==='sleeping-roll-dice')assert.equal(diagnostics.phase,'dice');
 if(name==='sleeping-roll-gains')assert.equal(diagnostics.phase,'gains');
 if(diagnostics.mode==='2d'){
  const session=await bounded(page.context().newCDPSession(page),3000,'CDP session for '+name);
  try{const shot=await bounded(session.send('Page.captureScreenshot',{format:'png',fromSurface:false,captureBeyondViewport:false}),8000,'Screenshot '+name);await writeFile(join(evidence,name+'.png'),Buffer.from(shot.data,'base64'));}
  finally{void session.detach().catch(()=>{});}
 }else await page.screenshot({path:join(evidence,name+'.png'),timeout:10000});
 report.checks.push(name);console.log('Captured',name);
}
try{
 await mkdir(evidence,{recursive:true});
 const ui=await readFile(join(root,'src/game-ui.ts'),'utf8'),index=await readFile(join(root,'index.html'),'utf8');
 await writeFile(join(root,source),ui+'\n'+fixture);await writeFile(join(root,html),index.replace('/src/game-ui.ts','/'+source));
 server=spawn(process.execPath,[join(root,'node_modules/vite/bin/vite.js'),'--host','127.0.0.1','--port','4196','--strictPort'],{cwd:root,stdio:'ignore'});
 let ready=false;for(let i=0;i<100;i++){try{if((await fetch(url)).ok){ready=true;break;}}catch{}await delay(100);}assert.ok(ready,'fixture server started');
 browser2d=await chromium.launch({headless:true,args:['--disable-gpu'],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});page=await browser2d.newPage({viewport:{width:1280,height:900},reducedMotion:'no-preference'});const errors=[];
 page.on('pageerror',error=>errors.push(String(error)));await page.goto(url,{waitUntil:'networkidle'});
 await page.locator('#local-room-create').click();assert.equal(await page.locator('#local-rule-richman').isChecked(),false);await page.locator('#local-rule-richman').check();await page.locator('#start').click();await page.locator('#reveal').click();
 assert.equal((await page.evaluate(()=>window.__richmanFixture.read())).state.rules.richmanCards,true);
 assert.match(await page.locator('#turn-action-clock-seconds').innerText(),/^01:([12]\d|30)$/);
 await page.locator('#local-restart').click();assert.equal(await page.locator('#local-map-draft-richman').isChecked(),true);await page.locator('#local-map-cancel').click();
 await capture('setup-desktop');
 const bank=page.locator('#development-bank');assert.equal(await bank.locator('.development-bank-tile').count(),11);
 for(const card of ['equalize-rich','equalize-poor','swap-terrain','earthquake','hibernate','controlled-roll']){
  await page.evaluate(card=>window.__richmanFixture.load(card),card);
  await page.waitForFunction(card=>{const image=document.querySelector('#cards .development-art[data-development-icon="'+card+'"] img');return image&&image.complete&&image.naturalWidth>0;},card,{timeout:15000});
 }
 await capture('new-card-art');
 await page.evaluate(()=>window.__richmanFixture.load('swap-terrain'));
 const before=await page.evaluate(()=>window.__richmanFixture.read());
 const first=before.state.board.hexes.find(h=>h.resource),second=before.state.board.hexes.find(h=>h.resource&&h.resource!==first.resource);
 assert.equal(await page.locator(`#board svg.island-board [data-hex-id="${first.hexId}"]`).getAttribute('data-resource'),first.resource);
 await page.getByRole('button',{name:'Play Swap Terrain',exact:true}).click();let targets=await boardTargetIds(page);assert.ok(targets.includes(first.hexId)&&targets.includes(second.hexId));
 await clickBoardTarget(page,first.hexId);targets=await boardTargetIds(page);assert.ok(!targets.includes(first.hexId));await clickBoardTarget(page,second.hexId);
 const swapped=await page.evaluate(()=>window.__richmanFixture.read());assert.equal(swapped.state.board.hexes.find(h=>h.hexId===first.hexId).resource,second.resource);
 assert.equal(await page.locator(`#board svg.island-board [data-hex-id="${first.hexId}"]`).getAttribute('data-resource'),second.resource);assert.deepEqual(swapped.camera,before.camera);await capture('terrain-swap-2d');
 await page.evaluate(()=>window.__richmanFixture.load('earthquake'));const quake=await page.evaluate(()=>window.__richmanFixture.read());
 await page.getByRole('button',{name:'Play Earthquake',exact:true}).click();await clickBoardTarget(page,quake.state.board.hexes[0].hexId);assert.equal(Object.keys((await page.evaluate(()=>window.__richmanFixture.read())).state.roads).length,0);
 await page.evaluate(()=>window.__richmanFixture.load('controlled-roll'));await page.getByLabel('Choose dice total').selectOption('9');await page.getByRole('button',{name:'Play Controlled Roll',exact:true}).click();assert.equal((await page.evaluate(()=>window.__richmanFixture.read())).state.pendingControlledRoll,9);
 await page.getByRole('button',{name:'Roll dice',exact:true}).click();const rolled=(await page.evaluate(()=>window.__richmanFixture.read())).state;assert.equal(rolled.dice[0]+rolled.dice[1],9);assert.equal(rolled.pendingControlledRoll,undefined);
 await page.evaluate(()=>window.__richmanFixture.load('hibernate'));await page.getByLabel('Choose player to hibernate').selectOption('Player 2');await page.getByRole('button',{name:'Play Hibernate',exact:true}).click();assert.equal((await page.evaluate(()=>window.__richmanFixture.read())).state.sleepMarks['Player 2'],'Player 1');
 const hibernateNotice='Player 1 使用了冬眠卡：Player 2 将在下一回合冬眠。';
 await page.locator('.activity-alert.activity-development').waitFor({state:'visible'});
 assert.equal(await page.locator('.activity-alert-message').innerText(),hibernateNotice,'Hibernate central notice');
 assert.equal(await page.locator('#public-action').innerText(),hibernateNotice,'Hibernate public activity');
 assert.equal(await page.locator('.motion-card-hibernate').count(),1,'Hibernate card art');
 const ledger=page.locator('#board-ledger');
 if(await ledger.getAttribute('open')===null)await ledger.locator(':scope > summary').click();
 const firstLog=page.locator('#log li').first();await firstLog.waitFor({state:'visible'});
 assert.equal(await firstLog.innerText(),hibernateNotice,'Hibernate log entry');
 await page.evaluate(()=>{window.__richmanFixture.load('hibernate');window.__richmanFixture.sleeping();});assert.match(await page.locator('#turn-hint').innerText(),/hibernat/i);
 const prior=(await page.evaluate(()=>window.__richmanFixture.read())).state;await page.locator('#board').evaluate(node=>node.scrollIntoView({block:'center',inline:'nearest'}));await page.getByRole('button',{name:'Roll dice',exact:true}).evaluate(node=>node.click());
 await page.waitForFunction(()=>window.__hex3D?.inspect().rollEffect?.phase==='dice',null,{timeout:8000});await capture('sleeping-roll-dice');
 await page.waitForFunction(()=>window.__hex3D?.inspect().rollEffect?.phase==='gains'&&document.querySelector('#board .board-roll-gain'),null,{timeout:8000});await capture('sleeping-roll-gains');
 const sleeping=(await page.evaluate(()=>window.__richmanFixture.read())).state;assert.equal(sleeping.currentSeat,1);assert.equal(sleeping.turn,prior.turn+1);assert.ok(sleeping.lastRollPayout.gains['Player 1']>0);assert.equal(sleeping.sleepMarks['Player 1'],undefined);
 await page.setViewportSize({width:375,height:812});await delay(200);assert.ok(await bank.evaluate(node=>node.scrollWidth<=node.clientWidth+1));assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
 await capture('mobile');
 await page.close();browser3d=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader'],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});page=await browser3d.newPage({viewport:{width:1280,height:900},reducedMotion:'no-preference'});page.on('pageerror',error=>errors.push(String(error)));await page.goto(fixtureUrl+'?qa3d=1',{waitUntil:'networkidle'});await page.evaluate(()=>window.__richmanFixture.load('swap-terrain'));
 await page.waitForFunction(()=>window.__hex3D?.inspect().mode==='3d',null,{timeout:15000});
 const visualBefore=await page.evaluate(()=>window.__hex3D.inspect()),dataBefore=(await page.evaluate(()=>window.__richmanFixture.read())).state;
 const a=dataBefore.board.hexes.find(h=>h.resource),b=dataBefore.board.hexes.find(h=>h.resource&&h.resource!==a.resource);
 await page.getByRole('button',{name:'Play Swap Terrain',exact:true}).click();await clickBoardTarget(page,a.hexId);await clickBoardTarget(page,b.hexId);
 const visualAfter=await page.evaluate(()=>window.__hex3D.inspect());assert.equal(visualAfter.instanceId,visualBefore.instanceId);assert.equal(visualAfter.mapBuilds,visualBefore.mapBuilds);
 assert.deepEqual(visualAfter.camera,visualBefore.camera);assert.deepEqual(visualAfter.target,visualBefore.target);assert.equal(visualAfter.zoom,visualBefore.zoom);
 const artBefore=Object.fromEntries(visualBefore.terrainArt.map(t=>[t.id,t.terrain])),artAfter=Object.fromEntries(visualAfter.terrainArt.map(t=>[t.id,t.terrain]));
 assert.deepEqual(Object.keys(artBefore).filter(id=>artBefore[id]!==artAfter[id]).sort(),[a.hexId,b.hexId].sort());await capture('terrain-swap-3d');
 assert.deepEqual(errors,[]);console.log('PASS local setup/restart, 90s clock, stock, targeting, terrain, earthquake, controlled roll, hibernate and mobile layout');
}catch(error){report.error=String(error?.stack||error);console.error(report.error);process.exitCode=1;if(page)try{await capture('failure');}catch{}}
finally{await writeFile(join(evidence,'report.json'),JSON.stringify(report,null,2)).catch(()=>{});await browser3d?.close();await browser2d?.close();server?.kill('SIGTERM');await rm(join(root,source),{force:true});await rm(join(root,html),{force:true});}
