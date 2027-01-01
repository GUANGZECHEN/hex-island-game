import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isPlacement } from '../src/game/board/target-feedback.ts';
import { generateBoardSetup, GENERATOR_VERSION } from '../src/game/board/setup.ts';
import { createIslandBoard } from '../src/game/board/geometry.ts';
import { worldGeometry, portBoatPlan, duneHeight, staticBoardKey, svgBoardKey, type BoardSceneView } from '../src/game/board/three/model.ts';
import { createGame } from '../src/game/rules/state.ts';
import { HostAuthority } from '../src/game/network/authority.ts';
import { applyEconomyCommand } from '../src/game/rules/economy.ts';

for (const layout of ['standard', 'expanded-5-6'] as const) test(`${layout}: boats retain exactly two distinct bridges from their original coastal vertices`, () => {
  const geometry = worldGeometry(layout), topology = createIslandBoard(layout);
  for (const seed of [0, 1, 24680, 86420, 4294967295]) {
    const board = generateBoardSetup(seed, layout), before = JSON.stringify(board);
    assert.equal(geometry.hexes.size, layout === 'standard' ? 19 : 24);
    for (const port of board.ports) {
      const plan = portBoatPlan(port, geometry);
      assert.equal(plan.decks.length, 2);
      assert.deepEqual(plan.decks.map(d => d.vertexId), port.vertexIds);
      for (const deck of plan.decks) assert.deepEqual(deck.start, geometry.vertices.get(deck.vertexId));
      assert.ok(Math.hypot(plan.decks[0].end.x - plan.decks[1].end.x, plan.decks[0].end.z - plan.decks[1].end.z) > .7);
      const coastalHex = topology.edges.find(e => e.id === port.edgeId)!.hexIds[0], h = geometry.hexes.get(coastalHex)!;
      assert.ok((plan.center.x - h.x) * plan.outward.x + (plan.center.z - h.z) * plan.outward.z > 1.8);
      assert.ok(plan.decks.every(d => Math.hypot(d.end.x - d.start.x, d.end.z - d.start.z) > .5));
    }
    assert.equal(JSON.stringify(board), before);
  }
});
test('sand is a continuous variable-height surface and meets the hex edge cleanly', () => {
  const values = [duneHeight(0, 0, 0), duneHeight(-.25, -.1, .3), duneHeight(.4, .1, .5)];
  assert.ok(Math.max(...values) - Math.min(...values) > .01);
  for (let i = 0; i < 48; i++) assert.equal(duneHeight(Math.sin(i), Math.cos(i), 1), .123);
  assert.ok(values.every(y => y >= .123 && y < .5));
  const art = readFileSync('src/game/board/three/art.ts', 'utf8');
  const desert = art.slice(art.indexOf("if (hex.terrain === 'desert')"), art.indexOf('offsets.forEach'));
  assert.ok(desert.includes('return { root, token: null }'));
  assert.ok(!desert.includes('assets.sprite'));
});
test('moving the robber never recreates the static scene key', () => {
  const b = generateBoardSetup(24680);
  assert.equal(staticBoardKey(b), staticBoardKey({ ...b, robberHexId: b.hexes.find(h => h.hexId !== b.robberHexId)!.hexId }));
  assert.notEqual(staticBoardKey(b), staticBoardKey(generateBoardSetup(86420)));
});
test('simultaneous discards preserve the public board keys for host and guests through robber phase', () => {
  for (const boardLayout of ['standard', 'twin-capes'] as const) {
    const state = createGame(29, ['a', 'b', 'c'], undefined, { boardLayout });
    state.phase = 'discard'; state.currentSeat = 0; state.turn = 3;
    state.discards = { b: 4, c: 4 };
    state.players[1].hand.lumber = 8; state.players[2].hand.brick = 8;
    const host = new HostAuthority(`scene-${boardLayout}`, state, () => 0);
    const scene = (id: string): BoardSceneView => {
      const pub = host.snapshot(id).public;
      return { board: pub.board, roads: pub.roads, buildings: pub.buildings,
        players: pub.players.map(p => ({ id: p.id, name: p.name, seat: p.seat, color: 'test' })),
        harborPorts: false, setupCity: pub.phase === 'setup-city', placementPlayerId: id,
        targetMode: null, legalTargets: [] };
    };
    const ids = ['a', 'b', 'c'];
    const before = ids.map(id => [staticBoardKey(scene(id).board), svgBoardKey(scene(id))]);
    const submit = (sender: string, cards: object) => host.receive(sender, JSON.stringify({ protocol: 1,
      gameId: `scene-${boardLayout}`, revision: 0, commandId: `discard-${sender}`, sender,
      command: { type: 'discard', playerId: sender, cards } }));
    assert.equal(submit('b', { lumber: 4, brick: 0, wool: 0, grain: 0, ore: 0 }).pending, true);
    assert.deepEqual(ids.map(id => [staticBoardKey(scene(id).board), svgBoardKey(scene(id))]), before);
    assert.equal(submit('c', { lumber: 0, brick: 4, wool: 0, grain: 0, ore: 0 }).ok, true);
    assert.equal(host.snapshot('a').public.phase, 'robber');
    assert.deepEqual(ids.map(id => [staticBoardKey(scene(id).board), svgBoardKey(scene(id))]), before);
  }
});
test('rejecting a bot trade does not change either static or interactive board identity',()=>{
 const s=createGame(12,['a','bot'],undefined,{rules:{ships:true,catchUp:false}});s.phase='action';s.currentSeat=0;
 s.offer={id:'offer',proposer:'a',targets:['bot'],give:{lumber:1,brick:0,wool:0,grain:0,ore:0},receive:{lumber:0,brick:1,wool:0,grain:0,ore:0}};
 const scene=(state:typeof s):BoardSceneView=>({board:state.board,roads:state.roads,buildings:state.buildings,players:state.players.map(p=>({id:p.id,name:p.id,color:'test',seat:p.seat})),placementPlayerId:'a',targetMode:'road',legalTargets:['edge']});
 const next=applyEconomyCommand(s,{type:'reject-offer',playerId:'bot',id:'offer'});
 assert.equal(next.offer,null);
 assert.equal(staticBoardKey(scene(s).board),staticBoardKey(scene(next).board));
 assert.equal(svgBoardKey(scene(s)),svgBoardKey(scene(next)));
});

