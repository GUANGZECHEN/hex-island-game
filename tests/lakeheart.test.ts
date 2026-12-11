import test from 'node:test';
import assert from 'node:assert/strict';
import { boardRequiresShips, createIslandBoard } from '../src/game/board/geometry.ts';
import { generateBoardSetup, LAKEHEART_VERSION } from '../src/game/board/setup.ts';
import { worldGeometry, portBoatPlan } from '../src/game/board/three/model.ts';
import { createGame } from '../src/game/rules/state.ts';
import { applyBuildCommand } from '../src/game/rules/build.ts';
import { legalTargetIds } from '../src/game/rules/legal.ts';
import { calculateDiceProduction } from '../src/game/rules/turn.ts';
import { chooseBotCommand } from '../src/game/bot/policy.ts';
import { applyBotCommand } from '../src/game/bot/runner.ts';
import { HostAuthority, projectSpectatorState, projectState } from '../src/game/network/authority.ts';
import { HostSession } from '../src/game/network/session.ts';
import { parseSessionRecovery } from '../src/game/network/recovery.ts';

const distance=(q:number,r:number)=>Math.max(Math.abs(q),Math.abs(r),Math.abs(q+r));
test('Lakeheart separates a productive center from the outer ring with a continuous twelve-cell lake',()=>{
 const board=createIslandBoard('lakeheart'),center=board.hexes.filter(h=>distance(h.q,h.r)<=1),outer=board.hexes.filter(h=>distance(h.q,h.r)===3);
 assert.equal(board.hexes.length,25);assert.equal(center.length,7);assert.equal(outer.length,18);
 for(const h of center)assert.ok(h.neighborIds.every(id=>center.some(other=>other.id===id)));
 assert.ok(board.edges.every(edge=>edge.hexIds.length<2||edge.hexIds.every(id=>center.some(h=>h.id===id))||edge.hexIds.every(id=>outer.some(h=>h.id===id))));
 const lake=[];for(let q=-2;q<=2;q++)for(let r=-2;r<=2;r++)if(distance(q,r)===2)lake.push([q,r]);assert.equal(lake.length,12);
 assert.equal(boardRequiresShips('lakeheart'),true);assert.equal(boardRequiresShips('standard'),false);
 const setup=generateBoardSetup(3,'lakeheart');assert.equal(setup.ports.length,16);
 const world=worldGeometry('lakeheart',LAKEHEART_VERSION);
 const landDist=new Map(board.hexes.map(h=>[h.id,distance(h.q,h.r)]));
 assert.equal(setup.ports.filter(p=>landDist.get(board.edges.find(e=>e.id===p.edgeId)!.hexIds[0])!<=1).length,4);
 for(const type of ['lumber','brick','wool','grain','ore'])assert.equal(setup.ports.filter(p=>p.type===type).length,2);
 assert.equal(setup.ports.filter(p=>p.type==='generic').length,6);
 const boatCenters=setup.ports.map(port=>portBoatPlan(port,world).center);
 // Each lake boat has clearance from every land edge, including the opposing shore.
 for(const c of boatCenters.slice(8))for(const h of board.hexes)for(let i=0;i<6;i++){
  const a=world.vertices.get(h.vertexIds[i])!,b=world.vertices.get(h.vertexIds[(i+1)%6])!,dx=b.x-a.x,dz=b.z-a.z;
  const t=Math.max(0,Math.min(1,((c.x-a.x)*dx+(c.z-a.z)*dz)/(dx*dx+dz*dz)));
  assert.ok(Math.hypot(c.x-a.x-t*dx,c.z-a.z-t*dz)>.69);
 }
 for(let i=0;i<boatCenters.length;i++)for(let j=i+1;j<boatCenters.length;j++)assert.ok(Math.hypot(boatCenters[i].x-boatCenters[j].x,boatCenters[i].z-boatCenters[j].z)>1.8);
 const cells=lake.map(([q,r])=>({id:`${q},${r}`,x:Math.sqrt(3)*(q+r/2),z:1.5*r}));
 const closest=boatCenters.slice(8).map(c=>cells.map(w=>({id:w.id,d:Math.hypot(c.x-w.x,c.z-w.z)})).sort((a,b)=>a.d-b.d)[0]);
 assert.ok(closest.every(c=>c.d<.2));assert.equal(new Set(closest.map(c=>c.id)).size,8);
 assert.ok(setup.ports.every(p=>board.edges.find(e=>e.id===p.edgeId)?.hexIds.length===1));
});

test('600 seeded Lakeheart boards are stable, resource balanced, and have separated hot numbers',()=>{
 const board=createIslandBoard('lakeheart'),byId=new Map(board.hexes.map(h=>[h.id,h]));
 for(let seed=0;seed<600;seed++){
  const s=generateBoardSetup(seed,'lakeheart');assert.equal(s.version,LAKEHEART_VERSION);assert.deepEqual(s,generateBoardSetup(seed,'lakeheart'));
  const center=s.hexes.filter(h=>{const hex=byId.get(h.hexId)!;return distance(hex.q,hex.r)<=1;});
  const outer=s.hexes.filter(h=>!center.includes(h));
  assert.equal(center.filter(h=>h.terrain==='desert').length,0);assert.equal(outer.filter(h=>h.terrain==='desert').length,1);
  assert.equal(new Set(center.map(h=>h.resource)).size,5);assert.equal(new Set(outer.map(h=>h.resource).filter(Boolean)).size,5);
  const hot=new Set(s.hexes.filter(h=>h.token===6||h.token===8).map(h=>h.hexId));assert.equal(hot.size,4);
  for(const id of hot)assert.ok(byId.get(id)!.neighborIds.every(n=>!hot.has(n)));
 }
 assert.throws(()=>generateBoardSetup(1,'lakeheart','invalid'),/version/);
});

