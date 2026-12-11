// Browser geometry and accessible help for the public development stock.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { readFile, writeFile, rm } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { join } from 'node:path';
const root=process.env.GAME_SOURCE_ROOT||process.cwd();
const source='src/__development-stock-fixture.ts', html='__development-stock-fixture.html';
const url='http://127.0.0.1:4187/hex-island-game/'+html+'?renderer=2d';
const fixture=`
import { projectSpectatorState as stockFixtureProjectSpectator } from './game/network/authority.ts';
(window as any).__stockFixture={load(spectator=false){
 clearBotTimer();clearSupplement();boardRenderer?.clearRoll();networkRevision=0;localBotIds.clear();activeLocalRoom=null;
 const next=createGame(24681,['Player 1','Player 2'],()=>0,{rules:{catchUp:false,ships:false}});next.phase='action';next.currentSeat=0;next.turn=2;next.deck=['knight','monopoly'];next.players[0].cards=[{type:'knight',boughtTurn:0}];
 state=next;viewer=spectator?'Watcher':'Player 1';remote=spectator?{canPause:()=>false} as unknown as BrowserGame:null;projection=spectator?stockFixtureProjectSpectator(next,0,'fixture'):null;localPaused=false;localPauseAt=0;localActionDeadlines.clear();targetMode=null;discardSubmitted=false;log=[];publicActivity='Fixture';lastTurnCue='2:0';pendingActivityAlert='';pendingRollPresentation=null;
 el('pass').hidden=true;el('game').hidden=false;enterGame(true);render();
}};`;
let server,browser;
try{
 const ui=await readFile(join(root,'src/game-ui.ts'),'utf8'),index=await readFile(join(root,'index.html'),'utf8');
 await writeFile(join(root,source),ui+'\n'+fixture);await writeFile(join(root,html),index.replace('/src/game-ui.ts','/'+source));
 server=spawn(process.execPath,[join(root,'node_modules/vite/bin/vite.js'),'--host','127.0.0.1','--port','4187','--strictPort'],{cwd:root,stdio:'ignore'});
 let ready=false;for(let i=0;i<100;i++){try{if((await fetch(url)).ok){ready=true;break;}}catch{}await delay(100);}assert.ok(ready);
 browser=await chromium.launch({headless:true,args:['--disable-gpu']});const page=await browser.newPage({viewport:{width:1280,height:900},reducedMotion:'reduce'});
 await page.goto(url,{waitUntil:'networkidle'});await page.evaluate(()=>window.__stockFixture.load());
 const bank=page.locator('#development-bank');assert.equal(await bank.locator('.development-bank-tile').count(),5);assert.deepEqual(await bank.locator('.development-bank-tile strong').allTextContents(),['1','0','0','1','0']);
 for(const selector of ['#development-bank [data-development="knight"]','#cards .development-chip','.development-action-button[data-development="knight"]']){
  const item=page.locator(selector).first();await item.scrollIntoViewIfNeeded();await item.hover();const tooltip=page.locator('[role="tooltip"]');await tooltip.waitFor({state:'visible'});assert.match(await tooltip.innerText(),/robber/i);
  const rect=await tooltip.boundingBox();assert.ok(rect.x>=0&&rect.y>=0&&rect.x+rect.width<=1280&&rect.y+rect.height<=900,JSON.stringify(rect));
  await item.focus();assert.ok(await item.getAttribute('aria-describedby'));await page.mouse.move(0,0);await item.focus();assert.equal(await tooltip.isVisible(),true);
 }
 await page.setViewportSize({width:1280,height:350});
 const shortTile=bank.locator('[data-development="knight"]');await shortTile.scrollIntoViewIfNeeded();await shortTile.hover();
 const shortRect=await page.locator('[role="tooltip"]').boundingBox();assert.ok(shortRect.y>=0&&shortRect.y+shortRect.height<=350,JSON.stringify(shortRect));
 for(const width of [400,390,320]){await page.setViewportSize({width,height:900});await delay(100);assert.ok(await bank.evaluate(node=>node.scrollWidth<=node.clientWidth+1));assert.ok(await bank.locator('.development-bank-tile').evaluateAll(nodes=>nodes.every(node=>node.getBoundingClientRect().height<50)));assert.equal(await page.locator('[role="tooltip"]').count(),0);}
 await page.setViewportSize({width:1280,height:900});await page.evaluate(()=>window.__stockFixture.load(true));assert.equal(await page.locator('#private-hand-card').isVisible(),false);assert.equal(await bank.isVisible(),true);
 console.log('PASS development stock, spectator visibility, tooltip geometry and mobile fit');
}catch(error){console.error(error?.stack||error);process.exitCode=1;}finally{await browser?.close();server?.kill('SIGTERM');await rm(join(root,source),{force:true});await rm(join(root,html),{force:true});}
