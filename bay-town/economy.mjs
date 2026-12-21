// 使用实际规则和陪练策略跑可复现的对局。200 轮仅为观察上限。
import {newGame,act,automatic} from './src/game.mjs'
const runs=Number(process.argv[2]||250),cap=200
if(!Number.isInteger(runs)||runs<1)throw Error('请输入正整数局数')
let seed=20261221
const original=Math.random
function simulate(n){
 const g=newGame(Array.from({length:n},(_,hero)=>({name:'测试'+hero,hero,bot:true})))
 let first=cap+1
 while(g.phase!=='end'&&g.round<=cap){
   act(g,g.active,automatic(g,true))
   if(first>cap && g.ps.some(p=>p.out))first=g.round
 }
 return [first,g.phase==='end'?g.round:cap+1,g.turn]
}
function median(values,censored){
 const a=values.sort((x,y)=>x-y),k=Math.floor(a.length/2)
 if(censored&&a[k]>cap)return '超过 200'
 return a.length%2?a[k]:(a[k]+a[k-1])/2
}
try{
 Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 console.log('人数 | 首次淘汰轮数中位数 | 结束轮数中位数 | 行动总数中位数 | 未结束局数')
 for(let n=2;n<=5;n++){
   const rows=Array.from({length:runs},()=>simulate(n))
   console.log([n,...[0,1,2].map(i=>median(rows.map(row=>row[i]),i<2)),rows.filter(r=>r[1]>cap).length].join(' | '))
 }
}finally{Math.random=original}
