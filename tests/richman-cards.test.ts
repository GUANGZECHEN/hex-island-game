import {developmentDeck} from '../src/game/rules/development-stock.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, RESOURCES, type Development, type GameState } from '../src/game/rules/state.ts';
import { applyEconomyCommand } from '../src/game/rules/economy.ts';
import { applyTurnCommand, calculateDiceProduction, effectiveTurnActor } from '../src/game/rules/turn.ts';
import { createIslandBoard } from '../src/game/board/geometry.ts';
import { updateLongestRoute } from '../src/game/rules/build.ts';
const hand=(n=0)=>({lumber:n,brick:0,wool:0,grain:0,ore:0});
function game(card?:Development):GameState {
 const s=createGame(7,['a','b','c'],undefined,{rules:{catchUp:false,ships:false,richmanCards:true}});
 s.currentSeat=0;s.phase='action';s.turn=3;s.richmanDeckVersion=card==='hibernate'?1:3;s.deck=developmentDeck(true,s.richmanDeckVersion);for(const p of s.players)p.cards=[];if(card)s.players[0].cards=[{type:card,boughtTurn:2}];return s;
}
const play=(s:GameState,card:Exclude<Development,'victory-point'>,extra:object={})=>applyEconomyCommand(s,{type:'play-card',playerId:'a',card,...extra},()=>0);
const size=(s:GameState)=>s.players.map(p=>RESOURCES.reduce((n,r)=>n+p.hand[r],0));
test('optional deck and disabled cards',()=>{
 const s=game();assert.equal(s.deck.length,25);assert.equal(s.deck.filter(c=>c==='knight').length,10);assert.equal(s.deck.filter(c=>c==='gem').length,3);assert.ok(!s.deck.includes('victory-point'));
 for(const c of ['monopoly','equalize-rich','equalize-poor','swap-terrain','earthquake','controlled-roll','upgrade','missile'])assert.equal(s.deck.filter(x=>x===c).length,1);
 const classic=createGame(7,['a','b']);assert.equal(classic.deck.filter(c=>c==='knight').length,14);
 s.rules!.richmanCards=false;for(const card of ['equalize-rich','equalize-poor','swap-terrain','earthquake','hibernate','controlled-roll'] as const){s.players[0].cards=[{type:card,boughtTurn:1}];assert.throws(()=>play(s,card,{hexId:s.board.hexes[0].hexId}));}
});
test('equalization freezes totals, conserves ledger, validates caster threshold and cooldown',()=>{
 for(const card of ['equalize-rich','equalize-poor'] as const){const s=game(card);s.players[0].hand=hand(3);s.players[1].hand=hand(7);s.players[2].hand=hand(1);const before=structuredClone(s);const next=play(s,card);assert.deepEqual(size(next),card==='equalize-rich'?[7,7,7]:[1,1,1]);for(const r of RESOURCES)assert.equal(next.bank[r]+next.players.reduce((n,p)=>n+p.hand[r],0),before.bank[r]+before.players.reduce((n,p)=>n+p.hand[r],0));assert.deepEqual(s,before);s.players[0].hand=hand(2);assert.throws(()=>play(s,card));s.players[0].cards[0].boughtTurn=3;assert.throws(()=>play(s,card));}
});
test('terrain swap changes future production only on clone',()=>{
 const s=game('swap-terrain');const a=s.board.hexes.find(h=>h.resource&&h.token)!;const b=s.board.hexes.find(h=>h.resource&&h.resource!==a.resource&&h.token)!;const geom=createIslandBoard(s.board.layout,s.board.version);const vertex=geom.hexes.find(h=>h.id===a.hexId)!.vertexIds[0];s.buildings[vertex]={playerId:'a',kind:'settlement'};s.board.robberHexId=b.hexId;const before=structuredClone(s),next=play(s,'swap-terrain',{hexIds:[a.hexId,b.hexId]});assert.equal(next.board.hexes.find(h=>h.hexId===a.hexId)!.resource,b.resource);assert.deepEqual(s,before);assert.notDeepEqual(calculateDiceProduction(s,a.token!),calculateDiceProduction(next,a.token!));assert.throws(()=>play(s,'swap-terrain',{hexIds:[a.hexId,a.hexId]}));
});
test('earthquake removes boundary roads once, returns pieces, grants per road, updates route',()=>{
 const s=game('earthquake');const hex=createIslandBoard(s.board.layout,s.board.version).hexes[0];for(const [i,e] of hex.edgeIds.slice(0,3).entries()){s.roads[e]=i===2?'b':'a';s.players[i===2?1:0].roads--;}const next=play(s,'earthquake',{hexId:hex.id});assert.equal(Object.keys(next.roads).length,0);assert.equal(next.players[0].roads,15);assert.equal(next.players[1].roads,15);assert.equal(next.players[0].hand.lumber,2);assert.equal(next.players[1].hand.lumber,1);assert.equal(next.longestHolder,null);assert.throws(()=>play(s,'earthquake',{hexId:'bad'}));
});
test('controlled rolls stage and resolve once with valid dice',()=>{
 for(const total of [2,3,4,5,9,10,11,12]){const s=game('controlled-roll');s.phase='roll';const staged=play(s,'controlled-roll',{total});assert.equal(staged.pendingControlledRoll,total);const next=applyTurnCommand(staged,{type:'roll',playerId:'a'},()=>0);assert.equal(next.dice![0]+next.dice![1],total);assert.ok(next.dice!.every(x=>x>=1&&x<=6));assert.equal(next.pendingControlledRoll,undefined);assert.throws(()=>applyTurnCommand(next,{type:'roll',playerId:'a'}));}const s=game('controlled-roll');s.phase='roll';assert.throws(()=>play(s,'controlled-roll',{total:7}));
});
test('sleep seven permits discards then caster robber selection and automatic theft',()=>{
 let s=game('hibernate');s=play(s,'hibernate',{targetPlayerId:'b'});s.currentSeat=1;s.turn=4;s.phase='roll';s.players[1].cards=[{type:'knight',boughtTurn:1}];assert.throws(()=>applyEconomyCommand(s,{type:'play-card',playerId:'b',card:'knight'}));s.players[1].hand=hand(8);let calls=0;s=applyTurnCommand(s,{type:'roll',playerId:'b'},()=>calls++===0?0:5);assert.equal(s.phase,'discard');s=applyTurnCommand(s,{type:'discard',playerId:'b',cards:hand(4)});assert.equal(s.phase,'robber');assert.equal(effectiveTurnActor(s),'a');const hex=createIslandBoard(s.board.layout,s.board.version).hexes.find(h=>h.id!==s.board.robberHexId)!;s.players[2].hand=hand(3);s.buildings[hex.vertexIds[0]]={playerId:'c',kind:'settlement'};assert.throws(()=>applyTurnCommand(s,{type:'move-robber',playerId:'b',hexId:hex.id}));const next=applyTurnCommand(s,{type:'move-robber',playerId:'a',hexId:hex.id},()=>0);assert.equal(next.phase,'roll');assert.equal(next.currentSeat,2);assert.equal(next.players[1].hand.lumber,5);assert.equal(next.players[2].hand.lumber,2);assert.equal(next.sleepMarks!.b,undefined);assert.deepEqual(next.dice,[1,6]);
});
test('sleep non-seven grants production and catch-up then skips exactly one turn',()=>{
 let s=game('hibernate');s=play(s,'hibernate',{targetPlayerId:'b'});s.currentSeat=1;s.turn=4;s.phase='roll';s.rules!.catchUp=true;
 const hex=s.board.hexes.find(h=>h.token===2&&h.hexId!==s.board.robberHexId)!;const board=createIslandBoard(s.board.layout,s.board.version);const vertex=board.hexes.find(h=>h.id===hex.hexId)!.vertexIds[0];s.buildings[vertex]={playerId:'b',kind:'settlement'};
 for(const v of board.vertices.filter(v=>v.id!==vertex).slice(0,5))s.buildings[v.id]={playerId:'a',kind:'settlement'};
 const previous=s.players[1].hand[hex.resource!];s=applyTurnCommand(s,{type:'roll',playerId:'b'},()=>0);assert.equal(s.phase,'roll');assert.equal(s.currentSeat,2);assert.ok(s.players[1].hand[hex.resource!]>previous);assert.equal(s.catchUpReward?.playerId,'b');assert.equal(s.sleepMarks!.b,undefined);assert.equal(s.lastRollPayout?.playerId,'b');
});
test('sleep seven without victim automatically advances after all players discard',()=>{
 let s=game('hibernate');s=play(s,'hibernate',{targetPlayerId:'b'});s.currentSeat=1;s.turn=4;s.phase='roll';s.players[0].hand=hand(8);s.players[1].hand=hand(8);let i=0;s=applyTurnCommand(s,{type:'roll',playerId:'b'},()=>i++===0?0:5);s=applyTurnCommand(s,{type:'discard',playerId:'a',cards:hand(4)});assert.equal(s.phase,'discard');s=applyTurnCommand(s,{type:'discard',playerId:'b',cards:hand(4)});const hex=s.board.hexes.find(h=>h.hexId!==s.board.robberHexId)!;s=applyTurnCommand(s,{type:'move-robber',playerId:'a',hexId:hex.hexId},()=>0);assert.equal(s.phase,'roll');assert.equal(s.currentSeat,2);assert.deepEqual(s.victims,[]);
});
test('ordinary end clears dice; sleeping player cannot claim victory before roll',()=>{
 let s=game();s.dice=[2,3];s=applyTurnCommand(s,{type:'end-turn',playerId:'a'});assert.equal(s.dice,null);
 s=game('hibernate');s=play(s,'hibernate',{targetPlayerId:'b'});s.currentSeat=1;s.phase='roll';s.players[1].cards=Array.from({length:10},()=>({type:'victory-point',boughtTurn:0}));assert.throws(()=>applyEconomyCommand(s,{type:'claim-victory',playerId:'b'}));
});
test('equalize poor draws uniformly among actual cards, not resource types',()=>{
 const s=game('equalize-poor');s.players[0].hand=hand(1);s.players[1].hand={lumber:3,brick:2,wool:0,grain:0,ore:0};s.players[2].hand=hand(1);
 const draws=[3,0,0,0];const next=applyEconomyCommand(s,{type:'play-card',playerId:'a',card:'equalize-poor'},()=>draws.shift()!);
 assert.deepEqual(next.players[1].hand,{lumber:0,brick:1,wool:0,grain:0,ore:0});
});
test('sleep seven may randomly steal from caster but never the roller',()=>{
 let s=game('hibernate');s=play(s,'hibernate',{targetPlayerId:'b'});s.currentSeat=1;s.phase='roll';s.turn=4;s.players[0].hand=hand(3);s.players[1].hand=hand(2);s.players[2].hand=hand(4);
 let i=0;s=applyTurnCommand(s,{type:'roll',playerId:'b'},()=>i++===0?0:5);const geom=createIslandBoard(s.board.layout,s.board.version);const hex=geom.hexes.find(h=>h.id!==s.board.robberHexId)!;
 for(const [index,id] of ['a','b','c'].entries())s.buildings[hex.vertexIds[index]]={playerId:id,kind:'settlement'};
 s=applyTurnCommand(s,{type:'move-robber',playerId:'a',hexId:hex.id},()=>0);assert.equal(s.players[0].hand.lumber,2);assert.equal(s.players[1].hand.lumber,3);assert.equal(s.players[2].hand.lumber,4);
});

