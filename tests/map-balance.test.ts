import test from 'node:test';
import assert from 'node:assert/strict';
import { chooseBalancedMap, evaluateMap, qualifies, type BalanceRequest } from '../src/game/board/balance.ts';
import { boardPlayerRange } from '../src/game/board/geometry.ts';
import { generateBoardSetup } from '../src/game/board/setup.ts';
import { createGame } from '../src/game/rules/state.ts';

const standard:BalanceRequest={layout:'standard',players:4,ships:false,level:'balanced'};
function draws(start:number){
 let state=start;
 return ()=>state=(Math.imul(state,1664525)+1013904223)>>>0;
}

for(const layout of ['standard','expanded-5-6','expanded-expanded','twin-capes','lakeheart'] as const){
 const {min,max}=boardPlayerRange(layout);
 for(let players=min;players<=max;players++){
  test('Balanced draft and exact seed replay: '+layout+' / '+players,()=>{
   for(const level of ['balanced','competitive'] as const){
    const request={layout,players,level,ships:players%2===1};
    const result=chooseBalancedMap(request,draws(900+players));
    assert.ok(result);
    assert.ok(qualifies(result,level));
    assert.deepEqual(evaluateMap(result.seed,request),result);
    const game=createGame(result.seed,Array.from({length:players},(_,i)=>String(i)),undefined,{boardLayout:layout});
    assert.deepEqual(game.board,generateBoardSetup(result.seed,layout));
   }
  });
 }
}
test('Raw seeds still reproduce, but extreme resource scarcity fails the screen',()=>{
 for(const seed of [0,983]){
  assert.equal(evaluateMap(seed,standard),null);
  assert.equal(generateBoardSetup(seed).seed,seed);
 }
 let calls=0;
 assert.equal(chooseBalancedMap(standard,()=>{calls++;return 0;}),null);
 assert.equal(calls,150);
});
test('Player count changes the simulated snake, independent of dice and starting seat',()=>{
 const a=chooseBalancedMap(standard,draws(2))!;
 assert.deepEqual(a,chooseBalancedMap(standard,draws(2)));
 assert.notDeepEqual(evaluateMap(a.seed,{...standard,players:2}),a);
 for(const players of [0,1,2.5,5,6,7])assert.throws(()=>chooseBalancedMap({...standard,players},draws(2)),RangeError);
});
test('Competitive screens out a wider opening gap',()=>{
 const rating={seed:1,relative:.1,pipGap:2,score:13};
 assert.ok(qualifies(rating,'balanced'));
 assert.ok(!qualifies(rating,'competitive'));
 assert.ok(!qualifies({...rating,pipGap:3},'balanced'));
});
