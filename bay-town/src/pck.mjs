// 原始资源只在浏览器内读取。大小、模型数和索引均设上限。
const gb=new TextDecoder('gbk')
const ext=b=>String.fromCharCode(...new Uint8Array(b,0,4))
function valid(ok){if(!ok)throw Error('资源格式不匹配，请使用含未来人工岛的原始 gamedata.pck')}
const needed=p=>/^scene\/island\/([^/]+\.tga|island\.r6[ms])$|^actor\/role[1-9abc]\/[^/]+\.(a_q|tga)$|^building\/(a0[123]0[1234]|d[123]0[123])\/[^/]+\.(pol|tga)$|^card\/[^/]+\.tga$/.test(p)
export async function readPack(file){
 const h=await file.slice(0,9).arrayBuffer()
 valid(h.byteLength===9&&ext(h)==='PCK\0')
 const n=new DataView(h).getUint32(5,true)
 valid(n>0&&n<20000)
 const table=new Uint8Array(await file.slice(9,9+264*n).arrayBuffer()),d=new DataView(table.buffer),out=new Map()
 let size=0
 for(let i=0;i<n;i++){
  const k=264*i,end=table.indexOf(0,k)
  valid(end>=k&&end<k+256)
  const path=gb.decode(table.subarray(k,end)).replaceAll('\\','/').toLowerCase()
  if(!needed(path))continue
  const offset=d.getUint32(k+256,true),length=d.getUint32(k+260,true)
  size+=length
  valid(offset+length<=file.size&&size<=64000000&&length<=8000000)
  out.set(path,await file.slice(offset,offset+length).arrayBuffer())
 }
 valid(out.has('scene/island/island.r6m')&&out.has('scene/island/island.r6s'))
 return out
}
export function route(files){
 const b=files.get('scene/island/island.r6m'),d=new DataView(b)
 const i=k=>d.getInt32(k,true),f=k=>d.getFloat32(k,true)
 valid(ext(b)==='R6MP'&&i(4)===100&&i(328)===8&&i(1908)===24&&i(2872)===96)
 const streets=Array.from({length:11},(_,j)=>gb.decode(new Uint8Array(b,152+16*j,16)).split('\0')[0])
 const zones=[]
 for(let j=0,k=332;j<8;j++){
  zones.push({x:f(k+48),z:f(k+56),dx:f(k),dz:f(k+8)})
  k+=76+i(k+68)*16
 }
 function point(t){
  const seg=Math.floor(t)%24,u=t%1,v=1-u,a=1912+40*seg,b=1912+40*((seg+1)%24)
  return [0,8].map(k=>v**3*f(a+24+k)+3*u*v*v*f(a+12+k)+3*u*u*v*f(b+k)+u**3*f(b+24+k))
 }
 const tiles=Array.from({length:96},(_,j)=>{
  const k=2876+j*36,t=f(k+24),zone=i(k+4),lot=i(k+8),type=i(k),street=i(k+12)
  valid(t>=0&&t<24&&type>=0&&type<=16)
  const [x,z]=point(t),[tx,tz]=point(t+.001)
  let site=null
  if(!type){
   const a=zones[zone]
   valid(a&&lot>=0&&lot<=10)
   site={x:a.x+a.dx*(lot+.5)*100-a.dz*50,z:a.z+a.dz*(lot+.5)*100+a.dx*50,dx:a.dx,dz:a.dz}
  }
  return {x,z,t,angle:Math.atan2(tx-x,tz-z),site,zone,lot,type,street}
 })
 return {tiles,streets,point}
}
export function geometry(b){
 const d=new DataView(b),bytes=new Uint8Array(b),i=k=>d.getUint32(k,true),f=k=>d.getFloat32(k,true)
 const scene=ext(b)==='R6SM',count=scene?i(12):1
 valid((scene||ext(b)==='R6HS')&&count<=300)
 const objects=[]
 let pos=scene?16:8
 for(let a=0;a<count;a++){
  const nv=i(pos+116),start=pos+120,end=start+nv*32,ng=i(end)
  valid(nv<=30000&&ng<400)
  const xyz=new Float32Array(3*nv),uv=new Float32Array(2*nv)
  for(let j=0;j<nv;j++){
   const p=start+j*32
   uv.set([f(p),1-f(p+4)],j*2)
   xyz.set([f(p+20),f(p+24),f(p+28)],j*3)
  }
  const parts=[]
  pos=end+4
  for(let j=0;j<ng;j++){
   const name=gb.decode(bytes.subarray(pos+24,pos+88)).split('\0')[0].toLowerCase(),nt=i(pos+88)
   valid(nt<=40000&&pos+144+6*nt<=b.byteLength)
   if(nt){
    const indices=new Uint16Array(b,pos+92,nt*3)
    valid(indices.every(t=>t<nv))
    parts.push({name,indices})
   }
   pos+=144+nt*6
  }
  objects.push({xyz,uv,parts})
 }
 return objects
}
export function pixels(b){
 const a=new Uint8Array(b),d=new DataView(b),w=d.getUint16(12,true),h=d.getUint16(14,true),c=a[16]/8
 valid(a[2]===2&&(c===4||c===3)&&w*h<=2048*2048&&18+a[0]+w*h*c<=a.length)
 const rgba=new Uint8ClampedArray(w*h*4)
 for(let y=0;y<h;y++){
  let j=18+a[0]+(a[17]&32?y:h-1-y)*w*c
  for(let x=0;x<w;x++,j+=c){
   const p=(y*w+x)*4
   rgba[p]=a[j+2];rgba[p+1]=a[j+1];rgba[p+2]=a[j];rgba[p+3]=c===4?a[j+3]:255
  }
 }
 return {w,h,rgba,alpha:c===4}
}
export function actorData(b){
 const d=new DataView(b),i=k=>d.getUint32(k,true),f=k=>d.getFloat32(k,true),w=i(8),h=i(12),n=i(32),st=i(48),tri=i(52),frame=i(56)
 valid(ext(b)==='IDP2'&&n<5000&&frame+i(16)*i(40)<=b.byteLength)
 const uv=[],idx=[]
 for(let j=0;j<n;j++)for(let v=0;v<3;v++){
   const k=tri+12*j+v*2,off=st+d.getUint16(k+6,true)*4
   idx.push(d.getUint16(k,true)*4)
   uv.push(d.getInt16(off,true)/w,1-d.getInt16(off+2,true)/h)
 }
 const frames=[]
 for(let k=0;k<i(40);k++){
   const off=frame+k*i(16),name=gb.decode(new Uint8Array(b,off+24,16)).split('\0')[0].toLowerCase()
   frames.push({off,name})
 }
 function pose(j,xyz){
  const {off}=frames[j]
  let p=0
  for(const index of idx)for(const k of [0,1,2])xyz[p++]=(d.getUint8(off+40+index+k)*f(off+4*k)+f(off+12+4*k))
  return xyz
 }
 return {frames,pose,uv:new Float32Array(uv),xyz:pose(0,new Float32Array(n*9))}
}
