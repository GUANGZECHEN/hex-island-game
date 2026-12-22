import * as T from 'three'
import {geometry,pixels,route,actorData} from './pck.mjs'
import {tiles,roles,place} from './island.mjs'
export const colors=['#ef5039','#297ee8','#ab48ce','#06a47e','#ec9827']
export function ocean(files,canvas,preview,inspect){
 const paths=[...files.keys()],track=route(files).tiles
 if(track.some((t,i)=>(t.type||-t.street)!==tiles[i]))throw Error('道路版本不符')
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,1,18000)
 const renderer=new T.WebGLRenderer({canvas,antialias:true})
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.6))
 scene.background=new T.Color(0x42b6ce)
 const mats=new Map(),shapes=new Map(),labels=new Map()
 function mat(path){
  if(!mats.has(path)){
   const {rgba,w,h}=pixels(files.get(path))
   const map=new T.DataTexture(new Uint8Array(rgba.buffer),w,h)
   Object.assign(map,{colorSpace:T.SRGBColorSpace,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping,magFilter:T.LinearFilter,minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true,needsUpdate:true})
   mats.set(path,new T.MeshBasicMaterial({map,side:T.DoubleSide,alphaTest:.45}))
  }
  return mats.get(path)
 }
 function model(folder,name='model.pol'){
  if(!shapes.has(folder)){
   const group=new T.Group()
   for(const {xyz,uv,parts} of geometry(files.get(folder+name)))for(const part of parts){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.BufferAttribute(xyz,3))
    geo.setAttribute('uv',new T.BufferAttribute(uv,2))
    geo.setIndex(new T.BufferAttribute(part.indices,1))
    group.add(new T.Mesh(geo,mat(folder+part.name)))
   }
   shapes.set(folder,group)
  }
  return shapes.get(folder).clone()
 }
 scene.add(model('scene/island/','island.r6s'))
 const water=mat('scene/island/海水.tga'),sea=new T.Mesh(new T.PlaneGeometry(30000,30000),water)
 water.map.repeat.set(48,48);water.transparent=true;water.opacity=.5;water.depthWrite=false;sea.renderOrder=-2
 sea.rotation.x=-Math.PI/2;sea.position.y=-135;scene.add(sea)
 function sprite(text,color,w=76,h=52){
  const key=text+color+w+h
  if(!labels.has(key)){
   const cv=document.createElement('canvas');cv.width=w*3;cv.height=h*3
   const c=cv.getContext('2d');c.scale(3,3)
   c.fillStyle=color;c.beginPath();c.roundRect(1,1,w-2,h-2,h*.4);c.fill()
   c.strokeStyle='white';c.lineWidth=2;c.stroke()
   c.font='bold '+h*.6+'px Microsoft YaHei, sans-serif';c.textAlign='center';c.textBaseline='middle'
   c.fillStyle='#fff';c.fillText(text,w/2,h*.54,w-9)
   const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace
   labels.set(key,new T.SpriteMaterial({map,depthTest:false,depthWrite:false}))
  }
  const s=new T.Sprite(labels.get(key));s.scale.set(w,h,1);s.renderOrder=5;return s
 }
 const disc=new T.CylinderGeometry(37,38,5,24),square=new T.BoxGeometry(96,6,96),solids={}
 function solid(geo,color,x,y,z,parent=scene){
  const m=new T.Mesh(geo,solids[color]??=new T.MeshBasicMaterial({color}));m.position.set(x,y,z);parent.add(m);return m
 }
 const signs=['','传','店','医','卡','新闻','拉霸','','灵','游','游','5','10','20','30','50','奖']
 const marks=track.map(({x,z,site,type},i)=>{
  const pad=solid(disc,site?'#fff0c4':'#ffbd43',x,-36,z)
  const sign=sprite(site?String(i+1):signs[type],site?'#45818a':type===3?'#dc433c':type===4?'#386fd6':type>=11?'#d77610':'#994cb1',62,40)
  sign.material.depthTest=true;sign.position.set(x,-19,z);scene.add(sign)
  let plot
  if(site){
   plot=solid(square,'#e3cf98',site.x,-38,site.z);plot.rotation.y=-Math.atan2(site.dz,site.dx)
  }
  return {pad,sign,plot}
 })
 function actor(hero){
  const path='actor/role'+(hero+1).toString(16)+'/',data=actorData(files.get(path+'tris.a_q'))
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(data.xyz,3));geo.setAttribute('uv',new T.BufferAttribute(data.uv,2))
  geo.computeBoundingBox()
  const mesh=new T.Mesh(geo,mat(paths.find(x=>x.startsWith(path)&&x.endsWith('.tga')))),group=new T.Group()
  const b=geo.boundingBox,s=145/(b.max.y-b.min.y)
  mesh.scale.setScalar(s);mesh.position.y=-b.min.y*s;mesh.frustumCulled=false
  group.add(mesh)
  const ids=name=>data.frames.flatMap((f,j)=>f.name.startsWith(name)?[j]:[])
  const stand=ids('stan'),run=ids('run')
  function pose(now,moving){
   const list=moving?run:stand
   const j=list[Math.floor(now/(moving?68:115))%list.length]||0
   if(group.frame===j)return
   group.frame=j;data.pose(j,data.xyz);geo.attributes.position.needsUpdate=true
  }
  return {group,pose,mesh}
 }
 const pr=new T.WebGLRenderer({canvas:preview,alpha:true,antialias:true}),show=new T.Scene(),eye=new T.OrthographicCamera(-112,112,105,-105,1,1000)
 pr.setSize(330,310,false);eye.position.set(0,100,450);eye.lookAt(0,73,0)
 let sample
 function select(hero){if(sample)sample.mesh.geometry.dispose();show.clear();sample=actor(hero);show.add(sample.group)}
 const things=new T.Group(),pawns=[],cursor=solid(new T.TorusGeometry(43,6,8,40),'#ffe941',0,0,0)
 cursor.rotation.x=-Math.PI/2;scene.add(things)
 let game=null,follow=true,wide=true,angle=.025,span=550,focus={x:0,z:0},motion=null,seq=-1
 function update(g){
  game=g
  if(!g){
   seq=-1;wide=true;follow=true;motion=null;things.clear()
   for(const a of pawns){scene.remove(a.group);a.mesh.geometry.dispose()}
   pawns.length=0
  }else if(g.seq===seq)return
  else{
   if(seq<0){wide=false;angle=.18}
   motion=seq>=0&&g.seq===seq+1&&g.path.length?{time:performance.now(),path:[pawns[g.mover].pos,...g.path],id:g.mover}:null
   seq=g.seq
   for(const p of g.ps){
    if(!pawns[p.id]){
     const a=pawns[p.id]=actor(p.hero),tag=sprite(p.name,colors[p.id],Math.max(98,p.name.length*29+14),43)
     tag.position.y=182;tag.renderOrder=10;a.group.add(tag);scene.add(a.group)
    }
    const a=pawns[p.id];a.pos=p.pos;a.group.visible=!p.out
   }
  }
  things.clear()
  for(const [i,m] of marks.entries()){
   const {site,x,z}=track[i],l=g?.land[i],item=g?.blocks[i]||g?.loot[i]
   if(item){
    const badge=sprite(item,g.blocks[i]?'#b63933':'#287948',69,46);badge.position.set(x,39,z);things.add(badge)
   }
   if(!site)continue
   m.plot.material=solids[l?colors[l.id]:'#e3cf98']??=new T.MeshBasicMaterial({color:colors[l.id]})
   if(!l||l.cells[0]!==i)continue
   const last=track[l.cells.at(-1)].site,w=l.cells.length
   if(l.lv){
    const code=l.special?'d'+Math.ceil(l.special/3)+'0'+w:'a0'+w+'0'+l.lv
    const house=model('building/'+code+'/')
    house.rotation.y=m.plot.rotation.y
    house.scale.setScalar(.94);house.position.set((last.x+site.x)/2,-34,(last.z+site.z)/2);house.translateZ((w-1)*45*Math.sign((site.x-x)*(-site.dz)+(site.z-z)*site.dx));things.add(house)
   }else{
    const flag=sprite(g.ps[l.id].name,colors[l.id],92,37)
    flag.position.set(site.x,9,site.z);things.add(flag)
   }
  }
 }
 const ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,1,0),34)
 let press,ratio=1,extent=1
 function control(k){
  if(k==='wide'){wide=!wide;follow=true}
  if(k==='left'||k==='right')angle+=k==='left'?-.45:.45
  if(k==='near'||k==='far'){wide=false;span=Math.max(270,Math.min(2200,span*(k==='near'?.8:1.25)))}
  if(k==='follow'){wide=false;follow=true;span=550}
 }
 canvas.onwheel=e=>{e.preventDefault();control(e.deltaY>0?'far':'near')}
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);press={x:e.clientX,y:e.clientY,...{a:focus.x,b:focus.z}}}
 canvas.onpointermove=e=>{
  if(!press)return
  const dx=e.clientX-press.x,dy=e.clientY-press.y
  if(Math.abs(dx)+Math.abs(dy)<5)return
  follow=false;press.moved=true
  const s=extent*2/canvas.clientHeight,h=wide?.84:.66
  focus={x:press.a-s*(dx*Math.cos(angle)+dy*Math.sin(angle)/h),z:press.b-s*(-dx*Math.sin(angle)+dy*Math.cos(angle)/h)}
 }
 canvas.onpointercancel=()=>press=null
 canvas.onpointerup=e=>{
  if(press&&!press.moved&&game){
   const r=canvas.getBoundingClientRect()
   ray.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),camera)
   const v=ray.ray.intersectPlane(plane,new T.Vector3())
   if(v){
    let best=80,id=-1
    track.forEach((t,i)=>{for(const u of [t,t.site])if(u){const d=Math.hypot(u.x-v.x,u.z-v.z);if(d<best){best=d;id=i}}})
    if(id>=0)inspect(id)
   }
  }
  press=null
 }
 function frame(now){
  requestAnimationFrame(frame)
  if(document.hidden)return
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return
  if(w!==canvas.w||h!==canvas.h){canvas.w=w;canvas.h=h;renderer.setSize(w,h,false);ratio=w/h}
  if(!game&&sample){sample.group.rotation.y=Math.sin(now*.001)*.5;sample.pose(now,false);pr.render(show,eye)}
  if(motion&&(now-motion.time)>190*(motion.path.length-1))motion=null
  for(const a of pawns){
   const walking=motion&&a===pawns[motion.id]
   const u=walking?(now-motion.time)/190:0,n=Math.max(0,Math.floor(u)),t=track[a.pos]
   const from=walking?track[motion.path[n]]:t,to=walking?track[motion.path[n+1]||0]:t
   const others=pawns.filter(b=>b.pos===a.pos&&b.group.visible)
   const offset=walking?0:(others.indexOf(a)-(others.length-1)/2)*62
   a.group.position.set(from.x+(to.x-from.x)*(u-n)+offset,-32,from.z+(to.z-from.z)*(u-n))
   a.group.rotation.y=walking?Math.atan2(to.x-from.x,to.z-from.z):angle
   a.pose(now,walking)
  }
  cursor.visible=!!game
  if(game){
   const v=pawns[motion?.id??game.active].group.position;cursor.position.set(v.x,-25,v.z)
   if(follow&&!wide)focus={x:v.x,z:v.z}
  }
  if(follow&&wide)focus={x:-100,z:0}
  const tilt=wide?.99:.72
  extent=wide?Math.max(1240+1300*Math.abs(Math.sin(angle)),2460/ratio):Math.max(span,360/ratio)
  const x=focus.x,z=focus.z
  camera.left=-extent*ratio;camera.right=-camera.left;camera.top=extent;camera.bottom=-extent;camera.updateProjectionMatrix()
  camera.position.set(x+6000*Math.sin(angle)*Math.cos(tilt),6000*Math.sin(tilt),z+6000*Math.cos(angle)*Math.cos(tilt))
  camera.lookAt(x,0,z)
  water.map.offset.x=now*.000008
  renderer.render(scene,camera)
 }
 select(0);update(null);requestAnimationFrame(frame)
 return {select,update,control}
}
