// Disposable fixture for complete local restart settings and cancellation.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile,writeFile,rm} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {join} from 'node:path';
const root=process.env.GAME_SOURCE_ROOT||process.cwd(),source='src/__restart-settings-qa.ts',html='__restart-settings-qa.html';
const url='http://127.0.0.1:4194/hex-island-game/'+html+'?renderer=2d';
let server,browser;
try{
 await writeFile(join(root,source),(await readFile(join(root,'src/game-ui.ts'),'utf8'))+`\n(window as any).__restartFixture={read(){return {state:structuredClone(state),settings:structuredClone(activeLocalRoom),paused:localPaused,remaining:Object.fromEntries([...localActionDeadlines].map(([id,d])=>[id,d-(localPaused?localPauseAt:Date.now())])),camera:boardRenderer?.cameraView()??null}}};`);
 await writeFile(join(root,html),(await readFile(join(root,'index.html'),'utf8')).replace('/src/game-ui.ts','/'+source));
 server=spawn(process.execPath,[join(root,'node_modules/vite/bin/vite.js'),'--host','127.0.0.1','--port','4194','--strictPort'],{cwd:root,stdio:'ignore'});
 let ready=false;for(let i=0;i<100;i++){try{if((await fetch(url)).ok){ready=true;break;}}catch{}await delay(150);}assert.ok(ready);
 browser=await chromium.launch({headless:true,args:['--disable-gpu']});const page=await browser.newPage({viewport:{width:375,height:812}}),errors=[];
 page.on('pageerror',error=>errors.push(String(error)));await page.goto(url,{waitUntil:'networkidle'});
 await page.locator('#local-room-create').click();await page.locator('#local-bot-count').selectOption('2');await page.locator('#start').click();
 await page.locator('#local-restart').click();const before=await page.evaluate(()=>window.__restartFixture.read());
 const bounds=await page.locator('#local-map-dialog').boundingBox();assert.ok(bounds.x>=0&&bounds.x+bounds.width<=376,'setup fits a 375px viewport');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
 await page.locator('#local-map-draft-mode').selectOption('harbor-coop');await delay(300);
 const during=await page.evaluate(()=>window.__restartFixture.read());assert.deepEqual(during.state,before.state);assert.deepEqual(during.remaining,before.remaining);assert.deepEqual(during.camera,before.camera);
 await page.keyboard.press('Escape');const cancelled=await page.evaluate(()=>window.__restartFixture.read());assert.equal(cancelled.paused,false);
 assert.deepEqual(cancelled.state,before.state);assert.deepEqual(cancelled.camera,before.camera);
 for(const id of Object.keys(before.remaining))assert.ok(Math.abs(cancelled.remaining[id]-before.remaining[id])<700,'cancel resumes the saved time');
 await page.locator('#turn-clock-pause').click();await page.locator('#local-restart').click();await page.locator('#local-map-cancel').click();assert.equal((await page.evaluate(()=>window.__restartFixture.read())).paused,true);
 await page.locator('#local-restart').click();await page.locator('#local-map-draft-mode').selectOption('harbor-coop');await page.locator('#local-map-draft-bots').selectOption('0');await page.locator('#local-map-apply').click();
 let result=await page.evaluate(()=>window.__restartFixture.read());assert.equal(result.settings.mode,'harbor-coop');assert.equal(result.settings.botCount,0);assert.equal(await page.locator('#pass').isVisible(),true);
 await page.locator('#pass-local-restart').click();await page.locator('#local-map-draft-mode').selectOption('classic');await page.locator('#local-map-draft-bots').selectOption('4');
 assert.equal(await page.locator('#local-map-apply').isDisabled(),true);assert.match(await page.locator('#local-map-draft-status').innerText(),/2–4/);
 await page.locator('#local-map-draft-board').selectOption('expanded-5-6');await page.locator('#local-map-draft-catch-up').check();await page.locator('#local-map-draft-ships').check();await page.locator('#local-map-draft-seed').fill('123');await page.locator('#local-map-apply').click();
 result=await page.evaluate(()=>window.__restartFixture.read());assert.equal(result.settings.mode,'classic');assert.equal(result.settings.botCount,4);assert.equal(result.settings.totalPlayers,5);assert.equal(result.settings.seed,123);assert.deepEqual(result.settings.rules,{catchUp:true,ships:true});assert.deepEqual(errors,[]);
 console.log('PASS restart settings, cancel, mode changes and capacity validation');
}catch(error){console.error(error?.stack||error);process.exitCode=1;}
finally{await browser?.close();server?.kill('SIGTERM');await rm(join(root,source),{force:true});await rm(join(root,html),{force:true});}
