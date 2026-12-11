import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compactBoardSize} from '../src/game/ui/compact-layout.ts';

test('desktop boards fill the available stage and give the map the remaining width', () => {
  const size=compactBoardSize(1800,480,10,10)!;
  assert.equal(size.stageWidth,1800);
  assert.equal(size.mapWidth,1800-size.playerWidth-size.controlWidth-size.gap*2);
  assert.equal(size.gap,8);
});

test('standard and expanded maps keep the side columns and gaps within desktop widths', () => {
  for(const width of [1028,1200,1600,2400])for(const height of [360,480,640,880])for(const ratio of [1,1.17]){
    const size=compactBoardSize(width,height,ratio,1)!;
    assert.equal(size.stageWidth,width);
    assert.equal(size.mapWidth,width-size.playerWidth-size.controlWidth-size.gap*2);
    assert.equal(size.stageWidth-size.mapWidth,size.playerWidth+size.controlWidth+size.gap*2);
    assert.ok(size.mapWidth>0);
  }
});

test('unmeasurable and hidden surfaces do not emit invalid CSS dimensions', () => {
  for(const value of [0,-1,NaN,Infinity]){
    assert.equal(compactBoardSize(value,500,10,10),null);
    assert.equal(compactBoardSize(1200,value,10,10),null);
    assert.equal(compactBoardSize(1200,500,value,10),null);
    assert.equal(compactBoardSize(1200,500,10,value),null);
  }
  assert.equal(compactBoardSize(500,500,10,10),null);
});

test('the public development bank sits between the private hand and Actions', () => {
  const html=readFileSync('index.html','utf8');
  const commands=html.indexOf('class="board-command-column"');
  const hand=html.indexOf('id="private-hand-card"');
  const bank=html.indexOf('id="development-bank"');
  const actions=html.indexOf('id="board-action-pane"');
  assert.ok(commands>=0&&hand>commands&&bank>hand&&actions>bank);
  assert.equal(html.match(/id="private-hand-card"/g)?.length,1);
  assert.ok(html.includes('/src/game/ui/compact-layout.ts'));
  const css=readFileSync('src/compact-layout.css','utf8');
  assert.ok(css.includes('"status status" "hand hand" "actions trade"'));
  assert.ok(css.includes('max-width: none'));
});
