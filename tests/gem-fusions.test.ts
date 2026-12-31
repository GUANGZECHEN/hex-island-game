import {developmentDeck} from '../src/game/rules/development-stock.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame, type GameState, type Development} from '../src/game/rules/state.ts';
import {createIslandBoard} from '../src/game/board/geometry.ts';
import {applyEconomyCommand} from '../src/game/rules/economy.ts';
import {applyTurnCommand} from '../src/game/rules/turn.ts';
import {quakeHexes} from '../src/game/rules/gem.ts';
import {specialIds, specialCommand, type SpecialTarget} from '../src/game/ui/special-target.ts';
import {HostAuthority} from '../src/game/network/authority.ts';
import {validateSavedBoard,validateRichmanState,validateDevelopmentMetadata} from '../src/game/network/recovery.ts';
import {staticBoardKey} from '../src/game/board/three/model.ts';
import {gemPlay} from '../src/game/bot/richman.ts';
import {playedDevelopment} from '../src/game/ui/activity.ts';

function game(card:Development){
 const s=createGame(22,['a','b','c'],()=>0,{rules:{catchUp:false,ships:true,richmanCards:true},boardLayout:'expanded-expanded'});
 s.phase='action';s.currentSeat=0;s.turn=7;
 if(['upgrade','controlled-roll','equalize-rich','equalize-poor'].includes(card)){
  s.richmanDeckVersion=3;s.deck=developmentDeck(true,3);for(const p of s.players)p.cards=[];
 }
 s.players[0].cards=[];
 for(const type of ['gem',card] as const){
  s.players[0].cards.push({type,boughtTurn:1});s.deck.splice(s.deck.indexOf(type),1);
 }
 return s;
}
const board=(s:GameState)=>createIslandBoard(s.board.layout,s.board.version);
function play(s:GameState,extra:object={}){
 const card=s.players[0].cards[1].type as Exclude<Development,'victory-point'>;
 const result=applyEconomyCommand(s,{type:'play-card',playerId:'a',card,fused:true,...extra},()=>0);
 assert.deepEqual(result.playedCards,['gem',card]);assert.equal(result.players[0].cards.length,0);
 assert.equal(result.playedDevelopment,true);validateRichmanState(result);validateSavedBoard(result);
 return result;
}
test('Gem alone is private, costs one play, and the single-use and cooldown rules cover both cards',()=>{
 const s=game('knight');const after=applyEconomyCommand(s,{type:'play-card',playerId:'a',card:'gem',resource:'ore'});
 assert.equal(after.players[0].hand.ore,1);assert.deepEqual(after.playedCards,['gem']);assert.equal(after.lastDevelopmentEffect?.resource,undefined);validateRichmanState(after);
 assert.throws(()=>applyEconomyCommand(after,{type:'play-card',playerId:'a',card:'knight'}));
 for(const i of [0,1]){const x=game('road-building');x.players[0].cards[i].boughtTurn=7;assert.throws(()=>play(x),/unavailable|combination/);}
 for(const card of ['monopoly','controlled-roll','equalize-poor','equalize-rich','gem'] as const)assert.throws(()=>play(game(card)),/combination/);
});
test('Knight blocks the chosen hex, monopolizes first, then steals from an eligible neighbor and resumes roll',()=>{
 const s=game('knight');s.phase='roll';s.players[0].knights=2;
 const h=s.board.hexes.find(h=>h.resource==='ore')!,v=board(s).hexes.find(t=>t.id===h.hexId)!.vertexIds[0];
 s.buildings[v]={kind:'city',playerId:'b'};s.players[1].hand.ore=2;s.players[1].hand.brick=1;s.players[2].hand.ore=4;
 assert.throws(()=>play(s,{hexId:s.board.robberHexId}));
 const a=play(s,{hexId:h.hexId,resource:'brick'});
 assert.equal(a.armyHolder,'a');assert.equal(a.players[0].knights,3);assert.equal(a.board.robberHexId,h.hexId);
 assert.deepEqual(a.players.map(p=>p.hand.ore),[6,0,0]);assert.deepEqual(a.victims,['b']);assert.equal(a.phase,'steal');
 const b=applyTurnCommand(a,{type:'steal',playerId:'a',victimId:'b'},()=>0);
 assert.equal(b.players[0].hand.brick,1);assert.equal(b.phase,'roll');s.players[1].hand.brick=0;
 assert.equal(play(s,{hexId:h.hexId}).phase,'roll');
});
test('Gem road building and invention count as one action with limits and repeats',()=>{
 const r=game('road-building');assert.equal(play(r).freeRoads,4);r.players[0].roads=2;assert.equal(play(r).freeRoads,2);
 const s=game('invention');assert.throws(()=>play(s,{resources:['ore','ore']}));
 assert.equal(play(s,{resources:Array(5).fill('ore')}).players[0].hand.ore,5);
 assert.equal(playedDevelopment('A played Road Building + Gem · 高速公路.'),'road-building');
 const choice=gemPlay(s,'a')!;assert.equal(applyEconomyCommand(s,choice).players[0].hand.ore,3);
});
test('Swap modes keep geometry and recover, illegal token distributions and non-Gem modes fail',()=>{
 const s=game('swap-terrain'),a=s.board.hexes.find(h=>h.resource)!,b=s.board.hexes.find(h=>h.resource&&h.resource!==a.resource&&h.token!==a.token)!;
 const hexIds=[a.hexId,b.hexId];
 for(const swapMode of ['numbers','terrain','both']){
  const result=play(s,{swapMode,hexIds});const moved=result.board.hexes.find(h=>h.hexId===a.hexId)!;
  assert.equal(moved.token,swapMode==='terrain'?a.token:b.token);assert.equal(moved.resource,swapMode==='numbers'?a.resource:b.resource);
  assert.equal(staticBoardKey(s.board),staticBoardKey(result.board));moved.token=7;assert.throws(()=>validateSavedBoard(result));
 }
 assert.throws(()=>play(s,{hexIds}));assert.throws(()=>play(s,{hexIds,swapMode:'both',fused:undefined}),/swap mode/);
});
test('Quake resolves the union of all inland or coastal hex edges once and validates public road metadata',()=>{
 const s=game('earthquake'),g=board(s);
 for(const n of [1,2,3]){
  const vertexId=g.vertices.find(v=>quakeHexes(s,v.id).length===n)!.id;
  const edges=new Set(quakeHexes(s,vertexId).flatMap(t=>t.edgeIds));
  s.roads=Object.fromEntries([...edges].map(e=>[e,'b']));s.players[1].roads=15-edges.size;
  const result=play(s,{vertexId});assert.deepEqual(result.roads,{});assert.equal(result.players[1].roads,15);
  assert.equal(result.players[1].hand.lumber,edges.size);assert.equal(result.lastDevelopmentEffect?.hexIds?.length,n);
  const roads=result.lastDevelopmentEffect!.roads!;roads.push(roads[0]);assert.throws(()=>validateRichmanState(result));
 }
});
test('District upgrade pays for every owned settlement or none and ignores cities and opposing houses',()=>{
 const s=game('upgrade'),h=board(s).hexes[0];const [a,,b,,c]=h.vertexIds;
 s.buildings[a]={kind:'settlement',playerId:'a'};s.buildings[b]={kind:'settlement',playerId:'a'};s.buildings[c]={kind:'city',playerId:'b'};
 const draft:SpecialTarget={turn:7,card:'upgrade',playerId:'a',fused:true};
 s.players[0].hand.grain=2;s.players[0].hand.ore=1;assert.ok(!specialIds(s,draft).includes(h.id));assert.throws(()=>play(s,{hexId:h.id}));
 s.players[0].hand.ore=2;s.players[0].cities=1;assert.throws(()=>play(s,{hexId:h.id}));s.players[0].cities=4;
 const x=play(s,specialCommand(draft,h.id));assert.deepEqual(x.lastDevelopmentEffect?.vertexIds,[a,b]);assert.equal(x.players[0].cities,2);
 assert.equal(x.players[0].hand.ore+x.players[0].hand.grain,0);assert.deepEqual(x.buildings[c],s.buildings[c]);
});
test('Nuke removes cities or villages, leaves roads alone and permits later rebuilding on the same vertex',()=>{
 for(const kind of ['city','settlement','ship'] as const){
  const s=game('missile'),h=board(s).hexes[0],vertexId=h.vertexIds[0];
  s.buildings[vertexId]={playerId:'b',kind};s.players[1].cities=3;s.roads[h.edgeIds[0]]='a';
  if(kind==='ship'){assert.throws(()=>play(s,{vertexId}));continue;}
  const x=play(s,{vertexId});assert.equal(x.buildings[vertexId],undefined);assert.deepEqual(x.roads,s.roads);
  assert.equal(x.players[1].hand.ore,kind==='city'?2:0);assert.equal(x.players[1].hand.grain,kind==='city'?2:0);
  x.buildings[vertexId]={playerId:'c',kind:'settlement'};validateRichmanState(x);
  if(kind==='city'){
   const y=applyEconomyCommand(s,{type:'play-card',card:'missile',playerId:'a',vertexId});
   assert.equal(y.buildings[vertexId].kind,'settlement');assert.equal(y.players[1].hand.ore,1);assert.equal(y.players[1].hand.grain,1);
  }
 }
});
test('Online fusion is atomic, public, replay safe and survives recovery with both cards consumed',()=>{
 const s=game('swap-terrain'),host=new HostAuthority('richman',s,()=>0,0,()=>0);
 const command={type:'play-card',card:'swap-terrain',playerId:'a',fused:true,swapMode:'numbers',hexIds:s.board.hexes.filter(h=>h.resource).slice(0,2).map(h=>h.hexId)};
 const body=JSON.stringify({protocol:1,gameId:'richman',revision:0,commandId:'combo',sender:'a',command});
 assert.ok(host.receive('a',body).ok);host.receive('a',body);const snapshot=host.spectatorSnapshot().public;
 assert.deepEqual(snapshot.playedCards,['gem','swap-terrain']);validateDevelopmentMetadata(snapshot as unknown as GameState);
 const saved=host.checkpoint();assert.equal(saved.state.players[0].cards.length,0);HostAuthority.fromRecovery(saved,()=>0,()=>0);
 saved.state.playedCards[0]='knight';assert.throws(()=>HostAuthority.fromRecovery(saved,()=>0,()=>0));
});
