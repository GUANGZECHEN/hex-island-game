// Disposable fixture checks visible animation phases without changing game rules.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile,writeFile,rm,mkdir} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {join} from 'node:path';
const root=process.env.GAME_SOURCE_ROOT||process.cwd(),source='src/__effects-qa.ts',html='__effects-qa.html',base='http://127.0.0.1:4197/hex-island-game/';
const fixture=`
import {createIslandBoard as effectGeometry} from './game/board/geometry.ts';
(window as any).__effectsFixture={
 async play(card:Development){
  clearDevelopmentQueue();remote=null;projection=null;localBotIds.clear();
  const s=createGame(24680,['Player 1','Player 2','Player 3'],()=>0,{rules:{catchUp:false,ships:false,richmanCards:true}});s.currentSeat=0;s.turn=10;s.phase='action';if(card==='upgrade')s.richmanDeckVersion=3;s.players[0].cards=[{type:card,boughtTurn:0}];
  const geometry=effectGeometry(s.board.layout,s.board.version);const hex=geometry.hexes[0];const vertex=hex.vertexIds[0];
  if(card==='earthquake'){for(const edge of hex.edgeIds.slice(0,2))s.roads[edge]='Player 2';}
  if(card==='upgrade'||card==='missile'){s.buildings[vertex]={playerId:card==='upgrade'?'Player 1':'Player 2',kind:card==='upgrade'?'settlement':'city'};s.players[0].hand.grain=1;s.players[0].hand.ore=1;}
  state=s;viewer='Player 1';activeLocalRoom=createLocalRoomSettings(24680,3,0,'classic',{catchUp:false,ships:false,richmanCards:true});el('game').hidden=false;el('pass').hidden=true;lastTurnCue='';enterGame(true);render();el('board').scrollIntoView({block:'center'});await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
  const hadTurnCue=!!document.querySelector('.turn-alert');
  const command:any={type:'play-card',playerId:'Player 1',card};if(card==='swap-terrain')command.hexIds=s.board.hexes.filter(h=>h.resource).slice(0,2).map(h=>h.hexId);if(card==='earthquake')command.hexId=hex.id;if(card==='upgrade'||card==='missile')command.vertexId=vertex;
  commit(applyEconomyCommand(s,command),'Played card');
  return {vertex,hex:hex.id,hexIds:command.hexIds,hadTurnCue,notice:document.querySelector('.activity-development .activity-alert-message')?.textContent,phase:(window as any).__hex3D.inspect().developmentPhase};
 },
 async queued(){
  clearDevelopmentQueue();remote=null;projection=null;localBotIds.clear();const s=createGame(24680,['Player 1','Player 2','Player 3'],()=>0,{rules:{catchUp:false,ships:false,richmanCards:true}});s.currentSeat=0;s.turn=10;s.phase='action';s.players[0].cards=[{type:'earthquake',boughtTurn:0},{type:'missile',boughtTurn:0}];const h=effectGeometry(s.board.layout,s.board.version).hexes[0],vertex=h.vertexIds[0];s.roads[h.edgeIds[0]]='Player 2';s.buildings[vertex]={playerId:'Player 2',kind:'city'};state=s;viewer='Player 1';activeLocalRoom=createLocalRoomSettings(24680,3,0,'classic',{catchUp:false,ships:false,richmanCards:true});el('game').hidden=false;el('pass').hidden=true;enterGame(true);render();el('board').scrollIntoView({block:'center'});await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
  const first=applyEconomyCommand(s,{type:'play-card',playerId:'Player 1',card:'earthquake',hexId:h.id});const between=structuredClone(first);between.playedDevelopment=false;const second=applyEconomyCommand(between,{type:'play-card',playerId:'Player 1',card:'missile',vertexId:vertex});commit(first,'First card');commit(second,'Second card');return {vertex,edge:h.edgeIds[0]};
 }, rerenderDuringEffect(){lastTurnCue='';render();}, cancel(){clearDevelopmentQueue();render();}
};`;
let server,browser;
const bounded=(promise,ms,label)=>{let timer;return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(`${label} timed out`)),ms);})]).finally(()=>clearTimeout(timer));};
async function captureEffect(page,renderer,path){
 await page.bringToFront();
 if(renderer==='2d'){
  const session=await bounded(page.context().newCDPSession(page),3000,'CDP session');
  try{const shot=await bounded(session.send('Page.captureScreenshot',{format:'png',fromSurface:false,captureBeyondViewport:false}),8000,'SVG screenshot');await writeFile(path,Buffer.from(shot.data,'base64'));}
  finally{void session.detach().catch(()=>{});}
 }else await bounded(page.screenshot({path,timeout:10000}),11000,'3D screenshot');
}
try{
 const ui=await readFile(join(root,'src/game-ui.ts'),'utf8'),index=await readFile(join(root,'index.html'),'utf8');await writeFile(join(root,source),ui+'\n'+fixture);await writeFile(join(root,html),index.replace('/src/game-ui.ts','/'+source));
 server=spawn(process.execPath,[join(root,'node_modules/vite/bin/vite.js'),'--host','127.0.0.1','--port','4197','--strictPort'],{cwd:root,stdio:'ignore'});
 let ready=false;for(let i=0;i<100;i++){try{if((await fetch(base+html)).ok){ready=true;break;}}catch{}await delay(100);}assert.ok(ready,'fixture server started');
 for(const renderer of ['2d','3d']){
  browser=await chromium.launch({headless:true,args:renderer==='2d'?['--disable-gpu']:['--use-gl=angle','--use-angle=swiftshader'],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
  const page=await browser.newPage({viewport:{width:1280,height:900},reducedMotion:'no-preference'});const errors=[];page.on('pageerror',e=>{errors.push(String(e));console.error(`Page error (${renderer}):`,e);});
  await page.goto(base+html+'?qa3d=1'+(renderer==='2d'?'&renderer=2d':''),{waitUntil:'networkidle'});
  for(const [card,phases] of [['swap-terrain',['flash-one','flash-gap','flash-two','flight']],['earthquake',['flash-one','flash-gap','flash-two','crack']],['upgrade',['flash-one','flash-gap','flash-two','transform']],['missile',['fall','explosion','smoke']]]){
   try{
   await page.evaluate(()=>{window.__effectTrace=[];window.__effectTracing=true;const traceId=window.__effectTraceId=(window.__effectTraceId??0)+1;const sample=(timestamp)=>{if(!window.__effectTracing||window.__effectTraceId!==traceId)return;const d=window.__hex3D?.inspect()?.developmentEffect,svg=document.querySelector('#board svg.island-board');window.__effectTrace.push({timestamp,d,notice:!!document.querySelector('#board .activity-alert'),exiting:!!document.querySelector('#board .activity-alert-out'),phase:svg?.dataset.developmentPhase,flight:[...document.querySelectorAll('#board [data-development-flight]')].map(x=>({transform:x.getAttribute('transform'),display:getComputedStyle(x).display})),fragments:[...document.querySelectorAll('#board [data-development-fragment]')].map(x=>({opacity:getComputedStyle(x).opacity,display:getComputedStyle(x).display,transform:x.getAttribute('transform')})),missile:document.querySelector('#board [data-development-missile]')?.getAttribute('transform'),replacement:document.querySelector('#board [data-development-replacement]')?getComputedStyle(document.querySelector('#board [data-development-replacement]')).display:null,smoke:document.querySelector('#board [data-development-smoke]')?getComputedStyle(document.querySelector('#board [data-development-smoke]')).opacity:null});requestAnimationFrame(sample);};requestAnimationFrame(sample);});
   await page.bringToFront();const ids=await page.evaluate(card=>window.__effectsFixture.play(card),card);
   assert.ok(ids.notice?.startsWith('Player 1 played '),card+' notice must appear immediately');
   assert.equal(ids.phase,null,'the animation must not start with the notice');
   if(card==='missile'||card==='upgrade'){
    const kind=renderer==='2d'?await page.locator(`#board [data-vertex-id="${ids.vertex}"]`).first().getAttribute('data-building-kind'):await page.evaluate(vertex=>window.__hex3D.inspect().buildings.find(([id])=>id===vertex)?.[1].kind,ids.vertex);
    assert.equal(kind,card==='missile'?'city':'settlement','notice keeps the pre-play building');
   }
   assert.equal(ids.hadTurnCue,true,'fresh turn cue is initially visible');assert.equal(await page.locator('#board .turn-alert').count(),0,'turn cue does not cover card effect');await page.evaluate(()=>window.__effectsFixture.rerenderDuringEffect());assert.equal(await page.locator('#board .turn-alert').count(),0,'rerender cannot recreate turn cue during card effect');
   if(renderer==='3d'){const actual=await page.evaluate(()=>window.__hex3D.inspect().mode);assert.notEqual(actual,'2d','3D renderer available');}
   const longPhase=({ 'swap-terrain':'flight',earthquake:'crack',upgrade:'transform',missile:'smoke' })[card];await page.waitForFunction(phase=>window.__hex3D.inspect().developmentPhase===phase,longPhase,{timeout:10000});await mkdir(join(root,'richman-evidence'),{recursive:true});const boardVisibility=await page.locator('#board').evaluate(el=>{const r=el.getBoundingClientRect();return {width:Math.min(r.right,innerWidth)-Math.max(r.left,0),height:Math.min(r.bottom,innerHeight)-Math.max(r.top,0)};});assert.ok(boardVisibility.width>100&&boardVisibility.height>100,`board outside viewport: ${JSON.stringify(boardVisibility)}`);await captureEffect(page,renderer,join(root,'richman-evidence',`effects-${renderer}-${longPhase}.png`));
   await page.waitForFunction(()=>window.__hex3D.inspect().developmentPhase==null,null,{timeout:4000});
   const trace=await page.evaluate(()=>{window.__effectTracing=false;return window.__effectTrace;});
   await writeFile(join(root,'richman-evidence',`effects-${renderer}-${card}-trace.json`),JSON.stringify({renderer,card,trace,errors}));
   const firstEffect=trace.findIndex(x=>x.phase||x.d?.phase);
   assert.ok(firstEffect>0&&trace.slice(0,firstEffect).some(x=>x.notice),'notice precedes animation');
   assert.ok(trace.slice(firstEffect).every(x=>!x.notice),'no alert overlaps or replays during the animation');
   const observed=trace.map(x=>renderer==='2d'?x.phase:x.d?.phase).filter(Boolean);
   const timing=[...new Set(observed)].map(phase=>{const samples=trace.filter(x=>(renderer==='2d'?x.phase:x.d?.phase)===phase);return `${phase}:${samples.length}@${Math.round(samples[0].timestamp-trace[0].timestamp)}-${Math.round(samples.at(-1).timestamp-trace[0].timestamp)}ms`;}).join(', ');
   for(const phase of phases)assert.ok(observed.includes(phase),`missing ${renderer} ${card} ${phase}; observed: ${timing || '(none)'}; samples: ${trace.length}`);
   if(renderer==='2d')assert.ok(trace.filter(x=>x.phase&&x.d?.phase).every(x=>x.phase===x.d.phase),'SVG phase matches controller inspection');
   if(renderer==='2d'){
    if(card==='swap-terrain'){const frames=trace.filter(x=>x.phase==='flight');assert.ok(new Set(frames.map(x=>x.flight[0]?.transform)).size>2,'terrain moves');}
    if(card==='earthquake'){const frames=trace.filter(x=>x.phase==='crack');assert.ok(new Set(frames.map(x=>x.fragments[0]?.opacity)).size>2,'road fades');}
    if(card==='missile'){const frames=trace.filter(x=>x.phase==='fall');assert.ok(new Set(frames.map(x=>x.missile)).size>2,'missile falls');assert.ok(trace.some(x=>x.phase==='smoke'&&Number(x.smoke)<.9&&x.replacement!=='none'),'smoke fades over settlement');}
   }else{
    if(card==='swap-terrain'){const f=trace.filter(x=>x.d?.phase==='flight');assert.ok(new Set(f.map(x=>JSON.stringify(x.d.terrain[0]?.position))).size>2,'terrain moves');const token=f.filter(x=>x.d.terrain[0]?.token).map(x=>x.d.terrain[0].token);if(token.length>1)assert.ok(token.every(p=>Math.hypot(p[0]-token[0][0],p[1]-token[0][1],p[2]-token[0][2])<1e-5),'number token stays fixed');}
    if(card==='earthquake'){const f=trace.filter(x=>x.d?.phase==='crack');assert.ok(f.some(x=>x.d.roads.every(r=>!r.visible)&&x.d.fragments.some(r=>r.visible)));assert.ok(new Set(f.map(x=>x.d.fragments[0]?.opacity)).size>2,'fragments fade');}
    if(card==='upgrade')assert.ok(trace.some(x=>x.d?.phase==='transform'&&!x.d.building?.visible&&x.d.replacement?.visible));
    if(card==='missile'){const f=trace.filter(x=>x.d?.phase==='fall');assert.ok(new Set(f.map(x=>x.d.projectile?.height)).size>2,'missile falls');assert.ok(trace.some(x=>x.d?.phase==='smoke'&&!x.d.building?.visible&&x.d.replacement?.visible));}
   }
   if(renderer==='2d'&&(card==='upgrade'||card==='missile'))assert.equal(await page.locator(`#board [data-vertex-id="${ids.vertex}"]`).first().getAttribute('data-building-kind'),card==='upgrade'?'city':'settlement');
   }catch(error){
    let diagnostic;
    try{diagnostic=await bounded(page.evaluate(()=>({trace:window.__effectTrace??[],inspect:window.__hex3D?.inspect()??null,hidden:document.hidden,visibility:document.visibilityState,now:performance.now(),svgPhase:document.querySelector('#board svg.island-board')?.dataset.developmentPhase??null})),3000,'Effect diagnostics');}catch(e){diagnostic={diagnosticError:String(e)};}
    const trace=diagnostic.trace??[],last=trace.at(-1),gaps=trace.slice(1).map((x,i)=>x.timestamp-trace[i].timestamp);const summary={renderer,card,error:String(error),errors,hidden:diagnostic.hidden,visibility:diagnostic.visibility,inspect:diagnostic.inspect,svgPhase:diagnostic.svgPhase,samples:trace.length,lastTimestamp:last?.timestamp,now:diagnostic.now,maxFrameGap:gaps.length?Math.max(...gaps):null};
    await mkdir(join(root,'richman-evidence'),{recursive:true});await writeFile(join(root,'richman-evidence',`effects-${renderer}-${card}-failure.json`),JSON.stringify({...summary,trace},null,2));console.error('Effect failure diagnostics:',JSON.stringify(summary));throw error;
   }
  }
  await page.bringToFront();const queued=await page.evaluate(()=>window.__effectsFixture.queued());await page.waitForFunction(()=>document.querySelector('.activity-development .motion-card-earthquake'));
  await page.waitForFunction(()=>window.__hex3D.inspect().developmentPhase==='crack',null,{timeout:10000});
  assert.equal(await page.locator('#board .activity-alert').count(),0,'next play waits for earthquake');
  await page.waitForFunction(()=>document.querySelector('.activity-development .motion-card-missile'),null,{timeout:10000});
  assert.equal(await page.evaluate(()=>window.__hex3D.inspect().developmentPhase),null,'missile notice follows completed earthquake');
  await page.waitForFunction(()=>window.__hex3D.inspect().developmentPhase==='fall',null,{timeout:10000});
  assert.equal(await page.locator('#board .activity-alert').count(),0,'missile notice has finished');if(renderer==='2d'){assert.equal(await page.locator(`#board [data-vertex-id="${queued.vertex}"]`).first().getAttribute('data-building-kind'),'city');assert.equal(await page.locator(`#board [data-road-id="${queued.edge}"]`).count(),0);}else{const scene=await page.evaluate(()=>window.__hex3D.inspect());assert.equal(scene.buildings.find(([id])=>id===queued.vertex)[1].kind,'city');assert.ok(!scene.roads.includes(queued.edge));}await page.waitForFunction(()=>window.__hex3D.inspect().developmentPhase==null,null,{timeout:4000});
  await page.evaluate(()=>window.__effectsFixture.play('missile'));
  await page.evaluate(()=>window.__effectsFixture.cancel());
  assert.equal(await page.locator('#board .activity-development').count(),0,'cancel removes the notice');
  await page.waitForTimeout(2300);
  assert.equal(await page.evaluate(()=>window.__hex3D.inspect().developmentPhase),null,'cancelled notice cannot start a late effect');
  await page.evaluate(()=>window.__effectsFixture.play('missile')); await page.waitForFunction(()=>window.__hex3D.inspect().developmentPhase==='fall');await page.evaluate(()=>window.__effectsFixture.cancel());await page.waitForFunction(()=>window.__hex3D.inspect().developmentPhase==null);assert.deepEqual(errors,[]);await page.close();await browser.close();browser=null;console.log(`${renderer}: development phases and cancellation passed`);
 }
 browser=await chromium.launch({headless:true,args:['--disable-gpu'],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 for(const config of [{name:'mobile',width:900,reducedMotion:'no-preference'},{name:'reduced',width:1280,reducedMotion:'reduce'}]){const page=await browser.newPage({viewport:{width:config.width,height:800},reducedMotion:config.reducedMotion});await page.goto(base+html+'?renderer=2d&qa3d=1',{waitUntil:'networkidle'});await page.bringToFront();await page.evaluate(()=>window.__effectsFixture.play('missile'));if(config.name==='mobile')assert.equal(await page.evaluate(()=>window.__hex3D.inspect().developmentPhase),null);else {
   await page.waitForFunction(()=>!document.querySelector('.activity-development')&&window.__hex3D.inspect().developmentPhase==='flash-one',null,{timeout:6000});
   await page.waitForFunction(()=>window.__hex3D.inspect().developmentPhase==null,null,{timeout:2000});
  }await page.close();}
} finally {await browser?.close();server?.kill('SIGTERM');await rm(join(root,source),{force:true});await rm(join(root,html),{force:true});}
