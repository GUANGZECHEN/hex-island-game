import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { boardPlayerRange, boardRequiresShips, createIslandBoard } from '../src/game/board/geometry.ts';
import { coastalPortSlots, EXPANDED_EXPANDED_VERSION, GENERATOR_VERSION, generateBoardSetup } from '../src/game/board/setup.ts';
import { portBoatPlan, worldGeometry } from '../src/game/board/three/model.ts';
import { createGame } from '../src/game/rules/state.ts';
import { applyBuildCommand, shipsRemaining, usesHarborShips } from '../src/game/rules/build.ts';
import { legalTargetIds } from '../src/game/rules/legal.ts';
import { calculateDiceProduction } from '../src/game/rules/turn.ts';
import { chooseBotCommand } from '../src/game/bot/policy.ts';
import { applyBotCommand } from '../src/game/bot/runner.ts';
import { HostAuthority, projectSpectatorState } from '../src/game/network/authority.ts';

const layout='expanded-expanded' as const;
const terrainCounts={forest:5,hills:5,pasture:5,fields:6,mountains:5,desert:3};
// Catan's standard 18 plus 3,4,5,6,8,9,10,11 = 26 tokens.
const expectedTokens=[2,3,3,3,4,4,4,5,5,5,6,6,6,8,8,8,9,9,9,10,10,10,11,11,11,12];

test('Expanded Expanded has the approved 29-hex topology and spaced coastal harbors',()=>{
 const board=createIslandBoard(layout);const q=[-2,-1,0,1,2,3,4];
 assert.deepEqual(q.map(column=>board.hexes.filter(h=>h.q===column).length),[3,4,5,5,5,4,3]);
 assert.equal(board.hexes.length,29);assert.deepEqual(boardPlayerRange(layout),{min:2,max:6});assert.equal(boardRequiresShips(layout),false);
 const coast=coastalPortSlots(layout);assert.equal(coast.length,14);
 assert.equal(new Set(coast.map(e=>e.id)).size,14);assert.equal(new Set(coast.flatMap(e=>e.vertexIds)).size,28);
 assert.ok(coast.every(e=>e.hexIds.length===1));
 const setup=generateBoardSetup(1,layout),world=worldGeometry(layout,EXPANDED_EXPANDED_VERSION),centers=setup.ports.map(p=>portBoatPlan(p,world).center);
 for(let i=0;i<centers.length;i++)for(let j=i+1;j<centers.length;j++)assert.ok(Math.hypot(centers[i].x-centers[j].x,centers[i].z-centers[j].z)>1.5);
});

test('1000 seeds retain exact terrain, number and harbor inventories and never join two red numbers',()=>{
 const board=createIslandBoard(layout),hexes=new Map(board.hexes.map(h=>[h.id,h]));
 for(let seed=0;seed<1000;seed++){
  const s=generateBoardSetup(seed,layout);assert.equal(s.version,EXPANDED_EXPANDED_VERSION);assert.deepEqual(s,generateBoardSetup(seed,layout));
  const counts=Object.fromEntries(Object.keys(terrainCounts).map(t=>[t,s.hexes.filter(h=>h.terrain===t).length]));assert.deepEqual(counts,terrainCounts);
  assert.deepEqual(s.hexes.flatMap(h=>h.token===null?[]:[h.token]).sort((a,b)=>a-b),expectedTokens);
  assert.equal(s.hexes.find(h=>h.hexId===s.robberHexId)?.terrain,'desert');
  const red=new Set(s.hexes.filter(h=>h.token===6||h.token===8).map(h=>h.hexId));assert.equal(red.size,6);
  for(const id of red)assert.ok(hexes.get(id)!.neighborIds.every(n=>!red.has(n)));
  assert.equal(s.ports.filter(p=>p.type==='generic').length,4);
  for(const type of ['lumber','brick','wool','grain','ore'])assert.equal(s.ports.filter(p=>p.type===type).length,2);
 }
 assert.throws(()=>generateBoardSetup(0,layout,'unknown-version'),/version/);
});

test('existing map setup snapshots remain identical',()=>{
 const expected=[
  ['standard',undefined,'15afb4defb1902cc35c50109af22a0a8266d32bc1c76bd93e17beac7ce69c83f'],
  ['expanded-5-6',undefined,'67c331187446a749f1ee7bbb23be847758e41dd4488f75f36383ac46c9db169c'],
  ['twin-capes',undefined,'1310b62114a69e43dde08fdfb04af13f84f06bfe411b7fa433ba0052fc3ad2dc'],
  ['twin-capes',GENERATOR_VERSION,'36669443f3f46388bf46952bf37331f6ee3ec478841bfa5412d9c400fddf625d'],
  ['lakeheart',undefined,'d8bb9120440a5031181bce1042dd3391ba1ac4de0373f55689e6cccd6dfb23e6'],
 ] as const;
 for(const [map,version,hash] of expected)assert.equal(createHash('sha256').update(JSON.stringify(generateBoardSetup(42,map,version))).digest('hex'),hash);
});

test('2–6 bots finish standard snake setup on the selected map',()=>{
 for(let count=2;count<=6;count++){
  let s=createGame(71,Array.from({length:count},(_,i)=>`p${i}`),undefined,{boardLayout:layout});let steps=0;
  while(s.phase==='setup-settlement'||s.phase==='setup-road'){
   const command=chooseBotCommand(s,s.players[s.currentSeat].id);assert.ok(command);s=applyBotCommand(s,command);assert.ok(++steps<=4*count);
  }
  assert.equal(steps,4*count);assert.equal(s.phase,'roll');assert.equal(s.board.layout,layout);
 }
});

test('normal robber production, optional ships and checkpoint round-trip keep existing rules',()=>{
 let s=createGame(31,['a','b'],undefined,{boardLayout:layout,rules:{ships:false,catchUp:false}});s.phase='action';s.currentSeat=0;
 assert.equal(usesHarborShips(s),false);const home=s.board.ports[0].vertexIds[0];s.buildings[home]={playerId:'a',kind:'settlement'};
 s.players[0].hand={lumber:2,brick:2,wool:0,grain:0,ore:2};const disabled=structuredClone(s);disabled.rules!.ships=true;
 const target=legalTargetIds(disabled,'a','ship')[0];assert.ok(target);
 assert.throws(()=>applyBuildCommand(s,{type:'build-ship',playerId:'a',vertexId:target}),/disabled/);
 s=applyBuildCommand(disabled,{type:'build-ship',playerId:'a',vertexId:target});assert.equal(shipsRemaining(s,'a'),Infinity);assert.equal(s.buildings[target].kind,'ship');
 const topology=createIslandBoard(layout),hex=topology.hexes.find(h=>h.vertexIds.includes(target)&&s.board.hexes.some(t=>t.hexId===h.id&&t.token!==null))!;
 const tile=s.board.hexes.find(t=>t.hexId===hex.id)!;assert.ok(tile.resource&&tile.token);
 const before=calculateDiceProduction(s,tile.token).a[tile.resource];assert.ok(before>0);
 const blocked=structuredClone(s);blocked.board.robberHexId=hex.id;assert.ok(calculateDiceProduction(blocked,tile.token).a[tile.resource]<before);
 const checkpoint=new HostAuthority('expexp',s,()=>0).checkpoint();const recovered=HostAuthority.fromRecovery(JSON.parse(JSON.stringify(checkpoint)),()=>0);
 assert.deepEqual(recovered.checkpoint().state,s);assert.equal(projectSpectatorState(s,0,'expexp').private,null);
});
