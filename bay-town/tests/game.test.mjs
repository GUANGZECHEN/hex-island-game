import test from 'node:test'
import assert from 'node:assert/strict'
import {BayRoom} from '../src/worker.mjs'
import {startingCash,cardWeights,newGame,upgradeLayout,landingSpots,bounds,colors,pieces,pieceColor,displayName,act,privateView,board,hospital,sites,street,prices,rent,blast,own,targets,automatic} from '../src/game.mjs'
function start(n=3){
 const game=newGame(Array.from({length:n},(_,i)=>({hero:1,name:'玩家'+i})))
 game.ps.forEach(p=>p.pos=0)
 game.order=game.ps.map(p=>p.id);game.active=0;return game
}
function site(g,j,id,h){g.owner[j]=id;g.level[j]=h}
test('无人在线时暂停，一天内凭原座位恢复，过期后清理',async()=>{
 const sockets=[],data={game:start(2),rev:0,deadline:0,seats:[{key:'a'},{key:'b'}]}
 let alarm,deleted=false
 const storage={get:async()=>data,put:async()=>{},setAlarm:async n=>{alarm=n},deleteAll:async()=>{deleted=true}}
 let ready=Promise.resolve()
 const room=new BayRoom({storage,getWebSockets:()=>sockets,blockConcurrencyWhile:fn=>ready=ready.then(fn)})
 await ready
 await room.alarm()
 assert.ok(room.room.paused)
 assert.ok(alarm>Date.now()+86399000)
 assert.deepEqual(room.room.game,data.game)
 const s={readyState:1,send(){},serializeAttachment(v){this.v=v},deserializeAttachment(){return this.v}}
 sockets.push(s)
 await room.webSocketMessage(s,JSON.stringify({op:'hello',token:'a'}))
 assert.ok(!room.room.paused)
 assert.ok(alarm>Date.now()&&alarm<=Date.now()+45000)
 assert.deepEqual(room.room.game,data.game)
 sockets.length=0
 room.room.deadline=0
 await room.alarm()
 room.room.deadline=0
 await room.alarm()
 assert.equal(room.room,null)
 assert.ok(deleted)
})
function use(g,card,target,second){
 g.ps[g.active].hand=[card]
 act(g,g.active,{type:'card',slot:0,target,second})
}
test('六条长短街、折点和间隔',()=>{
 assert.equal(board.length,40)
 assert.equal(hospital,20)
 assert.equal(board.includes('起'),false)
 assert.equal(sites.length,24)
 assert.equal([...board].filter(c=>c==='事').length,7)
 assert.equal([...board].filter(c=>c==='卡').length,8)
 const rows=bounds.slice(0,-1).map((a,i)=>{
   const t=sites.filter(j=>street(j)===i)
   assert.equal(prices[a],0)
   assert.equal(t.at(-1)-t[0]+1,t.length)
   return t
 })
 assert.deepEqual(rows.map(a=>a.length),[5,3,4,5,3,4])
 assert.deepEqual(rows.map((a,i)=>(rows[(i+1)%6][0]-a.at(-1)+39)%40),[4,1,3,4,1,3])
})
test('无预设昵称，棋子的主题色独立于座位',()=>{
 assert.equal(new Set(colors).size,6)
 for(let i=0;i<pieces.length;i++){
   const g=newGame([{name:'',hero:i},{name:'自填',hero:(i+1)%6}])
   assert.equal(g.ps[0].name,'')
   assert.equal(displayName(g.ps[0]),'●')
   assert.equal(pieceColor(g.ps[0]),colors[i])
   assert.equal(displayName(g.ps[1]),'自填')
 }
})
test('每局空降分散，避开地产，落地不结算',()=>{
 for(let n=2;n<=5;n++)for(let k=0;k<35;k++){
   const v=landingSpots(n).sort((a,b)=>a-b)
   const gaps=v.map((x,j)=>(v[j+1]??v[0]+40)-x).sort((a,b)=>a-b)
   assert.deepEqual(gaps,[[],[],[20,20],[13,13,14],[10,10,10,10],[7,7,8,9,9]][n])
   const g=newGame(Array.from({length:n},(_,hero)=>({hero,name:''})))
   assert.equal(new Set(g.ps.map(p=>p.pos)).size,n)
   assert.ok(g.ps.every(p=>!prices[p.pos]&&p.money===12000&&!p.rest&&!p.distance&&p.hand.length===2))
   assert.equal(g.lastEvent,null)
 }
})
test('旧档按同价迁移，全部旧格一一对应',()=>{
 const old=start()
 delete old.layout
 old.blocks=Array.from({length:40},(_,i)=>i)
 const original='起地地卡地地事地卡地地卡地事地地事地卡地医地地卡地地事地卡地地卡地事地地事地卡地'
 let j=0
 for(const [i,v] of [...original].entries())if(v==='地')site(old,i,j++%3,2)
 upgradeLayout(old)
 assert.equal(new Set(old.blocks).size,40)
 assert.equal(old.blocks[20],20)
 j=0
 for(const [i,v] of [...original].entries())if(v==='地'){
   const k=old.blocks[i]
   assert.equal(prices[k],[800,1000,1200,1200,1000,800][j%6]);assert.equal(old.owner[k],j++%3)
 }
})
test('绕圈奖金只看个人累计步数，跨越 40 格编号没有额外奖励',()=>{
 const g=start();g.ps[0].pos=39;use(g,0,2)
 assert.equal(g.ps[0].distance,2);assert.equal(g.ps[0].money,startingCash)
 const h=start();h.ps[0].pos=1;h.ps[0].distance=39;use(h,0,3)
 assert.equal(h.ps[0].distance,2);assert.equal(h.ps[0].money,startingCash+1000)
})
test('棋子可重复、隐私与回合校验',()=>{
 const g=start(5),v=privateView(g,2)
 assert.deepEqual(v.ps[0].hand,[null,null])
 assert.equal(v.ps[2].hand[0],0)
 assert.equal(v.deck,undefined)
 assert.throws(()=>act(g,3,{type:'roll'}))
 assert.throws(()=>use(g,0,6))
 assert.throws(()=>use(g,0,0))
})
test('购地、建设、加盖和同街合收',()=>{
 const g=start()
 use(g,0,1);assert.equal(g.phase,'buy')
 act(g,0,{type:'decide',value:true})
 assert.equal(g.ps[0].money,startingCash-800);assert.equal(g.level[1],0)
 g.active=0;g.ps[0].pos=0;use(g,0,1);act(g,0,{type:'decide',value:true})
 assert.equal(g.ps[0].money,startingCash-1200);assert.equal(g.level[1],1)
 site(g,2,0,0);site(g,3,0,2);site(g,10,0,3)
 assert.equal(rent(g,1),2560);assert.equal(rent(g,2),200)
 g.active=0;use(g,3,2);assert.equal(rent(g,2),3360)
 assert.deepEqual(g.played,[3])
})
test('连续使用五张卡，重复加盖逐张消耗，掷骰后仍不能付费建设',()=>{
 const g=start(2),p=g.ps[0]
 p.hand=[3,3,1,2,0];site(g,1,0,1)
 for(const [j,target] of [1,1,2,undefined,1].entries()){
   act(g,0,{type:'card',slot:0,target})
   assert.equal(p.hand.length,4-j)
   if(j<4){assert.equal(g.active,0);assert.equal(g.phase,'roll');assert.equal(g.played.length,j+1)}
 }
 assert.equal(g.level[1],3);assert.equal(p.pos,1)
 assert.equal(g.active,1);assert.deepEqual(g.played,[])
 assert.equal(p.money,startingCash);assert.deepEqual(g.blocks,[])
})
test('连用时目标按最新等级重新校验，满级不耗卡，移动后不能用卡',()=>{
 const g=start(2),p=g.ps[0]
 site(g,1,0,3);p.hand=[3,3,0]
 act(g,0,{type:'card',slot:0,target:1})
 assert.throws(()=>act(g,0,{type:'card',slot:0,target:1}))
 assert.deepEqual(p.hand,[3,0]);assert.deepEqual(g.played,[3])
 act(g,0,{type:'card',slot:1,target:2})
 assert.equal(g.phase,'buy')
 assert.throws(()=>act(g,0,{type:'card',slot:0,target:2}))
 assert.deepEqual(p.hand,[3])
})
test('连用后飞弹命中自己结束回合，保留未使用的牌',()=>{
 const g=start(2),p=g.ps[0];p.hand=[1,4,0];g.ps[1].pos=12
 act(g,0,{type:'card',slot:0,target:4})
 act(g,0,{type:'card',slot:0,target:0})
 assert.ok(p.inHospital);assert.deepEqual(p.hand,[0])
 assert.equal(g.active,1);assert.deepEqual(g.played,[])
 assert.throws(()=>act(g,0,{type:'card',slot:0,target:1}))
})
test('旧档保留加盖记录，读档后电脑可接着用牌，下一回合恢复付费建设',()=>{
 const g=start(2);delete g.played;g.used=3;upgradeLayout(g)
 assert.deepEqual(g.played,[3])
 const p=g.ps[0];p.hand=[3,0];site(g,1,0,1)
 act(g,0,automatic(g,true));assert.deepEqual(g.played,[3,3])
 act(g,0,automatic(g,true));assert.equal(g.active,1)
 g.ps[1].pos=19;use(g,0,1);site(g,2,0,1);use(g,0,1)
 assert.equal(g.phase,'build')
})
test('路障卡全图双向各七格，不含脚下和已有路障的格子',()=>{
 const g=start()
 for(let pos=0;pos<40;pos++){
   g.ps[0].pos=pos
   const choices=targets(g,1)
   assert.equal(new Set(choices).size,14)
   for(let d=-8;d<=8;d++)assert.equal(choices.includes((pos+d+40)%40),d!==0&&Math.abs(d)<=7)
 }
})
test('逆向跨首尾放路障，拒绝重复和越界，拆障只清前方',()=>{
 const g=start(2);g.ps[0].hand=[1,1,2]
 const place=target=>act(g,0,{type:'card',slot:0,target})
 place(33)
 assert.deepEqual(g.blocks,[33]);assert.ok(!targets(g,1).includes(33))
 for(const i of [0,8,32,33])assert.throws(()=>place(i))
 assert.deepEqual(g.ps[0].hand,[1,2])
 place(7);act(g,0,{type:'card',slot:0})
 assert.deepEqual(g.blocks,[33])
})
test('首尾路障、7 格边界、路障停下照常购买',()=>{
 const g=start();g.ps[0].pos=39;g.ps[0].distance=38;g.blocks=[0,6,7]
 use(g,2);assert.deepEqual(g.blocks,[7])
 use(g,1,1);use(g,0,5)
 assert.equal(g.ps[0].money,startingCash+1000);assert.equal(g.ps[0].pos,1)
 assert.equal(g.phase,'buy');assert.deepEqual(g.blocks,[7])
})
test('整圈任意位置，两张卡的选点含当前格和前后各五格',()=>{
 const g=start()
 for(const i of sites)site(g,i,0,1)
 for(let pos=0;pos<40;pos++){
   g.ps[0].pos=pos
   const expected=Array.from({length:40},(_,i)=>i).filter(i=>{
     const d=Math.abs(i-pos)
     return Math.min(d,40-d)<=5
   })
   assert.deepEqual(targets(g,4).sort((a,b)=>a-b),expected)
   assert.deepEqual(targets(g,3).sort((a,b)=>a-b),expected.filter(i=>sites.includes(i)))
 }
})
test('加盖跨首尾，拒绝六格、满级和他人地产，五格可用',()=>{
 const g=start();g.ps[0].pos=36
 site(g,1,0,0);site(g,2,0,0);site(g,35,0,4);site(g,37,1,1)
 for(const i of [2,35,37]){
   assert.throws(()=>use(g,3,i))
   assert.deepEqual(g.played,[]);assert.deepEqual(g.ps[0].hand,[3])
 }
 use(g,3,1);assert.equal(g.level[1],1)
})
test('飞弹拒绝正反六格，五格落点仍能波及第八格',()=>{
 for(const sign of [-1,1]){
   const g=start(2);g.ps[1].pos=(40+8*sign)%40
   assert.throws(()=>use(g,4,(40+6*sign)%40))
   assert.deepEqual(g.played,[]);assert.deepEqual(g.ps[0].hand,[4])
   use(g,4,(40+5*sign)%40)
   assert.equal(g.ps[1].pos,hospital);assert.equal(g.ps[0].pos,0)
 }
})
test('电脑只向范围内能命中对手且不会自伤的位置发射',()=>{
 const g=start(2);g.ps[0].hand=[4];g.ps[1].pos=9
 assert.equal(automatic(g,true).type,'roll')
 g.ps[1].pos=8
 const action=automatic(g,true)
 assert.equal(action.target,5)
 act(g,0,action);assert.ok(g.ps[1].inHospital)
})
test('飞弹跨首尾、自己和对手同时住院，严格跳过两次个人行动',()=>{
 const g=start();g.ps[1].pos=39;g.ps[2].pos=10
 site(g,37,1,4);site(g,1,0,1);site(g,4,1,2)
 use(g,4,0)
 assert.deepEqual(blast(0),[37,38,39,0,1,2,3])
 assert.equal(g.level[37],3);assert.equal(g.level[1],0);assert.equal(g.owner[1],0);assert.equal(g.level[4],2)
 assert.equal(g.ps[0].rest,2);assert.equal(g.ps[1].rest,1)
 assert.equal(g.ps[0].pos,hospital);assert.equal(g.active,2)
 for(let n=0;n<2;n++){g.ps[2].pos=19;use(g,0,1)}
 assert.equal(g.active,1);assert.equal(g.ps[1].rest,0);assert.equal(g.ps[0].rest,0)
 g.ps[1].pos=19;use(g,0,1);g.ps[2].pos=19;use(g,0,1);assert.equal(g.active,0)
})
test('住院期间免除同街租金和空地租金，跳过两次后到本人出院时恢复',()=>{
 const g=start(2),[guest,host]=g.ps
 site(g,1,1,1);site(g,2,1,0);site(g,3,1,2)
 host.pos=hospital;host.inHospital=true;host.rest=2
 guest.money=1
 for(const i of [1,2,3]){
   assert.equal(host.inHospital,true)
   assert.equal(rent(g,i),0)
   use(g,0,1)
   assert.equal(guest.money,1);assert.equal(host.money,startingCash)
   assert.equal(guest.out,false)
   assert.ok(g.fx.some(f=>f.text.includes('本次免租')))
   assert.ok(g.fx.every(f=>f.kind!=='rent'&&f.cash==null))
 }
 assert.equal(g.active,1);assert.equal(host.inHospital,false)
 assert.equal(rent(g,1),2560);assert.equal(rent(g,2),200)
 assert.equal(host.pos,hospital)
 host.pos=19;use(g,0,1)
 assert.equal(host.pos,hospital);assert.equal(host.inHospital,false)
 guest.pos=0;guest.money=3000;use(g,0,1)
 assert.equal(guest.money,440);assert.equal(host.money,startingCash+2560)
})
test('飞弹命中业主后立即免租，同街其他业主正常收租',()=>{
 const g=start(3);g.ps[1].pos=35
 site(g,1,1,3);site(g,2,2,1)
 use(g,4,35)
 assert.equal(rent(g,1),0);assert.equal(rent(g,2),800)
 assert.equal(g.owner[1],1);assert.equal(g.level[1],3)
})
test('开局每人一张骰子卡和一张按权重抽取的牌，可重复',()=>{
 assert.deepEqual(cardWeights,[3,2,2,2,1,1])
 const pool=cardWeights.flatMap((n,id)=>Array(n).fill(id))
 const original=Math.random
 try{
   for(let i=0;i<pool.length;i++){
     Math.random=()=>(i+.5)/pool.length
     for(const p of start(2).ps)assert.deepEqual(p.hand,[0,pool[i]])
   }
 }finally{Math.random=original}
})
test('电脑用完加盖卡立即扣牌，掷骰后只有踩中抽卡格才补牌',()=>{
 const g=start(5),p=g.ps[1]
 g.active=1;p.bot=true;p.pos=5;p.hand=[3]
 site(g,4,1,0)
 const others=g.ps.filter(a=>a!==p).map(a=>a.hand.slice())
 const action=automatic(g,true)
 act(g,1,action)
 assert.deepEqual(p.hand,[]);assert.equal(g.level[4],1)
 assert.equal(g.fx[0].remaining,0)
 assert.equal(automatic(g,true).type,'roll')
 assert.throws(()=>act(g,1,action));assert.equal(g.level[4],1)
 const original=Math.random
 try{
   let rolled=false
   Math.random=()=>{if(rolled)return .75;rolled=true;return 0}
   act(g,1,automatic(g,true))
 }finally{Math.random=original}
 assert.equal(p.pos,6);assert.deepEqual(p.hand,[3])
 assert.equal(g.fx.find(f=>f.kind==='draw').remaining,1)
 assert.deepEqual(g.ps.filter(a=>a!==p).map(a=>a.hand),others)
 assert.deepEqual(privateView(g,0).ps[1].hand,[null])
 assert.ok(g.log.some(x=>x.text.includes('1 → 0 张')))
 assert.ok(g.log.some(x=>x.text.includes('0 → 1 张')))
})
test('骰子卡恰好进入抽卡格，先扣后补两个数量分别显示',()=>{
 const g=start();g.ps[0].pos=5
 use(g,0,1)
 assert.deepEqual(g.fx.filter(f=>f.remaining!=null).map(f=>f.remaining),[0,1])
 assert.equal(g.ps[0].hand.length,1)
})
test('电脑付费建设只扣现金，手牌数量不变',()=>{
 const g=start(),p=g.ps[0]
 p.bot=true;p.pos=1;p.hand=[0,3];g.phase='build';site(g,1,0,0)
 act(g,0,automatic(g,true))
 assert.equal(g.level[1],1);assert.deepEqual(p.hand,[0,3])
 assert.equal(p.money,startingCash-400)
 assert.match(g.log[0].text,/付费建设/)
})
test('换铺以用卡者为中心，双方可分居两侧，跨首尾含第五格',()=>{
 const g=start()
 site(g,35,0,1);site(g,2,1,1);site(g,3,1,1);site(g,4,1,2)
 assert.deepEqual(targets(g,5),[35])
 assert.deepEqual(targets(g,5,35),[2])
 assert.throws(()=>use(g,5,35,3))
 assert.throws(()=>use(g,5,35,4))
 use(g,5,35,2);assert.equal(g.owner[35],1);assert.equal(g.owner[2],0)
})
test('换铺任一方在前后第六格都不能交换，手牌和房屋不变',()=>{
 const g=start(2)
 site(g,34,0,1);site(g,1,1,1)
 assert.deepEqual(targets(g,5),[])
 assert.deepEqual(targets(g,5,34),[])
 assert.throws(()=>use(g,5,34,1))
 assert.equal(automatic(g,true).type,'roll')
 g.ps[0].pos=4
 site(g,5,0,1);site(g,3,1,1);site(g,10,1,1)
 assert.deepEqual(targets(g,5,5),[3])
 assert.throws(()=>use(g,5,5,10))
 assert.deepEqual(g.ps[0].hand,[5]);assert.deepEqual(g.played,[])
 assert.equal(g.owner[5],0);assert.equal(g.owner[10],1)
 const action=automatic(g,true)
 assert.equal(action.target,5);assert.equal(action.second,3)
 act(g,0,action);assert.equal(g.owner[5],1)
})
for(const balance of [0,599,600,601])test('六栋房台风，现金 '+balance,()=>{
 const g=start(2);g.deck=[5];g.ps[0].pos=6;g.ps[0].money=balance
 sites.slice(0,6).forEach(i=>site(g,i,0,4));site(g,sites[6],0,0)
 use(g,0,1)
 assert.equal(g.ps[0].out,balance<600)
 assert.equal(g.ps[0].money,Math.max(balance-600,0))
 assert.equal(own(g,0).length,balance<600?0:7)
 assert.equal(g.phase==='end',balance<600)
})
test('所有事件均可结算，选择事件有默认选项',()=>{
 for(let i=0;i<12;i++){
  const g=start(5);g.deck=[i];g.ps[0].pos=6
  use(g,0,1);assert.equal(g.lastEvent,i)
  if(i>=9){assert.equal(g.phase,'choice');act(g,0,automatic(g))}
  assert.equal(g.active,1)
 }
})
test('五张牌替换，抽牌信息仅当前玩家可见',()=>{
 const g=start()
 g.ps[0].hand=[0,0,0,0,0];g.ps[0].pos=5
 const rng=Math.random
 try{Math.random=()=>0;act(g,0,{type:'roll'})}finally{Math.random=rng}
 assert.equal(g.phase,'replace')
 assert.equal(privateView(g,1).pending,null)
 act(g,0,{type:'replace',value:0});assert.equal(g.ps[0].hand.length,5)
})
test('租金不足只支付现款，破产清空建筑，余下玩家继续',()=>{
 const g=start();g.ps[0].money=60;site(g,1,1,3);site(g,4,0,3)
 use(g,0,1);assert.equal(g.ps[1].money,startingCash+60);assert.equal(g.owner[4],-1);assert.equal(g.level[4],0)
 assert.equal(g.active,1);assert.equal(g.phase,'roll')
})
