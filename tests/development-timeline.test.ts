import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { developmentFrame, createDevelopmentClock, svgDevelopmentReplaces } from '../src/game/board/three/development-timeline.ts';

test('targeted effects flash twice before their own action', () => {
  for (const [card, phase] of [['swap-terrain', 'flight'], ['earthquake', 'crack'], ['upgrade', 'transform']] as const) {
    assert.equal(developmentFrame(card, 0)?.phase, 'flash-one');
    assert.equal(developmentFrame(card, 240)?.phase, 'flash-gap');
    assert.equal(developmentFrame(card, 420)?.phase, 'flash-two');
    assert.equal(developmentFrame(card, 660)?.phase, phase);
  }
});
test('missile falls, explodes and clears smoke before revealing the result', () => {
  assert.equal(developmentFrame('missile', 0)?.phase, 'fall');
  assert.equal(developmentFrame('missile', 700)?.phase, 'explosion');
  assert.equal(developmentFrame('missile', 1050)?.phase, 'smoke');
  assert.equal(developmentFrame('missile', 2150)?.phase, 'reveal');
  assert.equal(developmentFrame('missile', 2151), null);
});
test('reduced motion skips motion and completes quickly', () => {
  assert.equal(developmentFrame('swap-terrain', 0, true)?.phase, 'flash-one');
  assert.equal(developmentFrame('swap-terrain', 180, true)?.phase, 'reveal');
  assert.equal(developmentFrame('swap-terrain', 181, true), null);
});

test('SVG retains committed visual across exact impact and reveal boundaries',()=>{
 for(const [card,before,impact,end] of [['missile',699,700,2150],['upgrade',659,660,1260],['earthquake',659,660,2160],['swap-terrain',659,660,1760]] as const){
  assert.equal(svgDevelopmentReplaces(card,developmentFrame(card,before)!.phase),false);
  assert.equal(svgDevelopmentReplaces(card,developmentFrame(card,impact)!.phase),true);
  assert.equal(svgDevelopmentReplaces(card,developmentFrame(card,end)!.phase),true);
  assert.equal(developmentFrame(card,end+1),null);
 }
});

test('clock starts on first frame and retains both flashes after a long mid-effect stall',()=>{
 const elapsed=createDevelopmentClock();let now=1000;
 assert.equal(elapsed(now),0);
 for(let i=0;i<10;i++)elapsed(now+=16);
 assert.equal(developmentFrame('swap-terrain',elapsed(now))?.phase,'flash-one');
 now+=2000;assert.equal(elapsed(now),224);
 assert.equal(developmentFrame('swap-terrain',elapsed(now+=16))?.phase,'flash-gap');
 for(let i=0;i<12;i++)elapsed(now+=16);
 assert.equal(developmentFrame('swap-terrain',elapsed(now))?.phase,'flash-two');
 for(let i=0;i<15;i++)elapsed(now+=16);
 assert.equal(developmentFrame('swap-terrain',elapsed(now))?.phase,'flight');
 const before=elapsed(now);assert.equal(elapsed(now-100),before);assert.equal(elapsed(now+16),before+16);
});