test('2–6 local bot players complete the snake setup through standard reducers',()=>{
 for(let count=2;count<=6;count++){
  let s=createGame(17,Array.from({length:count},(_,i)=>`p${i}`),undefined,{boardLayout:'lakeheart'});
  let steps=0;while(s.phase==='setup-settlement'||s.phase==='setup-road'){
   const actor=s.players[s.currentSeat].id,command=chooseBotCommand(s,actor);assert.ok(command);s=applyBotCommand(s,command);assert.ok(++steps<=count*4);
  }
  assert.equal(s.phase,'roll');assert.equal(steps,count*4);assert.equal(Object.keys(s.buildings).length,count*2);
 }
});

test('initial placement includes legal central-island vertices',()=>{
 const s=createGame(3,['a','b'],undefined,{boardLayout:'lakeheart'});
 const b=createIslandBoard('lakeheart'),center=new Set(b.hexes.filter(h=>distance(h.q,h.r)<=1).flatMap(h=>h.vertexIds));
 assert.ok(legalTargetIds(s,s.players[s.currentSeat].id,'settlement').some(id=>center.has(id)));
});

test('ships reach the opposite shore without roads and production follows the normal robber',()=>{
 let s=createGame(3,['a','b'],undefined,{boardLayout:'lakeheart',rules:{ships:false,catchUp:false}});assert.equal(s.rules!.ships,true);
 s.currentSeat=0;s.phase='action';s.players[0].hand={lumber:2,brick:2,ore:2,wool:0,grain:0};
 const board=createIslandBoard('lakeheart');const inner=s.board.ports.find(p=>board.edges.find(e=>e.id===p.edgeId)!.hexIds.some(id=>{const h=board.hexes.find(h=>h.id===id)!;return distance(h.q,h.r)<=1;}))!;
 s.buildings[inner.vertexIds[0]]={playerId:'a',kind:'settlement'};
 const target=legalTargetIds(s,'a','ship').find(id=>s.board.ports.some(p=>p.vertexIds.includes(id)&&board.edges.find(e=>e.id===p.edgeId)!.hexIds.some(h=>{const x=board.hexes.find(e=>e.id===h)!;return distance(x.q,x.r)===3;})))!;
 assert.ok(target);s=applyBuildCommand(s,{type:'build-ship',playerId:'a',vertexId:target});assert.equal(s.buildings[target].kind,'ship');assert.deepEqual(s.roads,{});
 const h=board.hexes.find(h=>h.vertexIds.includes(target)&&s.board.hexes.find(x=>x.hexId===h.id)?.token)!;
 const tile=s.board.hexes.find(x=>x.hexId===h.id)!;assert.ok(tile.resource&&tile.token);
 const open=calculateDiceProduction(s,tile.token).a[tile.resource];assert.ok(open>0);
 const blocked=structuredClone(s);blocked.board.robberHexId=h.id;assert.ok(calculateDiceProduction(blocked,tile.token).a[tile.resource]<open);
});

test('network lobby, forced rules and recovery preserve board and mainland preference',()=>{
 const events:any[]=[];let serial=0;const host=new HostSession(()=>{},v=>events.push(v),()=>String(++serial).padStart(43,'a'),()=>0);
 host.setOptionalRules({ships:false,catchUp:false});host.setMapSelection('lakeheart',42);
 const lobby=events.filter(e=>e.type==='lobby').at(-1).lobby;assert.equal(lobby.boardLayout,'lakeheart');assert.equal(lobby.mapVersion,LAKEHEART_VERSION);assert.equal(lobby.rules.ships,true);
 host.setOptionalRules({ships:false,catchUp:true});host.receive('guest',JSON.stringify({protocol:1,type:'hello'}));host.receive('guest',JSON.stringify({protocol:1,type:'ready',ready:true}));host.setHostReady(true);host.start(42);
 const saved=host.recovery(),parsed=parseSessionRecovery(JSON.parse(JSON.stringify(saved)));assert.equal(parsed.boardLayout,'lakeheart');assert.equal(parsed.mainlandShips,false);
 const restored=HostAuthority.fromRecovery(parsed.authority,()=>0);assert.deepEqual(restored.checkpoint().state,saved.authority.state);
 const bad=structuredClone(saved);(bad.authority.state.board as any).version='bogus';assert.throws(()=>parseSessionRecovery(bad));
 const s=saved.authority.state;assert.equal(projectState(s,'Player 1',0,'game').public.board.layout,'lakeheart');assert.equal(projectSpectatorState(s,0,'game').private,null);
 host.abortToSetup();host.setMapSelection('expanded-5-6',42);assert.equal(events.filter(e=>e.type==='lobby').at(-1).lobby.rules.ships,false);
});
