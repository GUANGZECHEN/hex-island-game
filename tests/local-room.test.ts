import test from 'node:test';
import assert from 'node:assert/strict';
import { createLocalRoomSettings } from '../src/game/ui/local-room.ts';
import { createGame } from '../src/game/rules/state.ts';

test('local lobby keeps the selected map independent of seat and bot counts',()=>{
 for(let count=2;count<=6;count++){
  for(const bots of [0,count-1]){
   const settings=createLocalRoomSettings(24680,bots>0?2:count,bots,'classic',undefined,'expanded-5-6');
   assert.equal(settings.totalPlayers,count);assert.equal(settings.boardLayout,'expanded-5-6');
   assert.equal(settings.ids.length,count);
   if(bots>0){
    assert.equal(settings.humanId,'Player 1');assert.equal(settings.ids[0],'Player 1');
    assert.equal(settings.ids[1],bots===1?'Bot':'Bot 1');
    assert.deepEqual(settings.botIds,Array.from({length:bots},(_,i)=>bots===1?'Bot':`Bot ${i+1}`));
   }else{
    assert.equal(settings.humanId,null);
    assert.deepEqual(settings.ids,Array.from({length:count},(_,i)=>`Player ${i+1}`));
   }
   assert.equal(createGame(settings.seed,settings.ids,undefined,{boardLayout:settings.boardLayout}).board.hexes.length,24);
  }
 }
 for(const count of [2,3,4])assert.equal(createLocalRoomSettings(1,count,0).boardLayout,'standard');
 for(const count of [5,6]){
  assert.throws(()=>createLocalRoomSettings(1,count,0),/Standard board supports 2–4/);
  assert.throws(()=>createLocalRoomSettings(1,2,count-1),/Standard board supports 2–4/);
 }
});
test('local room validates seed and player settings before starting',()=>{
 for(const seed of [-1,2**32,NaN,1.5])assert.throws(()=>createLocalRoomSettings(seed,3,0),/seed/i);
 for(const playerCount of [0,1,7,3.5])assert.throws(()=>createLocalRoomSettings(1,playerCount,0),/players/);
 for(const bots of [-1,6,1.5])assert.throws(()=>createLocalRoomSettings(1,3,bots),/bots/);
});
test('new local round can recreate clean initial state on same map with identical participants',()=>{
 const settings=createLocalRoomSettings(81234,2,1,'classic',undefined,'expanded-5-6');
 const first=createGame(settings.seed,settings.ids,undefined,{boardLayout:settings.boardLayout});
 first.players[0].hand.brick=3;
 first.buildings['v-test']={playerId:'Player 1',kind:'settlement'};
 first.turn=8;
 const next=createGame(settings.seed,settings.ids,undefined,{boardLayout:settings.boardLayout});
 assert.deepEqual(next.board,first.board);
 assert.deepEqual(next.players.map(p=>p.id),settings.ids);
 assert.equal(next.phase,'setup-settlement');
 assert.equal(next.turn,0);
 assert.deepEqual(next.buildings,{});
 assert.equal(next.players[0].hand.brick,0);
});

test('co-op bot game assigns the human the city seat while hotseat keeps its identities',()=>{
 const bot=createLocalRoomSettings(10,2,1,'harbor-coop');
 assert.deepEqual(bot.ids,['Bot','Player 1']);
 assert.equal(bot.humanId,'Player 1');
 assert.deepEqual(bot.botIds,['Bot']);
 const hotseat=createLocalRoomSettings(10,2,0,'harbor-coop');
 assert.deepEqual(hotseat.ids,['Player 1','Player 2']);
 assert.equal(hotseat.humanId,null);
 assert.deepEqual(hotseat.botIds,[]);
 assert.throws(()=>createLocalRoomSettings(10,2,0,'harbor-coop',undefined,'expanded-5-6'),/Classic/);
});

test('Twin Capes is selectable at every Classic table size with mandatory ships',()=>{
 for(let count=2;count<=6;count++){
  for(const bots of [0,count-1]){
   const settings=createLocalRoomSettings(42,count,bots,'classic',{catchUp:true,ships:false},'twin-capes');
   assert.equal(settings.boardLayout,'twin-capes');assert.equal(settings.ids.length,count);
   assert.deepEqual(settings.rules,{catchUp:true,ships:true});
   const game=createGame(settings.seed,settings.ids,undefined,{boardLayout:settings.boardLayout,mode:settings.mode,rules:settings.rules});
   assert.equal(game.board.layout,'twin-capes');assert.equal(game.board.piratePortEdgeId,undefined);
   assert.equal(game.board.hexes.find(hex=>hex.hexId===game.board.robberHexId)?.terrain,'desert');
  }
 }
 assert.throws(()=>createLocalRoomSettings(42,2,0,'harbor-coop',undefined,'twin-capes'),/Classic/);
});

test('Lakeheart supports two to six local players and always enables ships',()=>{
 for(let count=2;count<=6;count++)for(const bots of [0,count-1]){
  const settings=createLocalRoomSettings(42,count,bots,'classic',{catchUp:true,ships:false},'lakeheart');
  assert.equal(settings.totalPlayers,count);assert.equal(settings.boardLayout,'lakeheart');assert.equal(settings.rules.ships,true);
  const game=createGame(settings.seed,settings.ids,undefined,{boardLayout:settings.boardLayout,mode:settings.mode,rules:settings.rules});
  assert.equal(game.board.hexes.length,25);assert.equal(game.board.version,'lakeheart-v1');
  assert.equal(game.board.hexes.find(h=>h.hexId===game.board.robberHexId)?.terrain,'desert');
 }
 assert.throws(()=>createLocalRoomSettings(1,2,0,'harbor-coop',undefined,'lakeheart'),/Classic/);
});
