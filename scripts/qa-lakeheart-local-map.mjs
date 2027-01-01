// Disposable fixture; exercises the real local UI, renderer, timers and restart.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile,writeFile,rm,mkdir} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {join} from 'node:path';
const root=process.env.GAME_SOURCE_ROOT||process.cwd();
const source='src/__lakeheart-qa.ts', html='__lakeheart-qa.html', evidence='lakeheart-evidence';
const origin='http://127.0.0.1:4192/hex-island-game/'+html+'?qa3d=1';
const fixture=`
(window as any).__mapFixture={
 read(){return {state:structuredClone(state),settings:structuredClone(activeLocalRoom),paused:localPaused,
  remaining:Object.fromEntries([...localActionDeadlines].map(([id,deadline])=>[id,deadline-(localPaused?localPauseAt:Date.now())])),
  camera:boardRenderer?.cameraView()??null,undo:structuredClone(localUndoState)};},
 finish(){state!.phase='finished';render();},
};`;
let server,browser;
try{
 await mkdir(evidence,{recursive:true});
 await writeFile(join(root,source),(await readFile(join(root,'src/game-ui.ts'),'utf8'))+'\n'+fixture);
 await writeFile(join(root,html),(await readFile(join(root,'index.html'),'utf8')).replace('/src/game-ui.ts','/'+source));
 server=spawn(process.execPath,[join(root,'node_modules/vite/bin/vite.js'),'--host','127.0.0.1','--port','4192','--strictPort'],{cwd:root,stdio:'ignore'});
 let ready=false;for(let i=0;i<100;i++){try{if((await fetch(origin)).ok){ready=true;break;}}catch{}await delay(150);}assert.ok(ready,'fixture server starts');
 for(const mode of ['2d','3d']){
  browser=await chromium.launch({headless:true,args:mode==='3d'?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:['--disable-gpu']});
  const page=await browser.newPage({viewport:{width:1280,height:900},reducedMotion:'reduce'}),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(origin+(mode==='2d'?'&renderer=2d':''),{waitUntil:'networkidle'});
  await page.locator('#local-room-create').click();await page.locator('#local-bot-count').selectOption('2');
  if(mode==='3d')await page.locator('#local-rule-ships').check();await page.locator('#start').click();
  if(mode==='3d'){
   await page.waitForFunction(()=>window.__hex3D?.inspect().mode==='3d'&&window.__hex3D.inspect().frames>0);
   const r=await page.locator('#board canvas').boundingBox();await page.mouse.move(r.x+r.width/2,r.y+r.height/2);await page.mouse.wheel(0,-120);
  }
  await page.locator('#local-change-map').click();
  const before=await page.evaluate(()=>window.__mapFixture.read());
  assert.equal(before.paused,true,'open dialog freezes game');
  if(mode==='3d')assert.ok(before.camera.zoom>1,'camera was manually zoomed before the draft');
  await page.locator('#local-map-draft-board').selectOption('lakeheart');
  assert.equal(await page.locator('#local-map-draft-preview [data-hex-id]').count(),25,'preview has 25 land hexes');
  assert.equal(await page.locator('#local-map-draft-preview [data-port-edge]').count(),16,'preview has 16 ports');
  await page.locator('#local-map-draft-seed').fill('12345');await delay(1100);
  const during=await page.evaluate(()=>window.__mapFixture.read());
  assert.deepEqual(during.state,before.state,'draft never mutates current game');assert.deepEqual(during.undo,before.undo);
  assert.deepEqual(during.camera,before.camera,'draft preserves camera');assert.deepEqual(during.remaining,before.remaining,'clock is frozen');
  await page.locator('#local-map-cancel').click();
  await page.waitForFunction(()=>!window.__mapFixture.read().paused);
  const cancelled=await page.evaluate(()=>window.__mapFixture.read());
  assert.deepEqual(cancelled.state,before.state,'cancel preserves game');assert.deepEqual(cancelled.camera,before.camera);
  assert.equal(cancelled.paused,false,'cancel restores running state');
  for(const id of Object.keys(before.remaining))assert.ok(Math.abs(cancelled.remaining[id]-before.remaining[id])<700,'cancel resumes the saved time rather than resetting the clock');
  // Native close events are queued. Exercise cancel/reopen/cancel in one task,
  // before either close event can run, then check again after they are delivered.
  const raced=await page.evaluate(()=>{
   document.querySelector('#local-change-map').click();document.querySelector('#local-map-cancel').click();
   document.querySelector('#local-change-map').click();document.querySelector('#local-map-cancel').click();
   return window.__mapFixture.read();
  });
  assert.equal(raced.paused,false,'rapid cancel and reopen restores the running clock synchronously');
  await delay(100);assert.equal((await page.evaluate(()=>window.__mapFixture.read())).paused,false,'queued close events do not pause the game');
  await page.locator('#turn-clock-pause').click();await page.locator('#local-change-map').click();
  await page.locator('#local-map-draft-board').selectOption('lakeheart');await page.keyboard.press('Escape');
  await page.waitForFunction(()=>!document.querySelector('#local-map-dialog').open);
  assert.equal((await page.evaluate(()=>window.__mapFixture.read())).paused,true,'Escape preserves an existing pause');
  await page.locator('#local-change-map').click();await page.locator('#local-map-draft-board').selectOption('lakeheart');
  await page.locator('#local-map-draft-seed').fill('12345');await page.locator('#local-map-apply').click();
  const after=await page.evaluate(()=>window.__mapFixture.read());
  assert.equal(after.state.board.layout,'lakeheart');assert.equal(after.state.board.seed,12345);assert.equal(after.state.board.version,'lakeheart-v1');
  assert.equal(after.state.board.hexes.length,25);assert.equal(after.state.board.ports.length,16);
  const radii=after.state.board.hexes.map(h=>{const [q,r]=h.hexId.slice(2).split(',').map(Number);return Math.max(Math.abs(q),Math.abs(r),Math.abs(q+r));});
  assert.equal(radii.filter(r=>r<=1).length,7,'central island has seven land hexes');
  assert.equal(radii.filter(r=>r===3).length,18,'outer ring has eighteen land hexes');
  assert.equal(radii.filter(r=>r===2).length,0,'twelve radius-two cells remain the lake');
  assert.equal(after.state.board.hexes.find(h=>h.hexId===after.state.board.robberHexId).terrain,'desert');
  assert.equal(after.settings.botCount,2);assert.deepEqual(after.settings.ids,before.settings.ids);assert.equal(after.settings.rules.ships,true);
  assert.equal(after.paused,false,'new match starts unpaused');assert.equal(after.state.turn,0);assert.deepEqual(after.state.buildings,{});
  assert.equal(after.state.phase,'setup-settlement');assert.ok(Object.values(after.remaining).length>0,'new match has an active deadline');
  assert.ok(Object.values(after.remaining).every(ms=>ms>88000&&ms<=90000),'new settlement setup clock starts with a fresh 90-second window');
  if(mode==='3d'){const view=await page.evaluate(()=>window.__hex3D.inspect());assert.equal(view.hexCount,25);assert.equal(view.portCount,16);assert.equal(view.zoom,1,'applying a different layout reframes the new map');}
  else assert.equal(await page.locator('#board [data-hex-id]').count(),25);
  // The chooser screenshots below intentionally show the modal; also retain
  // a separate unobstructed actual board image for 2D and WebGL review.
  await page.locator('#board').scrollIntoViewIfNeeded();
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await page.locator('#board').screenshot({path:`${evidence}/${mode}-lakeheart-board.png`,animations:'disabled'});
  for(const width of [1280,375,320]){await page.setViewportSize({width,height:812});await page.locator('#local-change-map').click();
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,'no page overflow');
   const bounds=await page.locator('#local-map-dialog').boundingBox();assert.ok(bounds.x>=0&&bounds.x+bounds.width<=width+1,'dialog fits viewport');
   await page.screenshot({path:`${evidence}/${mode}-${width}.png`,fullPage:true});await page.locator('#local-map-cancel').click();await page.waitForFunction(()=>!window.__mapFixture.read().paused);}
  await page.locator('#local-change-map').click();await page.locator('#local-map-draft-board').selectOption('standard');await page.locator('#local-map-apply').click();
  assert.equal((await page.evaluate(()=>window.__mapFixture.read())).settings.rules.ships,mode==='3d','manual ships preference survives mandatory-ship maps');
  await page.evaluate(()=>window.__mapFixture.finish());await page.locator('#local-change-map').click();
  assert.equal(await page.locator('#local-map-dialog').isVisible(),true,'change map remains available after game end');await page.locator('#local-map-cancel').click();
  assert.deepEqual(errors,[]);await browser.close();browser=null;
  console.log('PASS '+mode+' local map preview, cancel, pause, camera, restart and responsive layout');
 }
 // Hotseat handoff and the standard four-player capacity are independent of renderer.
 browser=await chromium.launch({headless:true,args:['--disable-gpu']});const page=await browser.newPage({viewport:{width:375,height:812}});
 await page.goto(origin+'&renderer=2d',{waitUntil:'networkidle'});await page.locator('#local-room-create').click();
 await page.locator('#local-board-version').selectOption('expanded-5-6');await page.locator('#seats').selectOption('5');await page.locator('#start').click();
 assert.equal(await page.locator('#pass').isVisible(),true);const old=await page.evaluate(()=>window.__mapFixture.read());
 await page.locator('#pass-local-change-map').click();await page.locator('#local-map-draft-board').selectOption('standard');
 assert.equal(await page.locator('#local-map-apply').isDisabled(),true);assert.match(await page.locator('#local-map-draft-status').innerText(),/2–4/);
 await page.locator('#local-map-draft-board').selectOption('lakeheart');await page.locator('#local-map-draft-seed').fill('');
 assert.equal(await page.locator('#local-map-apply').isDisabled(),true,'invalid seed cannot apply');
 assert.deepEqual((await page.evaluate(()=>window.__mapFixture.read())).state,old.state);
 await page.locator('#local-map-draft-seed').fill('9876');await page.locator('#local-map-apply').click();
 assert.equal(await page.locator('#pass').isVisible(),true,'fresh hotseat game keeps handoff privacy');
 assert.equal(await page.locator('#game').isVisible(),false);await page.locator('#reveal').click();
 assert.equal((await page.evaluate(()=>window.__mapFixture.read())).state.board.layout,'lakeheart');
 console.log('PASS hotseat privacy, 5-player standard rejection and invalid seed');
 await page.reload();await page.locator('#local-room-create').click();await page.locator('#local-game-mode').selectOption('harbor-coop');
 await page.locator('#start').click();assert.equal(await page.locator('#pass').isVisible(),true);
 await page.locator('#pass-local-change-map').click();assert.equal(await page.locator('#local-map-draft-board').isDisabled(),true,'Co-op keeps the standard board');
 await page.locator('#local-map-draft-seed').fill('123');await page.locator('#local-map-apply').click();
 const coop=await page.evaluate(()=>window.__mapFixture.read());assert.equal(coop.state.board.layout,'standard');assert.equal(coop.state.board.seed,123);assert.equal(coop.settings.mode,'harbor-coop');
 console.log('PASS cooperative seed change keeps the standard board and handoff');
}catch(error){console.error(error?.stack||error);process.exitCode=1;}
finally{await browser?.close();server?.kill('SIGTERM');await rm(join(root,source),{force:true});await rm(join(root,html),{force:true});}
