import test from 'node:test';
import assert from 'node:assert/strict';
import { freshLocalRandomSeed } from '../src/game/ui/local-random.ts';
import { createGame, drawIndex } from '../src/game/rules/state.ts';
import { applyTurnCommand } from '../src/game/rules/turn.ts';

test('local round seed mixes both time words and independent entropy as uint32',()=>{
 const time=0x123456789ab,entropy=0x89abcdef;
 const seed=freshLocalRandomSeed(time,entropy);
 assert.notEqual(seed,freshLocalRandomSeed(time+1,entropy));
 assert.notEqual(seed,freshLocalRandomSeed(time+0x100000000,entropy));
 assert.notEqual(seed,freshLocalRandomSeed(time,entropy^1));
 assert.ok(Number.isInteger(seed)&&seed>=0&&seed<=0xffffffff);
});

test('local random seed is independent of the map and continues deterministically',()=>{
 const ids=['a','b'];
 const randomSeed=freshLocalRandomSeed(0x123456789ab,42);
 const nextSeed=freshLocalRandomSeed(0x123456789ac,42);
 const first=createGame(24680,ids,undefined,{randomSeed});
 const replay=createGame(24680,ids,undefined,{randomSeed});
 const other=createGame(24680,ids,undefined,{randomSeed:nextSeed});
 assert.deepEqual(first,replay);
 assert.deepEqual(first.board,other.board);
 assert.notEqual(first.randomState,other.randomState);
 assert.deepEqual(createGame(24680,ids),createGame(24680,ids,undefined,{randomSeed:24680}));
 assert.doesNotThrow(()=>createGame(24680,ids,undefined,{randomSeed:0}));
 assert.throws(()=>createGame(24680,ids,undefined,{randomSeed:-1}),/random seed/i);
 for(const game of [first,replay]){game.phase='roll';game.turn=1;game.currentSeat=0;}
 const expectedFirst=drawIndex(first.randomState,6),expectedSecond=drawIndex(expectedFirst.state,6);
 const rolled=applyTurnCommand(first,{type:'roll',playerId:'a'});
 assert.deepEqual(rolled.dice,[expectedFirst.index+1,expectedSecond.index+1]);
 assert.equal(rolled.randomState,expectedSecond.state);
 assert.deepEqual(rolled,applyTurnCommand(replay,{type:'roll',playerId:'a'}));
 assert.notEqual(first.randomState,rolled.randomState);
 const action=structuredClone(rolled);action.phase='action';action.currentSeat=0;
 const ended=applyTurnCommand(action,{type:'end-turn',playerId:'a'});
 assert.equal(ended.randomState,action.randomState,'ordinary commands do not reseed');
});

test('the deterministic dice stream permits repeated faces',()=>{
 let seed:number|undefined;
 for(let candidate=0;candidate<10000;candidate++){
  const first=drawIndex(candidate,6),second=drawIndex(first.state,6);
  const third=drawIndex(second.state,6),fourth=drawIndex(third.state,6);
  if(first.index===third.index&&second.index===fourth.index){seed=candidate;break;}
 }
 assert.notEqual(seed,undefined,'a repeated dice result must be possible');
 let state=createGame(17,['a','b'],undefined,{randomSeed:0});
 state.phase='roll';state.turn=1;state.currentSeat=0;state.randomState=seed!;
 const first=applyTurnCommand(state,{type:'roll',playerId:'a'});
 const next=structuredClone(first);next.phase='roll';next.turn++;next.currentSeat=0;
 const second=applyTurnCommand(next,{type:'roll',playerId:'a'});
 assert.deepEqual(second.dice,first.dice);
});
