import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, type GameState, type Hand } from '../src/game/rules/state.ts';
import { createIslandBoard } from '../src/game/board/geometry.ts';
import { generateBoardSetup, GENERATOR_VERSION } from '../src/game/board/setup.ts';
import { chooseBotCommand } from '../src/game/bot/policy.ts';
import { applyBotCommand } from '../src/game/bot/runner.ts';
import { bestShip, savingGoal, settlementScore } from '../src/game/bot/strategy.ts';
import { legalTargetIds } from '../src/game/rules/legal.ts';

const hand=(p:Partial<Hand>={}):Hand=>({lumber:0,brick:0,wool:0,grain:0,ore:0,...p});
function fixture(layout:'standard'|'expanded-5-6'|'twin-capes'|'lakeheart'='standard', archived=false):GameState {
 const s=createGame(71,['Human','Bot'],undefined,{boardLayout:layout,rules:{ships:true,catchUp:false}});
 if(archived)s.board=generateBoardSetup(71,'twin-capes',GENERATOR_VERSION);
 s.currentSeat=1;s.phase='action';s.turn=5;
 s.buildings[s.board.ports[0].vertexIds[0]]={playerId:'Bot',kind:'settlement'};
 s.players[1].hand=hand({lumber:2,brick:2,ore:2});
 return s;
}

test('bots rank legal harbors and build three ships while settlement pieces remain on every enabled map',()=>{
 for(const [layout,archived] of [['standard',false],['expanded-5-6',false],['twin-capes',false],['twin-capes',true],['lakeheart',false]] as const){
  let s=fixture(layout,archived);s.players[1].hand=hand({lumber:6,brick:6,ore:6});
  for(let i=0;i<3;i++){
   const targets=legalTargetIds(s,'Bot','ship'),command=chooseBotCommand(s,'Bot');
   assert.ok(command?.type==='build-ship');assert.ok(s.players[1].settlements>0);
   assert.ok(targets.includes(command.vertexId));
   for(const v of targets)assert.ok(settlementScore(s,'Bot',command.vertexId)>=settlementScore(s,'Bot',v)-1e-9);
   s=applyBotCommand(s,command);
  }
  assert.equal(Object.values(s.buildings).filter(b=>b.kind==='ship'&&b.playerId==='Bot').length,3);
 }
});

test('ship saving survives a turn cycle without spending on roads or cards',()=>{
 let s=fixture();s.players[1].hand=hand({lumber:2,brick:2,ore:1,wool:1,grain:1});
 // Prevent an immediately buildable settlement: the reachable road has no unoccupied target.
 assert.equal(savingGoal(s,'Bot')?.kind,'ship');
 const end=chooseBotCommand(s,'Bot');assert.equal(end?.type,'end-turn');
 s=applyBotCommand(s,end!);
 assert.deepEqual(s.players[1].hand,hand({lumber:2,brick:2,ore:1,wool:1,grain:1}));
 // Normal turn transition fixture: the bot later receives its missing ore.
 s.currentSeat=1;s.phase='action';s.turn++;s.players[1].hand.ore++;
 const build=chooseBotCommand(s,'Bot');assert.ok(build?.type==='build-ship');
 s=applyBotCommand(s,build);assert.deepEqual(s.players[1].hand,hand({wool:1,grain:1}));
});

test('surplus bank trade completes a ship plan and the bot then builds',()=>{
 let s=fixture();s.players[1].hand=hand({lumber:2,brick:2,ore:1,wool:4});
 const trade=chooseBotCommand(s,'Bot');assert.ok(trade?.type==='bank-trade');
 assert.equal(trade.give,'wool');assert.equal(trade.receive,'ore');
 s=applyBotCommand(s,trade);const build=chooseBotCommand(s,'Bot');assert.ok(build?.type==='build-ship');
 s=applyBotCommand(s,build);assert.equal(s.buildings[build.vertexId].kind,'ship');
});

