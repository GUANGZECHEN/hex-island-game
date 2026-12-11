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
async function assertDesktopCompactRoster(p,{seats,ships}){
 assert.equal(await p.locator('#player-strip[data-compact-roster="true"] .compact-player-card').count(),seats,`${seats}-seat desktop mode marks the compact roster`);
 assert.equal(await p.locator('.compact-player-card').count(),seats,`${seats}-seat desktop mode uses compact cards`);
 const metrics=await p.evaluate(()=>{
  const strip=document.querySelector('#player-strip'),column=document.querySelector('.board-player-column');
  const cards=[...document.querySelectorAll('.compact-player-card')].map(card=>{
   const box=card.getBoundingClientRect(),stripBox=strip.getBoundingClientRect(),name=card.querySelector('.player-summary-name'),labels=[...card.querySelectorAll('.player-compact-public-stats .player-stat-label')],values=[...card.querySelectorAll('.player-compact-overview .player-stat-value')],icons=[...card.querySelectorAll('.player-compact-overview .tabletop-icon')];
   const fits=(node,parent)=>{const a=node.getBoundingClientRect(),b=parent.getBoundingClientRect();return a.left>=b.left-1&&a.right<=b.right+1&&a.top>=b.top-1&&a.bottom<=b.bottom+1};
   return {visible:box.width>0&&box.height>0&&box.top>=stripBox.top-1&&box.bottom<=stripBox.bottom+1,nameSize:parseFloat(getComputedStyle(name).fontSize),nameLines:name.getClientRects().length,labelSizes:labels.map(label=>parseFloat(getComputedStyle(label).fontSize)),labelFits:labels.every(label=>fits(label,label.parentElement)),valueSizes:values.map(value=>parseFloat(getComputedStyle(value).fontSize)),valueFits:values.every(value=>fits(value,value.parentElement)),valueBounds:values.map(value=>{const a=value.getBoundingClientRect(),b=value.parentElement.getBoundingClientRect();return {text:value.textContent,left:a.left,right:a.right,cellLeft:b.left,cellRight:b.right,top:a.top,bottom:a.bottom,cellTop:b.top,cellBottom:b.bottom}}),iconSizes:icons.map(icon=>{const r=icon.getBoundingClientRect();return [r.width,r.height]}),top:box.top};
  });
  const leftPieces=[...document.querySelectorAll('.compact-player-card .player-road-left,.compact-player-card .player-settlement-left,.compact-player-card .player-city-left,.compact-player-card .player-ship-count')];
  return {cards,stripOverflow:strip.scrollHeight-strip.clientHeight,columnOverflow:column.scrollHeight-column.clientHeight,details:[...document.querySelectorAll('.compact-player-card .player-details')].map(details=>getComputedStyle(details).display),publicCounts:[...document.querySelectorAll('.compact-player-card .player-compact-public-stats')].map(row=>row.children.length),routeCounts:[...document.querySelectorAll('.compact-player-card .player-compact-route-stats .player-longest-road')].map(()=>1),leftPieceCounts:leftPieces.length,leftPieceVisibleCount:leftPieces.filter(node=>{const box=node.getBoundingClientRect();return box.width>0&&box.height>0&&getComputedStyle(node).display!=='none'}).length,rightPieceCount:document.querySelectorAll('#piece-supply .player-stat').length,awards:[...document.querySelectorAll('.compact-player-card [data-award]')].map(node=>node.dataset.award)};
 });
 const firstFourFit=metrics.cards.slice(0,4).every(card=>card.visible);
 assert.ok(firstFourFit&&metrics.cards.every(card=>card.nameSize>=14&&card.nameLines===1&&card.labelSizes.every(size=>size>=11)&&card.labelFits&&card.valueSizes.every(size=>size>=18)&&card.valueFits&&card.iconSizes.every(([width,height])=>width>=20&&height>=20)),JSON.stringify(metrics));
 if(seats<=4)assert.ok(metrics.stripOverflow<=1,JSON.stringify(metrics));
 assert.ok(metrics.columnOverflow<=1,JSON.stringify(metrics));
 assert.ok(metrics.details.every(display=>display==='none'),'desktop compact mode hides duplicate disclosure content');
 assert.deepEqual(metrics.publicCounts,Array(seats).fill(4));
 assert.deepEqual(metrics.routeCounts,Array(seats).fill(1));
 assert.equal(metrics.leftPieceCounts,seats*(ships?4:3),`${seats}-seat mobile-compatible details retain remaining piece nodes`);
 assert.equal(metrics.leftPieceVisibleCount,0,`${seats}-seat desktop keeps remaining pieces out of the visible left overview`);
 assert.equal(metrics.rightPieceCount,ships?4:3,'private hand owns the remaining piece counters');
 assert.ok(metrics.awards.every(label=>label==='Longest Road'||label==='Largest Army'),'award ownership stays marked in compact counters');
 const lastReachable=await p.evaluate(()=>{const strip=document.querySelector('#player-strip'),last=document.querySelector('#player-strip .compact-player-card:last-child');strip.scrollTop=strip.scrollHeight;const a=last.getBoundingClientRect(),b=strip.getBoundingClientRect();const reachable=a.top>=b.top-1&&a.bottom<=b.bottom+1;strip.scrollTop=0;return reachable;});
 assert.equal(lastReachable,true,`${seats}-seat last card remains reachable through roster scrolling`);
 check(`${seats}-seat desktop compact roster fits with ships ${ships?'on':'off'}`,metrics);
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
   await assertDesktopCompactRoster(four,{seats:4,ships});
  }
  await four.close();
 }
 for(const seats of [2,3,5,6]){
  const compact=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'});
  compact.on('pageerror',error=>report.errors.push(String(error)));
  await startGame(compact,{seats,ships:true,board:seats>4?'expanded-expanded':'standard'});
  for(const height of seats>4?[640,720]:[720]){await compact.setViewportSize({width:1280,height});await delay(120);await assertDesktopCompactRoster(compact,{seats,ships:true});}
  await compact.close();
 }
 await startGame(page);
 assert.equal(await page.locator('#page-controls #sound-toggle').count(),1,'sound control lives in the page header');
 assert.equal(await page.locator('#page-controls #turn-clock-pause').count(),1,'pause control lives in the page header');
 assert.equal(await page.locator('#turn-action-clock #turn-clock-pause').count(),0,'board clock keeps its dimensions without the pause control');
 assert.equal(await page.locator('#turn-card #sound-toggle, #turn-card #game-restart, #turn-card #game-change-map, #turn-card #local-restart, #turn-card #local-change-map').count(),0,'management controls are removed from the turn card');
 assert.equal(await page.locator('#players, #bank, #bonuses').count(),0,'obsolete duplicate player, resource-bank, and bonus panels are not rendered');
 assert.equal(await page.locator('#board-ledger').count(),1,'the left ledger remains available');
 assert.equal(await page.locator('#board-ledger > summary').textContent(),'Log & how to play','the left ledger keeps its Log and how-to-play entry point');
 assert.equal(await page.locator('#board-ledger #log').count(),1,'the left ledger retains the game log');
 assert.equal(await page.locator('#board-ledger #classic-how-to-play').count(),1,'the left ledger retains How to play');
 check('Header controls retain their original IDs and single DOM ownership');
 assert.equal(await page.locator('#player-strip .player-summary').count(),6);
 await page.setViewportSize({width:390,height:844});await delay(200);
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
 await page.setViewportSize({width:1280,height:720});await delay(200);

 await page.getByRole('button',{name:'Build settlement',exact:true}).click();
 await clickBoardTarget(page);
 await page.getByRole('button',{name:'Undo last action',exact:true}).click();
 assert.equal(await page.getByRole('button',{name:'Build settlement',exact:true}).isVisible(),true);
 assert.equal(await page.locator('#game-error').textContent(),'');
 check('Real setup settlement and Undo retain existing interaction');

 for(const [width,height] of [[1920,1080],[1280,720],[390,844],[360,800],[320,700]]){
  await page.setViewportSize({width,height});await delay(200);
  // Details are intentionally hidden on desktop; open them only on mobile,
  // where the original Pieces left disclosure remains the readable surface.
  if(width<=1100)for(let i=0;i<6;i++){
   const details=page.locator('#player-strip .player-details').nth(i);
   if(!await details.evaluate(e=>e.open))await details.locator('summary').click();
  }
  for(let i=0;i<6;i++){
   const seat=page.locator('#player-strip .player-summary').nth(i);await seat.scrollIntoViewIfNeeded();
   assert.equal(await seat.isVisible(),true,`seat ${i+1} reachable at ${width}`);
   const intersects=await seat.evaluate(card=>{const a=card.getBoundingClientRect(),b=card.closest('#player-strip').getBoundingClientRect();return a.right>b.left&&a.left<b.right&&a.bottom>b.top&&a.top<b.bottom;});
   assert.ok(intersects,`seat ${i+1} actually reaches the roster viewport at ${width}`);
   const visibleHandArt=await seat.locator('.player-hand-count').evaluateAll(nodes=>nodes.filter(node=>{const box=node.getBoundingClientRect();return box.width>0&&box.height>0&&getComputedStyle(node).display!=='none'&&node.querySelector('img')&&getComputedStyle(node.querySelector('img')).display!=='none'}).length);
   assert.equal(visibleHandArt,width>1100?1:0,'mobile keeps public resource totals on the compact vector treatment');
   const visibleStatValues=await seat.locator('.player-compact-overview .player-compact-public-stats .player-stat-value').evaluateAll(nodes=>nodes.filter(node=>{const box=node.getBoundingClientRect();return box.width>0&&box.height>0&&getComputedStyle(node).display!=='none'}).map(node=>parseFloat(getComputedStyle(node).fontSize)));
   const sizes=width>1100?visibleStatValues:await seat.locator('.player-public-stats .player-stat-value').evaluateAll(nodes=>nodes.map(n=>parseFloat(getComputedStyle(n).fontSize)));
   assert.equal(sizes.length,4);assert.ok(sizes.every(size=>size>=(width>1100?18:10)),`seat ${i+1} main counts: ${sizes}`);
   assert.equal(await seat.locator('.resource-chip, .resource-icon').count(),0,'public roster never displays resource faces');
   const leftPieces=seat.locator('.player-road-left, .player-settlement-left, .player-city-left, .player-ship-count');
   assert.equal(await leftPieces.count(),4,'mobile and six-seat details retain all remaining piece counters');
   const visibleLeftPieces=await leftPieces.evaluateAll(nodes=>nodes.filter(node=>{const box=node.getBoundingClientRect();return box.width>0&&box.height>0&&getComputedStyle(node).display!=='none'}).length);
   assert.equal(visibleLeftPieces,width>1100?0:4,`remaining-piece visibility matches ${width}px layout`);
   const heading=seat.locator('.player-details-heading');
   assert.equal(await heading.textContent(),'Pieces left','mobile keeps the original pieces heading');
   assert.equal(await heading.isVisible(),width<=1100,'Pieces left heading visibility matches the responsive layout');
   const visibleRoutes=await seat.locator('.player-longest-road').evaluateAll(nodes=>nodes.filter(node=>{const box=node.getBoundingClientRect();return box.width>0&&box.height>0&&getComputedStyle(node).display!=='none'}).length);
   assert.equal(visibleRoutes,1,'one longest-road counter remains visible');
   const routeIndex=await seat.locator('.player-longest-road').evaluateAll(nodes=>nodes.findIndex(node=>{const box=node.getBoundingClientRect();return box.width>0&&box.height>0&&getComputedStyle(node).display!=='none'}));
   const routeText=await seat.locator('.player-longest-road').nth(routeIndex).locator('.player-stat-label').textContent();
   assert.equal(routeText,'Longest road');
   const route=seat.locator('.player-longest-road').nth(routeIndex);
   assert.equal(await route.locator('.player-stat-label').evaluate(label=>{const range=document.createRange();range.selectNodeContents(label);return range.getClientRects().length;}),1,'Longest road label stays on one line');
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
   const rosterOverflow=innerWidth>1100?strip.scrollHeight>strip.clientHeight:strip.scrollWidth>strip.clientWidth;
   const rosterStyle=getComputedStyle(strip);
   const row=document.querySelector('#hand'),bounds=row.getBoundingClientRect();
   const cards=[...row.querySelectorAll('.resource-chip')].map(card=>{
    const r=card.getBoundingClientRect(),name=card.querySelector('.resource-name'),n=name.getBoundingClientRect(),style=getComputedStyle(name);
    const compact=style.display==='none'||style.visibility==='hidden';
    const cardFits=r.left>=bounds.left-1&&r.right<=bounds.right+1&&r.top>=bounds.top-1&&r.bottom<=bounds.bottom+1;
    const nameFits=compact||(n.left>=r.left-1&&n.right<=r.right+1&&n.top>=r.top-1&&n.bottom<=r.bottom+1);
    return {name:name.textContent,visible:!compact&&style.visibility==='visible',fits:cardFits&&nameFits,height:r.height};
   });
   const handStyle=getComputedStyle(row);
   const handIcons=[...row.querySelectorAll('.resource-chip .tabletop-icon')].map(icon=>{
    const box=icon.getBoundingClientRect(),vector=icon.querySelector('.icon'),vectorBox=vector?.getBoundingClientRect(),vectorStyle=vector?getComputedStyle(vector):null;
    return {width:box.width,height:box.height,vectorWidth:vectorBox?.width??0,vectorHeight:vectorBox?.height??0,vectorVisible:!!vector&&vectorStyle?.visibility!=='hidden'&&vectorStyle?.display!=='none',overflow:icon.scrollWidth>icon.clientWidth+1||icon.scrollHeight>icon.clientHeight+1};
   });
   const markers=[...strip.querySelectorAll('.player-marker.with-emblem')].map(marker=>{
    const box=marker.getBoundingClientRect(),emblem=marker.querySelector('[data-seat-emblem]'),emblemBox=emblem?.getBoundingClientRect(),seatText=marker.lastChild,range=document.createRange();
    if(seatText)range.selectNode(seatText);const seatBox=seatText?range.getBoundingClientRect():null;
    const inside=(child)=>!!child&&child.left>=box.left-1&&child.right<=box.right+1&&child.top>=box.top-1&&child.bottom<=box.bottom+1;
    return {width:box.width,height:box.height,emblemVisible:inside(emblemBox)&&!!emblemBox&&emblemBox.width>=8&&emblemBox.height>=8,seatVisible:inside(seatBox),overflow:marker.scrollWidth>marker.clientWidth+1||marker.scrollHeight>marker.clientHeight+1};
   });
   const supply=document.querySelector('#piece-supply');
   const pieces=[...supply.querySelectorAll('.player-stat')].map(piece=>{
    const box=piece.getBoundingClientRect(),icon=piece.querySelector('.tabletop-icon'),value=piece.querySelector('.player-stat-value'),label=piece.querySelector('.player-stat-label'),range=document.createRange();
    range.selectNodeContents(label);const labelRect=range.getBoundingClientRect(),iconRect=icon.getBoundingClientRect();
    return {label:label.textContent,valueSize:parseFloat(getComputedStyle(value).fontSize),labelSize:parseFloat(getComputedStyle(label).fontSize),iconWidth:iconRect.width,iconHeight:iconRect.height,top:box.top,width:box.width,labelLines:range.getClientRects().length,labelFits:labelRect.left>=box.left-1&&labelRect.right<=box.right+1};
   });
    const rasterVisible=[...document.querySelectorAll('#game .tabletop-icon-image,#game .development-art-image')].filter(image=>{const box=image.getBoundingClientRect(),style=getComputedStyle(image);return box.width>0&&box.height>0&&style.display!=='none'&&style.visibility!=='hidden'}).length;
    return {overflow:document.documentElement.scrollWidth>innerWidth+1,rosterOverflow,rosterColumns:rosterStyle.gridTemplateColumns.split(/\s+/).filter(Boolean).length,cards,pieces,handDirection:handStyle.flexDirection,handChipDirections:[...row.querySelectorAll('.resource-chip')].map(chip=>getComputedStyle(chip).flexDirection),handOverflow:row.scrollWidth>row.clientWidth+1,handChipHeights:cards.map(card=>card.height),handIcons,markers,rasterVisible};
  });
  assert.equal(metrics.overflow,false,`no document overflow at ${width}`);if(width<=1100)assert.equal(metrics.rosterOverflow,false,`mobile roster stays in the original two-column flow at ${width}`);
  assert.equal(metrics.cards.length,5);assert.deepEqual(metrics.cards.map(c=>c.name),['Wood','Brick','Wool','Wheat','Ore']);
   assert.ok(metrics.cards.every(c=>c.fits&&c.visible===(width>1100)),JSON.stringify(metrics));
  if(width<=1100){
   assert.equal(metrics.rosterColumns,2,`mobile roster remains two columns at ${width}`);
   assert.equal(metrics.handDirection,'row',`mobile private hand stays inline at ${width}`);
   assert.ok(metrics.handChipDirections.every(direction=>direction==='row'),`mobile hand chips keep icon/count inline at ${width}: ${metrics.handChipDirections}`);
   assert.equal(metrics.handOverflow,false,`mobile private hand does not overflow at ${width}`);
   assert.ok(metrics.handChipHeights.every(height=>height<=40),`mobile hand chips stay compact at ${width}: ${metrics.handChipHeights}`);
   assert.ok(metrics.handIcons.every(icon=>icon.width>=12&&icon.width<=20&&icon.height>=12&&icon.height<=20&&icon.vectorWidth>=10&&icon.vectorHeight>=10&&icon.vectorVisible&&!icon.overflow),`mobile hand keeps visible bounded SVG icons at ${width}: ${JSON.stringify(metrics.handIcons)}`);
   assert.ok(metrics.markers.every(marker=>marker.emblemVisible&&marker.seatVisible&&!marker.overflow),`mobile seat markers retain emblem and number at ${width}: ${JSON.stringify(metrics.markers)}`);
  }
  assert.deepEqual(metrics.pieces.map(p=>p.label),['Road','House','City','Ship']);
  assert.ok(metrics.pieces.every(p=>p.valueSize>=(width>1100?20:10)&&p.labelSize>=(width>1100?13:8)&&p.iconWidth>=(width>1100?24:12)&&p.iconHeight>=(width>1100?24:12)&&p.labelLines===1&&p.labelFits),JSON.stringify(metrics.pieces));
  if(width>1100)assert.ok(metrics.pieces.every(p=>Math.abs(p.top-metrics.pieces[0].top)<1&&Math.abs(p.width-metrics.pieces[0].width)<1),'four equal desktop supply columns');
  await page.waitForFunction(()=>[...document.querySelectorAll('#game .tabletop-icon')].every(icon=>icon.classList.contains('art-loaded')&&icon.querySelector('img')?.naturalWidth>0),null,{timeout:15000});
  const loadedFiles=await page.locator('#game .tabletop-icon img').evaluateAll(images=>images.map(image=>new URL(image.currentSrc).pathname.split('/').pop()));
  for(const name of ['wood','brick','wool','wheat','ore','road','settlement','city','ship','cards','development','knight','victory'])assert.ok(loadedFiles.some(file=>file.startsWith(name+'-')&&file.endsWith('.webp')),`${name} illustration must load`);
  if(width<=1100)assert.equal(metrics.rasterVisible,0,`no raster art is visible at ${width}`);
  check(`Six seats, compact mobile or illustrated desktop hand fit ${width}x${height}`,metrics);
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
