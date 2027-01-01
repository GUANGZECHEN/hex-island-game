import * as THREE from 'three';
import type { DevelopmentPlayEffect } from '../../rules/state.ts';
import type { worldGeometry } from './model.ts';
import { developmentFrame } from './development-timeline.ts';

/** Temporary presentation objects; board-owned assets remain untouched. */
export class DevelopmentScene {
  private effect: DevelopmentPlayEffect;
  private group = new THREE.Group();
  phase: string | null = null;
  private owned: Array<THREE.BufferGeometry | THREE.Material> = [];
  private restore: Array<()=>void> = [];
  private rings: THREE.Mesh[] = [];
  private terrain: Array<{root:THREE.Group; token:THREE.Sprite|null; start:THREE.Vector3; tokenStart:THREE.Vector3|null}> = [];
  private halves: THREE.Mesh[] = [];
  private roads: THREE.Mesh[] = [];
  private missile?: THREE.Mesh;
  private smoke: THREE.Mesh[] = [];
  private building?: THREE.Object3D;
  private siblings:DevelopmentScene[]=[];
  private city?: THREE.Group;
  private replacementScale?: THREE.Vector3;
  constructor(effect:DevelopmentPlayEffect, scene:THREE.Scene, tiles:ReadonlyMap<string,{root:THREE.Group;token:THREE.Sprite|null}>, pieces:THREE.Group, geometry:ReturnType<typeof worldGeometry>, city?:THREE.Group) {
    this.effect=effect; scene.add(this.group);
    this.city=city; if(city){this.replacementScale=city.scale.clone();city.visible=false;this.group.add(city);}
    const ids=effect.hexIds??(effect.hexId?[effect.hexId]:[]);
    const points=ids.map(id=>geometry.hexes.get(id)).filter((p):p is {x:number;z:number}=>!!p);
    if(effect.vertexId&&effect.card!=='earthquake'){const p=geometry.vertices.get(effect.vertexId);if(p)points.push(p);this.building=pieces.getObjectByName(`building:${effect.vertexId}`);}
    for(const p of points){const g=new THREE.RingGeometry(.48,.58,32),m=new THREE.MeshBasicMaterial({color:0xffed7b,transparent:true,opacity:0,side:THREE.DoubleSide,depthTest:false});this.owned.push(g,m);const ring=new THREE.Mesh(g,m);ring.rotation.x=-Math.PI/2;ring.position.set(p.x,.8,p.z);ring.renderOrder=100;this.group.add(ring);this.rings.push(ring);}
    if(effect.card==='swap-terrain')for(const id of ids){const tile=tiles.get(id);if(!tile)continue;const start=tile.root.position.clone(),tokenStart=tile.token?.position.clone()??null;this.terrain.push({...tile,start,tokenStart});this.restore.push(()=>{tile.root.position.copy(start);if(tile.token&&tokenStart)tile.token.position.copy(tokenStart);});}
    if(effect.card==='earthquake')for(const road of effect.roads??[]){const original=pieces.getObjectByName(`road:${road.edgeId}`);if(!(original instanceof THREE.Mesh))continue;this.roads.push(original);this.restore.push(()=>{original.visible=true;});for(const side of [-1,1]){const half=original.clone();half.visible=false;half.material=(original.material as THREE.Material).clone();this.owned.push(half.material as THREE.Material);half.scale.x*=.48;half.position.x+=Math.cos(original.rotation.y)*original.scale.x*.25*side;half.position.z-=Math.sin(original.rotation.y)*original.scale.x*.25*side;half.userData.side=side;half.userData.start=half.position.clone();this.group.add(half);this.halves.push(half);}}
    if(effect.card==='missile'&&points[0]){const p=points[0],g=new THREE.ConeGeometry(.18,.72,12),m=new THREE.MeshStandardMaterial({color:0xd55a35});this.owned.push(g,m);this.missile=new THREE.Mesh(g,m);this.missile.rotation.z=Math.PI;this.missile.position.set(p.x,8,p.z);this.group.add(this.missile);for(let i=0;i<7;i++){const sg=new THREE.SphereGeometry(.18+i*.025,10,8),sm=new THREE.MeshBasicMaterial({color:i%2?0x8c8b83:0xc1bcb0,transparent:true,opacity:0});this.owned.push(sg,sm);const s=new THREE.Mesh(sg,sm);s.position.set(p.x,.7,p.z);this.group.add(s);this.smoke.push(s);}}
    if(this.building){const scale=this.building.scale.clone();this.restore.push(()=>{if(this.building){this.building.scale.copy(scale);this.building.visible=true;}});}
  }
  addSibling(child:DevelopmentScene){this.siblings.push(child);}
  tick(elapsed:number,reduced:boolean):boolean {
    for(const child of this.siblings)child.tick(elapsed,reduced);
    const frame=developmentFrame(this.effect.card,elapsed,reduced);if(!frame)return false;const {phase,progress}=frame; this.phase=phase;
    for(const ring of this.rings)(ring.material as THREE.MeshBasicMaterial).opacity=phase==='flash-one'||phase==='flash-two'?.9*Math.sin(Math.PI*progress):0;
    if(phase==='flight'&&this.terrain.length===2){const [a,b]=this.terrain;for(const [tile,other] of [[a,b],[b,a]] as const){const dx=(other.start.x-tile.start.x)*progress,dz=(other.start.z-tile.start.z)*progress,dy=Math.sin(Math.PI*progress)*1.4;const onlyNumbers=this.effect.swapMode==='numbers';
      if(!onlyNumbers)tile.root.position.set(tile.start.x+dx,tile.start.y+dy,tile.start.z+dz);
      const sign=onlyNumbers?1:-1;
      if(this.effect.swapMode!=='both'&&tile.token&&tile.tokenStart)tile.token.position.set(tile.tokenStart.x+sign*dx,tile.tokenStart.y+sign*dy,tile.tokenStart.z+sign*dz);}}
    for(const road of this.roads)road.visible=phase!=='crack' && phase!=='reveal';
    for(const half of this.halves)half.visible=phase==='crack';
    if(phase==='crack')for(const half of this.halves){const start=half.userData.start as THREE.Vector3,side=half.userData.side as number;half.position.copy(start).add(new THREE.Vector3(Math.cos(half.rotation.y)*side*progress*.2,-progress*.12,-Math.sin(half.rotation.y)*side*progress*.2));half.rotation.z=side*progress*.25;const m=half.material as THREE.Material;m.transparent=true;m.opacity=1-progress;}
    if(this.city && this.building){const transforming=phase==='transform', upgraded=this.effect.card==='upgrade' && phase==='reveal', impacted=this.effect.card==='missile' && (phase==='explosion'||phase==='smoke'||phase==='reveal');this.building.visible=!(transforming||upgraded||impacted);this.city.visible=transforming||upgraded||impacted;if((transforming||upgraded) && this.replacementScale)this.city.scale.copy(this.replacementScale).multiplyScalar(upgraded?1:.65+.35*progress);}
    if(this.effect.card==='missile'&&this.effect.fused&&this.building)this.building.visible=phase==='fall'||phase==='flash-one';
    if(this.missile){this.missile.visible=phase==='fall';if(phase==='fall')this.missile.position.y=8-progress*7.2;}
    for(let i=0;i<this.smoke.length;i++){const s=this.smoke[i],m=s.material as THREE.MeshBasicMaterial;m.color.setHex(phase==='explosion' ? (i%2 ? 0xff8b28 : 0xffdb68) : (i%2 ? 0x8c8b83 : 0xc1bcb0));m.opacity=phase==='explosion'?.85*(1-progress*.3):phase==='smoke'?.65*(1-progress):0;const spread=phase==='explosion'?progress:phase==='smoke'?1+progress:0,angle=i*Math.PI*2/this.smoke.length;s.position.x=(this.rings[0]?.position.x??0)+Math.cos(angle)*spread*(this.effect.fused?.94:.55);s.position.z=(this.rings[0]?.position.z??0)+Math.sin(angle)*spread*(this.effect.fused?.94:.55);s.position.y=.7+spread*.6;s.scale.setScalar(1+spread*(this.effect.fused?1:.5));}
    return true;
  }
  inspect() {
    const world=(o:THREE.Object3D)=>{o.updateWorldMatrix(true,false);return o.getWorldPosition(new THREE.Vector3()).toArray();};
    return {phase:this.phase, flashOpacity:this.rings.map(r=>(r.material as THREE.MeshBasicMaterial).opacity),
      terrain:this.terrain.map(t=>({position:world(t.root),token:t.token?world(t.token):null})),
      roads:this.roads.map(r=>({visible:r.visible,position:world(r)})),
      fragments:this.halves.map(h=>({visible:h.visible,position:world(h),opacity:(h.material as THREE.Material).opacity})),
      building:this.building?{kind:this.effect.card==='missile'?'city':'settlement',visible:this.building.visible,scale:this.building.scale.toArray()}:null,
      replacement:this.city?{kind:this.effect.card==='missile'?'settlement':'city',visible:this.city.visible,scale:this.city.scale.toArray(),baseline:this.replacementScale?.toArray()}:null,
      projectile:this.missile?{visible:this.missile.visible,height:this.missile.position.y}:null,
      smoke:this.smoke.map(s=>({position:world(s),scale:s.scale.toArray(),opacity:(s.material as THREE.Material).opacity}))};
  }
  dispose():void {for(const child of this.siblings)child.dispose();for(const restore of this.restore)restore();this.group.removeFromParent();this.group.clear();for(const item of this.owned)item.dispose();}
}
