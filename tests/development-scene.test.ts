import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import * as THREE from 'three';
import { DevelopmentScene } from '../src/game/board/three/development-scene.ts';
import type { worldGeometry } from '../src/game/board/three/model.ts';

const geometry = {hexes:new Map([['a',{x:0,z:0}],['b',{x:4,z:0}]]),vertices:new Map()} as unknown as ReturnType<typeof worldGeometry>;
const effect = {sequence:1,turn:1,playerId:'p',card:'swap-terrain',hexIds:['a','b']} as const;
test('terrain crosses while tokens stay fixed and cancellation restores positions',()=>{
  const scene=new THREE.Scene(), pieces=new THREE.Group();
  const a=new THREE.Group(), b=new THREE.Group();b.position.x=4;
  const ta=new THREE.Sprite(),tb=new THREE.Sprite();a.add(ta);b.add(tb);
  scene.add(a,b);const tiles=new Map([['a',{root:a,token:ta}],['b',{root:b,token:tb}]]);
  const animation=new DevelopmentScene(effect,scene,tiles,pieces,geometry);
  animation.tick(660+550,false);
  assert.equal(a.position.x,2);assert.equal(b.position.x,2);
  assert.equal(a.position.x+ta.position.x,0);assert.equal(b.position.x+tb.position.x,4);const positions=animation.inspect().terrain;assert.deepEqual(positions[0].token,[0,0,0]);assert.deepEqual(positions[1].token,[4,0,0]);assert.ok(positions[0].position[1]>1);
  animation.dispose();assert.equal(a.position.x,0);assert.equal(b.position.x,4);assert.equal(ta.position.x,0);assert.equal(scene.children.length,2);
});
test('roads stay intact through flashes and return after cancellation',()=>{
  const scene=new THREE.Scene(), pieces=new THREE.Group();const road=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial());road.name='road:r';pieces.add(road);
  const animation=new DevelopmentScene({sequence:1,turn:1,playerId:'p',card:'earthquake',hexId:'a',roads:[{edgeId:'r',playerId:'p'}]},scene,new Map(),pieces,geometry);
  animation.tick(100,false);assert.equal(road.visible,true);animation.tick(900,false);assert.equal(road.visible,false);const early=animation.inspect().fragments;assert.equal(early.length,2);assert.ok(early.every(f=>f.visible&&f.opacity>0.8));animation.tick(2000,false);assert.ok(animation.inspect().fragments.every(f=>f.opacity<0.2));animation.tick(2160,false);assert.equal(animation.phase,'reveal');assert.equal(road.visible,false);assert.ok(animation.inspect().fragments.every(f=>!f.visible));animation.dispose();assert.equal(road.visible,true);
});
test('upgrade reveals a city after both flashes and restores on cancellation',()=>{
  const scene=new THREE.Scene(), pieces=new THREE.Group(), settlement=new THREE.Group(), city=new THREE.Group();settlement.name='building:v';pieces.add(settlement);city.scale.setScalar(.78);
  const vertices=new Map([['v',{x:0,z:0}]]);const animation=new DevelopmentScene({sequence:1,turn:1,playerId:'p',card:'upgrade',vertexId:'v'},scene,new Map(),pieces,{...geometry,vertices},city);
  animation.tick(500,false);assert.equal(settlement.visible,true);assert.equal(city.visible,false);
  animation.tick(900,false);assert.equal(settlement.visible,false);assert.equal(city.visible,true);assert.ok(city.scale.x < .78);animation.tick(1259,false);assert.ok(Math.abs(city.scale.x-.78)<.001);animation.tick(1260,false);assert.equal(animation.phase,'reveal');assert.equal(settlement.visible,false);assert.equal(city.visible,true);assert.equal(city.scale.x,.78);
  animation.dispose();assert.equal(settlement.visible,true);assert.equal(city.parent,null);
});
test('missile impact reveals settlement beneath smoke and cancellation restores city',()=>{
  const scene=new THREE.Scene(),pieces=new THREE.Group(),city=new THREE.Group();city.name='building:v';pieces.add(city);
  const replacement=new THREE.Group();const vertices=new Map([['v',{x:1,z:2}]]);const animation=new DevelopmentScene({sequence:1,turn:1,playerId:'p',card:'missile',vertexId:'v'},scene,new Map(),pieces,{...geometry,vertices},replacement);
  animation.tick(100,false);assert.equal(city.visible,true);assert.equal(replacement.visible,false);
  for(const time of [800,1300,2149]){assert.equal(animation.tick(time,false),true);assert.equal(city.visible,false);assert.equal(replacement.visible,true);}
  assert.equal(animation.tick(2151,false),false);animation.dispose();assert.equal(scene.children.length,0);assert.equal(city.visible,true);
});