test('SVG key changes for visible board, target, owner and setup changes', () => {
  const board = generateBoardSetup(24680);
  const scene: BoardSceneView = { board, roads: {}, buildings: {}, players: [], targetMode: null, legalTargets: [] };
  const key = svgBoardKey(scene);
  assert.notEqual(svgBoardKey({ ...scene, board: { ...board, robberHexId: board.hexes.find(h => h.hexId !== board.robberHexId)!.hexId } }), key);
  assert.notEqual(svgBoardKey({ ...scene, roads: { edge: 'a' } }), key);
  assert.notEqual(svgBoardKey({ ...scene, setupCity: true }), key);
  const target = { ...scene, targetMode: 'city' as const, legalTargets: ['vertex'], placementPlayerId: 'a' };
  assert.notEqual(svgBoardKey(target), key);
  assert.notEqual(svgBoardKey({ ...target, placementPlayerId: 'b' }), svgBoardKey(target));
});
test('3D receives only public geometry and targets, while camera remains outside gameplay', () => {
  const ui = readFileSync('src/game-ui.ts', 'utf8'), render = readFileSync('src/game/board/three/renderer.ts', 'utf8'), controller = readFileSync('src/game/board/three/controller.ts', 'utf8');
  const bridge = ui.slice(ui.indexOf('function drawBoard('), ui.indexOf('function drawSvgBoard('));
  assert.ok(ui.includes('availability.targetIds(targetMode)'));
  assert.ok(bridge.includes('targetMode,legalTargets'));
  assert.ok(bridge.includes('PLAYER_PIECE_PALETTE[p.seat]'));
  assert.ok(!bridge.includes('.hand')); assert.ok(!bridge.includes('.cards')); assert.ok(!bridge.includes('randomState'));
  assert.ok(!render.includes('WebSocket')); assert.ok(!render.includes('remote.submit'));
  assert.ok(render.includes('MIDDLE: THREE.MOUSE.ROTATE'));
  assert.ok(render.includes("document.body.classList.contains('network-resyncing')"));
  assert.ok(render.includes('this.renderer.dispose()'));
  assert.ok(controller.includes('this.drawSVG(view.legalTargets,existing&&staticKey===this.svgStaticKey?existing:undefined,view)'));
  assert.ok(controller.includes('qa3d'));
});

test('archived Twin Capes pirate moves between original offshore port targets without a board rebuild', () => {
  const b = generateBoardSetup(24680, 'twin-capes', GENERATOR_VERSION);
  const next = b.ports.find(port => port.edgeId !== b.piratePortEdgeId)!;
  assert.equal(staticBoardKey(b), staticBoardKey({ ...b, piratePortEdgeId: next.edgeId }));
  assert.equal(isPlacement('pirate'), false, 'moving the pirate never draws a construction preview');
  const geometry = worldGeometry(b.layout, b.version);
  assert.equal(geometry.hexes.size, 29);
  assert.equal(geometry.lakeDividers.length, 0);
  const centers = b.ports.map(port => {
    const plan = portBoatPlan(port, geometry);
    const edge = geometry.topology.edges.find(edge => edge.id === port.edgeId)!;
    const hex = geometry.hexes.get(edge.hexIds[0])!;
    assert.ok((plan.center.x - hex.x) * plan.outward.x + (plan.center.z - hex.z) * plan.outward.z > 1.8);
    return plan.center;
  });
  for (const [i, center] of centers.entries()) for (const other of centers.slice(i + 1)) {
    assert.ok(Math.hypot(center.x - other.x, center.z - other.z) > 1.46, 'neighboring target rings stay distinct');
  }
});

test('Twin Capes renders the robber, two two-hex lakes and a separate harbor berth per water space', () => {
  const board = generateBoardSetup(24680, 'twin-capes');
  const geometry = worldGeometry(board.layout, board.version);
  assert.equal(geometry.hexes.size, 25);
  assert.deepEqual(geometry.lakeDividers.map(({a,b}) => [(a.x+b.x)/2,(a.z+b.z)/2]), [[0,-1.5],[0,1.5]]);
  assert.equal(board.piratePortEdgeId, undefined);
  assert.equal(board.robberHexId, board.hexes.find(tile => tile.terrain === 'desert')!.hexId);
  const berths = board.ports.map(port => portBoatPlan(port, geometry).center);
  for (const {a,b} of geometry.lakeDividers) {
    const x=(a.x+b.x)/2,z=(a.z+b.z)/2;
    const boats=berths.filter(center => Math.abs(center.z-z) < .20 && Math.abs(center.x-x) < 1.1);
    assert.equal(boats.length,2);
    assert.ok(boats.some(c => c.x<x) && boats.some(c => c.x>x));
  }
  for(const [i,p] of berths.entries())for(const q of berths.slice(i+1))
    assert.ok(Math.hypot(q.x-p.x,q.z-p.z)>1.46,'neighboring sails and moorings stay separate');
});
