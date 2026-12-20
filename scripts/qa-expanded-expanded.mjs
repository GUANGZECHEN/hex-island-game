// Real Chromium local-map coverage; temporary fixture only observes current game.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile,writeFile,rm,mkdir} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {join} from 'node:path';
const root=process.env.GAME_SOURCE_ROOT||process.cwd();
const source='src/__expanded-expanded-qa.ts',html='__expanded-expanded-qa.html',evidence='expanded-expanded-evidence';
const origin='http://127.0.0.1:4193/hex-island-game/'+html+'?qa3d=1';
const fixture=`\n(window as any).__expandedMap={read(){return {state:structuredClone(state),settings:structuredClone(activeLocalRoom),paused:localPaused};}};`;
let server,browser;
try{
 await mkdir(evidence,{recursive:true});
 await writeFile(join(root,source),(await readFile(join(root,'src/game-ui.ts'),'utf8'))+fixture);
 await writeFile(join(root,html),(await readFile(join(root,'index.html'),'utf8')).replace('/src/game-ui.ts','/'+source));
 server=spawn(process.execPath,[join(root,'node_modules/vite/bin/vite.js'),'--host','127.0.0.1','--port','4193','--strictPort'],{cwd:root,stdio:'ignore'});
 let ready=false;for(let i=0;i<100;i++){try{if((await fetch(origin)).ok){ready=true;break;}}catch{}await delay(150);}assert.ok(ready,'fixture server starts');
 for(const mode of ['2d','3d']){
  browser=await chromium.launch({headless:true,args:mode==='3d'?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:['--disable-gpu']});
  const page=await browser.newPage({viewport:{width:1280,height:900},reducedMotion:'reduce'}),errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(origin+(mode==='2d'?'&renderer=2d':''),{waitUntil:'networkidle'});
  await page.locator('#local-room-create').click();await page.locator('#local-bot-count').selectOption('1');
  await page.locator('#local-rule-ships').check();await page.locator('#local-board-version').selectOption('lakeheart');
  assert.equal(await page.locator('#local-rule-ships').isDisabled(),true);await page.locator('#local-board-version').selectOption('expanded-expanded');
  assert.equal(await page.locator('#local-rule-ships').isEnabled(),true);assert.equal(await page.locator('#local-rule-ships').isChecked(),true,'manual ship preference is restored');
  const preview=page.locator('#local-map-preview');assert.equal(await preview.locator('[data-hex-id]').count(),29);assert.equal(await preview.locator('[data-port-edge]').count(),14);
  assert.equal(await preview.locator('[data-terrain="desert"]').count(),3);assert.equal(await preview.locator('[data-port-type="generic"]').count(),4);
  for(const r of ['lumber','brick','wool','grain','ore'])assert.equal(await preview.locator('[data-port-type="'+r+'"]').count(),2);
  await page.locator('#start').click();if(await page.locator('#pass').isVisible())await page.locator('#reveal').click();
  if(mode==='3d')await page.waitForFunction(()=>window.__hex3D?.inspect().mode==='3d'&&window.__hex3D.inspect().frames>0);
  await page.locator('#turn-clock-pause').click();assert.equal((await page.evaluate(()=>window.__expandedMap.read())).paused,true);
  const current=await page.evaluate(()=>window.__expandedMap.read());assert.equal(current.state.board.layout,'expanded-expanded');
  assert.equal(current.state.board.version,'expanded-expanded-v1');assert.equal(current.state.board.hexes.length,29);assert.equal(current.state.board.ports.length,14);assert.equal(current.settings.rules.ships,true);
  for(const [width,height] of [[1280,900],[390,844]]){
   await page.setViewportSize({width,height});
   if(mode==='3d'){await page.locator('#board-view-reset').click();await page.waitForFunction(()=>window.__hex3D.inspect().fullyVisible);const view=await page.evaluate(()=>window.__hex3D.inspect());assert.equal(view.hexCount,29);assert.equal(view.portCount,14);assert.equal(view.deserts.length,3);assert.equal(view.visibleTokens,26);}
   else{
    assert.equal(await page.locator('#board [data-hex-id]').count(),29);assert.equal(await page.locator('#board [data-port-edge]').count(),14);
    const bounds=await page.locator('#board').evaluate(board=>{const outer=board.getBoundingClientRect();return [...board.querySelectorAll('[data-port-edge]')].map(node=>{const p=node.getBoundingClientRect();return [p.left-outer.left,p.top-outer.top,outer.right-p.right,outer.bottom-p.bottom];});});
    assert.ok(bounds.every(p=>p.every(x=>x>=-2)),'all 14 SVG ports fit in the board viewport');
   }
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,'no horizontal overflow');
   if(width===390){
    const clock=page.locator('#turn-action-clock'),pause=page.locator('#turn-clock-pause');
    assert.equal(await clock.isVisible(),true,'mobile clock is visible');assert.equal(await pause.isEnabled(),true,'mobile pause control is enabled');
    await pause.click();assert.equal((await page.evaluate(()=>window.__expandedMap.read())).paused,false,'mobile pause control resumes');
    await pause.click();assert.equal((await page.evaluate(()=>window.__expandedMap.read())).paused,true,'mobile pause control pauses again');
    const rects=await page.evaluate(()=>{const rect=selector=>{const r=document.querySelector(selector).getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom};};return {clock:rect('#turn-action-clock'),board:rect('#board')};});
    const {clock:c,board:b}=rects;
    assert.ok(c.bottom<=b.top+1||b.bottom<=c.top+1||c.right<=b.left+1||b.right<=c.left+1,'mobile clock does not overlap the board');
   }
   for(const selector of ['.turn-alert','.activity-alert','.victory-alert','.supplement-alert'])await page.locator('#board '+selector).waitFor({state:'detached',timeout:12000});
   await page.locator('#board').scrollIntoViewIfNeeded();await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   await page.locator('#board').screenshot({path:`${evidence}/${mode}-${width}-board.png`,animations:'disabled'});
   if(width===390)await page.locator('.board-map-column').screenshot({path:`${evidence}/${mode}-${width}-board-with-clock.png`,animations:'disabled'});
  }
  await page.locator('#local-change-map').click();await page.locator('#local-map-draft-board').selectOption('standard');await page.locator('#local-map-cancel').click();
  assert.equal((await page.evaluate(()=>window.__expandedMap.read())).state.board.layout,'expanded-expanded','Cancel keeps current map');
  await page.locator('#local-change-map').click();await page.locator('#local-map-draft-board').selectOption('standard');await page.locator('#local-map-apply').click();
  assert.equal((await page.evaluate(()=>window.__expandedMap.read())).state.board.layout,'standard');
  await page.locator('#local-change-map').click();await page.locator('#local-map-draft-board').selectOption('expanded-expanded');
  assert.equal(await page.locator('#local-map-draft-preview [data-hex-id]').count(),29);assert.equal(await page.locator('#local-map-draft-preview [data-port-edge]').count(),14);
  await page.locator('#local-map-apply').click();const again=await page.evaluate(()=>window.__expandedMap.read());
  assert.equal(again.state.board.layout,'expanded-expanded');assert.equal(again.settings.rules.ships,true);assert.equal(again.settings.botCount,1);
  assert.deepEqual(errors,[]);console.log('PASS '+mode+' 29 land, 14 ports, real board fit, preference and local cancel/apply/return');
  await browser.close();browser=null;
 }
}catch(error){console.error(error?.stack||error);process.exitCode=1;}
finally{await browser?.close();server?.kill('SIGTERM');await rm(join(root,source),{force:true});await rm(join(root,html),{force:true});}
