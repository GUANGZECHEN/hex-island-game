// Exercise actual controls while checking that unchanged public and private art survives updates.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile,writeFile,rm} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {join} from 'node:path';
const root=process.env.GAME_SOURCE_ROOT||process.cwd(),source='src/__render-stability-fixture.ts',html='__render-stability-fixture.html';
const url='http://127.0.0.1:4188/hex-island-game/'+html+'?renderer=2d';
const fixture=`
(window as any).__renderFixture={
 load(){
  clearBotTimer();clearSupplement();boardRenderer?.clearRoll();remote=null;projection=null;networkRevision=0;localBotIds.clear();activeLocalRoom=null;
  const s=createGame(24681,['Player 1','Player 2'],()=>0,{rules:{catchUp:false,ships:false}});
  s.phase='roll';s.currentSeat=0;s.turn=2;s.deck=['knight','monopoly'];s.players[0].cards=[{type:'knight',boughtTurn:0}];
  s.players[0].cards.push({type:'invention',boughtTurn:0});
  s.players[0].hand={lumber:3,brick:3,wool:6,grain:6,ore:6};
  for(let seed=1;seed<1000;seed++){s.randomState=seed;const r=applyTurnCommand(s,{type:'roll',playerId:'Player 1'});if(r.dice&&r.dice[0]+r.dice[1]!==7)break;}
  state=s;viewer='Player 1';localPaused=false;localPauseAt=0;localActionDeadlines.clear();targetMode=null;discardSubmitted=false;log=[];publicActivity='Fixture';lastTurnCue='2:0';pendingActivityAlert='';pendingRollPresentation=null;
  el('pass').hidden=true;el('game').hidden=false;enterGame(true);render();
 },read(){return structuredClone(state)},render(){render()}
};`;
let server,browser;
try{
 const ui=await readFile(join(root,'src/game-ui.ts'),'utf8'),index=await readFile(join(root,'index.html'),'utf8');
 await writeFile(join(root,source),ui+'\n'+fixture);await writeFile(join(root,html),index.replace('/src/game-ui.ts','/'+source));
 server=spawn(process.execPath,[join(root,'node_modules/vite/bin/vite.js'),'--host','127.0.0.1','--port','4188','--strictPort'],{cwd:root,stdio:'ignore'});
 let ready=false;for(let i=0;i<100;i++){try{if((await fetch(url)).ok){ready=true;break;}}catch{}await delay(100);}assert.ok(ready,'fixture server started');
 browser=await chromium.launch({headless:true,args:['--disable-gpu'],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 const page=await browser.newPage({viewport:{width:1280,height:900},reducedMotion:'reduce'}),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto(url,{waitUntil:'networkidle'});await page.evaluate(()=>window.__renderFixture.load());
 const selectors=['#development-bank .development-bank-tile[data-development="knight"]','#development-bank [data-development-icon="knight"]','#hand .resource-chip[data-resource="wool"]','#hand [data-resource-icon="wool"]','#cards .development-chip','#cards [data-development-icon="knight"]','#piece-supply .player-stat-icon','.player-summary .player-stat-icon','#board svg.island-board','.learn-action-panel button[data-action="card"]','.learn-action-panel button[data-action="card"] .action-cost [data-resource-icon]'];
 const rasterSelectors=['#hand .resource-chip[data-resource="wool"] .tabletop-icon img','#cards .development-chip .development-art img','#piece-supply .tabletop-icon img','.player-summary .tabletop-icon img','.learn-action-panel button[data-action="card"] .tabletop-icon img'];
 await page.waitForFunction(selectors=>selectors.every(selector=>{const image=document.querySelector(selector);return image instanceof HTMLImageElement&&image.complete&&image.naturalWidth>0&&image.parentElement.classList.contains('art-loaded')&&getComputedStyle(image).opacity==='1';}),rasterSelectors,{timeout:15000});
 selectors.push(...rasterSelectors);
 await page.evaluate(selectors=>{window.__stableNodes=selectors.map(s=>{const n=document.querySelector(s);if(!n)throw new Error('Missing identity target '+s);return n;});},selectors);
 const checkRaster=async stage=>{const results=await page.evaluate(selectors=>selectors.map(selector=>{const image=document.querySelector(selector);return image instanceof HTMLImageElement&&image.complete&&image.naturalWidth>0&&image.parentElement.classList.contains('art-loaded')&&getComputedStyle(image).opacity==='1'&&getComputedStyle(image).display!=='none';}),rasterSelectors);assert.deepEqual(results,rasterSelectors.map(()=>true),`${stage}: raster artwork must stay loaded and visible`);};
 const check=async stage=>{const result=await page.evaluate(selectors=>selectors.map((s,i)=>document.querySelector(s)===window.__stableNodes[i]),selectors);assert.deepEqual(result,selectors.map(()=>true),`${stage}: ${JSON.stringify(selectors.filter((_,i)=>!result[i]))}`);};
 await page.evaluate(()=>{document.querySelector('#development-bank .development-bank-tile').focus({preventScroll:true});window.scrollTo(0,Math.min(250,document.documentElement.scrollHeight-innerHeight));window.__beforeScroll=window.scrollY;});
 await page.evaluate(()=>window.__renderFixture.render());await check('unchanged render');await checkRaster('unchanged render');
 assert.equal(await page.evaluate(()=>document.activeElement===window.__stableNodes[0]),true,'focus retained');assert.equal(await page.evaluate(()=>window.scrollY===window.__beforeScroll),true,'scroll retained');
 const before=await page.evaluate(()=>window.__renderFixture.read());
 await page.getByRole('button',{name:'Roll dice',exact:true}).click();
 const rolled=await page.evaluate(()=>window.__renderFixture.read());assert.equal(rolled.phase,'action');assert.notDeepEqual(rolled.dice,before.dice);await check('roll');await checkRaster('roll');
 await page.getByRole('button',{name:'Buy development card',exact:true}).click();
 const bought=await page.evaluate(()=>window.__renderFixture.read());assert.equal(bought.deck.length,rolled.deck.length-1);assert.equal(bought.players[0].hand.wool,rolled.players[0].hand.wool-1);assert.equal(bought.players[0].cards.length,rolled.players[0].cards.length+1);
 await check('purchase and resource update');await checkRaster('purchase and resource update');assert.match(await page.locator('#hand .resource-chip[data-resource="wool"]').getAttribute('aria-label'),new RegExp(`wool: ${bought.players[0].hand.wool}`));
 assert.match(await page.locator('#development-bank > strong').innerText(),/Development cards left:\s*1/);
 assert.match(await page.locator('#cards [data-card-type="knight"]').getAttribute('aria-label'),/Knight:\s*2/i);
 assert.equal(await page.locator('#cards [data-card-type="invention"]').getAttribute('aria-label'),'Invention: 1');
 // A second click must use the latest game state, not a handler captured before the first purchase.
 await page.getByRole('button',{name:'Buy development card',exact:true}).click();
 const boughtAgain=await page.evaluate(()=>window.__renderFixture.read());assert.equal(boughtAgain.deck.length,0);assert.equal(boughtAgain.players[0].cards.length,bought.players[0].cards.length+1);assert.equal(boughtAgain.players[0].hand.wool,bought.players[0].hand.wool-1);await check('second purchase');await checkRaster('second purchase');
 // The newly drawn card's artwork must load after insertion and survive a later render.
 const newCard='#cards .development-art[data-development-icon="monopoly"] img';
 await page.waitForFunction(selector=>{const image=document.querySelector(selector);return image instanceof HTMLImageElement&&image.complete&&image.naturalWidth>0&&image.parentElement.classList.contains('art-loaded')&&getComputedStyle(image).opacity==='1';},newCard,{timeout:15000});
 await page.evaluate(selector=>{window.__newCardImage=document.querySelector(selector);window.__renderFixture.render();},newCard);
 assert.equal(await page.evaluate(selector=>{const image=document.querySelector(selector);return image===window.__newCardImage&&image.complete&&image.naturalWidth>0&&image.parentElement.classList.contains('art-loaded')&&getComputedStyle(image).opacity==='1';},newCard),true,'later-inserted artwork stays loaded and visible');await checkRaster('render after new card');
 await page.setViewportSize({width:375,height:812});await page.evaluate(()=>window.__renderFixture.render());await check('mobile render');assert.ok(await page.evaluate(selectors=>selectors.every(selector=>getComputedStyle(document.querySelector(selector)).display==='none'),rasterSelectors),'mobile raster artwork is intentionally hidden');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
 // Exercise the exchange the player reported, plus both Invention rows.
 const stalk='M12 21V3m0 14-4-3m4 0 4-3m-4 0L8 8m4 0 4-3';
 const checkPlayerTrade=async desktop=>{
  const offer=page.locator('.domestic-trade-card');
  const toggle=offer.locator('summary');
  await toggle.click();
  const wheat=offer.locator('.resource-stepper-name svg.resource-grain:visible path');
  assert.deepEqual(await wheat.evaluateAll(paths=>paths.map(p=>p.getAttribute('d'))),[stalk,stalk],'offer and request both use the original wheat');
  if(desktop)await offer.screenshot({path:join(root,'richman-evidence','player-trade.png')});
  await toggle.click();
 };
 await checkPlayerTrade(false);
 const trade=page.getByRole('button',{name:'Trade 4 wool for 1 grain',exact:true});
 const invention=page.locator('.development-effect').filter({has:page.getByRole('button',{name:'Play Invention',exact:true})});
 const grain=invention.getByRole('button',{name:'Choose grain',exact:true});
 assert.equal(await grain.count(),2);
 for(const control of [trade,grain.first(),grain.last()]){
  assert.equal(await control.locator('svg.resource-icon:visible').count(),control===trade?2:1);
  assert.equal(await control.locator('img:visible').count(),0);
  assert.equal(await control.locator('svg.resource-grain path').getAttribute('d'),stalk);
 }
 await page.setViewportSize({width:1280,height:900});
 await page.evaluate(()=>window.__renderFixture.render());
 await checkPlayerTrade(true);
 const exchange=page.locator('.bank-trade-section');
 const handArt=await page.locator('#hand [data-resource] img').evaluateAll(images=>Object.fromEntries(images.map(img=>[img.closest('[data-resource]').dataset.resource,img.src])));
 const checkArt=async (control,resources)=>{
  const art=control.locator('.art-loaded img');
  await art.nth(resources.length-1).waitFor({state:'visible',timeout:10000});
  const sources=await art.evaluateAll(images=>images.filter(img=>img.getBoundingClientRect().width>20&&getComputedStyle(img).opacity==='1').map(img=>img.src));
  assert.deepEqual(sources,resources.map(r=>handArt[r]));
 };
 const sides=exchange.locator('.bank-trade-side');
 assert.equal(await exchange.locator('img').count(),0,'bank and port exchanges use only line icons');
 assert.equal(await sides.locator('svg.resource-icon:visible').count(),await sides.count());
 const reverse=page.getByRole('button',{name:'Trade 4 grain for 1 wool',exact:true});
 for(const [button,expected] of [[trade,['wool','grain']],[reverse,['grain','wool']]]){
  assert.deepEqual(await button.locator('svg.resource-icon').evaluateAll(icons=>icons.map(i=>i.dataset.resourceIcon)),expected);
  assert.equal(await button.locator('svg.resource-grain path').getAttribute('d'),stalk);
 }
 await page.locator('#hand').screenshot({path:join(root,'richman-evidence','resource-hand.png')});
 for(const choice of await grain.all())await checkArt(choice,['grain']);
 const woolIcon=await trade.locator('svg.resource-wool').elementHandle();
 await page.evaluate(()=>window.__renderFixture.render());
 assert.ok(await trade.locator('svg.resource-wool').evaluate((svg,prior)=>svg===prior,woolIcon),'unchanged exchanges keep their artwork');
 await exchange.screenshot({path:join(root,'richman-evidence','bank-exchange.png')});
 await trade.click();
 const exchanged=(await page.evaluate(()=>window.__renderFixture.read())).players[0].hand;
 assert.deepEqual(exchanged,{...boughtAgain.players[0].hand,wool:0,grain:boughtAgain.players[0].hand.grain+1});
 await grain.first().click();
 await grain.last().click();
 await invention.screenshot({path:join(root,'richman-evidence','invention-choices.png')});
 await invention.getByRole('button',{name:'Play Invention',exact:true}).click();
 assert.equal((await page.evaluate(()=>window.__renderFixture.read())).players[0].hand.grain,exchanged.grain+2);
 assert.match(await page.locator('#public-action').innerText(),/played Invention/);
 assert.deepEqual(errors,[]);console.log('PASS stable artwork, mobile symbols, bank exchange and Invention');
}catch(error){console.error(error?.stack||error);process.exitCode=1;}
finally{await browser?.close();server?.kill('SIGTERM');await rm(join(root,source),{force:true});await rm(join(root,html),{force:true});}
