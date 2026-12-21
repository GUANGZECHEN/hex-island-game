import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
function install3D(flat,onPick){
 const el=id=>document.getElementById(id),canvas=document.createElement('canvas'),box=el('scene'),svg=el('hv2-drawing')
 let renderer
 try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false})}
 catch{el('viewbar').innerHTML='<span class="badge">当前设备使用平面图</span>';return flat}
 box.prepend(canvas);svg.style.visibility='hidden'
 canvas.setAttribute('aria-label','环湾三维地图，拖动转动视角')
 const scene=new T.Scene(),world=new T.Group(),camera=new T.OrthographicCamera(-60,60,46,-46,.5,700)
 scene.add(world)
 const ray=new T.Raycaster(),hits=[],materials=new Map(),shapes=new Map(),sprites=new Map()
 scene.background=new T.Color(0x68c7d3)
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.6))
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
 const sun=new T.DirectionalLight(0xfff2d3,2.15)
 sun.position.set(-58,105,43);sun.castShadow=true
 Object.assign(sun.shadow.camera,{left:-82,right:82,top:80,bottom:-80,near:1,far:250})
 sun.shadow.mapSize.set(1536,1536);sun.shadow.normalBias=.12;sun.shadow.bias=-.0003
 scene.add(new T.HemisphereLight(0xffffea,0xa1c5c4,1.75),sun)
 function group(root,x=0,y=0,z=0){
   const v=new T.Group();root.add(v);v.position.set(x,y,z);return v
 }
 function mesh(root,geo,c,x,y,z){
   if(!materials.has(c))materials.set(c,new T.MeshLambertMaterial({color:c,side:T.DoubleSide}))
   const m=new T.Mesh(geo,materials.get(c));m.position.set(x,y,z);root.add(m)
   m.receiveShadow=m.castShadow=true;return m
 }
 function shape(k,f){if(!shapes.has(k))shapes.set(k,f());return shapes.get(k)}
 function cube(root,c,x,y,z,w,h,d){
   const m=mesh(root,shape('cube',()=>new T.BoxGeometry()),c,x,y,z)
   m.scale.set(w,h,d);return m
 }
 function drum(root,c,x,y,z,r,h,t=1,n=16){
   const m=mesh(root,shape('d'+n+':'+t,()=>new T.CylinderGeometry(t,1,1,n)),c,x,y,z)
   m.scale.set(r,h,r);return m
 }
 function ball(root,c,x,y,z,r){
   const m=mesh(root,shape('b',()=>new T.DodecahedronGeometry(1)),c,x,y,z)
   m.scale.setScalar(r);return m
 }
 const X=x=>x/10-60,Z=z=>z/10-45.8
 function outline(id,s){
   const path=el('hv2-'+id),l=path.getTotalLength()
   return Array.from({length:136},(_,i)=>{
     const p=path.getPointAtLength(l*i/136)
     return new T.Vector2(X(p.x)*s,-Z(p.y)*s)
   })
 }
 function island(scale,lake,base,depth,color){
   const sh=new T.Shape(outline('island',scale))
   sh.holes.push(new T.Path(outline('lagoon',lake)))
   const geo=new T.ExtrudeGeometry(sh,{depth,bevelSize:.2,bevelThickness:.16,bevelSegments:1})
   mesh(world,geo,color,0,base,0).rotation.x=-Math.PI/2
 }
 island(1.063,.81,-2,.77,0xa1e5d9)
 island(1.051,.88,-1.4,.86,0xffedc4)
 island(1.04,.94,-.75,.8,0xf4d693)
 island(1,1.025,-.25,.8,0xa6ce78)
 cube(world,0x55b5c9,0,-1.95,0,600,.1,500)
 let seed=619
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 for(let i=0;i<760;i++)cube(world,i%3?0x88d6d9:0xb0ebe0,(rand()-.5)*190,-1.88,(rand()-.5)*160,.45+rand()*2,.035,.10+rand()*.08)
 function tree(x,y,z,r,pine){
   const a=group(world,x,y,z);a.scale.setScalar(r)
   drum(a,0x956435,0,.85,0,.29,1.7,.77,7)
   if(pine){
    for(let j=0;j<3;j++)drum(a,[0x24795c,0x378960,0x61ac61][j],0,2.1+j*1.15,0,1.75-j*.32,2.8,0,8)
   }else{
    ball(a,0x4f943e,0,2.5,0,1.7)
    ball(a,0x8fbd46,-.28,3.48,.14,1.3)
    ball(a,0x7db042,.85,2.84,.45,1)
   }
 }
 flat.trees.forEach(o=>tree(X(o.x),.64,Z(o.y),o.sc,o.pine))
 for(const [x,z,r] of [[-3,0,5.7],[3,0,4.9],[0,1,5.5]]){
   drum(world,0xf4d79a,x,-.9,z,r,1.9,.88,13)
   drum(world,0x92bb6a,x,.12,z,r*.88,.4,.91,14)
 }
 tree(-5,.31,-.7,.88,true);tree(5.6,.31,-1,.85,false)
 const tower=group(world,1,.36,0)
 for(let i=0;i<4;i++)drum(tower,i%2?0xfff2cc:0xd45036,0,1.18+i*2.24,0,2.25-i*.24,2.24,.89,14)
 drum(tower,0x344e50,0,9.2,0,2.18,.54)
 drum(tower,0xffc44a,0,10.3,0,1.39,1.8,1,12)
 for(let i=0;i<6;i++)cube(tower,0x334452,Math.cos(i*Math.PI/3)*1.38,10.35,Math.sin(i*Math.PI/3)*1.38,.17,1.9,.17)
 drum(tower,0xbc4134,0,11.9,0,2,1.8,0,12)
 cube(tower,0x483932,0,1,2.16,1.05,2,.29)
 cube(tower,0x2d5262,0,5,1.73,.65,.82,.29)
 cube(tower,0x71573d,0,13,0,.14,2,.14);cube(tower,0xe45330,.85,13.7,0,1.3,.85,.15)
 function boat(x,z,r){
  const root=group(world,x,-1.66,z);root.rotation.y=r
  drum(root,0xa55937,0,.22,0,1.05,.8,1.45,7).scale.x=3.2
  cube(root,0x754929,0,3,0,.17,5.8,.17)
  for(const sign of [-1,1]){
   const sh=new T.Shape();sh.moveTo(sign*.23,1.2);sh.lineTo(sign*2.85,1.15);sh.lineTo(sign*.23,sign>0?5.7:4.8)
   mesh(root,new T.ExtrudeGeometry(sh,{depth:.12,bevelEnabled:false}),sign>0?0xfff5cd:0xffad49,0,0,0)
  }
  cube(root,0xd9543f,.65,5.9,0,1.3,.55,.15)
 }
 boat(-15,1,.47);boat(17,-1,-.5);boat(-51,-31,-.62);boat(51,35,.4)
 for(const [x,z,r] of [[-22,-8,.1],[28,-2,-1.5]]){
   const dock=group(world,x,.68,z);dock.rotation.y=r
   for(let i=0;i<9;i++)cube(dock,0xb67a4c,0,0,i*.62,3,.26,.55)
   for(let i of [1,7])for(let dx of [-1,1])drum(dock,0x865331,dx*1.36,-1,i*.62,.19,3)
 }
 function ribbon(road,w,y,c){
  const data=[],idx=[],len=road.getTotalLength()
  for(let j=0;j<=32;j++){
   const d=j*len/32,a=road.getPointAtLength(Math.max(0,d-.3)),b=road.getPointAtLength(Math.min(len,d+.3)),p=road.getPointAtLength(d)
   const angle=Math.atan2(b.y-a.y,b.x-a.x)
   for(const side of [-1,1])data.push(X(p.x)+Math.sin(angle)*side*w,y,Z(p.y)-Math.cos(angle)*side*w)
   if(j)idx.push(2*j-2,2*j,2*j-1,2*j-1,2*j,2*j+1)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(data,3));geo.setIndex(idx);geo.computeVertexNormals()
  mesh(world,geo,c,0,0,0)
 }
 flat.roads.forEach((road,i)=>{ribbon(road,2.95,.8,flat.palette[i]);ribbon(road,2.55,.87,0xe6c38c)})
 const tileRoot=group(scene),pawns=group(scene),effects=group(scene)
 function label(root,text,x,y,z,w,h,bg,ink='#fff8de'){
   const key=[text,bg,ink,w,h].join('|')
   if(!sprites.has(key)){
     const cv=document.createElement('canvas');cv.width=Math.round(96*w/h);cv.height=96
     const ctx=cv.getContext('2d')
     ctx.beginPath();ctx.roundRect(3,3,cv.width-6,90,Math.min(45,cv.width*.34))
     ctx.fillStyle=bg;ctx.fill();ctx.strokeStyle='#fff4d0';ctx.lineWidth=5;ctx.stroke()
     ctx.font='bold 60px "Microsoft YaHei",sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=ink
     ctx.fillText(text,cv.width/2,51,cv.width-12)
     const texture=new T.CanvasTexture(cv);texture.colorSpace=T.SRGBColorSpace
     sprites.set(key,new T.SpriteMaterial({map:texture,transparent:true,depthTest:false,depthWrite:false}))
   }
   const obj=new T.Sprite(sprites.get(key));obj.position.set(x,y,z);obj.scale.set(w,h,1);obj.renderOrder=5;root.add(obj);return obj
 }
 flat.labels.forEach(([x,z],s)=>label(tileRoot,streets[s],X(x),2.1,Z(z),12.3,4,flat.palette[s]))
 function house(root,h,color){
   for(let l=0;l<h;l++){
     const y=1.05+l*1.46
     cube(root,[0,0xffedbe,0xffd9a0,0xfff0ca,0xffeac3][h],0,y,0,3.38,1.56,2.98)
     for(let j of [-1,1]){
       cube(root,0x435e66,j*.98,y,1.52,.65,.76,.12)
       cube(root,0x4e7883,1.72,y,j*.84,.13,.75,.59)
     }
     if(l)cube(root,color,0,y-.72,0,3.62,.16,3.25)
   }
   cube(root,0x825239,0,.91,1.56,.76,1.4,.16)
   const peak=1.46*h+.46
   drum(root,color,0,peak+.6,0,3.1,1.45,.05,4).rotation.y=Math.PI/4
   cube(root,color,0,peak-.12,0,4.42,.18,4.42)
   if(h>=3)cube(root,0xaa7256,1,peak+.88,-.45,.55,1.7,.6)
   if(h===4){cube(root,0x594335,0,peak+2,0,.12,2,.12);cube(root,color,.67,peak+2.75,0,1.3,.62,.12)}
 }
 const tiles=flat.tiles.map(o=>{
   const x=X(o.p[0]),z=Z(o.p[1]),a=group(tileRoot,x,0,z)
   const pad=drum(a,0xfff3d1,0,1.08,0,2.42,.41,.96,16)
   const plot=group(tileRoot,X(o.h[0]),.85,Z(o.h[1]))
   const center=group(a),building=group(plot)
   if(o.price){
    const drive=cube(world,0xffe9b3,(x+plot.position.x)/2,.82,(z+plot.position.z)/2,1.65,.13,6.6)
    drive.rotation.y=Math.atan2(x-plot.position.x,z-plot.position.z)
    plot.rotation.y=drive.rotation.y
    cube(plot,flat.palette[o.s],0,0,0,5.3,.36,5)
    cube(plot,0xffe2a0,0,.21,0,4.73,.15,4.48)
   }else if(o.v==='医'){
    cube(plot,0xfff4de,0,1.95,0,5.8,3.9,4.8)
    cube(plot,0xce5647,0,4,0,6.2,.44,5)
    cube(plot,0x397980,0,1,2.4,1.2,2,.14)
    for(const j of [-2,2])cube(plot,0x478aa1,j,2,2.43,1,1.1,.12)
    label(plot,'✚',0,5.5,0,4.7,4.7,'#b63f38')
   }else if(o.v==='起'){
    cube(plot,0x6e4a2d,0,3,0,.26,6,.25)
    cube(plot,0xea5e35,1.85,5.24,0,3.7,1.9,.22)
    cube(plot,0xffe9a5,1.85,5.24,.13,3.4,.25,.15)
   }
   for(const target of [plot,a]){target.userData.index=o.i;hits.push(target)}
   return {...o,x,z,a,pad,plot,center,building}
 })
 // 合并相同材质的静态几何。动态地块和人物独立更新。
 const batches=new Map()
 world.updateMatrixWorld(true)
 world.traverse(obj=>{
   if(!obj.isMesh)return
   const geo=obj.geometry.index?obj.geometry.toNonIndexed():obj.geometry.clone()
   geo.deleteAttribute('uv');geo.applyMatrix4(obj.matrixWorld)
   const arr=batches.get(obj.material)||[]
   arr.push(geo);batches.set(obj.material,arr)
 })
 world.clear()
 for(const [mat,gs] of batches){
   const m=new T.Mesh(mergeGeometries(gs),mat);m.receiveShadow=true;m.castShadow=true;world.add(m)
   gs.forEach(x=>x.dispose())
 }
 batches.clear()
 let angle=0,pitch=1.02,scale=1,pos=0,near=false,plan=false,last=[],pending=false
 function refresh(){
   if(plan||pending)return
   pending=true
   requestAnimationFrame(()=>{
    pending=false
    if(plan)return
    const c=tiles[pos]||tiles[0],z=near?c.z:0,x=near?c.x:0
    const half=(near?(innerWidth<600?29:40):64+12*Math.abs(Math.sin(angle*2)))/scale
    Object.assign(camera,{left:-half,right:half,top:half*916/1200,bottom:-half*916/1200})
    camera.position.set(x+175*Math.cos(pitch)*Math.sin(angle),175*Math.sin(pitch),z+175*Math.cos(pitch)*Math.cos(angle))
    camera.lookAt(x,0,z);camera.updateProjectionMatrix();renderer.render(scene,camera)
   })
 }
 function resize(){
   renderer.setSize(Math.max(box.clientWidth,320),Math.max(box.clientWidth,320)*916/1200,false)
   refresh()
 }
 new ResizeObserver(resize).observe(box);resize()
 function draw(g,selected,opts=[],range=[]){
   last=[g,selected,opts,range]
   if(plan)return flat.draw(...last)
   for(const o of tiles){
     const i=o.i,owner=g?.owner[i]??-1,lv=g?g.level[i]:[1,2,1,3][i%4],chosen=selected===i
     const col=owner>=0?colors[owner]:flat.palette[o.s]
     const special={起:'#297259',卡:'#346ca0',事:'#b26424',医:'#bf4338'}
     const bg=range.includes(i)?'#b93826':chosen?'#174346':opts.includes(i)?'#f4b820':special[o.v]||'#ffefc8'
     const key=[owner,lv,chosen,bg,g?.blocks.includes(i)].join('|')
     if(key===o.current)continue
     o.current=key;o.center.clear();o.building.clear()
     label(o.center,o.price?num(i):o.v,0,1.5,0,4.2,3.95,bg,['#ffefc8','#f4b820'].includes(bg)?'#243e40':'#fffbde')
     if(chosen||opts.includes(i)||range.includes(i)){
       drum(o.center,range.includes(i)?0xe94728:0xfbb814,0,1.1,0,2.91,.44)
     }
     if(o.price){
       if(lv)house(o.building,lv,col)
       if(owner!==-1){
         if(!lv){cube(o.building,0x7b4f37,0,1.65,0,.19,3,.19);cube(o.building,col,1,2.7,0,2.2,1.4,.19)}
         label(o.building,marks[owner]+(lv||'地'),0,lv?1.3:1,0,3.65,2.2,col)
       }
     }
     if(g?.blocks.includes(i))label(o.center,'拦',0,4.9,0,3.5,3.3,'#bd3c24')
   }
   pawns.clear()
   for(const p of g?.ps||[]){
     if(p.out)continue
     const tile=tiles[p.pos],same=g.ps.filter(v=>v.pos===p.pos&&!v.out)
     const dx=(same.indexOf(p)-(same.length-1)/2)*3.4
     const base=group(pawns,tile.x+dx,1.42,tile.z)
     const c=colors[p.id]
     drum(base,c,0,1.45,0,1.35,2.9,.62,9)
     ball(base,0xffd4a1,0,3.5,0,1.15);drum(base,c,0,4.2,0,1.31,.76,.65)
     const tag=label(base,marks[p.id]+chars[p.hero][0],0,6.6,0,4.35,3.1,c)
     tag.renderOrder=12
     if(p.id===g.active)drum(base,0xffab17,0,10.1,0,.06,2,20,4)
   }
   refresh()
 }
 function focus(i,z){
   if(near!==z)scale=1
   pos=i;near=z
   if(plan)flat.focus(i,z)
   refresh()
 }
 function burst(i){
   if(plan)return flat.burst(i)
   const tile=tiles[i],start=performance.now()
   const missile=group(effects,tile.x,0,tile.z)
   drum(missile,0xd44124,0,2.5,0,1.15,5,.9)
   drum(missile,0xffb42f,0,6,0,.75,2,0)
   const sparks=Array.from({length:16},(_,j)=>ball(effects,j%2?0xffc22c:0xe45d28,tile.x,1,tile.z,.01))
   function update(now){
     const t=(now-start)/1000
     missile.position.y=42-250*t*t
     missile.visible=t<.4
     if(t>.39)sparks.forEach((m,j)=>{
       const s=(t-.39)*2,a=j*Math.PI/8
       m.position.set(tile.x+s*8*Math.cos(a),1+Math.sin(s*Math.PI)*6,tile.z+s*7*Math.sin(a))
       m.scale.setScalar(Math.max(.03,2.6*(1-s)))
     })
     if(t<.9)requestAnimationFrame(update);else effects.clear()
     refresh()
   }
   requestAnimationFrame(update)
 }
 let drag=null
 canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY,angle,pitch];canvas.setPointerCapture(e.pointerId)}
 canvas.onpointermove=e=>{
   if(!drag)return
   angle=drag[2]-(e.clientX-drag[0])*.009
   pitch=Math.min(1.56,Math.max(.53,drag[3]+(e.clientY-drag[1])*.008))
   refresh()
 }
 canvas.onpointercancel=()=>{drag=null}
 canvas.onpointerup=e=>{
   if(!drag)return
   const d=Math.hypot(e.clientX-drag[0],e.clientY-drag[1]);drag=null
   if(d>6)return
   const r=canvas.getBoundingClientRect()
   ray.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,1-2*(e.clientY-r.top)/r.height),camera)
   let obj=ray.intersectObjects(hits,true)[0]?.object
   while(obj&&obj.userData.index==null)obj=obj.parent
   if(obj)onPick(obj.userData.index)
 }
 canvas.addEventListener('wheel',e=>{e.preventDefault();scale=Math.min(2.1,Math.max(.68,scale*Math.exp(-e.deltaY*.001)));refresh()},{passive:false})
 el('left').onclick=()=>{angle+=Math.PI/6;refresh()}
 el('right').onclick=()=>{angle-=Math.PI/6;refresh()}
 el('top').onclick=()=>{angle=0;pitch=pitch>1.54?1.02:1.56;scale=1;el('top').textContent=pitch>1.54?'斜视':'俯视';refresh()}
 el('flat').onclick=()=>{
   plan=!plan;canvas.hidden=plan;svg.style.visibility=plan?'visible':'hidden'
   el('flat').textContent=plan?'三维图':'平面图'
   for(const k of ['left','right','top'])el(k).hidden=plan
   draw(...last);focus(pos,near)
 }
 return {draw,focus,tiles,burst}
}