test('invention and off-turn offers respect the selected ship reserve',()=>{
 let s=fixture();s.players[1].hand=hand({lumber:2,brick:2,ore:1,wool:1});
 s.players[1].cards=[{type:'invention',boughtTurn:1}];
 const command=chooseBotCommand(s,'Bot');assert.ok(command?.type==='play-card'&&command.card==='invention');assert.ok(command.resources?.includes('ore'));
 s=applyBotCommand(s,command);assert.equal(chooseBotCommand(s,'Bot')?.type,'build-ship');
 s=fixture();s.currentSeat=0;s.players[1].hand=hand({lumber:2,brick:2,ore:1,wool:1});
 s.offer={id:'bad',proposer:'Human',targets:['Bot'],give:hand({wool:4}),receive:hand({lumber:1})};
 assert.equal(chooseBotCommand(s,'Bot')?.type,'reject-offer');
 s.offer={id:'good',proposer:'Human',targets:['Bot'],give:hand({ore:2}),receive:hand({wool:1})};
 assert.equal(chooseBotCommand(s,'Bot')?.type,'accept-offer');
});

test('mandatory discard first sheds surplus and preserves the ship reserve where possible',()=>{
 let s=fixture();s.phase='discard';s.currentSeat=0;s.players[1].hand=hand({lumber:2,brick:2,ore:1,wool:4});s.discards.Bot=4;
 const discard=chooseBotCommand(s,'Bot');assert.ok(discard?.type==='discard');assert.deepEqual(discard.cards,hand({wool:4}));
 s=applyBotCommand(s,discard);assert.deepEqual(s.players[1].hand,hand({lumber:2,brick:2,ore:1}));
});

test('blocked and disabled plans fall back; progress is capped per resource',()=>{
 let s=fixture();const target=bestShip(s,'Bot');assert.ok(target);
 s.buildings[target]={playerId:'Human',kind:'settlement'};assert.notEqual(bestShip(s,'Bot'),target);
 for(const port of s.board.ports)for(const id of port.vertexIds)if(!s.buildings[id])s.buildings[id]={playerId:'Human',kind:'settlement'};
 assert.equal(bestShip(s,'Bot'),null);assert.notEqual(chooseBotCommand(s,'Bot')?.type,'build-ship');
 s=fixture();s.rules!.ships=false;assert.equal(bestShip(s,'Bot'),null);assert.notEqual(chooseBotCommand(s,'Bot')?.type,'build-ship');
 s=fixture();s.buildings={};assert.equal(bestShip(s,'Bot'),null);
 s=fixture();s.players[1].hand=hand({lumber:6});assert.notEqual(savingGoal(s,'Bot')?.kind,'ship');
 const coop=createGame(71,['Human','Bot'],undefined,{mode:'harbor-coop'});assert.equal(bestShip(coop,'Bot'),null);
});

test('ship planning is deterministic and does not inspect another player’s private hand or cards',()=>{
 const s=fixture();s.players[1].hand=hand({lumber:2,brick:2,ore:1});
 Object.defineProperty(s.players[0],'hand',{get(){throw Error('private hand read');}});
 Object.defineProperty(s.players[0],'cards',{get(){throw Error('private cards read');}});
 const first=chooseBotCommand(s,'Bot');assert.deepEqual(chooseBotCommand(s,'Bot'),first);assert.equal(first?.type,'end-turn');
});

test('ready settlements and cities take precedence, and off-turn ship commands are never issued',()=>{
 const city=fixture();city.players[1].hand=hand({lumber:2,brick:2,ore:3,grain:2});
 assert.equal(savingGoal(city,'Bot')?.kind,'city');assert.equal(chooseBotCommand(city,'Bot')?.type,'build-city');
 const house=fixture();const board=createIslandBoard(house.board.layout,house.board.version);
 const home=house.board.ports[0].vertexIds[0];const first=board.edges.find(edge=>edge.vertexIds.includes(home))!;
 const middle=first.vertexIds.find(id=>id!==home)!;
 const second=board.edges.find(edge=>edge.id!==first.id&&edge.vertexIds.includes(middle))!;
 house.roads[first.id]='Bot';house.roads[second.id]='Bot';
 house.players[1].hand=hand({lumber:2,brick:2,ore:2,wool:1,grain:1});
 assert.equal(savingGoal(house,'Bot')?.kind,'settlement');assert.equal(chooseBotCommand(house,'Bot')?.type,'build-settlement');
 house.currentSeat=0;assert.equal(chooseBotCommand(house,'Bot'),null);
});
