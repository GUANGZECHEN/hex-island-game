// Exercise the published UI through real local-game controls, without changing state directly.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { clickBoardTarget } from './qa-board-targets.mjs';

const evidence='tabletop-ui-evidence';
await mkdir(evidence,{recursive:true});
const report={checks:[],errors:[]};
const check=(name,details={})=>{report.checks.push({name,pass:true,...details});console.log('PASS',name,JSON.stringify(details));};
const url=new URL(process.env.QA_URL||'http://127.0.0.1:4176/hex-island-game/');
url.searchParams.set('qa3d','1');
let server,browser,page;
async function startGame(p,{coop=false}={}){
 await p.goto(url.href,{waitUntil:'networkidle'});
 await p.locator('#local-room-create').click();
 if(coop)await p.locator('#local-game-mode').selectOption('harbor-coop');
 else{
  await p.locator('#local-board-version').selectOption('expanded-expanded');
  await p.locator('#seats').selectOption('6');
  await p.locator('#local-rule-ships').check();
 }
 await p.locator('#start').click();
 if(await p.locator('#pass').isVisible())await p.locator('#reveal').click();
 await p.locator('#player-strip .player-summary').first().waitFor();
 await p.waitForFunction(()=>window.__hex3D?.inspect().mode==='3d'&&window.__hex3D.inspect().frames>0,null,{timeout:30000});
}
try{
 if(!process.env.QA_URL){
  server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4176','--strictPort'],{stdio:'ignore'});
  let ready=false;for(let i=0;i<100;i++){try{if((await fetch(url)).ok){ready=true;break;}}catch{}await delay(150);}assert.ok(ready,'Vite preview must start');
 }
 browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'});
 page.on('pageerror',error=>report.errors.push(String(error)));
 await startGame(page);
 assert.equal(await page.locator('#player-strip .player-summary').count(),6);
 const board=page.locator('#board');
 await page.evaluate(()=>{window.__tabletopCanvas=document.querySelector('#board canvas');});
 const before=await page.evaluate(()=>window.__hex3D.inspect());
 const summary=page.locator('#player-strip .player-details summary').first();
 await summary.focus();await page.keyboard.press('Enter');
 assert.equal(await summary.locator('..').evaluate(e=>e.open),true,'keyboard opens disclosure');
 const after=await page.evaluate(()=>({sameCanvas:window.__tabletopCanvas===document.querySelector('#board canvas'),scene:window.__hex3D.inspect()}));
 assert.ok(after.sameCanvas&&before.instanceId===after.scene.instanceId,'disclosure preserves renderer identity');
 for(const key of ['camera','target','quaternion','frustum','projection'])assert.deepEqual(after.scene[key],before[key],`disclosure preserves ${key}`);
 // Dispatch the ordinary pause control without moving focus, to mimic a snapshot arriving while the disclosure has keyboard focus.
 await page.evaluate(()=>document.querySelector('#turn-clock-pause').click());
 assert.equal(await page.locator('#turn-clock-pause').getAttribute('aria-pressed'),'true');
 assert.equal(await page.locator('#player-strip .player-details').first().evaluate(e=>e.open),true,'snapshot preserves open state');
 assert.equal(await page.evaluate(()=>document.activeElement===document.querySelector('#player-strip .player-details summary')),true,'snapshot preserves focus');
 await page.locator('#turn-clock-pause').click();
 check('Keyboard disclosure and snapshot preserve open state, focus, board and camera');

 await page.getByRole('button',{name:'Build settlement',exact:true}).click();
 await clickBoardTarget(page);
 await page.getByRole('button',{name:'Undo last action',exact:true}).click();
 assert.equal(await page.getByRole('button',{name:'Build settlement',exact:true}).isVisible(),true);
 assert.equal(await page.locator('#game-error').textContent(),'');
 check('Real setup settlement and Undo retain existing interaction');

 // Expand every player: this exercises the building/ship art as well as the four public statistics.
 for(let i=0;i<6;i++){
  const details=page.locator('#player-strip .player-details').nth(i);
  if(!await details.evaluate(e=>e.open))await details.locator('summary').click();
 }
 for(const [width,height] of [[1920,1080],[1280,720],[390,844],[360,800],[320,700]]){
  await page.setViewportSize({width,height});await delay(200);
  for(let i=0;i<6;i++){
   const seat=page.locator('#player-strip .player-summary').nth(i);await seat.scrollIntoViewIfNeeded();
   assert.equal(await seat.isVisible(),true,`seat ${i+1} reachable at ${width}`);
   const intersects=await seat.evaluate(card=>{const a=card.getBoundingClientRect(),b=card.closest('#player-strip').getBoundingClientRect();return a.right>b.left&&a.left<b.right&&a.bottom>b.top&&a.top<b.bottom;});
   assert.ok(intersects,`seat ${i+1} actually reaches the roster viewport at ${width}`);
   assert.equal(await seat.locator('.player-hand-count img').count(),1,'resource total uses a single aggregate card-back illustration');
   const sizes=await seat.locator('.player-public-stats .player-stat-value').evaluateAll(nodes=>nodes.map(n=>parseFloat(getComputedStyle(n).fontSize)));
   assert.equal(sizes.length,4);assert.ok(sizes.every(size=>size>=20),`seat ${i+1} main counts: ${sizes}`);
   assert.equal(await seat.locator('.resource-chip, .resource-icon').count(),0,'public roster never displays resource faces');
   const house=seat.locator('.player-settlement-left .player-stat-label');assert.equal(await house.textContent(),'House');
   assert.equal(await house.evaluate(label=>{const range=document.createRange();range.selectNodeContents(label);return range.getClientRects().length;}),1,'House label stays on one line');
  }
  const metrics=await page.evaluate(()=>{
   const strip=document.querySelector('#player-strip');
   const rosterScrollable=innerWidth>1100?strip.scrollHeight>strip.clientHeight:strip.scrollWidth>strip.clientWidth;
   const row=document.querySelector('#hand'),bounds=row.getBoundingClientRect();
   const cards=[...row.querySelectorAll('.resource-chip')].map(card=>{
    const r=card.getBoundingClientRect(),name=card.querySelector('.resource-name'),n=name.getBoundingClientRect(),style=getComputedStyle(name);
    return {name:name.textContent,visible:style.display!=='none'&&style.visibility==='visible',fits:r.left>=bounds.left-1&&r.right<=bounds.right+1&&n.left>=r.left-1&&n.right<=r.right+1&&n.top>=r.top-1&&n.bottom<=r.bottom+1};
   });
   const supply=document.querySelector('#piece-supply');
   const pieces=[...supply.querySelectorAll('.player-stat')].map(piece=>{
    const box=piece.getBoundingClientRect(),icon=piece.querySelector('.tabletop-icon'),value=piece.querySelector('.player-stat-value'),label=piece.querySelector('.player-stat-label'),range=document.createRange();
    range.selectNodeContents(label);const labelRect=range.getBoundingClientRect(),iconRect=icon.getBoundingClientRect();
    return {label:label.textContent,valueSize:parseFloat(getComputedStyle(value).fontSize),labelSize:parseFloat(getComputedStyle(label).fontSize),iconWidth:iconRect.width,iconHeight:iconRect.height,top:box.top,width:box.width,labelLines:range.getClientRects().length,labelFits:labelRect.left>=box.left-1&&labelRect.right<=box.right+1};
   });
   return {overflow:document.documentElement.scrollWidth>innerWidth+1,rosterScrollable,cards,pieces};
  });
  assert.equal(metrics.overflow,false,`no document overflow at ${width}`);assert.equal(metrics.rosterScrollable,true,`roster scrolls at ${width}`);
  assert.equal(metrics.cards.length,5);assert.deepEqual(metrics.cards.map(c=>c.name),['Wood','Brick','Wool','Wheat','Ore']);
  assert.ok(metrics.cards.every(c=>c.visible&&c.fits),JSON.stringify(metrics));
  assert.deepEqual(metrics.pieces.map(p=>p.label),['Road','House','City','Ship']);
  assert.ok(metrics.pieces.every(p=>p.valueSize>=20&&p.labelSize>=13&&p.iconWidth>=24&&p.iconHeight>=24&&p.labelLines===1&&p.labelFits),JSON.stringify(metrics.pieces));
  assert.ok(metrics.pieces.every(p=>Math.abs(p.top-metrics.pieces[0].top)<1&&Math.abs(p.width-metrics.pieces[0].width)<1),'four equal supply columns');
  await page.waitForFunction(()=>[...document.querySelectorAll('#game .tabletop-icon')].every(icon=>icon.classList.contains('art-loaded')&&icon.querySelector('img')?.naturalWidth>0),null,{timeout:15000});
  const loadedFiles=await page.locator('#game .tabletop-icon img').evaluateAll(images=>images.map(image=>new URL(image.currentSrc).pathname.split('/').pop()));
  for(const name of ['wood','brick','wool','wheat','ore','road','settlement','city','ship','cards','development','knight','victory'])assert.ok(loadedFiles.some(file=>file.startsWith(name+'-')&&file.endsWith('.webp')),`${name} illustration must load`);
  check(`Six seats, readable numbers, loaded art and hand fit ${width}x${height}`,metrics);
  if(width===1920||width===390){await page.locator('#player-strip').evaluate(e=>{e.scrollTop=0;e.scrollLeft=0;});await page.screenshot({path:`${evidence}/tabletop-${width}.png`,fullPage:true,animations:'disabled'});}
 }

 const coop=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'});
 coop.on('pageerror',error=>report.errors.push(String(error)));
 await startGame(coop,{coop:true});
 assert.equal(await coop.locator('#player-strip .player-dev-count, #player-strip .player-knight-count').count(),0,'Co-op has no unavailable development statistics');
 assert.equal(await coop.locator('#player-strip .resource-chip, #player-strip .resource-icon').count(),0);
 const coopPieces=await coop.locator('#piece-supply .player-stat').evaluateAll(nodes=>nodes.map(node=>{const rect=node.getBoundingClientRect();return {top:rect.top,width:rect.width};}));
 assert.equal(coopPieces.length,3);assert.ok(coopPieces.every(piece=>Math.abs(piece.top-coopPieces[0].top)<1&&Math.abs(piece.width-coopPieces[0].width)<1),'three equal supply columns without ships');
 check('Co-op hides development and knight statistics; opponents reveal no resource faces');
 await coop.close();

 const fallback=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'});
 await fallback.route(/\/wood[^/]*\.webp(?:\?.*)?$/,route=>route.abort());
 await startGame(fallback);
 const wood=fallback.locator('#hand .resource-chip-lumber .tabletop-icon');
 await fallback.waitForFunction(()=>{const e=document.querySelector('#hand .resource-chip-lumber .tabletop-icon');return e&&!e.querySelector('img');},null,{timeout:15000});
 assert.equal(await wood.locator('svg').evaluate(e=>getComputedStyle(e).visibility),'visible','SVG remains visible on image failure');
 check('Failed illustration retains visible vector fallback');
 await fallback.close();
 assert.deepEqual(report.errors,[]);check('No uncaught browser errors');
}catch(error){report.error=String(error.stack||error);console.error(report.error);process.exitCode=1;try{await page?.screenshot({path:`${evidence}/failure.png`,fullPage:true});}catch{}}
finally{await writeFile(`${evidence}/report.json`,JSON.stringify(report,null,2));await browser?.close();server?.kill('SIGTERM');}
