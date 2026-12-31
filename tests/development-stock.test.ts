import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createGame, type Development } from '../src/game/rules/state.ts';
import { developmentCardCounts, developmentDeck, developmentTypes } from '../src/game/rules/development-stock.ts';
import { HostAuthority, projectState, projectSpectatorState } from '../src/game/network/authority.ts';

test('catalogue has fixed Classic and Richman types independent of deck composition',()=>{
 assert.deepEqual(developmentTypes(),['knight','road-building','invention','monopoly','victory-point']);
 assert.deepEqual(developmentTypes(true,3),['knight','gem','road-building','invention','monopoly','equalize-rich','equalize-poor','swap-terrain','earthquake','controlled-roll','upgrade','missile']);
 assert.deepEqual(developmentCardCounts(),{knight:14,'road-building':2,invention:2,monopoly:2,'victory-point':5});
 assert.deepEqual(developmentCardCounts(true,3),{knight:10,gem:3,'road-building':2,invention:2,'victory-point':0,monopoly:1,'equalize-rich':1,'equalize-poor':1,'swap-terrain':1,earthquake:1,hibernate:0,'controlled-roll':1,upgrade:1,missile:1});
 const classicDeck=developmentDeck(),richmanDeck=developmentDeck(true,3);
 assert.ok(classicDeck.slice(0,14).every(card=>card==='knight'));assert.deepEqual(classicDeck.slice(14,20),['monopoly','monopoly','road-building','road-building','invention','invention']);
 assert.ok(richmanDeck.slice(0,10).every(card=>card==='knight'));assert.deepEqual(richmanDeck.slice(10,18),['gem','gem','gem','road-building','road-building','invention','invention','monopoly']);
});

test('different purchased cards are indistinguishable to other players and spectators',()=>{
 for(const richmanCards of [false,true]){
  const state=createGame(4,['a','b'],undefined,{rules:{catchUp:false,ships:false,richmanCards}});
  state.phase='action';state.currentSeat=0;state.turn=2;
  Object.assign(state.players[0].hand,{wool:1,grain:1,ore:1});
  const first:Development='knight',second:Development=richmanCards?'earthquake':'monopoly';
  const variant=structuredClone(state);state.deck=[first,second];variant.deck=[second,first];
  const hosts=[state,variant].map(s=>new HostAuthority('g',s,()=>0));
  const views=(host:HostAuthority)=>[host.snapshot('b'),host.spectatorSnapshot()];
  assert.deepEqual(views(hosts[0]),views(hosts[1]));
  for(const host of hosts){
   for(const view of views(host)){
    assert.equal(view.public.deckCount,2);assert.ok(!('developmentStock' in view.public));
    assert.ok(!('deck' in view.public));assert.ok(view.public.players.every(p=>!('cards' in p)));
   }
   const result=host.receive('a',JSON.stringify({protocol:1,gameId:'g',revision:0,commandId:'buy',sender:'a',command:{type:'buy-card',playerId:'a'}}));
   assert.equal(result.ok,true);
  }
  assert.deepEqual(views(hosts[0]),views(hosts[1]));
  for(const view of views(hosts[0])){assert.equal(view.public.deckCount,1);assert.ok(!JSON.stringify(view.public).includes('boughtTurn'));if(view.private)assert.deepEqual(view.private.cards,state.players[1].cards);}
  assert.equal(hosts[0].snapshot('a').private.cards.at(-1)!.type,first);
  assert.equal(hosts[1].snapshot('a').private.cards.at(-1)!.type,second);
  assert.deepEqual(hosts[0].checkpoint().state.deck,[second]);
 }
});

test('public projections do not expose the deck or private faces',()=>{
 const s=createGame(4,['a','b']);s.deck=['knight','monopoly'];s.players[0].cards=[{type:'victory-point',boughtTurn:1}];
 for(const view of [projectState(s,'b',0,'g'),projectSpectatorState(s,0,'g')]){
  assert.equal(view.public.deckCount,2);assert.ok(!('developmentStock' in view.public));
  assert.ok(!('deck' in view.public));assert.ok(view.public.players.every(p=>!('cards' in p)));
  assert.ok(!JSON.stringify(view).includes('boughtTurn'));
 }
});

test('bank shows total and a static catalogue with help, ignoring legacy stock fields',()=>{
 const html=readFileSync('index.html','utf8'),ui=readFileSync('src/game-ui.ts','utf8'),css=readFileSync('src/development-bank.css','utf8');
 assert.ok(html.indexOf('id="private-hand-card"')<html.indexOf('id="development-bank"'));
 assert.ok(html.indexOf('id="development-bank"')<html.indexOf('id="board-action-pane"'));
 const panel=ui.slice(ui.indexOf("const stockPanel=el('development-bank')"),ui.indexOf("el('cards').hidden=!usesDevelopmentCards(s)"));
 assert.match(panel,/projection\?\.public\.deckCount \?\? s\.deck\.length/);
 assert.match(panel,/developmentTypes\(!!s\.rules\?\.richmanCards,/);
 assert.match(panel,/developmentCardCounts\(!!s\.rules\?\.richmanCards,/);
 assert.match(panel,/development-bank-count/);
 assert.doesNotMatch(panel,/developmentStock|depleted/);
 assert.match(css,/@media\(max-width:1100px\)/);assert.match(panel,/attachDevelopmentHelp/);
});

test('room setup and reset hide stale stock; game render restores it by mode',()=>{
 const ui=readFileSync('src/game-ui.ts','utf8');
 const entry=ui.slice(ui.indexOf('function enterNetworkRoom()'),ui.indexOf('function renderNetworkLobby('));
 const lobby=ui.slice(ui.indexOf('function renderNetworkLobby('),ui.indexOf("document.addEventListener('hex-room-map-updated'"));
 const reset=ui.slice(ui.indexOf('},reset:()=>'),ui.indexOf('},snapshot:('));
 for(const part of [entry,lobby,reset])assert.ok(part.includes("el('development-bank').hidden=true"));
 assert.ok(ui.includes('stockPanel.hidden=!usesDevelopmentCards(s)'));
});
