import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from '../src/game/rules/state.ts';
import {developmentDeck} from '../src/game/rules/development-stock.ts';
import {applyBuildCommand} from '../src/game/rules/build.ts';
import {applyEconomyCommand} from '../src/game/rules/economy.ts';
import {createIslandBoard} from '../src/game/board/geometry.ts';

test('versioned richman decks preserve legacy and define v2',()=>{
 const deck=developmentDeck(true,2);assert.equal(deck.length,25);assert.equal(deck.filter(c=>c==='knight').length,11);assert.ok(!deck.includes('hibernate'));assert.ok(deck.includes('missile')&&deck.includes('upgrade'));
 const legacy=developmentDeck(true,1);assert.equal(legacy.length,25);assert.equal(legacy.filter(c=>c==='knight').length,12);assert.ok(legacy.includes('hibernate'));
});
test('missile over cap and upgrade keep settlement supply nonnegative',()=>{
 const s=createGame(7,['a','b','c'],undefined,{rules:{catchUp:false,ships:false,richmanCards:true}});s.currentSeat=0;s.turn=3;s.phase='action';
 s.richmanDeckVersion=2;s.deck=developmentDeck(true,2);
 const vertices=createIslandBoard(s.board.layout,s.board.version).vertices.slice(0,6).map(v=>v.id);
 for(const v of vertices.slice(0,5))s.buildings[v]={playerId:'b',kind:'settlement'};s.buildings[vertices[5]]={playerId:'b',kind:'city'};s.players[1].settlements=0;s.players[1].cities=3;s.players[0].cards=[{type:'missile',boughtTurn:1}];
 const after=applyEconomyCommand(s,{type:'play-card',playerId:'a',card:'missile',vertexId:vertices[5]});assert.equal(after.players[1].settlements,0);assert.equal(after.players[1].cities,4);assert.equal(after.players[1].hand.grain,1);assert.equal(after.players[1].hand.ore,2);assert.equal(after.lastDevelopmentEffect?.targetPlayerId,'b');assert.equal(s.buildings[vertices[5]].kind,'city');
 after.currentSeat=1;after.playedDevelopment=false;after.players[1].cards=[{type:'upgrade',boughtTurn:1}];const upgraded=applyEconomyCommand(after,{type:'play-card',playerId:'b',card:'upgrade',vertexId:vertices[0]});assert.equal(upgraded.players[1].settlements,0);assert.equal(upgraded.players[1].hand.grain,0);assert.equal(upgraded.players[1].hand.ore,1);assert.equal(upgraded.buildings[vertices[0]].kind,'city');upgraded.players[1].hand.grain=2;upgraded.players[1].hand.ore=3;const ordinary=applyBuildCommand(upgraded,{type:'build-city',playerId:'b',vertexId:vertices[1]});assert.equal(ordinary.players[1].settlements,1);assert.equal(ordinary.buildings[vertices[1]].kind,'city');
});

test('upgrade validates resources, ownership, city supply, cooldown and one card per turn atomically',()=>{
 const s=createGame(7,['a','b','c'],undefined,{rules:{catchUp:false,ships:false,richmanCards:true}});s.currentSeat=0;s.turn=3;s.phase='action';s.richmanDeckVersion=2;s.deck=developmentDeck(true,2);const [v,w]=createIslandBoard(s.board.layout,s.board.version).vertices;s.buildings[v.id]={playerId:'a',kind:'settlement'};s.buildings[w.id]={playerId:'b',kind:'settlement'};s.players[0].hand.grain=1;s.players[0].hand.ore=1;s.players[0].cards=[{type:'upgrade',boughtTurn:1}];
 const attempt=(x:typeof s,id:string)=>applyEconomyCommand(x,{type:'play-card',playerId:'a',card:'upgrade',vertexId:id});
 for(const mutate of [(x:typeof s)=>{x.players[0].hand.grain=0},(x:typeof s)=>{x.players[0].cities=0},(x:typeof s)=>{x.players[0].cards[0].boughtTurn=3},(x:typeof s)=>{x.playedDevelopment=true}]){const x=structuredClone(s);mutate(x);const before=structuredClone(x);assert.throws(()=>attempt(x,v.id));assert.deepEqual(x,before);}
 const before=structuredClone(s);assert.throws(()=>attempt(s,w.id));assert.throws(()=>attempt(s,'missing'));assert.deepEqual(s,before);assert.equal(attempt(s,v.id).buildings[v.id].kind,'city');
});
