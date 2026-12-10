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
async function startGame(p,{coop=false,seats=6,ships=true,board='expanded-expanded'}={}){
 await p.goto(url.href,{waitUntil:'networkidle'});
 await p.locator('#local-room-create').click();
 if(coop)await p.locator('#local-game-mode').selectOption('harbor-coop');
 else{
  await p.locator('#local-board-version').selectOption(board);
  await p.locator('#seats').selectOption(String(seats));
  if(ships)await p.locator('#local-rule-ships').check();
  else await p.locator('#local-rule-ships').uncheck();
 }
 await p.locator('#start').click();
 if(await p.locator('#pass').isVisible())await p.locator('#reveal').click();
 await p.locator('#player-strip .player-summary').first().waitFor();
 await p.waitForFunction(()=>window.__hex3D?.inspect().mode==='3d'&&window.__hex3D.inspect().frames>0,null,{timeout:30000});
}
async function assertFourSeatDesktopRoster(p,{ships}){
 assert.equal(await p.locator('#player-strip[data-compact-roster="true"] .compact-player-card').count(),4,'four-seat desktop mode uses compact cards');
 const metrics=await p.evaluate(()=>{
  const strip=document.querySelector('#player-strip'),column=document.querySelector('.board-player-column');
  const cards=[...document.querySelectorAll('.compact-player-card')].map(card=>{
   const box=card.getBoundingClientRect(),columnBox=column.getBoundingClientRect(),name=card.querySelector('.player-summary-name'),labels=[...card.querySelectorAll('.player-compact-public-stats .player-stat-label')],values=[...card.querySelectorAll('.player-compact-overview .player-stat-value')],icons=[...card.querySelectorAll('.player-compact-overview .tabletop-icon')];
   const fits=(node,parent)=>{const a=node.getBoundingClientRect(),b=parent.getBoundingClientRect();return a.left>=b.left-1&&a.right<=b.right+1&&a.top>=b.top-1&&a.bottom<=b.bottom+1};
   return {visible:box.width>0&&box.height>0&&box.top>=columnBox.top-1&&box.bottom<=columnBox.bottom+1,nameSize:parseFloat(getComputedStyle(name).fontSize),nameLines:name.getClientRects().length,labelSizes:labels.map(label=>parseFloat(getComputedStyle(label).fontSize)),labelFits:labels.every(label=>fits(label,label.parentElement)),valueSizes:values.map(value=>parseFloat(getComputedStyle(value).fontSize)),valueFits:values.every(value=>fits(value,value.parentElement)),valueBounds:values.map(value=>{const a=value.getBoundingClientRect(),b=value.parentElement.getBoundingClientRect();return {text:value.textContent,left:a.left,right:a.right,cellLeft:b.left,cellRight:b.right,top:a.top,bottom:a.bottom,cellTop:b.top,cellBottom:b.bottom}}),iconSizes:icons.map(icon=>{const r=icon.getBoundingClientRect();return [r.width,r.height]}),top:box.top};
  });
  const leftPieces=[...document.querySelectorAll('.compact-player-card .player-road-left,.compact-player-card .player-settlement-left,.compact-player-card .player-city-left,.compact-player-card .player-ship-count')];
  return {cards,stripOverflow:strip.scrollHeight-strip.clientHeight,columnOverflow:column.scrollHeight-column.clientHeight,details:[...document.querySelectorAll('.compact-player-card .player-details')].map(details=>getComputedStyle(details).display),publicCounts:[...document.querySelectorAll('.compact-player-card .player-compact-public-stats')].map(row=>row.children.length),routeCounts:[...document.querySelectorAll('.compact-player-card .player-compact-route-stats .player-longest-road')].map(()=>1),leftPieceCounts:leftPieces.length,leftPieceVisibleCount:leftPieces.filter(node=>{const box=node.getBoundingClientRect();return box.width>0&&box.height>0&&getComputedStyle(node).display!=='none'}).length,rightPieceCount:document.querySelectorAll('#piece-supply .player-stat').length,awards:[...document.querySelectorAll('.compact-player-card [data-award]')].map(node=>node.dataset.award)};
 });
 assert.ok(metrics.cards.every(card=>card.visible&&card.nameSize>=16&&card.nameLines===1&&card.labelSizes.every(size=>size>=13)&&card.labelFits&&card.valueSizes.every(size=>size>=20)&&card.valueFits&&card.iconSizes.every(([width,height])=>width>=24&&height>=24)),JSON.stringify(metrics));
 assert.ok(metrics.stripOverflow<=1&&metrics.columnOverflow<=1,JSON.stringify(metrics));
 assert.ok(metrics.details.every(display=>display==='none'),'desktop compact mode hides duplicate disclosure content');
 assert.deepEqual(metrics.publicCounts,[4,4,4,4]);
 assert.deepEqual(metrics.routeCounts,[1,1,1,1]);
 assert.equal(metrics.leftPieceCounts,ships?16:12,'four-seat mobile-compatible details retain remaining piece nodes');
 assert.equal(metrics.leftPieceVisibleCount,0,'four-seat desktop keeps remaining pieces out of the visible left overview');
 assert.equal(metrics.rightPieceCount,ships?4:3,'private hand owns the remaining piece counters');
 assert.ok(metrics.awards.every(label=>label==='Longest Road'||label==='Largest Army'),'award ownership stays marked in compact counters');
 check(`Four-seat desktop roster fits with ships ${ships?'on':'off'}`,metrics);
}
try{
 if(!process.env.QA_URL){
  server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4176','--strictPort'],{stdio:'ignore'});
  let ready=false;for(let i=0;i<100;i++){try{if((await fetch(url)).ok){ready=true;break;}}catch{}await delay(150);}assert.ok(ready,'Vite preview must start');
 }
 browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'});
 page.on('pageerror',error=>report.errors.push(String(error)));
 for(const ships of [true,false]){
  const four=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'});
  four.on('pageerror',error=>report.errors.push(String(error)));
  await startGame(four,{seats:4,ships,board:'standard'});
  for(const [width,height] of [[1280,640],[1280,720],[1366,650],[1366,768],[1440,900],[1920,1080]]){
   await four.setViewportSize({width,height});await delay(120);
   await assertFourSeatDesktopRoster(four,{ships});
  }
  await four.close();
 }
 await startGame(page);
 assert.equal(await page.locator('#page-controls #sound-toggle').count(),1,'sound control lives in the page header');
 assert.equal(await page.locator('#page-controls #turn-clock-pause').count(),1,'pause control lives in the page header');
 assert.equal(await page.locator('#turn-action-clock #turn-clock-pause').count(),0,'board clock keeps its dimensions without the pause control');
 assert.equal(await page.locator('#turn-card #sound-toggle, #turn-card #game-restart, #turn-card #game-change-map, #turn-card #local-restart, #turn-card #local-change-map').count(),0,'management controls are removed from the turn card');
 assert.doesNotMatch((await page.locator('#players').textContent())??'',/\b(?:roads?|settlements?|cities?)\s+(?:left|remaining)/i,'left ledger does not duplicate private piece inventory');
 check('Header controls retain their original IDs and single DOM ownership');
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
   const leftPieces=seat.locator('.player-road-left, .player-settlement-left, .player-city-left, .player-ship-count');
   assert.equal(await leftPieces.count(),4,'mobile and six-seat details retain all remaining piece counters');
   const visibleLeftPieces=await leftPieces.evaluateAll(nodes=>nodes.filter(node=>{const box=node.getBoundingClientRect();return box.width>0&&box.height>0&&getComputedStyle(node).display!=='none'}).length);
   assert.equal(visibleLeftPieces,width>1100?0:4,`remaining-piece visibility matches ${width}px layout`);
   const heading=seat.locator('.player-details-heading');
   assert.equal(await heading.textContent(),'Pieces left','mobile keeps the original pieces heading');
   assert.equal(await heading.isVisible(),width<=1100,'Pieces left heading visibility matches the responsive layout');
   assert.equal(await seat.locator('.player-longest-road').count(),1,'longest road remains public');
   const route=seat.locator('.player-longest-road .player-stat-label');assert.equal(await route.textContent(),'Longest road');
   assert.equal(await route.evaluate(label=>{const range=document.createRange();range.selectNodeContents(label);return range.getClientRects().length;}),1,'Longest road label stays on one line');
  }
  if(width===390){
   assert.equal(await page.locator('#turn-card #sound-toggle').count(),1,'mobile keeps sound in the original turn card');
   assert.equal(await page.locator('#turn-card #game-restart, #turn-card #game-change-map, #turn-card #local-restart, #turn-card #local-change-map').count(),4,'mobile keeps management controls in the original turn card');
   assert.equal(await page.locator('#turn-action-clock #turn-clock-pause').count(),1,'mobile keeps pause in the original board clock');
   assert.equal(await page.locator('#page-controls > #sound-toggle, #page-controls > #turn-clock-pause, #page-controls > #game-restart, #page-controls > #game-change-map, #page-controls > #local-restart, #page-controls > #local-change-map').count(),0,'mobile header does not duplicate relocated controls');
   check('Mobile control placement remains in the original game surfaces');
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
