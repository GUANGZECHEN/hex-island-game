// Real two-client restart checks against the disposable local room backend.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {join} from 'node:path';
const root=process.env.GAME_SOURCE_ROOT||process.cwd();
const frontend='http://127.0.0.1:4195/hex-island-game/?renderer=2d',backend='http://127.0.0.1:8794';
let worker,vite,browser,hostContext,guestContext;
async function waitForServer(url,options,ready){
 for(let i=0;i<150;i++){try{if(ready(await fetch(url,options)))return;}catch{}await delay(200);}
 throw new Error('Local QA server did not start');
}
try{
 worker=spawn(process.execPath,[join(root,'signaling/node_modules/wrangler/bin/wrangler.js'),'dev','--local','--ip','127.0.0.1','--port','8794','--config','wrangler.qa.jsonc'],{cwd:join(root,'signaling'),stdio:'ignore',detached:true});
 vite=spawn(process.execPath,[join(root,'node_modules/vite/bin/vite.js'),'--host','127.0.0.1','--port','4195','--strictPort'],{cwd:root,env:{...process.env,VITE_SIGNALING_URL:backend},stdio:'ignore',detached:true});
 await Promise.all([waitForServer(backend+'/rooms',{method:'OPTIONS',headers:{Origin:'http://127.0.0.1:4195','Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'content-type'}},response=>response.status===204),waitForServer(frontend,undefined,response=>response.ok)]);
 browser=await chromium.launch({headless:true,args:['--disable-gpu']});hostContext=await browser.newContext();guestContext=await browser.newContext();
 const local=await browser.newPage();
 const workers=[];local.on('worker',w=>workers.push(w.url()));
 await local.goto(frontend);await local.locator('#local-room-create').click();
 const localSeed=local.locator('#seed');
 const changed=async(page,id,before)=>{
  await page.waitForFunction(({id,before})=>document.getElementById(id).value!==before,{id,before},{timeout:15000});
  return page.locator('#'+id).inputValue();
 };
 await local.locator('#local-randomize-map').click();
 let previous=await changed(local,'seed','1');
 assert.ok(workers.some(url=>url.includes('balance.worker')));
 await local.locator('#seats').selectOption('3');
 previous=await changed(local,'seed',previous);
 await local.locator('#local-board-version').selectOption('expanded-expanded');
 await local.locator('#local-bot-count').selectOption('5');
 await local.waitForFunction(()=>!document.querySelector('#start').inert);
 assert.match(await local.locator('#seed-balance option:checked').textContent(),/6 players/);
 await local.locator('#seed-balance').selectOption('competitive');
 await local.waitForFunction(()=>!document.querySelector('#start').inert);
 assert.notEqual(await localSeed.inputValue(),previous);
 await localSeed.fill('983');await local.locator('#local-bot-count').selectOption('1');
 assert.equal(await localSeed.inputValue(),'983');
 await local.locator('#start').click();await local.locator('#local-restart').click();
 await local.locator('#local-map-draft-random').click();
 await changed(local,'local-map-draft-seed','983');
 await local.locator('#local-map-cancel').click();
 assert.match(await local.locator('#game-status').textContent(),/Seed 983/);
 await local.close();
 console.log('PASS balanced worker, hotseat, bots, manual seed, restart cancellation');
 const host=await hostContext.newPage(),guest=await guestContext.newPage();
 await host.goto(frontend,{waitUntil:'networkidle'});await host.locator('#room-create').click();
 await host.waitForFunction(()=>document.querySelector('#room-invite')?.value?.length>0,null,{timeout:20000});
 const invite=await host.locator('#room-invite').inputValue();
 const room=await host.evaluate(()=>JSON.parse(localStorage.getItem('hex-room-recovery-v1')).room);
 await guest.goto(invite,{waitUntil:'domcontentloaded'});
 for(const page of [host,guest])await page.waitForFunction(()=>document.querySelector('#lobby')?.textContent?.includes('Player 2: connected'),null,{timeout:20000});
 assert.equal(await guest.locator('#room-seed-balance').isVisible(),false);
 await host.locator('#room-randomize-map').click();
 const two=await changed(host,'room-seed','1');
 await guest.waitForFunction(seed=>document.querySelector('#room-seed').value===seed,two);
 const third=await browser.newPage();await third.goto(invite);
 const three=await changed(host,'room-seed',two);
 assert.match(await host.locator('#room-seed-balance option:checked').textContent(),/3 players/);
 await third.locator('#room-role').selectOption('spectator');
 const back=await changed(host,'room-seed',three);
 assert.match(await host.locator('#room-seed-balance option:checked').textContent(),/2 players/);
 for(const page of [guest,third])await page.waitForFunction(seed=>document.querySelector('#room-seed').value===seed,back);
 await third.close();
 await host.locator('#room-seed').fill('1');await host.locator('#room-seed').dispatchEvent('change');
 await guest.waitForFunction(()=>document.querySelector('#room-seed').value==='1');
 console.log('PASS host-only balanced selection, player joins and spectator switch');
 const credential=await guest.evaluate(room=>localStorage.getItem(`hex-seat:${room}`),room);assert.ok(credential);
 async function start(seed,developmentExpected){
  await host.locator('#room-ready').click();await guest.locator('#room-ready').click();
  await host.waitForFunction(()=>!document.querySelector('#room-start').disabled,null,{timeout:15000});await host.locator('#room-start').click();
  for(const page of [host,guest]){await page.waitForFunction(seed=>document.querySelector('#game-status')?.textContent?.includes(`Seed ${seed}`),seed,{timeout:15000});await page.waitForFunction(expected=>document.querySelector('#development-bank')?.hidden===!expected,developmentExpected,{timeout:15000});}
 }
 async function restart(){
  host.once('dialog',dialog=>dialog.accept());await host.locator('#game-restart').click();
  for(const page of [host,guest])await page.waitForFunction(()=>document.body.classList.contains('room-configuring')&&document.querySelector('#room-map-lobby')?.getClientRects().length>0,null,{timeout:15000});
  for(const page of [host,guest])assert.equal(await page.locator('#development-bank').isHidden(),true,'development stock is hidden in the lobby');
  assert.equal(await host.locator('#room-start').isDisabled(),true);
  assert.equal(await host.locator('#room-ready').textContent(),'Mark ready');assert.equal(await guest.locator('#room-ready').textContent(),'Mark ready');
  for(const id of ['room-game-mode','room-board-version','room-seed','room-rule-catch-up','room-rule-ships','room-rule-richman'])assert.equal(await guest.locator('#'+id).isDisabled(),true);
  assert.equal(await guest.locator('#game-restart').isVisible(),false);assert.equal(await guest.locator('#room-restart').isVisible(),false);
  assert.ok((await host.locator('#room-invite').inputValue())===invite,'room invitation is unchanged');
  assert.ok((await guest.evaluate(room=>localStorage.getItem(`hex-seat:${room}`),room))===credential,'player seat is unchanged');
 }
 assert.equal(await host.locator('#room-rule-richman').isChecked(),false);assert.equal(await guest.locator('#room-rule-richman').isDisabled(),true);
 await host.locator('#room-ready').click();await guest.locator('#room-ready').click();await host.waitForFunction(()=>!document.querySelector('#room-start').disabled,null,{timeout:15000});
 await host.locator('#room-rule-richman').check();await guest.waitForFunction(()=>document.querySelector('#room-rule-richman').checked,null,{timeout:15000});
 for(const page of [host,guest])await page.waitForFunction(()=>document.querySelector('#room-ready').textContent==='Mark ready',null,{timeout:15000});assert.equal(await host.locator('#room-start').isDisabled(),true);
 await start(1,true);
 for(const page of [host,guest]){const bank=page.locator('#development-bank');assert.equal(await page.locator('#cards [data-card-type="gem"] .development-count').textContent(),'1');assert.equal(await bank.locator('.development-bank-tile').count(),8);assert.equal(await bank.locator(':scope > strong').innerText(),'Development cards left: 25');assert.deepEqual(await bank.locator('.development-bank-tile').evaluateAll(nodes=>nodes.map(node=>[node.dataset.development,node.querySelector('.development-bank-count')?.textContent])),[['knight','×7'],['gem','×3'],['road-building','×3'],['invention','×3'],['monopoly','×1'],['swap-terrain','×2'],['earthquake','×3'],['missile','×3']]);}
 await restart();assert.equal(await host.locator('#room-rule-richman').isChecked(),true);assert.equal(await guest.locator('#room-rule-richman').isChecked(),true);
 await host.locator('#room-game-mode').selectOption('harbor-coop');await host.locator('#room-seed').fill('67890');await host.locator('#room-seed').dispatchEvent('change');
 for(const page of [host,guest]){await page.waitForFunction(()=>document.querySelector('#room-game-mode').value==='harbor-coop'&&document.querySelector('#room-rule-richman').disabled,null,{timeout:15000});assert.equal(await page.locator('#room-rule-richman').isChecked(),false);}
 await guest.waitForFunction(()=>document.querySelector('#room-game-mode').value==='harbor-coop'&&document.querySelector('#room-board-version').value==='standard'&&document.querySelector('#room-seed').value==='67890',null,{timeout:15000});
 await start(67890,false);await restart();
 await host.locator('#room-game-mode').selectOption('classic');await host.locator('#room-board-version').selectOption('expanded-5-6');
 await host.locator('#room-seed').fill('13579');await host.locator('#room-seed').dispatchEvent('change');
 await host.locator('#room-rule-catch-up').check();await host.locator('#room-rule-ships').check();await host.locator('#room-rule-richman').check();
 await guest.waitForFunction(()=>document.querySelector('#room-game-mode').value==='classic'&&document.querySelector('#room-board-version').value==='expanded-5-6'&&document.querySelector('#room-seed').value==='13579'&&document.querySelector('#room-rule-catch-up').checked&&document.querySelector('#room-rule-ships').checked&&document.querySelector('#room-rule-richman').checked,null,{timeout:15000});
 await start(13579,true);for(const page of [host,guest])assert.equal(await page.locator('#development-bank .development-bank-tile').count(),8);assert.ok((await guest.evaluate(room=>localStorage.getItem(`hex-seat:${room}`),room))===credential,'player seat is unchanged');
 console.log('PASS same-room restart, mode and settings synchronization, readiness and guest permissions');
}catch(error){console.error(String(error?.stack||error).replace(/[A-Za-z0-9_-]{43}/g,'[redacted]'));process.exitCode=1;}
finally{await guestContext?.close();await hostContext?.close();await browser?.close();for(const child of [vite,worker])if(child?.pid)try{process.kill(-child.pid,'SIGTERM');}catch{}}
