// Disposable browser fixture; real buttons and board hit targets exercise the UI.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile,writeFile,rm,mkdir} from 'node:fs/promises';
import {spawn,spawnSync} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {join} from 'node:path';
import {boardTargetIds,clickBoardTarget} from './qa-board-targets.mjs';
const root=process.env.GAME_SOURCE_ROOT||process.cwd(),source='src/__richman-qa.ts',html='__richman-qa.html';
const fixtureUrl='http://127.0.0.1:4196/hex-island-game/'+html;
const url=fixtureUrl+'?renderer=2d&qa3d=1';
const fixture=`
import { createIslandBoard as fixtureGeometry } from './game/board/geometry.ts';
import {projectState as fixtureProject,projectSpectatorState as fixtureSpectator} from './game/network/authority.ts';
import {applyEconomyCommand as fixtureEconomy} from './game/rules/economy.ts';
(window as any).__richmanFixture={
 load(card:Development,fused=false){
  clearBotTimer();clearSupplement();boardRenderer?.clearRoll();clearDevelopmentQueue();remote=null;projection=null;networkRevision=0;localBotIds.clear();
  localUndoState=null;pendingLocalUndo=null;targetMode=null;specialTarget=null;localPaused=false;localActionDeadlines.clear();
  const s=createGame(24680,['Player 1','Player 2','Player 3'],()=>0,{rules:{catchUp:false,ships:false,richmanCards:true}});
  if(card==='hibernate')s.richmanDeckVersion=1;
  else if(['upgrade','equalize-rich','equalize-poor','controlled-roll'].includes(card))s.richmanDeckVersion=3;
  s.currentSeat=0;s.turn=10;s.phase=card==='controlled-roll'?'roll':'action';s.playedDevelopment=false;s.players[0].cards=[{type:card,boughtTurn:0}];
  if(fused)s.players[0].cards.push({type:'gem',boughtTurn:0});
  if(card==='upgrade'||card==='missile'){const vertex=fixtureGeometry(s.board.layout,s.board.version).hexes[0].vertexIds[0];s.buildings[vertex]={playerId:card==='upgrade'?'Player 1':'Player 2',kind:card==='upgrade'?'settlement':'city'};s.players[0].hand.grain=2;s.players[0].hand.ore=2;}
  if(card==='earthquake'){const h=fixtureGeometry(s.board.layout,s.board.version).hexes[0];s.roads[h.edgeIds[0]]='Player 1';s.players[0].roads--;}
  state=s;viewer='Player 1';activeLocalRoom=createLocalRoomSettings(24680,3,0,'classic',{catchUp:false,ships:false,richmanCards:true});
  log=[];publicActivity='';lastTurnCue='10:0';pendingActivityAlert='';pendingRollPresentation=null;
  el('pass').hidden=true;el('game').hidden=false;syncLocalActionClock();enterGame(true);render();
 },
 stagedRestart(){
  clearDevelopmentQueue();remote=null;projection=null;const old=createGame(24680,['Player 1','Player 2','Player 3','Player 4','Player 5','Player 6'],()=>0,{boardLayout:'expanded-5-6',rules:{catchUp:false,ships:false,richmanCards:true}});old.currentSeat=0;old.turn=10;old.phase='action';old.players[0].cards=[{type:'missile',boughtTurn:0}];const h=fixtureGeometry(old.board.layout,old.board.version).hexes[0],vertex=h.vertexIds[0],edge=h.edgeIds[0];old.buildings[vertex]={playerId:'Player 6',kind:'city'};old.roads[edge]='Player 6';state=old;viewer='Player 1';render();
  const after=fixtureEconomy(old,{type:'play-card',playerId:'Player 1',card:'missile',vertexId:vertex});queueDevelopment(old,after);state=after;render();
  state=createGame(13579,['Player 1','Player 2'],()=>0);clearDevelopmentQueue();
  const oldRoad=document.querySelector('[data-road-id="'+edge+'"] title')?.textContent,oldBuilding=document.querySelector('[data-vertex-id="'+vertex+'"] title')?.textContent;render();return {oldRoad,oldBuilding,players:state.players.length};
 },
 reconnect(spectator:boolean,live=false){
  clearDevelopmentQueue();remote=null;projection=null;networkRevision=0;state=null;publicActivity='';const before=createGame(12345,['Player 1','Player 2','Player 3'],()=>0,{rules:{catchUp:false,ships:false,richmanCards:true}});before.phase='action';before.turn=10;before.currentSeat=0;before.players[0].cards=[{type:'missile',boughtTurn:0}];const vertex=fixtureGeometry(before.board.layout,before.board.version).hexes[0].vertexIds[0];before.buildings[vertex]={playerId:'Player 2',kind:'city'};
  const after=fixtureEconomy(before,{type:'play-card',playerId:'Player 1',card:'missile',vertexId:vertex});const game=spectator?'reconnect-spectator':'reconnect-guest';const project=(s:GameState,revision:number)=>spectator?fixtureSpectator(s,revision,game):fixtureProject(s,'Player 2',revision,game);const id=spectator?'':'Player 2';
  (window as any).__richmanDeliver(project(before,0),id,{baseline:true});(window as any).__richmanDeliver(project(after,1),id,{baseline:!live});(window as any).__richmanDeliver(project(after,1),id,{baseline:false});
  return {kind:state!.buildings[vertex].kind,activity:publicActivity,phase:(window as any).__hex3D.inspect().developmentPhase,alert:!!document.querySelector('.activity-alert')};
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
 let ui=await readFile(join(root,'src/game-ui.ts'),'utf8');const index=await readFile(join(root,'index.html'),'utf8');
 const entry='const network=initializeNetwork(';assert.ok(ui.includes(entry));ui=ui.replace(entry,`const network=((callbacks:Parameters<typeof initializeNetwork>[0])=>{(window as any).__richmanDeliver=callbacks.snapshot;return initializeNetwork(callbacks);})(`);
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
 const bank=page.locator('#development-bank');assert.equal(await bank.locator('.development-bank-tile').count(),8);
 assert.equal(await page.locator('#cards [data-card-type="gem"] .development-count').textContent(),'1');
 assert.equal(await page.locator('#cards .development-new').count(),0);
 assert.equal(await bank.locator('[data-development="upgrade"],[data-development="controlled-roll"],[data-development^="equalize-"]').count(),0);
 for(const card of ['gem','equalize-rich','equalize-poor','swap-terrain','earthquake','controlled-roll','upgrade','missile']){
  await page.evaluate(card=>window.__richmanFixture.load(card),card);
  await page.waitForFunction(card=>{const image=document.querySelector('#cards .development-art[data-development-icon="'+card+'"] img');return image&&image.complete&&image.naturalWidth>0;},card,{timeout:15000});
 }
 await capture('new-card-art');
 for(const card of ['knight','invention','earthquake','upgrade','missile','swap-terrain']){
  await page.evaluate(card=>window.__richmanFixture.load(card,true),card);
  await page.locator('#actions button[data-fused="true"]').click();
  if(card!=='invention')await clickBoardTarget(page);
  if(card==='swap-terrain')await clickBoardTarget(page);
  const after=(await page.evaluate(()=>window.__richmanFixture.read())).state;
  assert.deepEqual(after.playedCards,['gem',card]);assert.equal(after.lastDevelopmentEffect.fused,true);
  if(card==='knight')assert.equal(after.players[0].knights,1);
  if(card==='invention')assert.equal(after.players[0].hand.lumber,5);
  if(card==='missile')assert.equal(Object.keys(after.buildings).length,0);
  if(card==='swap-terrain')assert.equal(after.lastDevelopmentEffect.swapMode,'numbers');
 }

 for(const card of ['upgrade','missile']){await page.evaluate(card=>window.__richmanFixture.load(card),card);const before=(await page.evaluate(()=>window.__richmanFixture.read())).state;const vertex=Object.keys(before.buildings)[0];await page.getByRole('button',{name:card==='upgrade'?'Play Upgrade':'Play Missile',exact:true}).click();await clickBoardTarget(page,vertex);const after=(await page.evaluate(()=>window.__richmanFixture.read())).state;assert.equal(after.buildings[vertex].kind,card==='upgrade'?'city':'settlement');assert.equal(after.lastDevelopmentEffect.card,card);}

 await page.evaluate(()=>window.__richmanFixture.load('swap-terrain'));
 const before=await page.evaluate(()=>window.__richmanFixture.read());
 const first=before.state.board.hexes.find(h=>h.resource),second=before.state.board.hexes.find(h=>h.resource&&h.resource!==first.resource);
 assert.equal(await page.locator(`#board svg.island-board [data-hex-id="${first.hexId}"]`).getAttribute('data-resource'),first.resource);
 await page.getByRole('button',{name:'Play Swap Terrain',exact:true}).click();let targets=await boardTargetIds(page);assert.ok(targets.includes(first.hexId)&&targets.includes(second.hexId));
 await clickBoardTarget(page,first.hexId);targets=await boardTargetIds(page);assert.ok(!targets.includes(first.hexId));await clickBoardTarget(page,second.hexId);
 const swapped=await page.evaluate(()=>window.__richmanFixture.read());assert.equal(swapped.state.board.hexes.find(h=>h.hexId===first.hexId).resource,second.resource);
 await page.waitForFunction(([id,resource])=>document.querySelector(`#board svg.island-board [data-hex-id="${id}"]`)?.getAttribute("data-resource")===resource,[first.hexId,second.resource],{timeout:10000});assert.deepEqual(swapped.camera,before.camera);await capture('terrain-swap-2d');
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
 const restart=await page.evaluate(()=>window.__richmanFixture.stagedRestart());assert.match(restart.oldRoad,/Player 6 road/);assert.match(restart.oldBuilding,/Player 6 settlement/);assert.equal(restart.players,2);
 for(const spectator of [false,true]){const result=await page.evaluate(spectator=>window.__richmanFixture.reconnect(spectator),spectator);assert.equal(result.kind,'settlement');assert.equal(result.phase,null);assert.equal(result.alert,false);assert.doesNotMatch(result.activity,/played Missile/);}
 await page.setViewportSize({width:1280,height:900});
 for(const spectator of [false,true]){
  const delivered=await page.evaluate(spectator=>window.__richmanFixture.reconnect(spectator,true),spectator);
  assert.equal(delivered.kind,'settlement','a remote play is already committed');
  assert.equal(delivered.alert,true);
  assert.equal(delivered.phase,null);
  assert.equal(await page.locator('#board .motion-card-missile').count(),1,'duplicate snapshot does not duplicate the card');
  await page.waitForFunction(()=>window.__hex3D.inspect().developmentPhase==='fall',null,{timeout:8000});
  assert.equal(await page.locator('#board .activity-alert').count(),0,'guest or spectator sees the missile unobstructed');
  await page.waitForFunction(()=>window.__hex3D.inspect().developmentPhase==null,null,{timeout:8000});
 }
 await page.close();browser3d=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader'],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});page=await browser3d.newPage({viewport:{width:1280,height:900},reducedMotion:'no-preference'});page.on('pageerror',error=>errors.push(String(error)));await page.goto(fixtureUrl+'?qa3d=1',{waitUntil:'networkidle'});await page.evaluate(()=>window.__richmanFixture.load('swap-terrain'));
 await page.waitForFunction(()=>window.__hex3D?.inspect().mode==='3d',null,{timeout:15000});
 const visualBefore=await page.evaluate(()=>window.__hex3D.inspect()),dataBefore=(await page.evaluate(()=>window.__richmanFixture.read())).state;
 const a=dataBefore.board.hexes.find(h=>h.resource),b=dataBefore.board.hexes.find(h=>h.resource&&h.resource!==a.resource);
 await page.evaluate(art=>{window.__qaTerrainBefore=Object.fromEntries(art.map(t=>[t.id,t.terrain]));},visualBefore.terrainArt);
 await page.getByRole('button',{name:'Play Swap Terrain',exact:true}).click();await clickBoardTarget(page,a.hexId);await clickBoardTarget(page,b.hexId);
 await page.waitForFunction(([first,second])=>{const art=window.__hex3D?.inspect().terrainArt;return art&&art.find(t=>t.id===first)?.terrain!==window.__qaTerrainBefore[first]&&art.find(t=>t.id===second)?.terrain!==window.__qaTerrainBefore[second];},[a.hexId,b.hexId],{timeout:10000});
 const visualAfter=await page.evaluate(()=>window.__hex3D.inspect());assert.equal(visualAfter.instanceId,visualBefore.instanceId);assert.equal(visualAfter.mapBuilds,visualBefore.mapBuilds);
 assert.deepEqual(visualAfter.camera,visualBefore.camera);assert.deepEqual(visualAfter.target,visualBefore.target);assert.equal(visualAfter.zoom,visualBefore.zoom);
 const artBefore=Object.fromEntries(visualBefore.terrainArt.map(t=>[t.id,t.terrain])),artAfter=Object.fromEntries(visualAfter.terrainArt.map(t=>[t.id,t.terrain]));
 assert.deepEqual(Object.keys(artBefore).filter(id=>artBefore[id]!==artAfter[id]).sort(),[a.hexId,b.hexId].sort());await capture('terrain-swap-3d');
 assert.deepEqual(errors,[]);console.log('PASS local setup/restart, 90s clock, stock, targeting, terrain, earthquake, controlled roll, hibernate and mobile layout');
}catch(error){report.error=String(error?.stack||error);console.error(report.error);process.exitCode=1;if(page)try{await capture('failure');}catch{}}
finally{await writeFile(join(evidence,'report.json'),JSON.stringify(report,null,2)).catch(()=>{});await browser3d?.close();await browser2d?.close();server?.kill('SIGTERM');await rm(join(root,source),{force:true});await rm(join(root,html),{force:true});}

if(!process.exitCode){const result=spawnSync(process.execPath,[join(root,'scripts/qa-development-effects.mjs')],{cwd:root,stdio:'inherit',env:process.env});if(result.error)throw result.error;if(result.status!==0)process.exitCode=result.status??1;}
