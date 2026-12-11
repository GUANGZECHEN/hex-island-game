// Focused browser acceptance for private development-card face art.
// Run after the normal Vite build/Chromium install in local-visual-qa.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { readFile, writeFile, rm, mkdir } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { join } from 'node:path';

const root=process.env.GAME_SOURCE_ROOT||process.cwd();
const source='src/__development-card-art-fixture.ts',html='__development-card-art-fixture.html';
const url='http://127.0.0.1:4186/hex-island-game/'+html+'?renderer=2d';
const fixture=`
(window as any).__developmentCardArt={load(){
 clearBotTimer();clearSupplement();boardRenderer?.clearRoll();remote=null;projection=null;networkRevision=0;localBotIds.clear();activeLocalRoom=null;
 const next=createGame(24681,['Player 1','Player 2'],()=>0,{rules:{catchUp:false,ships:false}});
 next.phase='action';next.currentSeat=0;next.turn=2;next.players[0].hand={lumber:10,brick:10,wool:10,grain:10,ore:10};
 next.players[0].cards=[{type:'knight',boughtTurn:0},{type:'knight',boughtTurn:2},{type:'monopoly',boughtTurn:0},{type:'road-building',boughtTurn:0},{type:'invention',boughtTurn:0},{type:'victory-point',boughtTurn:0}];
 state=next;viewer='Player 1';localPaused=false;localPauseAt=0;localActionDeadlines.clear();pendingClockCommand=null;targetMode=null;discardSubmitted=false;log=[];publicActivity='Development art fixture';lastTurnCue='2:0';pendingActivityAlert='';pendingRollPresentation=null;
 el('pass').hidden=true;el('game').hidden=false;enterGame(true);render();
}};`;
const errors=[];let server,browser,page;
try{
 await mkdir(root,{recursive:true});
 const ui=await readFile(join(root,'src/game-ui.ts'),'utf8');
 const index=await readFile(join(root,'index.html'),'utf8');
 await writeFile(join(root,source),ui+'\n'+fixture);await writeFile(join(root,html),index.replace('/src/game-ui.ts','/'+source));
 server=spawn(process.execPath,[join(root,'node_modules/vite/bin/vite.js'),'--host','127.0.0.1','--port','4186','--strictPort'],{cwd:root,stdio:'ignore'});
 let ready=false;for(let i=0;i<100;i++){try{if((await fetch(url)).ok){ready=true;break;}}catch{}await delay(100);}assert.ok(ready,'Vite server failed to start');
 browser=await chromium.launch({headless:true,args:['--disable-gpu']});
 page=await browser.newPage({viewport:{width:1280,height:900},reducedMotion:'reduce'});page.setDefaultTimeout(10000);page.on('pageerror',error=>errors.push(String(error)));
 await page.goto(url,{waitUntil:'networkidle'});await page.evaluate(()=>window.__developmentCardArt.load());
 await page.locator('#cards .development-chip').first().waitFor();
 await page.waitForFunction(()=>[...document.querySelectorAll('#cards .development-art-image')].length===5&&[...document.querySelectorAll('#cards .development-art-image')].every(image=>image.naturalWidth>0),null,{timeout:15000});
 const normal=await page.evaluate(()=>{
  const labels=[...document.querySelectorAll('#cards .development-card-label')].map(node=>node.textContent);
  const counts=[...document.querySelectorAll('#cards .development-count')].map(node=>node.textContent);
  const faces=[...document.querySelectorAll('#cards .development-art-image')].map(node=>new URL(node.currentSrc).pathname.split('/').pop());
  const labelMetrics=[...document.querySelectorAll('#cards .development-card-label')].map(label=>{const box=label.getBoundingClientRect();return {size:parseFloat(getComputedStyle(label).fontSize),lines:label.getClientRects().length,height:box.height,scrollHeight:label.scrollHeight,clientHeight:label.clientHeight};});
  const artMetrics=[...document.querySelectorAll('#cards .development-art')].map(art=>{const box=art.getBoundingClientRect();return {width:box.width,height:box.height};});
  const actions=[...document.querySelectorAll('.development-action-button')].map(node=>node.getAttribute('data-development'));
  const hand=document.querySelector('#cards');const publicCards=document.querySelectorAll('#player-strip .development-art,.player-summary .development-card-label');
  return {labels,counts,faces,labelMetrics,artMetrics,actions,newBadge:document.querySelector('#cards .development-new')?.textContent,publicCardCount:publicCards.length,overflow:hand?hand.scrollWidth-hand.clientWidth:999,columns:hand?getComputedStyle(hand).gridTemplateColumns.split(' ').length:0};
 });
 assert.deepEqual(normal.labels,['Knight','Road Building','Year of Plenty','Monopoly','Victory Point']);
 assert.deepEqual(normal.counts,['2','1','1','1','1']);
 assert.equal(new Set(normal.faces).size,5,'each development face uses distinct artwork');
 for(const file of ['dev-knight','dev-monopoly','dev-road-building','dev-plenty','dev-victory'])assert.ok(normal.faces.some(name=>name===(file+'.webp')||(name?.startsWith(file+'-')&&name.endsWith('.webp'))),file+' face art loaded');
 assert.deepEqual(normal.actions.sort(),['invention','knight','monopoly','road-building']);
 assert.ok(normal.labelMetrics.every(metric=>metric.size>=13&&metric.lines<=2&&metric.scrollHeight<=metric.clientHeight+1),JSON.stringify(normal.labelMetrics));
 assert.ok(normal.artMetrics.every(metric=>metric.width>=70&&metric.height>=65&&metric.height<=80),JSON.stringify(normal.artMetrics));
 assert.equal(normal.newBadge,'1 new','new-card hint remains visible');assert.equal(normal.publicCardCount,0,'development identities remain private');assert.ok(normal.overflow<=1,'private cards do not overflow the desktop rail');assert.equal(normal.columns,3,'desktop rail uses three card columns');
 for(const width of [400,390,320]){
  await page.setViewportSize({width,height:900});await delay(100);
  const layout=await page.evaluate(()=>{const row=document.querySelector('#cards'),chips=[...document.querySelectorAll('#cards .development-chip')],art=[...document.querySelectorAll('#cards .development-art')];return {overflow:row?row.scrollWidth-row.clientWidth:999,display:row?getComputedStyle(row).display:'',faces:art.length,semanticLabels:document.querySelectorAll('#cards .development-card-label').length,visibleLabels:document.querySelectorAll('#cards .development-card-label').length-[...document.querySelectorAll('#cards .development-card-label')].filter(node=>getComputedStyle(node).display==='none'||getComputedStyle(node).visibility==='hidden').length,smallArt:art.every(node=>{const box=node.getBoundingClientRect(),image=node.querySelector('img'),vector=node.querySelector('svg'),imageStyle=image?getComputedStyle(image):null,vectorStyle=vector?getComputedStyle(vector):null;return box.width>=15&&box.width<=22&&box.height>=15&&box.height<=22&&(!image||imageStyle.display==='none'||(image.getBoundingClientRect().width<=22&&image.getBoundingClientRect().height<=22))&&vector&&vectorStyle.visibility!=='hidden'&&node.scrollWidth<=node.clientWidth+1&&node.scrollHeight<=node.clientHeight+1}),chipHeights:chips.map(node=>node.getBoundingClientRect().height),newBadge:document.querySelector('#cards .development-new')?.textContent};});
  assert.ok(layout.overflow<=1,`private cards do not overflow at ${width}px`);assert.equal(layout.display,'flex',`development cards retain inline flow at ${width}px`);assert.equal(layout.faces,5,`all owned development faces remain at ${width}px`);assert.equal(layout.semanticLabels,5,`mobile cards retain semantic full labels at ${width}px`);assert.equal(layout.visibleLabels,0,`mobile cards retain the original compact visual layout at ${width}px`);assert.ok(layout.smallArt&&layout.chipHeights.every(height=>height>=30&&height<=40),`mobile card geometry changed at ${width}px`);assert.equal(layout.newBadge,'1 new','mobile new-card hint remains visible');
 }
 await page.setViewportSize({width:1280,height:900});
 await page.route(/dev-knight(?:-[^/]+)?\.webp(?:\?.*)?$/,route=>route.abort());
 await page.reload({waitUntil:'networkidle'});
 await page.evaluate(()=>window.__developmentCardArt.load());
 await page.waitForFunction(()=>{const face=document.querySelector('#cards .development-art[data-development-icon="knight"]');return !!face&&!face.querySelector('img')&&getComputedStyle(face.querySelector('svg')).visibility!=='hidden';},null,{timeout:15000});
 assert.deepEqual(errors,[],'browser errors');
 console.log('PASS development face art loads uniquely, remains private, fits 400px rail, preserves new hint, and falls back to SVG');
}catch(error){console.error(error?.stack||error);process.exitCode=1;}
finally{await browser?.close();server?.kill('SIGTERM');await rm(join(root,source),{force:true});await rm(join(root,html),{force:true});}
