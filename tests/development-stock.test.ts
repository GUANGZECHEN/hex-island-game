import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createGame } from '../src/game/rules/state.ts';
import { developmentStock } from '../src/game/rules/development-stock.ts';
import { applyEconomyCommand } from '../src/game/rules/economy.ts';
import { projectState, projectSpectatorState } from '../src/game/network/authority.ts';

test('stock follows purchases and exhaustion; playing never returns cards to the deck',()=>{
 let s=createGame(3,['a','b']);
 assert.deepEqual(developmentStock(s.deck),{knight:14,'road-building':2,invention:2,monopoly:2,'victory-point':5});
 s.phase='action';s.currentSeat=0;s.turn=2;s.deck=['monopoly'];Object.assign(s.players[0].hand,{wool:1,grain:1,ore:1});
 s=applyEconomyCommand(s,{type:'buy-card',playerId:'a'});
 assert.deepEqual(developmentStock(s.deck),{knight:0,'road-building':0,invention:0,monopoly:0,'victory-point':0});
 s.turn++;s=applyEconomyCommand(s,{type:'play-card',playerId:'a',card:'monopoly',resource:'ore'});
 assert.equal(developmentStock(s.deck).monopoly,0);
});

test('both public views receive aggregate stock but no deck order or opponents’ cards',()=>{
 const s=createGame(4,['a','b']);s.deck=['knight','monopoly'];s.players[0].cards=[{type:'victory-point',boughtTurn:1}];
 for(const view of [projectState(s,'b',0,'g'),projectSpectatorState(s,0,'g')]){
  assert.deepEqual(view.public.developmentStock,{knight:1,'road-building':0,invention:0,monopoly:1,'victory-point':0});
  assert.ok(!('deck' in view.public));assert.ok(view.public.players.every(p=>!('cards' in p)));
  assert.ok(!JSON.stringify(view).includes('boughtTurn'));
 }
});

test('bank is public, compact, and missing older host aggregates are unavailable',()=>{
 const html=readFileSync('index.html','utf8'),ui=readFileSync('src/game-ui.ts','utf8'),css=readFileSync('src/development-bank.css','utf8');
 assert.ok(html.indexOf('id="private-hand-card"')<html.indexOf('id="development-bank"'));
 assert.ok(html.indexOf('id="development-bank"')<html.indexOf('id="board-action-pane"'));
 assert.match(ui,/projection \? projection\.public\.developmentStock : developmentStock\(s\.deck,!!s\.rules\?\.richmanCards\)/);
 assert.match(ui,/unavailable/);assert.match(css,/@media\(max-width:1100px\)/);assert.match(ui,/attachDevelopmentHelp/);
});


test('room setup and reset hide stale stock; game render restores it by mode',()=>{
 const ui=readFileSync('src/game-ui.ts','utf8');
 const entry=ui.slice(ui.indexOf('function enterNetworkRoom()'),ui.indexOf('function renderNetworkLobby('));
 const lobby=ui.slice(ui.indexOf('function renderNetworkLobby('),ui.indexOf("document.addEventListener('hex-room-map-updated'"));
 const reset=ui.slice(ui.indexOf('},reset:()=>'),ui.indexOf('},snapshot:('));
 for(const part of [entry,lobby,reset])assert.ok(part.includes("el('development-bank').hidden=true"));
 assert.ok(ui.includes("stockPanel.hidden=!usesDevelopmentCards(s)"));
});
