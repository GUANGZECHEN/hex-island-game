import {test} from 'node:test'
import assert from 'node:assert/strict'
import {openAsBlob} from 'node:fs'
import {readPack,geometry,pixels,actorData,route} from '../src/pck.mjs'
import {act,automatic,choices,tiles,estates,cards,privateView,buildOptions,newGame,rent,roles,roads} from '../src/island.mjs'
function start(n=2){
 const g=newGame(Array.from({length:n},(_,hero)=>({hero})))
 g.loot={}
 return g
}
test('核对本地包的路网、场景、角色和贴图',{skip:!process.env.R6_PACK},async()=>{
 const f=await readPack(await openAsBlob(process.env.R6_PACK))
 const map=route(f)
 assert.deepEqual(map.tiles.map(t=>t.type||-t.street),tiles)
 assert.deepEqual(map.streets,roads.slice(1))
 assert.equal(estates.length,56)
 assert.equal(geometry(f.get('scene/island/island.r6s')).length,119)
 for(const [path,b] of f){
  if(path.endsWith('.pol'))for(const m of geometry(b))for(const part of m.parts)assert(f.has(path.replace('model.pol',part.name)))
  if(path.endsWith('.tga'))assert(pixels(b).rgba.length)
  if(path.endsWith('.a_q'))assert(actorData(b).frames.length)
 }
})
test('过卡片点只给行动者发卡，手牌和开奖保密',()=>{
 const g=start(5)
 g.ps[0].pos=95;g.ps[0].hand=[9]
 act(g,0,{k:'card',c:9})
 assert.deepEqual(g.ps.map(p=>p.hand.length),[2,3,3,3,3])
 g.offer=4
 assert.deepEqual(privateView(g,1).ps[0].hand,[null,null])
 assert.equal(privateView(g,1).offer,null)
 assert.throws(()=>act(g,0,{k:'roll'}))
})
test('购地、建设、合建、拍卖整栋',()=>{
 const g=start()
 const p=g.ps[0];p.pos=14;g.phase='buy';act(g,0,{k:'buy'})
 assert.equal(p.money,48000);assert.equal(rent(g,14),250)
 g.active=0;g.phase='build';act(g,0,{k:'build',t:0})
 assert.equal(rent(g,14),1500)
 g.land[15]={id:0,cells:[15],lv:0}
 g.active=0;g.phase='build';act(g,0,{k:'build',t:buildOptions(g).findIndex(o=>o.cells.length===2)})
 assert.equal(rent(g,15),3000)
 g.active=0;act(g,0,{k:'sell',t:14});act(g,1,{k:'bid'})
 assert.equal(g.land[15].id,1);assert.equal(g.land[14].id,1)
 assert.equal(g.active,0)
})
test('所有卡片各执行一次',()=>{
 assert.equal(cards.length,43)
 for(let c=1;c<cards.length;c++){
  const g=start(),[p,q]=g.ps
  p.pos=[8,20].includes(c)?15:14;q.pos=15;q.pet=2;p.hand=[c,10]
  for(const j of [14,15])g.land[j]={id:j-14,cells:[j],lv:1}
  const t=choices(g,c)?.[0]?.[0]
  act(g,0,{k:'card',c,t})
  assert.equal(g.seq,1,cards[c])
 }
})
test('股票交易费、破产与胜负',()=>{
 const g=start(),[p,q]=g.ps
 act(g,0,{k:'trade',t:0,n:10})
 assert.equal(p.money,48788)
 p.shares.fill(0);p.money=20;p.pos=13;p.hand=[9]
 g.land[14]={id:1,cells:[14],lv:1}
 act(g,0,{k:'card',c:9})
 assert.equal(q.money,50020);assert.equal(g.phase,'end');assert.equal(g.active,1)
})
test('多人数长局自动结算',()=>{
 for(let n=2;n<=5;n++){
  const g=start(n)
  for(let j=0;j<3000&&g.phase!=='end';j++){
   act(g,g.active,automatic(g,true))
   for(const p of g.ps){
    assert(Number.isFinite(p.money)&&p.money>=0&&p.hp>=0&&p.hp<=600)
    assert(new Set(p.hand).size<=5)
   }
   for(let k=0;k<g.market.length;k++)assert.equal(g.ps.reduce((v,p)=>v+p.shares[k],g.market[k].available),10000)
  }
 }
})