test('quake handles a shared edge once and transfers the longest road award',()=>{
 const s=game('earthquake');const board=createIslandBoard(s.board.layout,s.board.version);
 const shared=board.edges.find(e=>e.hexIds.length===2)!;const hex=board.hexes.find(h=>h.id===shared.hexIds[0])!;const forbidden=new Set(hex.edgeIds);
 function path(start:string,length:number,excluded:Set<string>):string[]|null {
  if(!length)return [];
  for(const edge of board.edges){if(excluded.has(edge.id)||!edge.vertexIds.includes(start))continue;excluded.add(edge.id);const next=edge.vertexIds.find(v=>v!==start)!;const tail=path(next,length-1,excluded);excluded.delete(edge.id);if(tail)return [edge.id,...tail];}return null;
 }
 const other=board.edges.find(e=>e.id!==shared.id&&forbidden.has(e.id)&&e.vertexIds.includes(shared.vertexIds[1]))!;const outside=other.vertexIds.find(v=>v!==shared.vertexIds[1])!;
 const a=[shared.id,other.id,...path(outside,4,new Set(forbidden))!];
 let b:string[]|null=null;for(const v of board.vertices){b=path(v.id,5,new Set([...forbidden,...a]));if(b)break;}assert.ok(b);
 for(const id of a)s.roads[id]='a';for(const id of b)s.roads[id]='b';s.players[0].roads-=a.length;s.players[1].roads-=b.length;updateLongestRoute(s);assert.equal(s.longestHolder,'a');
 const next=play(s,'earthquake',{hexId:hex.id});assert.equal(next.roads[shared.id],undefined);assert.equal(next.players[0].roads,s.players[0].roads+2);assert.equal(next.players[0].hand.lumber,2);assert.equal(next.players[1].roads,s.players[1].roads);assert.equal(next.longestHolder,'b');
});
