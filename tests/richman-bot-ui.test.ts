import {developmentDeck} from '../src/game/rules/development-stock.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, type Development } from '../src/game/rules/state.ts';
import { createIslandBoard } from '../src/game/board/geometry.ts';
import { chooseBotCommand } from '../src/game/bot/policy.ts';
import { applyBotCommand } from '../src/game/bot/runner.ts';
import { earthquakeHex, terrainSwap } from '../src/game/bot/richman.ts';
import { specialTargetValid, type SpecialTarget } from '../src/game/ui/special-target.ts';
import { playedDevelopment } from '../src/game/ui/activity.ts';
import { DEVELOPMENT_LABELS } from '../src/game/ui/icons.ts';

function fixture(card:Development){const s=createGame(9,['a','b','c'],undefined,{rules:{catchUp:false,ships:false,richmanCards:true}});s.richmanDeckVersion=card==='hibernate'?1:3;s.deck=developmentDeck(true,s.richmanDeckVersion);for(const p of s.players)p.cards=[];s.currentSeat=0;s.turn=3;s.phase='action';s.players[0].cards=[{type:card,boughtTurn:1}];return s;}
test('controlled roll chooses a productive non-five total and produces a legal command',()=>{
 const s=fixture('controlled-roll');s.phase='roll';const geometry=createIslandBoard(s.board.layout,s.board.version);const tile=s.board.hexes.find(h=>h.resource&&h.hexId!==s.board.robberHexId)!;
 for(const h of s.board.hexes)if(h.token)h.token=6;tile.token=10;
 s.buildings[geometry.hexes.find(h=>h.id===tile.hexId)!.vertexIds[0]]={playerId:'a',kind:'settlement'};
 const command=chooseBotCommand(s,'a')!;assert.equal(command.type,'play-card');if(command.type!=='play-card')return;assert.equal(command.card,'controlled-roll');assert.equal(command.total,10);assert.doesNotThrow(()=>applyBotCommand(s,command));
});
test('earthquake avoids empty and self-damaging targets and chooses positive opponent road loss',()=>{
 const s=fixture('earthquake'),geometry=createIslandBoard(s.board.layout,s.board.version);assert.equal(earthquakeHex(s,'a'),null);assert.notEqual(chooseBotCommand(s,'a')?.type,'play-card');
 const h=geometry.hexes[0];s.roads[h.edgeIds[0]]='a';assert.equal(earthquakeHex(s,'a'),null);
 const isolated=geometry.hexes.find(tile=>!tile.edgeIds.includes(h.edgeIds[0]))!;s.roads[isolated.edgeIds[0]]='b';const target=earthquakeHex(s,'a');assert.ok(target);const chosen=geometry.hexes.find(x=>x.id===target)!;assert.ok(chosen.edgeIds.some(e=>s.roads[e]==='b'));assert.ok(!chosen.edgeIds.some(e=>s.roads[e]==='a'));const command=chooseBotCommand(s,'a')!;assert.doesNotThrow(()=>applyBotCommand(s,command));
});
test('terrain swap requires distinct resources and improves the bots own shortage',()=>{
 const s=fixture('swap-terrain'),board=createIslandBoard(s.board.layout,s.board.version);s.board.robberHexId='';for(const h of s.board.hexes){if(h.resource){h.resource='grain';h.terrain='fields';h.token=6;}}
 const own=board.hexes.find(h=>s.board.hexes.find(t=>t.hexId===h.id)?.resource)!;s.buildings[own.vertexIds[0]]={playerId:'a',kind:'settlement'};s.players[0].hand.grain=5;
 assert.equal(terrainSwap(s,'a'),null);
 const remote=s.board.hexes.find(h=>h.resource&&!board.hexes.find(x=>x.id===h.hexId)!.vertexIds.includes(own.vertexIds[0]))!;remote.resource='ore';remote.terrain='mountains';
 const swap=terrainSwap(s,'a');assert.ok(swap);assert.notEqual(s.board.hexes.find(h=>h.hexId===swap[0])!.resource,s.board.hexes.find(h=>h.hexId===swap[1])!.resource);const command=chooseBotCommand(s,'a')!;assert.equal(command.type,'play-card');assert.doesNotThrow(()=>applyBotCommand(s,command));
});
test('equalizers avoid harming the bot and hibernation targets the public leader',()=>{
 const rich=fixture('equalize-rich');rich.players[0].hand.lumber=5;rich.players[1].hand.lumber=5;rich.players[2].hand.lumber=1;assert.notEqual(chooseBotCommand(rich,'a')?.type,'play-card');
 const poor=fixture('equalize-poor');poor.players[0].hand.lumber=5;poor.players[1].hand.lumber=1;poor.players[2].hand.lumber=1;assert.notEqual(chooseBotCommand(poor,'a')?.type,'play-card');
 const sleep=fixture('hibernate'),board=createIslandBoard(sleep.board.layout,sleep.board.version);sleep.buildings[board.vertices[0].id]={playerId:'b',kind:'settlement'};sleep.buildings[board.vertices[1].id]={playerId:'c',kind:'city'};const command=chooseBotCommand(sleep,'a')!;assert.equal(command.type,'play-card');if(command.type==='play-card')assert.equal(command.targetPlayerId,'c');assert.doesNotThrow(()=>applyBotCommand(sleep,command));
});
test('special board draft survives unrelated updates and pause but not a loss of legality',()=>{
 const s=fixture('swap-terrain');const draft:SpecialTarget={card:'swap-terrain',playerId:'a',turn:s.turn};assert.equal(specialTargetValid(s,'a',draft),true);const unrelated=structuredClone(s);unrelated.players[1].hand.ore++;assert.equal(specialTargetValid(unrelated,'a',draft),true);
 for(const mutate of [(x:typeof s)=>x.turn++, (x:typeof s)=>{x.currentSeat=1;},(x:typeof s)=>{x.phase='robber';},(x:typeof s)=>{x.playedDevelopment=true;},(x:typeof s)=>{x.rules!.richmanCards=false;},(x:typeof s)=>{x.players[0].cards=[];}]){const next=structuredClone(s);mutate(next);assert.equal(specialTargetValid(next,'a',draft),false);}
 const bad={...draft,first:'unknown'};assert.equal(specialTargetValid(s,'a',bad),false);
});
test('card activity identifies every actual special-card label',()=>{for(const card of ['equalize-rich','equalize-poor','swap-terrain','earthquake','hibernate','controlled-roll'] as const){assert.equal(playedDevelopment(`Alice played ${DEVELOPMENT_LABELS[card]}.`),card);assert.equal(playedDevelopment(`Alice played ${card.replaceAll('-',' ')}.`),card);}});
test('equalizer decisions depend on public hand sizes and never opposing card faces',()=>{
 const rich=fixture('equalize-rich');rich.players[0].hand.lumber=3;rich.players[1].hand.lumber=5;rich.players[2].hand.lumber=5;
 const first=chooseBotCommand(rich,'a')!;assert.equal(first.type,'play-card');if(first.type==='play-card')assert.equal(first.card,'equalize-rich');assert.doesNotThrow(()=>applyBotCommand(rich,first));
 const hiddenChanged=structuredClone(rich);hiddenChanged.players[1].hand.lumber=0;hiddenChanged.players[1].hand.ore=5;assert.deepEqual(chooseBotCommand(hiddenChanged,'a'),first);
 const poor=fixture('equalize-poor');poor.players[0].hand.lumber=1;poor.players[1].hand.lumber=3;poor.players[2].hand.lumber=1;const command=chooseBotCommand(poor,'a')!;assert.equal(command.type,'play-card');if(command.type==='play-card')assert.equal(command.card,'equalize-poor');assert.doesNotThrow(()=>applyBotCommand(poor,command));
});
