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
 function grain(c,amount,repeat){
   const can=document.createElement('canvas');can.width=can.height=256
   const cx=can.getContext('2d'),im=cx.createImageData(256,256)
   let r=34
   for(let i=0;i<im.data.length;i+=4){
     r=(r*48271)%2147483647
     const v=255-amount*r/2147483647
     im.data.set([v,v,v,255],i)
   }
   cx.putImageData(im,0,0)
   const tex=new T.CanvasTexture(can);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(repeat,repeat)
   const mat=materials.get(c);mat.map=tex;mat.needsUpdate=true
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
 island(1,1.025,-.25,.8,0x89bd62)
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
 boat(-15,1,.47);boat(17,-1,-.5);boat(-57,-38,-.62);boat(57,36,.4)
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
 flat.roads.forEach((road,i)=>{ribbon(road,2.95,.8,flat.palette[i]);ribbon(road,2.81,.87,0x63696e)})
 grain(0x89bd62,108,.072)
 grain(0x63696e,81,.18)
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
 const placards=group(tileRoot)
 flat.labels.forEach(([x,z],s)=>label(placards,streets[s],X(x)+(s===1?-3:s===5?-3:0),2.1,Z(z),12.3,4,flat.palette[s]))

 function orb(root,c,x,y,z,a,b=a,d=a){
   const m=mesh(root,shape('round',()=>new T.SphereGeometry(1,14,10)),c,x,y,z)
   m.scale.set(a,b,d);return m
 }
 function rod(root,color,u,v,r){
   const a=new T.Vector3(...u),b=new T.Vector3(...v),d=b.clone().sub(a)
   const m=drum(root,color,(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2,r,d.length(),1,8)
   m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize())
   return m
 }
 function citizen(root,h,c){
   const skin=0xffcc9c,boot=0x51352e,hair=[0x643329,0x743329,0xb95625,0x362432,0x4e392b,0x502b21][h]
   for(const side of [-1,1]){
     orb(root,boot,side*.43,.28,.22,.36,.31,.54)
     drum(root,0x33485b,side*.43,.65,0,.26,.71)
     rod(root,c,[side*.52,1.81,0],[side*1.02,1.24,.12],.27)
     orb(root,skin,side*1.03,1.18,.18,.29)
   }
   drum(root,c,0,1.52,0,.91,1.32,.73)
   drum(root,0xffe4a5,0,1.04,0,.91,.13,.97)
   orb(root,0xfff7d7,0,2,.13,.72,.23,.65)
   for(let i=0;i<2;i++)orb(root,0xffce47,0,1.38+i*.31,.85-i*.06,.083)
   for(const s of [-1,1])orb(root,skin,1.25*s,3,.06,.28,.37,.25)
   orb(root,hair,0,3.51,-.18,1.49,1.52,1.32)
   orb(root,skin,0,3.23,.3,1.37,1.27,1.18)
   for(const side of [-1,1]){
    const x=side*.51
    orb(root,0x382632,x,3.26,1.392,.142,.238,.097)
    orb(root,0xfff9ea,x-.045,3.37,1.479,.043)
    orb(root,0xf38b72,side*.83,2.95,1.22,.19,.098,.088)
    rod(root,hair,[side*.34,3.68,1.35],[side*.69,3.73,1.245],.045)
    orb(root,hair,side*1.2,3.84,.4,.23,.55,.46)
   }
   rod(root,0x963f31,[-.21,2.91,1.45],[0,2.81,1.44],.039)
   rod(root,0x963f31,[0,2.81,1.44],[.21,2.91,1.45],.039)
   orb(root,hair,-.52,4.17,.75,.83,.33,.62).rotation.z=.28
   if(h===3){
    orb(root,hair,0,4.95,-.38,.84,.72,.78)
    drum(root,0xffd467,0,4.68,-.38,.83,.16)
    for(let k=0;k<6;k++)orb(root,0xf06773,1.04+.3*Math.cos(k*1.047),4.32+.3*Math.sin(k*1.047),.89,.2)
    orb(root,0xffdf5f,1.04,4.32,1,.2)
    drum(root,c,0,1.07,0,1.03,.7,.72)
    rod(root,0x63432c,[.7,.95,.7],[1.6,2.07,.85],.065)
    for(let i=0;i<7;i++)rod(root,i%2?0xffcb66:0xf08839,[1.06,1.25,.81],[1.43+i*.13,2.02-i*i*.015,.84],.09)
   }else if(h===4){
    orb(root,0x224c62,0,4.48,0,1.52,.88,1.35)
    for(const s of [-1,1]){
      orb(root,0x442f26,.61*s,4.41,1.17,.59,.56,.25)
      orb(root,0xf6be46,.61*s,4.41,1.29,.5,.48,.23)
      orb(root,0x65cce0,.61*s,4.41,1.41,.37,.36,.18)
      orb(root,0xe6ffff,.61*s-.11,4.5,1.56,.11)
    }
    cube(root,0x1a4966,0,1.32,.72,1,.66,.29)
    rod(root,0x879ea2,[1.15,.74,.24],[1.62,2.18,.38],.12)
    for(const s of [-1,1])rod(root,0xbfd3dc,[1.62,2.15,.38],[1.75+s*.28,2.51,.4],.115)
   }else{
    const hat=[0xfff4d4,0xef7058,0xf89422,0,0,0x1e836f][h]
    orb(root,hat,0,4.52,0,1.54,.89,1.44)
    drum(root,h===0?0x26668d:hat,0,4.34,0,1.6,.23,.98)
    orb(root,hat,0,4.29,1.06,1.38,.13,.88)
    if(h===2)orb(root,0x60973c,.34,5.48,0,.69,.14,.34).rotation.z=.38
    if(h===1)for(let i=0;i<5;i++)orb(root,0xffda85,Math.sin(i*1.257)*.31,4.86+Math.cos(i*1.257)*.31,1.36,.24)
    if(h===0)cube(root,0xec6d38,0,4.86,1.34,.53,.39,.14)
    if(h===5){
      cube(root,0xffe094,0,4.83,1.38,.84,.49,.11)
      cube(root,0x99462f,-.93,1.25,.44,.8,.75,.54)
      rod(root,boot,[-.76,1.56,.8],[.6,2,.64],.096)
      drum(root,0xffc439,1.18,.91,.62,.34,.67)
      for(const y of [.57,1.24])drum(root,boot,1.18,y,.62,.39,.1)
    }
   }
 }
 function house(root,h,color,style){
   const wall=[0xffe4aa,0xfaf5d5,0xf6c587,0xffeabd][style]
   const dark=0x725035,glass=0x4285a3
   const tall=h===4,w=tall?4.58:4.22,d=3.92
   cube(root,0xaf9875,0,.44,0,w+.4,.32,d+.43)
   for(let l=0;l<h;l++){
     const y=1.56+l*1.96
     cube(root,wall,0,y,0,w,1.94,d)
     for(const dir of [-1,1]){
       for(let j of [-1,0,1]){
         if(j!==0||l||dir===-1){
          cube(root,dark,j*1.3,y,dir*1.99,.95,1.2,.10)
          cube(root,glass,j*1.3,y,dir*2.065,.78,1,.07)
          cube(root,0xfff2cb,j*1.3,y,dir*2.13,.08,1,.065)
          cube(root,0xffedc7,j*1.3,y+.16,dir*2.13,.8,.09,.06)
          cube(root,0xfff6cf,j*1.3,y-.63,dir*2.1,1.14,.13,.26)
         }
         cube(root,glass,dir*(w/2+.04),y,j*1.27,.1,.98,.71)
         cube(root,0xfff4cf,dir*(w/2+.13),y-.57,j*1.27,.28,.12,.98)
       }
       for(const j of [-1,1])cube(root,style===1?dark:0xfff1cc,dir*w/2,y,j*d/2,.16,2,.18)
     }
     if(l){
      cube(root,color,0,y-.98,0,w+.28,.2,4.24)
      if(h>=2){
        cube(root,0xffeac7,0,y-.87,2.31,3.44,.17,.78)
        for(let i=-3;i<=3;i++)cube(root,dark,i*.49,y-.49,2.68,.06,.68,.07)
        cube(root,dark,0,y-.17,2.68,3.4,.09,.11)
      }
     }
   }
   cube(root,dark,0,1.47,2.04,1.03,1.77,.18)
   cube(root,0x97d1d4,0,1.76,2.15,.6,.71,.08)
   cube(root,0xf6e6c6,0,.43,2.44,1.55,.34,.73)
   for(let j=-3;j<=3;j++){
    const cc=j%2?color:0xffedcb
    cube(root,cc,j*.51,2.5,2.48,.51,.13,1.05).rotation.x=.28
    cube(root,cc,j*.51,2.27,2.97,.51,.3,.1)
   }
   const peak=1.96*h+.62
   cube(root,dark,0,peak-.04,0,5,.2,4.78)
   if(tall){
     cube(root,0xeee4ce,0,peak+.1,0,5,.25,4.8)
     cube(root,color,0,peak+.66,0,3.5,1,2.5)
     cube(root,glass,0,peak+.66,1.28,3.12,.63,.1)
     rod(root,0x8b8061,[0,peak,0],[0,peak+3.48,0],.08)
     cube(root,color,.8,peak+3,0,1.52,.89,.11)
   }else{
     const roof=drum(root,color,0,peak+.78,0,3.64,1.58,style===1?.36:.08,4);roof.rotation.y=Math.PI/4
     cube(root,color,0,peak+.05,0,5.2,.24,5.19)
     if(h>1||style===2){
       cube(root,0xbe744f,1.15,peak+.9,-.54,.71,1.85,.72)
       cube(root,0xffe9c0,1.15,peak+1.8,-.54,.86,.19,.88)
     }
     if(style===1)for(const sign of [-1,1]){
       orb(root,0xf15429,sign*1.83,peak-.59,2.3,.31,.41,.31)
       cube(root,0xffbe38,sign*1.83,peak-.98,2.3,.19,.27,.19)
     }
   }
 }

 // 同一外观共享整栋楼的网格。窗框、屋檐、阳台都保留实际厚度。
 const homes=new Map(),facade=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 function buildHouse(parent,h,color,style){
   const key=[h,color,style].join('|')
   if(!homes.has(key)){
     const model=new T.Group(),parts=[]
     house(model,h,color,style);model.updateMatrixWorld(true)
     model.traverse(m=>{
       if(!m.isMesh)return
       const geo=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone()
       geo.applyMatrix4(m.matrixWorld);geo.deleteAttribute('uv')
       const count=geo.attributes.position.count,rgb=new Float32Array(count*3)
       for(let i=0;i<count;i++)m.material.color.toArray(rgb,i*3)
       geo.setAttribute('color',new T.BufferAttribute(rgb,3));parts.push(geo)
     })
     homes.set(key,mergeGeometries(parts));parts.forEach(g=>g.dispose())
   }
   const houseMesh=new T.Mesh(homes.get(key),facade)
   houseMesh.castShadow=houseMesh.receiveShadow=true;parent.add(houseMesh)
 }
 const tiles=flat.tiles.map(o=>{
   const x=X(o.p[0]),z=Z(o.p[1]),a=group(tileRoot,x,0,z)
   const pad=drum(a,0xfff3d1,0,1.08,0,2.08,.38,.95,18)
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

 // 贴着湖岸布置的低矮植被与栅栏
 for(let i=0;i<1350;i++){
  const x=rand()*118-59,z=rand()*87-43.5
  const pt=new DOMPoint((x+60)*10,(z+45.8)*10)
  if(!el('hv2-island').isPointInFill(pt)||el('hv2-lagoon').isPointInFill(pt))continue
  if(flat.tiles.some(t=>Math.hypot(x-X(t.p[0]),z-Z(t.p[1]))<4.65||Math.hypot(x-X(t.h[0]),z-Z(t.h[1]))<4.3))continue
  const seedling=rand()
  if(seedling<.08){
   for(let j=0;j<3;j++)ball(world,[0x488844,0x69a74d,0x86b84a][j],x+j*.49,.98,z+rand()*.35,.55+j*.18)
  }else if(seedling<.24){
   const col=[0xf5a73b,0xffedac,0xee786c,0xffffff][i%4]
   for(let j=0;j<3;j++)ball(world,col,x+rand()*.82,.9,z+rand()*.91,.17)
  }else{
   const c=[0x89b852,0xafcc58,0x79ad49][i%3]
   for(let j=-1;j<=1;j++)drum(world,c,x+j*.14,.82,z,.09,.39+rand()*.22,0,4).rotation.z=-.51*j
  }
 }
 // 路灯、路缘和斑马线
 for(let s=0;s<8;s++){
   const road=flat.roads[s],L=road.getTotalLength()
   for(let j=0;j<25;j++){
    const d=(j+.5)*L/25,p=road.getPointAtLength(d),v=road.getPointAtLength(d+.2)
    const a=Math.atan2(v.y-p.y,v.x-p.x),dx=Math.sin(a),dz=-Math.cos(a)
    for(const b of [-1,1]){
     const x=X(p.x)+b*dx*2.91,z=Z(p.y)+b*dz*2.91
     const curbstone=cube(world,j%5===0?0xffd375:0xf0e4b6,x,.86,z,L/252,.19,.27)
     curbstone.rotation.y=-a
     if(j%5===0)cube(world,0xfff5ce,x-b*dx*.78,.92,z-b*dz*.78,.23,.045,1.09).rotation.y=-a
     if(j===10&&b===1||j===20&&b===-1){
       const pole=group(world,x+.55*b*dx,.89,z+.55*b*dz)
       drum(pole,0x2c544c,0,1.68,0,.12,3.34,.83,8)
       drum(pole,0x2d5a51,0,.26,0,.3,.68,.68,8)
       drum(pole,0xffe388,0,3.59,0,.39,.8,1.16,6)
       drum(pole,0x334e4a,0,4.24,0,.63,.57,0,6)
     }
    }
   }
 }

 // 合并相同材质的静态几何。动态地块和人物独立更新。
 const batches=new Map()
 world.updateMatrixWorld(true)
 world.traverse(obj=>{
   if(!obj.isMesh)return
   const geo=obj.geometry.index?obj.geometry.toNonIndexed():obj.geometry.clone()
   geo.deleteAttribute('uv');geo.applyMatrix4(obj.matrixWorld)
   if(obj.material.map){const v=geo.getAttribute('position'),uv=[];for(let i=0;i<v.count;i++)uv.push(v.getX(i),v.getZ(i));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))}
   const arr=batches.get(obj.material)||[]
   arr.push(geo);batches.set(obj.material,arr)
 })
 world.clear()
 for(const [mat,gs] of batches){
   const m=new T.Mesh(mergeGeometries(gs),mat);m.receiveShadow=true;m.castShadow=true;world.add(m)
   gs.forEach(x=>x.dispose())
 }
 batches.clear()
 let angle=-.32,pitch=.77,scale=1,pos=0,near=false,plan=false,last=[],pending=false
 let focusX=0,focusZ=0
 // 只淡化位于镜头和人物之间的楼房。共享材质保持原状。
 const ghosts=new WeakMap(),surfaces=new Map()
 function clearSight(){
   const sx=Math.sin(angle),sz=Math.cos(angle)
   for(const p of pawns.children){
     const {tile,dx}=p.userData
     p.position.set(tile.x+dx*sz,1.42,tile.z-dx*sx)
     p.rotation.y=angle+.24
   }
   for(const o of tiles){
     if(o.decal)o.decal.rotation.z=angle
     if(!o.price)continue
     const faded=near&&o.level>0&&pawns.children.some(p=>{
       const x=o.plot.position.x-p.position.x,z=o.plot.position.z-p.position.z
       const depth=x*sx+z*sz
       return depth>0&&Math.abs(x*sz-z*sx)<3.8&&
         (depth-2.45)*Math.tan(pitch)+4.1<o.level*1.96+3.1
     })
     if(faded===o.faded)continue
     o.faded=faded
     o.building.traverse(m=>{
       if(m.isSprite){m.visible=!faded;return}
       if(!m.isMesh)return
       const mat=m.userData.solid??=m.material
       if(faded&&!ghosts.has(mat)){
         const ghost=mat.clone()
         Object.assign(ghost,{transparent:true,opacity:.085,side:T.FrontSide,depthWrite:false})
         ghosts.set(mat,ghost)
       }
       m.material=faded?ghosts.get(mat):mat
     })
   }
 }
 function refresh(){
   if(plan||pending)return
   pending=true
   requestAnimationFrame(()=>{
    pending=false
    if(plan)return
    const c=tiles[pos]||tiles[0],z0=near?c.z*.91:0,x0=near?c.x*.91:0
    const tween=Math.hypot(x0-focusX,z0-focusZ)
    const t=tween<.12||tween>13?1:.46
    const x=focusX+=(x0-focusX)*t,z=focusZ+=(z0-focusZ)*t
    const half=(near?(innerWidth<600?16:21):64+8*Math.abs(Math.sin(angle*2)))/scale
    Object.assign(camera,{left:-half,right:half,top:half*916/1200,bottom:-half*916/1200})
    camera.position.set(x+175*Math.cos(pitch)*Math.sin(angle),175*Math.sin(pitch),z+175*Math.cos(pitch)*Math.cos(angle))
    camera.lookAt(x,0,z);camera.updateProjectionMatrix();clearSight();renderer.render(scene,camera)
    if(t<1)refresh()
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
     const occupied=g?.ps.some(p=>!p.out&&p.pos===i)
     const key=[occupied,near,owner,lv,chosen,bg,g?.blocks.includes(i)].join('|')
     if(key===o.current)continue
     o.current=key;o.level=lv;o.faded=false;o.decal=null;o.center.clear();o.building.clear()
     if(!occupied){const badge=label(o.center,o.price?num(i):o.v,0,1.5,0,near?2.35:3.45,near?2.23:3.3,bg,['#ffefc8','#f4b820'].includes(bg)?'#243e40':'#fffbde')
       if(near&&!chosen&&!range.includes(i)&&!opts.includes(i)){
         // 近景格号平铺于石板，真实接受三维遮挡。
         const tex=badge.material.map
         if(!surfaces.has(tex))surfaces.set(tex,new T.MeshBasicMaterial({map:tex,alphaTest:.45}))
         const decal=new T.Mesh(shape('padLabel',()=>new T.PlaneGeometry(2.85,2.8)),surfaces.get(tex))
         decal.rotation.x=-Math.PI/2;decal.position.y=1.315
         o.center.remove(badge);o.center.add(decal);o.decal=decal
       }
     }
     if(chosen||opts.includes(i)||range.includes(i)){
       drum(o.center,range.includes(i)?0xe94728:0xfbb814,0,1.1,0,2.91,.44)
     }
     if(o.price){
       if(lv)buildHouse(o.building,lv,col,Math.floor(o.s/2))
       if(g&&owner<0){
         cube(o.building,0x99653b,0,.87,0,.13,1.32,.13)
         cube(o.building,0xfff1cf,0,1.7,0,2.9,1.28,.15)
         if(near)label(o.building,String(o.price),0,1.85,0,3.55,1.68,'#ffefbc','#5c4018')
       }
       if(owner!==-1){
         if(!lv){cube(o.building,0x7b4f37,0,1.65,0,.19,3,.19);cube(o.building,col,1,2.7,0,2.2,1.4,.19)}
         label(o.building,marks[owner]+(lv||'地'),0,.61,2.16,near?2.75:3.6,near?1.55:2.2,col)
       }
     }
     if(g?.blocks.includes(i))label(o.center,'拦',0,4.9,0,3.5,3.3,'#bd3c24')
   }
   pawns.clear()
   for(const p of g?.ps||[]){
     if(p.out)continue
     const tile=tiles[p.pos],same=g.ps.filter(v=>v.pos===p.pos&&!v.out)
     const dx=(same.indexOf(p)-(same.length-1)/2)*3.28
     const base=group(pawns,tile.x+dx*Math.cos(angle),1.42,tile.z-dx*Math.sin(angle))
     const c=colors[p.id]
     base.userData={tile,dx}
     base.scale.setScalar(same.length>1?.9:1.06)
     citizen(base,p.hero,c)
     const tag=label(base,marks[p.id],0,7.14,0,1.7,1.7,c)
     tag.renderOrder=12
     if(p.id===g.active)drum(base,0xffab17,0,9.1,0,.06,1.25,16,4)
   }
   refresh()
 }
 function focus(i,z){
   const change=near!==z;if(change)scale=1
   pos=i;near=z
   placards.visible=!z
   if(plan)flat.focus(i,z);else if(change&&last.length)draw(...last)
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
 el('top').onclick=()=>{angle=0;pitch=pitch>1.54?.77:1.56;scale=1;el('top').textContent=pitch>1.54?'斜视':'俯视';refresh()}
 el('flat').onclick=()=>{
   plan=!plan;canvas.hidden=plan;svg.style.visibility=plan?'visible':'hidden'
   el('flat').textContent=plan?'三维图':'平面图'
   for(const k of ['left','right','top'])el(k).hidden=plan
   draw(...last);focus(pos,near)
 }
 return {draw,focus,tiles,burst}
}
