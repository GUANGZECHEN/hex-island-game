import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {readFile,writeFile,mkdir,rm} from 'node:fs/promises';
import {setTimeout as delay} from 'node:timers/promises';
import {clickBoardTarget} from './qa-board-targets.mjs';
const evidence=process.env.HARBOR_EVIDENCE||'harbor-evidence';await mkdir(evidence,{recursive:true});
const report={scope:process.env.HARBOR_ALLOW_2D==='1'?'Fallback accepted for local functional checks':'3D required',checks:[],errors:[]};const check=(name)=>{report.checks.push({name,pass:true});console.log('PASS',name);};
const html='__harbor-fixture.html',source='src/__harbor-fixture.ts';
const fixture=`
(window as any).__harborFixture={load(outcome:'playing'|'win'|'lose'|'station'|'road-support'|'own-shipping'|'seven'|'development'='playing'){
 clearBotTimer();remote=null;projection=null;networkRevision=0;localBotIds=new Set();localUndoState=null;localUndoPlayerId='';localUndoDeadlines=null;pendingLocalUndo=null;targetMode=null;lastWinnerAlert='';
 localPaused=false;localPauseAt=0;localActionDeadlines.clear();pendingClockCommand=null;
 let s=createGame(24680,['Player 1','Player 2'],undefined,{mode:'harbor-coop'});
 for(let n=0;n<8;n++){const c=chooseBotCommand(s,s.players[s.currentSeat].id)!;s=applyBotCommand(s,c);}
 s.currentSeat=0;s.phase='action';s.turn=1;
 for(const r of RESOURCES){s.bank[r]+=s.players[0].hand[r]-4;s.players[0].hand[r]=4;}
 const port=s.board.ports[0];
 // Reach a real port via a connected route; fixture setup never ships in the production bundle.
 const route=fixtureRoute(s,'Player 1',port.vertexIds);for(const edge of route.path)if(!s.roads[edge]){s.roads[edge]='Player 1';s.players[0].roads--;}
 s.harbor!.orders[0].portId=port.edgeId;
 if(outcome==='win')s.harbor!.completed=9;
 if(outcome==='lose'){s.harbor!.missed=2;s.harbor!.orders.forEach(o=>o.dueRound=1);s.turn=2;}
 if(outcome==='station'){
  const geometry=createIslandBoard();const vertex=geometry.vertices.find(v=>geometry.edges.filter(e=>e.vertexIds.includes(v.id)).length===3)!;
  const edges=geometry.edges.filter(e=>e.vertexIds.includes(vertex.id));s.roads[edges[0].id]='Player 1';s.roads[edges[1].id]='Player 2';
  s.buildings[edges[0].vertexIds.find(v=>v!==vertex.id)!]={playerId:'Player 1',kind:'settlement'};
  s.buildings[edges[1].vertexIds.find(v=>v!==vertex.id)!]={playerId:'Player 2',kind:'city'};
 }
 if(outcome==='own-shipping'){
  const geometry=createIslandBoard();
  const start=geometry.vertices.find(v=>!port.vertexIds.includes(v.id)&&!geometry.edges.some(e=>e.vertexIds.includes(v.id)&&e.vertexIds.some(x=>port.vertexIds.includes(x))))!;
  s.buildings={[start.id]:{playerId:'Player 1',kind:'settlement'}};s.roads={};
  const path=fixtureRoute(s,'Player 1',port.vertexIds).path;
  for(const id of path)s.roads[id]='Player 1';s.roads[path[1]]='Player 2';
  const mine=geometry.edges.find(e=>e.id===path[0])!,theirs=geometry.edges.find(e=>e.id===path[1])!;
  const junction=mine.vertexIds.find(v=>theirs.vertexIds.includes(v))!;
  s.harbor!.stations={[junction]:{vertexId:junction,builtBy:'Player 1',lastSentTurns:{}}};
 }
 if(outcome==='development')s.players[0].cards=[{type:'knight',boughtTurn:0},{type:'road-building',boughtTurn:0}];
 if(outcome==='seven'){
  s.phase='roll';s.dice=null;s.discards={};s.victims=[];s.resumePhase=null;
  const hands=[{lumber:9,brick:0,wool:0,grain:1,ore:0},{lumber:0,brick:0,wool:8,grain:0,ore:1}];
  for(let seat=0;seat<2;seat++)for(const r of RESOURCES){s.bank[r]+=s.players[seat].hand[r]-hands[seat][r];s.players[seat].hand[r]=hands[seat][r];}
  for(let seed=0;seed<100;seed++){const first=fixtureDraw(seed,6),second=fixtureDraw(first.state,6);if(first.index+second.index===5){s.randomState=seed;break;}}
 }
 if(outcome==='road-support'){
  const geometry=createIslandBoard();const vertex=geometry.vertices.find(v=>geometry.edges.filter(e=>e.vertexIds.includes(v.id)).length===3)!;
  const edges=geometry.edges.filter(e=>e.vertexIds.includes(vertex.id)),mine=edges[0],theirs=edges[1],allowed=edges[2];
  const ownEnd=mine.vertexIds.find(v=>v!==vertex.id)!,otherEnd=theirs.vertexIds.find(v=>v!==vertex.id)!;
  const forbidden=geometry.edges.find(e=>e.id!==theirs.id&&e.vertexIds.includes(otherEnd))!;
  s.roads={[mine.id]:'Player 1',[theirs.id]:'Player 2'};
  s.buildings={[ownEnd]:{playerId:'Player 1',kind:'settlement'},[otherEnd]:{playerId:'Player 2',kind:'city'}};
  (window as any).__harborRoadFixture={allowed:allowed.id,forbidden:forbidden.id};
 }
 state=s;viewer='Player 1';activeLocalRoom=createLocalRoomSettings(24680,2,0,'harbor-coop');syncLocalActionClock();lastTurnCue='';pendingActivityAlert='';pendingRollPresentation=null;
 el('pass').hidden=true;el('game').hidden=false;enterGame();render();
},snapshot(){return structuredClone(state);},redraw(){render();},completeOwnRoute(){
 const port=state!.board.ports.find(p=>p.edgeId===state!.harbor!.orders[0].portId)!;
 const route=fixtureRoute(state!,'Player 1',port.vertexIds);
 if(!Number.isFinite(route.missing))throw Error('Expected an available own-road detour');
 for(const id of route.path)if(!state!.roads[id])state!.roads[id]='Player 1';render();
}};
`;
let server,browser,browser2d,page;
const base=new URL(process.env.QA_URL||'http://127.0.0.1:4180/hex-island-game/');base.searchParams.set('qa3d','1');base.searchParams.set('qaPlayers','2');
const ready=async p=>{await p.waitForFunction(allow=>window.__hex3D?.inspect().mode==='3d'||(allow&&document.querySelector('#board')?.dataset.renderer==='2d'),process.env.HARBOR_ALLOW_2D==='1');};
const reveal=async p=>{if(await p.locator('#pass').isVisible())await p.locator('#reveal').click();};
async function applyLocalRestart(page){
 await page.locator('#local-restart').click();
 await page.locator('#local-map-dialog').waitFor({state:'visible'});
 await page.locator('#local-map-apply').click();
}
async function clickConfirming(page,selector){
 let seen=false;
 const handler=dialog=>{seen=true;void dialog.accept();};
 page.on('dialog',handler);
 try{await page.locator(selector).click();}
 finally{page.off('dialog',handler);}
 if(!seen)throw new Error(`Expected confirmation dialog for ${selector}.`);
}
async function restartRoomRound(host,players){
 await clickConfirming(host,'#game-restart');
 await Promise.all(players.map(page=>page.waitForFunction(()=>document.body.classList.contains('room-configuring')&&document.querySelector('#room-map-lobby')?.getClientRects().length>0,null,{timeout:15000})));
 for(const page of players)await page.locator('#room-ready').click();
 await host.waitForFunction(()=>!document.querySelector('#room-start')?.disabled,null,{timeout:15000});
 await host.locator('#room-start').click();
}
const watch=p=>{p.on('pageerror',e=>report.errors.push(String(e)));return p;};
async function setupPair(p){
 if(await p.locator('#actions [data-action=city]').isEnabled()){
  await p.getByRole('button',{name:'Upgrade house to city',exact:true}).click();await clickBoardTarget(p);return;
 }
 await p.getByRole('button',{name:'Build settlement',exact:true}).click();await clickBoardTarget(p);
 for(let n=0;n<2;n++){await p.getByRole('button',{name:'Build road',exact:true}).click();await clickBoardTarget(p);}
}
async function setupHumanBot(p){
 for(let n=0;n<2;n++){
  await p.waitForFunction(()=>document.querySelector('#game-status')?.textContent.includes("Player 1's turn; phase: setup-city"),null,{timeout:30000});
  assert.equal(await p.locator('#pass').isVisible(),false);
  assert.equal(await p.getByRole('button',{name:'Build settlement',exact:true}).isDisabled(),true);
  await p.getByRole('button',{name:'Upgrade house to city',exact:true}).click();await clickBoardTarget(p);
 }
 await p.waitForFunction(()=>window.__hex3D.inspect().mode==='3d'?window.__hex3D.inspect().buildings.length===4:document.querySelectorAll('#board [data-building-kind]').length===4,null,{timeout:30000});
 const buildings=await p.evaluate(()=>window.__hex3D.inspect().mode==='3d'?window.__hex3D.inspect().buildings.map(([,b])=>b):Array.from(document.querySelectorAll('#board [data-building-kind]')).map(n=>({kind:n.getAttribute('data-building-kind'),playerId:n.querySelector('title')?.textContent.startsWith('Bot ')?'Bot':'Player 1'})));
 assert.equal(buildings.filter(b=>b.playerId==='Player 1'&&b.kind==='city').length,2);
 assert.equal(buildings.filter(b=>b.playerId==='Bot'&&b.kind==='settlement').length,2);
 assert.equal(await p.locator('#pass').isVisible(),false);
}
async function local(p,bot=false){await p.goto(base.href,{waitUntil:'networkidle'});await p.locator('#local-room-create').click();await p.locator('#local-game-mode').selectOption('harbor-coop');if(bot)await p.locator('#local-bot-count').selectOption('1');await p.locator('#start').click();await reveal(p);await ready(p);}
try{
 if(!process.env.QA_URL){
  const ui=await readFile('src/game-ui.ts','utf8');await writeFile(source,"import {shippingRoute as fixtureRoute} from './game/rules/harbor';\nimport {drawIndex as fixtureDraw} from './game/rules/state';\n"+ui+fixture);
  await writeFile(html,(await readFile('index.html','utf8')).replace('/src/game-ui.ts','/src/__harbor-fixture.ts'));
  server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4180','--strictPort'],{stdio:'pipe'});
  for(let i=0;i<80;i++){try{if((await fetch(base)).ok)break;}catch{}await delay(150);}
 }
 browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});page=watch(await browser.newPage({viewport:{width:1280,height:900}}));
 await local(page);assert.equal(await page.locator('.harbor-order').count(),1);assert.match(await page.locator('.harbor-order').textContent(),/7 rounds left/);assert.equal(await page.locator('#seats').inputValue(),'2');assert.ok(await page.locator('#seats').isDisabled());
 for(let n=0;n<4;n++){await reveal(page);await setupPair(page);}await reveal(page);await ready(page);
 assert.equal(await page.locator('.harbor-order').count(),1);assert.match(await page.locator('.harbor-progress').textContent(),/Ships 0\/10/);
 assert.equal(await page.locator('#targets select').count(),0);check('Hot-seat co-op selects two players and asymmetric setup preserves the first order and its seven-round deadline');
 for(const [width,height] of [[1280,900],[375,812]]){await page.setViewportSize({width,height});await delay(150);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);await page.locator('#harbor-panel').scrollIntoViewIfNeeded();await page.screenshot({path:`${evidence}/harbor-${width}.png`,fullPage:true});}check('Co-op orders fit desktop and mobile without horizontal overflow');
 await applyLocalRestart(page);await reveal(page);assert.match(await page.locator('#turn-banner').textContent(),/Harbor Co-op/);assert.equal(await page.locator('.harbor-order').count(),1);check('Same-room local restart retains cooperative mode and starts the first scheduled order');
 await page.setViewportSize({width:1280,height:900});await local(page,true);
 await setupHumanBot(page);check('Human places two cities and teammate Bot places two settlements without hot-seat prompts');
 await applyLocalRestart(page);
 await setupHumanBot(page);check('Restart retains human city and Bot settlement roles');
 if(!process.env.QA_URL){
  const fixtureURL=new URL('__harbor-fixture.html?qa3d=1',base);await page.goto(fixtureURL.href,{waitUntil:'networkidle'});await page.evaluate(()=>window.__harborFixture.load());await ready(page);
  const id=await page.locator('.harbor-order').first().getAttribute('data-order-id');const card=page.locator(`.harbor-order[data-order-id="${id}"]`);
  let count=0;while(await card.count()&&await card.locator('button').count()){assert.ok(count++<6);await card.locator('button').first().click();}
  assert.equal(await page.locator('#harbor-panel').getAttribute('data-completed'),'1');await page.locator('#harbor-panel').scrollIntoViewIfNeeded();await page.screenshot({path:`${evidence}/harbor-load.png`,fullPage:true});check('Real Load buttons submit partial cargo and complete a ship through the cooperative reducer');
  await page.evaluate(()=>window.__harborFixture.load('win'));const winId=await page.locator('.harbor-order').first().getAttribute('data-order-id');
  for(let n=0;n<5&&await page.locator('#harbor-panel').getAttribute('data-outcome')==='playing';n++){await page.locator(`.harbor-order[data-order-id="${winId}"] button`).first().click();}
  assert.equal(await page.locator('#harbor-panel').getAttribute('data-outcome'),'won');assert.equal(await page.getByRole('button',{name:'End turn',exact:true}).count(),0);check('Tenth ship produces a real joint victory and disables action controls');
  await page.evaluate(()=>window.__harborFixture.load('lose'));await page.getByRole('button',{name:'End turn',exact:true}).click();assert.equal(await page.locator('#harbor-panel').getAttribute('data-outcome'),'lost');check('Third missed order produces a real team loss, with restart still available');
 }
 if(!process.env.QA_URL){
  const fixtureURL=new URL('__harbor-fixture.html?qa3d=1',base);
  const primaryPage=page;
  for(const renderer of (process.env.HARBOR_ALLOW_2D==='1'?['2d']:['3d','2d'])){
   if(renderer==='2d'){
    browser2d=await chromium.launch({headless:true,args:['--disable-gpu']});
    page=watch(await browser2d.newPage({viewport:{width:1280,height:900}}));
   }
   const u=new URL(fixtureURL);if(renderer==='2d')u.searchParams.set('renderer','2d');
   await page.goto(u.href,{waitUntil:'networkidle'});if(renderer==='2d')await page.bringToFront();await page.evaluate(()=>window.__harborFixture.load('station'));
   if(renderer==='3d')await ready(page);
   const before=renderer==='3d'?await page.evaluate(()=>window.__hex3D.inspect()):null;
   const beforeStation=await page.evaluate(()=>window.__harborFixture.snapshot());
   assert.equal(beforeStation.harbor.version,3);
   const stationButton=page.getByRole('button',{name:'Build trade station',exact:true});
   assert.equal(await stationButton.getAttribute('aria-description'),'Cost: 1 wool, 1 grain, 1 ore');
   await stationButton.click();
   assert.equal(await page.locator('#targets select').count(),0);
   const id=await clickBoardTarget(page);assert.equal(await page.locator('.harbor-station').count(),1);
   const afterStation=await page.evaluate(()=>window.__harborFixture.snapshot());
   for(const resource of ['lumber','brick','wool','grain','ore']){
    const cost=['wool','grain','ore'].includes(resource)?1:0;
    assert.equal(afterStation.players[0].hand[resource],beforeStation.players[0].hand[resource]-cost);
    assert.equal(afterStation.bank[resource],beforeStation.bank[resource]+cost);
   }
   if(renderer==='3d'){
    const after=await page.evaluate(()=>window.__hex3D.inspect());assert.ok(after.stations.includes(id));assert.equal(after.instanceId,before.instanceId);assert.equal(after.mapBuilds,before.mapBuilds);assert.deepEqual(after.camera,before.camera);
   }else assert.equal(await page.locator('#board [data-station-id]').count(),1);
   await page.getByRole('button',{name:'Undo last action',exact:true}).click();assert.equal(await page.locator('.harbor-station').count(),0);
   await page.getByRole('button',{name:'Build trade station',exact:true}).click();await clickBoardTarget(page,id);
   assert.equal(await page.getByText('Offer to another player',{exact:true}).count(),0);
   const station=page.locator('.harbor-station');await station.locator('[data-send-resource]').first().click();
   assert.equal(await station.locator('button').count(),0);assert.match(await station.textContent(),/Sent this turn/);
   assert.equal(await page.getByRole('button',{name:'Undo last action',exact:true}).count(),0);
   await page.getByRole('button',{name:'End turn',exact:true}).click();await reveal(page);
   assert.match(await page.locator('#game-status').textContent(),/Player 2's turn/);
   // Quota from Player 1 does not consume Player 2's slot; raw state and legal use are also covered by authority tests.
   assert.match(await page.locator('.harbor-station').textContent(),/1 resource card per player turn/);
   check(renderer+': direct station build, Undo and one-card send quota; no offer bypass or camera rebuild');
   if(renderer==='3d'){await page.locator('#harbor-panel').scrollIntoViewIfNeeded();await page.screenshot({path:`${evidence}/trade-station.png`,fullPage:true});}
   await page.evaluate(()=>window.__harborFixture.load('road-support'));
   await page.getByRole('button',{name:'Build road',exact:true}).click();
   const roadTest=await page.evaluate(()=>window.__harborRoadFixture);
   const legal=renderer==='3d'?(await page.evaluate(()=>window.__hex3D.inspect())).targets:await page.locator('#board [data-legal-target="road"]').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('data-target-id')));
   assert.ok(legal.includes(roadTest.allowed));assert.ok(!legal.includes(roadTest.forbidden));
   await clickBoardTarget(page,roadTest.allowed);
   assert.equal(await page.locator('#game-error').textContent(),'');
   check(renderer+': owned road extends at a team junction; partner-city continuation is not highlighted or placeable');
   await page.evaluate(()=>window.__harborFixture.load('own-shipping'));
   assert.equal(await page.locator('.harbor-order [data-load-resource]').count(),0);
   assert.equal(await page.locator('.harbor-station').count(),1);
   assert.match(await page.locator('.harbor-order').first().textContent(),/Own roads needed:/);
   await page.evaluate(()=>window.__harborFixture.completeOwnRoute());
   assert.match(await page.locator('.harbor-order').first().textContent(),/Connected by your own roads/);
   await page.locator('.harbor-order [data-load-resource]').first().click();
   assert.equal(await page.locator('#game-error').textContent(),'');
   assert.equal(Object.values((await page.evaluate(()=>window.__harborFixture.snapshot())).harbor.orders[0].loaded).reduce((a,b)=>a+b,0),1);
   check(renderer+': a trade station never unlocks a mixed-road Load; an owned detour enables a real Load button');
   await page.evaluate(()=>window.__harborFixture.load('development'));
   assert.equal(await page.getByRole('button',{name:/Buy development card/i}).count(),0);
   assert.equal(await page.locator('.development-action-button, .development-actions-inline').count(),0);
   assert.equal(await page.locator('#cards').isVisible(),false);
   assert.equal(await page.locator('.player-dev-count, .player-knight-count').count(),0);
   check(renderer+': v3 exposes no development card purchase, play or hand controls');
   await page.evaluate(()=>window.__harborFixture.load('seven'));
   if(renderer==='2d')await page.evaluate(async()=>{await document.fonts.ready;await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);});
   const beforeSeven=await page.evaluate(()=>window.__harborFixture.snapshot());
   if(renderer==='2d')await page.evaluate(()=>{
    const board=document.querySelector('#board'),trace=[];
    window.__harborOverlayTrace=trace;
    const snap=label=>{
     const overlay=board.querySelector('.board-roll-overlay'),effect=window.__hex3D?.inspect()?.rollEffect??null;
     trace.push({label,at:performance.now(),connected:!!overlay,
      gains:board.querySelectorAll('.board-roll-gain-resource').length,effect,
      hidden:document.hidden,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches});
    };
    const relevant=node=>node instanceof Element&&(node.matches('.board-roll-overlay,.board-roll-gain,.board-roll-gain-resource')||!!node.querySelector('.board-roll-gain,.board-roll-gain-resource'));
    const observer=new MutationObserver(records=>{
     for(const record of records)for(const [kind,nodes] of [['added',record.addedNodes],['removed',record.removedNodes]])for(const node of nodes)if(relevant(node)){
      trace.push({label:kind,at:performance.now(),className:node.getAttribute('class'),resources:node.querySelectorAll('.board-roll-gain-resource').length});
     }
     snap('mutation');
    });
    observer.observe(board,{childList:true,subtree:true});
    document.addEventListener('click',event=>{
     if(!event.target.closest('#actions [data-action="dice"]'))return;
     snap('roll-click');for(const ms of [0,400,850,1400,2600,3500,5000])setTimeout(()=>snap('after-'+ms),ms);
    },{capture:true,once:true});
    snap('armed');
   });
   await page.getByRole('button',{name:'Roll dice',exact:true}).click();
   const seven=await page.evaluate(()=>window.__harborFixture.snapshot());
   assert.equal(seven.dice[0]+seven.dice[1],7);assert.equal(seven.phase,'action');
   assert.deepEqual(seven.discards,{});assert.deepEqual(seven.victims,[]);
   assert.equal(seven.board.robberHexId,beforeSeven.board.robberHexId);
   for(let i=0;i<2;i++){
    const gains=seven.harbor.sevenReward.gains[seven.players[i].id];
    assert.equal(Object.values(gains).reduce((a,b)=>a+b,0),2);
    assert.equal(Object.values(gains).filter(n=>n===1).length,2);
    for(const resource of ['lumber','brick','wool','grain','ore'])assert.equal(seven.players[i].hand[resource]-beforeSeven.players[i].hand[resource],gains[resource]);
   }
   assert.equal(await page.getByRole('button',{name:'Move robber',exact:true}).count(),0);
   const expectedLabels=Object.values(seven.harbor.sevenReward.gains).flatMap(hand=>Object.entries(hand).filter(([,n])=>n===1).map(([resource])=>resource+': 1')).sort();
   let labels;
   if(renderer==='3d'){
    await page.waitForFunction(()=>window.__hex3D.inspect().rollEffect?.gainLabels.length===2,null,{timeout:7000});
    const effect=await page.evaluate(()=>window.__hex3D.inspect().rollEffect);
    assert.equal(effect.dice[0]+effect.dice[1],7);
    labels=effect.gainLabels.flatMap(label=>label.gains.map(g=>g.resource+': '+g.count)).sort();
    for(const player of seven.players){
     const shown=effect.gainLabels.filter(label=>label.playerId===player.id).flatMap(label=>label.gains.map(g=>g.resource+': '+g.count)).sort();
     const expected=Object.entries(seven.harbor.sevenReward.gains[player.id]).filter(([,n])=>n).map(([r,n])=>r+': '+n).sort();
     assert.deepEqual(shown,expected);
    }
   }else{
    await page.evaluate(()=>window.__harborOverlayTrace.push({label:'wait-start',at:performance.now(),gains:document.querySelectorAll('.board-roll-gain-resource').length}));
    try{await page.waitForFunction(()=>document.querySelectorAll('.board-roll-gain-resource').length===4,null,{timeout:7000});}
    finally{await page.evaluate(()=>window.__harborOverlayTrace.push({label:'wait-end',at:performance.now(),gains:document.querySelectorAll('.board-roll-gain-resource').length,effect:window.__hex3D?.inspect()?.rollEffect??null}));}
    report.overlayDiagnostics=await page.evaluate(()=>window.__harborOverlayTrace);
    console.log('2D roll overlay trace summary:',JSON.stringify(report.overlayDiagnostics.filter(item=>['roll-click','wait-start','wait-end'].includes(item.label)).map(({label,at,gains})=>({label,at,gains}))));
    labels=await page.locator('.board-roll-gain-resource').evaluateAll(ns=>ns.map(n=>n.getAttribute('data-resource')+': '+n.textContent.trim().slice(1))).then(ns=>ns.sort());
    for(const player of seven.players){
     const home=Object.entries(beforeSeven.buildings).find(([,building])=>building.playerId===player.id)[0];
     const shown=await page.locator(`[data-roll-building="${home}"] .board-roll-gain-resource`).evaluateAll(ns=>ns.map(n=>n.getAttribute('data-resource')+': '+n.textContent.trim().slice(1)).sort());
     const expected=Object.entries(seven.harbor.sevenReward.gains[player.id]).filter(([,n])=>n).map(([r,n])=>r+': '+n).sort();
     assert.deepEqual(shown,expected);
    }
   }
   assert.deepEqual(labels,expectedLabels);
   assert.equal(await page.locator('.activity-production-summary').count(),0,'seven displays reward above each home');
   await page.evaluate(()=>{window.__harborFixture.redraw();window.__harborFixture.redraw();});
   assert.deepEqual((await page.evaluate(()=>window.__harborFixture.snapshot())).players,seven.players);
   await page.screenshot({path:`${evidence}/seven-${renderer}.png`,fullPage:true});
   check(renderer+': real Roll 7 keeps large hands, awards two distinct resources each with exact icons, leaves robber unchanged and redraw grants nothing');


  }
  if(browser2d){await page.close();await browser2d.close();browser2d=null;page=primaryPage;}
 }
 if(process.env.QA_SIGNALING_URL){
  const hc=await browser.newContext(),gc=await browser.newContext(),sc=await browser.newContext();const host=watch(await hc.newPage()),guest=watch(await gc.newPage()),spectator=watch(await sc.newPage());
  for(const p of [host,guest,spectator])await p.setViewportSize({width:1280,height:900});
  await host.goto(base.href);await host.locator('#room-create').click();await host.locator('#room-map-lobby').waitFor({state:'visible'});await host.locator('#room-game-mode').selectOption('harbor-coop');
  await host.waitForFunction(()=>document.querySelector('#room-invite')?.value.includes('#join='));const invite=await host.locator('#room-invite').inputValue();
  await guest.goto(invite);await guest.waitForFunction(()=>!document.querySelector('#room-ready')?.disabled);await guest.waitForFunction(()=>document.querySelector('#room-game-mode')?.value==='harbor-coop');assert.ok(await guest.locator('#room-game-mode').isDisabled());
  await host.locator('#room-ready').click();await guest.locator('#room-ready').click();await host.locator('#room-start').click();await ready(host);await ready(guest);
  await spectator.goto(invite);await ready(spectator);assert.equal(await spectator.locator('#private-hand-card').isVisible(),false);assert.equal(await spectator.locator('#harbor-panel button').count(),0);
  for(let n=0;n<4;n++){
   await host.waitForFunction(()=>document.querySelector('#game-status')?.textContent.includes('phase: setup-'));
   const actor=await host.locator('.learn-action-grid button:enabled').count()?host:guest;await setupPair(actor);
   const expected=n+1;await Promise.all([host,guest,spectator].map(p=>p.waitForFunction(expected=>window.__hex3D.inspect().buildings.length===expected,expected)));
  }
  const orders=await host.locator('.harbor-order').evaluateAll(ns=>ns.map(n=>[n.dataset.orderId,n.dataset.portId]));assert.deepEqual(await guest.locator('.harbor-order').evaluateAll(ns=>ns.map(n=>[n.dataset.orderId,n.dataset.portId])),orders);assert.equal(orders.length,1);check('Live host, guest and spectator share the same cooperative orders; private hands stay private');
  await host.locator('#turn-clock-pause').click();
  await guest.waitForFunction(()=>document.querySelector('#turn-hint')?.textContent.includes('Paused'));
  await spectator.waitForFunction(()=>document.querySelector('#turn-hint')?.textContent.includes('Paused'));
  await guest.evaluate(()=>window.__hexQaDropRoomConnection());
  const autoRejoined=await guest.waitForFunction(()=>!document.body.classList.contains('network-resyncing')&&(window.__hexQaReconnectCount?.()||0)>0,null,{timeout:10000}).then(()=>true).catch(()=>false);
  if(!autoRejoined){
   // A full-page rejoin uses the persisted seat credential. Leave the invite URL
   // first so the returning player sees the explicit Rejoin previous room control.
   // The main multiplayer E2E separately asserts automatic reconnect.
   await guest.goto(base.href,{waitUntil:'domcontentloaded'});
   await guest.getByRole('button',{name:'Rejoin previous room'}).click();
  }
  await guest.waitForFunction(()=>document.querySelector('#network-status')?.textContent?.includes('Connected as Player 2')&&!document.body.classList.contains('network-resyncing'),null,{timeout:30000});
  await guest.waitForFunction(()=>document.querySelectorAll('.harbor-order').length===1,null,{timeout:15000});
  assert.deepEqual(await guest.locator('.harbor-order').evaluateAll(ns=>ns.map(n=>[n.dataset.orderId,n.dataset.portId])),orders);
  check(autoRejoined?'Real guest automatic reconnect retains harbor orders':'Real guest credential rejoin retains harbor orders');
  await spectator.close();await guest.close();await host.close();const rh=watch(await hc.newPage()),rg=watch(await gc.newPage());
  await rh.goto(base.href);await rh.locator('#room-reconnect').click();await rh.locator('#room-recovery-panel').waitFor({state:'visible',timeout:20000});
  await rg.goto(base.href);await rg.locator('#room-reconnect').click();await rh.getByRole('button',{name:/Resume latest/}).waitFor({state:'visible',timeout:25000});await rh.waitForFunction(()=>Array.from(document.querySelectorAll('#room-recovery-options button')).some(b=>!b.disabled));await rh.getByRole('button',{name:/Resume latest/}).click();await ready(rh);await ready(rg);
  await rg.waitForFunction(expected=>{
   const actual=Array.from(document.querySelectorAll('.harbor-order')).map(n=>[n.dataset.orderId,n.dataset.portId]);
   return JSON.stringify(actual)===JSON.stringify(expected);
  },orders,{timeout:15000});
  assert.deepEqual(await rg.locator('.harbor-order').evaluateAll(ns=>ns.map(n=>[n.dataset.orderId,n.dataset.portId])),orders);
  assert.equal(await rh.locator('#turn-clock-pause').getAttribute('aria-pressed'),'true','saved paused state survives recovery');
  await rg.waitForFunction(()=>document.querySelector('#turn-hint')?.textContent.includes('Paused'));
  check('Host full-page shutdown and saved-game resume preserves cooperative mode, exact orders and pause');
 await restartRoomRound(rh,[rh,rg]);await rg.waitForFunction(()=>document.querySelector('#game-status')?.textContent.includes('Revision 0'));assert.match(await rg.locator('#turn-banner').textContent(),/Harbor Co-op/);assert.equal(await rg.locator('.harbor-order').count(),1);
  assert.equal(await rh.locator('#turn-clock-pause').getAttribute('aria-pressed'),'false','new game clears saved pause');
  const [minutes,seconds]=(await rh.locator('#turn-action-clock-seconds').textContent()).split(':').map(Number);
  const restartedSeconds=minutes*60+seconds;
  assert.match(await rh.locator('#game-status').textContent(),/phase: setup-(settlement|city)/);
  assert.ok(restartedSeconds>=85&&restartedSeconds<=90,'new game starts a fresh 90-second setup-building clock');
  check('Live same-room restart begins a new unpaused cooperative match with a fresh clock');
  await hc.close();await gc.close();await sc.close();
 }
 assert.deepEqual(report.errors,[]);
}catch(e){report.error=String(e.stack||e);console.error(report.error);process.exitCode=1;try{report.overlayDiagnostics=await page?.evaluate(()=>window.__harborOverlayTrace??null);if(report.overlayDiagnostics)console.error('2D roll overlay trace:',JSON.stringify(report.overlayDiagnostics));}catch{}try{await page?.screenshot({path:`${evidence}/failure.png`,fullPage:true});}catch{}}
finally{await writeFile(`${evidence}/report.json`,JSON.stringify(report,null,2));await browser2d?.close();await browser?.close();server?.kill('SIGTERM');if(!process.env.QA_URL){await rm(html,{force:true});await rm(source,{force:true});}}
