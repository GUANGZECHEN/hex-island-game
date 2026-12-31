import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,applySetupCommand} from '../src/game/rules/state.ts';
import {developmentTypes,developmentCardCounts,developmentDeck} from '../src/game/rules/development-stock.ts';
import {validateRichmanState} from '../src/game/network/recovery.ts';
import {applyEconomyCommand} from '../src/game/rules/economy.ts';
import {HostAuthority} from '../src/game/network/authority.ts';
import {createIslandBoard} from '../src/game/board/geometry.ts';
import {developmentHelp} from '../src/game/ui/icons.ts';

const counts={knight:7,gem:3,'road-building':3,invention:3,monopoly:1,'swap-terrain':2,earthquake:3,missile:3};
const game=(n:number)=>createGame(31,Array.from({length:n},(_,i)=>'p'+i),()=>0,{boardLayout:n>4?'expanded-5-6':'standard',rules:{catchUp:false,ships:false,richmanCards:true}});
test('v4 initial catalogue and standalone gift are distinct',()=>{
 assert.deepEqual(developmentTypes(true),Object.keys(counts));
 assert.deepEqual(developmentCardCounts(true),counts);
 assert.equal(developmentDeck(true).length,25);
 assert.doesNotMatch(developmentHelp('gem',false,false,4),/升级/);
 assert.match(developmentHelp('gem',false,false,4),/开局/);
 assert.ok(createGame(31,['a','b']).players.every(p=>p.cards.length===0));
});
for(let n=2;n<=6;n++)test('v4 gives everyone one Gem outside the deck, available before the first roll for '+n+' players',()=>{
 let s=game(n);assert.equal(s.richmanDeckVersion,4);
 const gift=[{type:'gem',boughtTurn:0}];
 for(const p of s.players)assert.deepEqual(p.cards,gift);
 for(const [card,count] of Object.entries(counts))assert.equal(s.deck.filter(c=>c===card).length,count);
 assert.equal(s.deck.length,25);
 const board=createIslandBoard(s.board.layout,s.board.version);
 for(let i=0;i<2*n;i++){
  const playerId=s.players[s.currentSeat].id;
  const vertexId=board.vertices.find(v=>!s.buildings[v.id]&&!board.edges.some(e=>e.vertexIds.includes(v.id)&&e.vertexIds.some(id=>s.buildings[id])))!.id;
  s=applySetupCommand(s,{type:'place-settlement',playerId,vertexId});
  const edgeId=board.edges.find(e=>e.vertexIds.includes(vertexId))!.id;
  s=applySetupCommand(s,{type:'place-road',playerId,edgeId});
 }
 assert.equal(s.phase,'roll');assert.equal(s.turn,1);
 const id=s.players[s.currentSeat].id;
 const play={type:'play-card',playerId:id,card:'gem',resource:'brick'} as const;
 const hand=s.players[s.currentSeat].hand.brick;
 const next=applyEconomyCommand(s,play);
 assert.equal(next.players[next.currentSeat].hand.brick,hand+1);
 assert.equal(next.deck.length,25);assert.equal(next.phase,'roll');
 assert.equal(next.players[next.currentSeat].cards.length,0);
 assert.throws(()=>applyEconomyCommand(next,play));
 const saved=new HostAuthority('test',next,()=>0,0,()=>0).checkpoint();
 const resume=HostAuthority.fromRecovery(saved,()=>0,()=>0);
 assert.deepEqual(resume.checkpoint().state.players.map(p=>p.cards),next.players.map(p=>p.cards));
 assert.equal(resume.spectatorSnapshot().private,null);
});
test('retired actions and pending rolls cannot enter v4 through commands or recovery',()=>{
 for(const card of ['equalize-rich','equalize-poor','controlled-roll','upgrade'] as const){
  const s=game(3);s.turn=2;s.phase='roll';s.players[0].cards.push({type:card,boughtTurn:1});
  assert.throws(()=>validateRichmanState(s));
  assert.throws(()=>applyEconomyCommand(s,{type:'play-card',playerId:'p0',card,total:9}),/deck version/);
 }
 const x=game(2);x.phase='roll';x.turn=2;x.playedDevelopment=true;x.pendingControlledRoll=9;
 assert.throws(()=>validateRichmanState(x));
});
