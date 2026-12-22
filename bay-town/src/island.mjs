// 未来人工岛，回合制。正值为道路事件编号，负值为所属街道。
export const tiles=[4,15,14,5,5,5,5,12,13,2,8,10,9,4,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,-2,4,2,8,6,6,12,13,5,5,5,5,15,14,4,9,-7,-7,-7,16,-7,-7,-7,2,-9,-9,-9,-9,-9,-9,-9,4,-4,-3,-4,6,-4,-4,-4,2,-8,-8,-8,-8,-8,-8,-8,2,-3,-3,-3,3,-3,-3,-3,4,-10,-10,-10,-10,-10,-10,-9,2,-1,-1,-1,16,-1,-1,-1,10]
export const roads='空 孔雀路 琥珀路 女皇路 珍珠路 黄金路 狮子路 大象路 玫瑰路 蓝宝石路 红宝石路 绿宝石路'.split(' ')
export const spots='空 传送平台 卡片商店 医院 卡片点 电视台 拉霸 市政府 精灵屋 游戏点甲 游戏点乙 5点券 10点券 20点券 30点券 50点券 乐透'.split(' ')
export const roles='钱夫人 阿土伯 宫本宝藏 乌咪 孙小美 金贝贝 巴克力 沙隆巴斯 舞美拉 DDR 爱丽丝 奇奇'.split(' ')
export const pets='小穷神 糊涂鬼 小恶魔 小财神 小土神 雪精灵 花仙子 小赌神 小怪兽'.split(' ')
export const petSkill=[3,4,19,25,8,18,26,16,35]
export const petInfo=['罚金加倍','强迫梦游，跳过一次行动','拆除房屋','免付房租','强制占地','升级房屋','无敌状态','遥控骰子','击退对手的小神仙']
export const petCost=p=>[[5,6,7,8],[7,8,9,10],[5,6,7,8],[5,6,7,8],[18,14,12,18],[5,7,9,11],[6,6,6,6],[5,4,3,2],[5,5,5,6]][p.pet]?.[p.petLevel-1]
export const cards='空 财神卡 福神卡 穷神卡 衰神卡 天使卡 恶魔卡 请神卡 土地公 1步卡 2步卡 3步卡 4步卡 5步卡 转向卡 暴走卡 骰子卡 改建卡 升级卡 怪兽卡 购地卡 涨价卡 降价卡 地雷卡 路障卡 免费卡 无敌卡 飞弹卡 冬眠卡 红卡 黑卡 查封卡 复制卡 宝石卡 汉堡卡 诱拐卡 查税卡 抢夺卡 均富卡 清除卡 停留卡 隐形卡 核弹卡'.split(' ')
export const tips=['','获得一至五万元并免租 30 步','领 5 张卡，30 步内免费升级','对手损失一至三万元，30 步内租金加倍','对手 30 步内不能升级','本街房屋集体升级','本街房屋集体降级','随机召唤小神仙','强占脚下对手的单格地产','前进 1 步','前进 2 步','前进 3 步','前进 4 步','前进 5 步','原地调头','向前冲刺 12 步','选择步数立即行动','改建脚下的自有住宅','给自己的楼房升级','破坏一处对方房屋','按估值强购脚下单格土地','本街地价指数加 5','本街地价指数减 5','身后放置地雷','在道路上设路障','20 步免租','获得 3 天防护','轰击目标前后 5 格','附近对手休息三天','指定股价涨 20%','指定股价跌 20%','本街 5 天内免租','复制自己另一张卡','强化下一张卡','恢复 500 体力','夺走对手的小神仙','向对手收取 5% 至 10% 现金','抢夺一张牌','与 2 格内的对手平分现金','清除前方道路障碍','留在原地结算','隐形 3 天','摧毁目标前后 5 格的房屋']
export const specials=['','花园','连锁店','公园','俱乐部','银行','大酒店','垃圾场','发电厂','研究所']
export const estates=tiles.flatMap((t,i)=>t<0?[i]:[])
export const place=i=>(tiles[i]<0?roads[-tiles[i]]:spots[tiles[i]])+' · '+(i+1)
export const wrap=i=>(i+96)%96
const dist=(a,b)=>Math.min(wrap(a-b),wrap(b-a))
const rng=n=>Math.floor(Math.random()*n)
const pick=a=>a[rng(a.length)]
function check(v,msg='当前不能这样操作'){if(!v)throw Error(msg)}
function log(g,msg){g.log.unshift({day:g.day,msg});g.log.length=Math.min(32,g.log.length)}
export const value=(g,i)=>200*g.factor[-tiles[i]]
export const asset=(g,i)=>value(g,i)+1000*(g.land[i]?.lv||0)
export const realty=(g,id)=>estates.filter(i=>g.land[i]?.id===id)
export function title(l){return l?.special?specials[l.special]:l?.lv?l.lv+' 级'+['','公寓','住宅','住宅区'][l.cells.length]:'空地'}
export function rent(g,i){
 const l=g.land[i]
 if(!l||g.sealed[-tiles[i]]>g.day)return 0
 if(l.special)return [0,0,2000*realty(g,l.id).filter(j=>g.land[j].special===2).length/2,0,0,1500,4500,0,1000,1000][l.special]
 return Math.round((!l.lv?250:[0,1500,3000,6000][l.cells.length]*l.lv)*g.factor[-tiles[i]]/10*g.rentScale)
}
function change(g,i,delta,special=0){
 const l=g.land[i],lv=Math.max(0,Math.min(4,l.lv+delta))
 for(const j of l.cells)g.land[j]={...l,lv,special}
}
export function buildOptions(g){
 const p=g.ps[g.active],i=p.pos,l=g.land[i]
 if(!l||l.id!==p.id||p.bad||l.special)return []
 const choices=[]
 if(l.lv<4)choices.push({cells:l.cells,lv:l.lv+1})
 if(l.cells.length<3){
  for(let n=3;n>l.cells.length;n--)for(let a=i-n+1;a<=i;a++){
   const cells=Array.from({length:n},(_,k)=>a+k)
   if(cells.every(j=>tiles[j]===tiles[i]&&g.land[j]?.id===p.id&&!g.land[j].special&&g.land[j].cells.every(t=>cells.includes(t))))choices.push({cells,lv:1})
  }
 }
 return choices.map(c=>({...c,cost:p.luck?0:c.cells.length*1000}))
}
export const cardPrice=c=>[8,20,27,38,42].includes(c)?100:[1,2,5,6,17,18,19,26,28,32,35,36,37].includes(c)?60:25
function receive(p,c){
 if(!p.hand.includes(c)&&new Set(p.hand).size>=5)p.hand=p.hand.filter(x=>x!==p.hand[0])
 if(p.hand.length<50)p.hand.push(c)
}
function draw(g,p,n){for(let j=0;j<n;j++)receive(p,1+rng(42));log(g,p.name+' 领取 '+n+' 张卡片')}
const stocks=['深海石油','鲨鱼科技','渴口可乐','假日航空']
const companies='钻石集团 新土地 第一宝藏 玛雅 中华美食 魔力宝贝 恐龙世纪 巴斯石油 美丽音乐 星球大战 天使在线 奇奇冒险'.split(' ')
export function newGame(seats){
 check(seats.length>=2&&seats.length<=5)
 const market=stocks.map((name,i)=>({name,price:[120,150,50,70][i],available:10000}))
 for(const s of seats)market.push({name:companies[s.hero],price:50,available:8000})
 const ps=seats.map((s,id)=>({id,hero:s.hero,name:s.name||roles[s.hero],pos:[0,25,55,79,38][id],dir:1,money:50000,hp:600,points:100,hand:[9+rng(5),1+rng(42),1+rng(42)],shares:market.map((_,j)=>j===id+4?2000:0),rest:0,out:false,pet:-1,petLevel:1,petSteps:0,petUsed:false,ward:0,free:0,bad:0,curse:0,luck:0,hide:0,boost:false}))
 const g={ps,day:1,active:0,phase:'roll',seq:0,land:{},factor:Array(12).fill(10),sealed:Array(12).fill(0),rentScale:1,market,log:[],blocks:{},loot:{},path:[],turn:1}
 for(let i=0;i<8;i++)g.loot[rng(96)]=pick(['卡','卡','蛋','食','钻'])
 log(g,'未来人工岛开局，最后一位未破产者获胜')
 return g
}
export function privateView(g,id){
 return {...g,offer:null,ps:g.ps.map(p=>({...p,hand:p.id===id?p.hand:p.hand.map(()=>null)}))}
}
function pay(g,p,sum,to){
 const paid=Math.min(sum,p.money);p.money-=paid;if(to)to.money+=paid
 if(paid<sum){
  for(let i=0;i<p.shares.length&&p.money<sum-paid;i++){
    const stk=g.market[i],sell=Math.min(p.shares[i],Math.ceil((sum-paid-p.money)/stk.price))
    p.money+=sell*stk.price;p.shares[i]-=sell;stk.available+=sell
  }
  const rest=Math.min(sum-paid,p.money)
  p.money-=rest;if(to)to.money+=rest
  if(rest<sum-paid){
    p.out=true;p.hand=[]
    for(const j of realty(g,p.id))delete g.land[j]
    log(g,p.name+' 已破产，名下地产收归公有')
  }
 }
}
function next(g){
 const alive=g.ps.filter(p=>!p.out)
 g.phase='roll';g.offer=null;g.auction=null
 if(alive.length===1){g.phase='end';g.active=alive[0].id;log(g,alive[0].name+' 成为住宅业大亨');return}
 do{
  g.active=(g.active+1)%g.ps.length
  if(!g.active){
   g.day++
   g.loot[rng(96)]='蛋';if(g.day%3===0)g.loot[rng(96)]='钻';if(g.day%5===0)g.loot[rng(96)]='箱'
   for(const s of g.market)s.price=Math.max(1,Math.round(s.price*(.9+rng(21)/100)))
  }
  const p=g.ps[g.active]
  if(p.out)continue
  for(const k of ['ward','hide'])p[k]=Math.max(0,p[k]-1)
  if(p.rest){p.rest--;log(g,p.name+' 休息一天');continue}
  p.petUsed=false;p.hp=Math.min(600,p.hp+168);if(p.egg){p.egg=false;adopt(p,rng(9));log(g,p.name+' 孵出'+pets[p.pet])};g.turn++;return
 }while(true)
}
function adopt(p,t){p.pet=t;p.petLevel=1;p.petSteps=0;p.egg=false}
function hospital(g,p){p.pos=75;p.rest=2;p.hp=600;log(g,p.name+' 住院两天')}
function award(g,p,n){p.points+=n;log(g,p.name+' 获得 '+n+' 点券')}
function news(g,p){
 const n=rng(13)
 if(n<2){
  for(const s of g.market)s.price=Math.max(1,Math.round(s.price*(n?1.5:.5)))
  log(g,'财经快讯 · 全部股票'+(n?'上涨':'下跌')+' 50%')
 }else if(n<5){
  const v=(n===4?-1:1)*(10+rng(n===4?11:21))
  g.factor=g.factor.map(k=>Math.max(5,Math.round(k*(100+v)/100)))
  log(g,'住宅地价'+(v>0?'上涨':'下跌')+Math.abs(v)+'%')
 }else if(n===5){
  g.closed=g.day+1+rng(5);log(g,'股票市场休市至第 '+g.closed+' 天')
 }else if(n===6)draw(g,p,1+rng(3))
 else if(n===7){const v=1000+rng(10)*1000;p.money+=v;log(g,p.name+' 领奖 '+v+' 元')}
 else if(n===8){
  const rate=5+rng(11)
  for(const a of g.ps)if(!a.out)a.money+=Math.floor(a.money*rate/100)
  log(g,'银行加发 '+rate+'% 利息')
 }else if(n<=11){
  const item=['卡','箱','钻'][n-9],count=1+rng(n===9?9:3)
  for(let i=0;i<count;i++)g.loot[rng(96)]=item
  log(g,'岛上散落 '+count+' 份物品 · '+item)
 }else {const site=pick(estates.filter(k=>!g.land[k]));if(site!=null){auction(g,site,null);return}}
 next(g)
}
function landAt(g,p){
 const i=p.pos,t=tiles[i],l=g.land[i]
 log(g,p.name+' 来到 '+place(i))
 if(t<0){
  if(!l){g.phase='buy';return}
  if(l?.id===p.id&&buildOptions(g).length){g.phase='build';return}
  if(l&&l.id!==p.id){
   const owner=g.ps[l.id],chair=g.ps.every(a=>a.shares[4+l.id]<=p.shares[4+l.id])&&p.shares[4+l.id]>0
   if(p.ward||p.free||p.hide||chair||g.sealed[-t]>g.day)log(g,p.name+' 本次免租')
   else{
    const due=rent(g,i)*(p.curse?2:1)
    if(due){pay(g,p,due,owner);log(g,p.name+' 向 '+owner.name+' 支付租金 '+due+' 元')}
    if([1,3].includes(l.special))p.hp=600
    if(l.special===4){let v=Math.min(30,p.points);p.points-=v;owner.points+=v}
    if(l.special===6)p.rest=1
    if(l.special===8)award(g,p,20)
    if(l.special===9)draw(g,owner,1)
   }
  }
 }else if(t===2){g.phase='shop';return}
 else if(t===3)p.hp=600
 else if(t===5)return news(g,p)
 else if(t===8){g.phase='pet';return}
 else if(t===6||t===9||t===10||t===16){g.phase='game';g.offer=rng(6)+1;return}
 else if(t>=11&&t<=15)award(g,p,[5,10,20,30,50][t-11])
 next(g)
}
function move(g,p,n,sprint=false){
 g.mover=p.id;g.path=[]
 for(let j=0;j<n;j++){
   if(!sprint)p.hp=Math.max(0,p.hp-20);if(p.pet>=0&&p.petLevel<4&&++p.petSteps>=p.petLevel*100){p.petSteps=0;p.petLevel++;log(g,pets[p.pet]+' 升到 '+p.petLevel+' 级')}
   p.pos=wrap(p.pos+p.dir);g.path.push(p.pos)
   if(tiles[p.pos]===4)draw(g,p,2)
   const item=g.loot[p.pos]
   if(item){
    delete g.loot[p.pos]
    if(item==='卡')draw(g,p,1)
    if(item==='蛋')p.egg=true
    if(item==='食')p.hp=600
    if(item==='箱')p.money+=5000;if(item==='钻')receive(p,33)
   }
   const block=g.blocks[p.pos]
   if(block){
    delete g.blocks[p.pos]
    if(!p.ward&&!p.hide){
     log(g,p.name+' 遇到'+block)
     if(block==='地雷'){hospital(g,p);next(g);return}
     break
    }
   }
 }
 landAt(g,p)
 for(const k of ['free','bad','curse','luck'])p[k]=Math.max(0,p[k]-g.path.length)
}

// 拍卖期间临时交给尚未弃权的买方，结束后还原发起者。
function auction(g,i,seller){
 const start=g.active,queue=g.ps.filter(p=>!p.out&&p.id!==seller).map(p=>p.id)
 const cells=g.land[i]?.cells||[i]
 g.auction={i,seller,start,queue,price:Math.round(cells.reduce((n,j)=>n+asset(g,j),0)*.8),winner:null}
 g.active=queue[0];g.phase='auction'
 log(g,place(i)+' 开始拍卖')
}
function bid(g,p,yes){
 const a=g.auction
 a.queue.shift()
 if(yes){
  check(p.money>=a.price,'现金不足')
  if(a.winner!==null)a.queue.push(a.winner)
  a.winner=p.id;a.price+=100
 }
 if(a.queue.length){g.active=a.queue[0];return}
 if(a.winner!==null){
  const buyer=g.ps[a.winner],cost=a.price-100
  pay(g,buyer,cost,g.ps[a.seller])
  for(const j of g.land[a.i]?.cells||[a.i])g.land[j]={lv:0,cells:[j],...g.land[j],id:buyer.id}
  log(g,buyer.name+' 以 '+cost+' 元拍得 '+place(a.i))
 }else log(g,'无人应价，流拍')
 g.active=a.start;g.phase='roll';g.auction=null
 if(a.seller===null)next(g)
}
export function choices(g,c){
 const p=g.ps[g.active],l=g.land[p.pos]
 if([3,4,35,36,37,38].includes(c))return g.ps.filter(q=>!q.out&&q!==p&&!q.ward&&!q.hide&&(c!==35||q.pet>=0)&&(c!==37||q.hand.length)&&(c!==38||dist(p.pos,q.pos)<=2)).map(q=>[q.id,q.name])
 if(c===16)return [1,2,3,4,5,6].map(k=>[k,k+' 步'])
 if(c===17)return l?.id===p.id&&l.lv?[0,3,6].map(k=>k+l.cells.length).map(k=>[k,specials[k]]):[]
 if(c===18||c===19)return estates.filter(i=>{const v=g.land[i];return v&&v.cells[0]===i&&(c===18?v.id===p.id&&v.lv<4&&!v.special:v.id!==p.id&&v.lv)}).map(i=>[i,place(i)+' '+title(g.land[i])])
 if([24,27,42].includes(c))return tiles.map((_,j)=>wrap(p.pos+(j+1)*p.dir)).map(i=>[i,place(i)+' '+g.ps.filter(q=>q.pos===i&&!q.out).map(q=>q.name).join('/')])
 if(c===29||c===30)return g.market.map((s,k)=>[k,s.name])
 if(c===32)return [...new Set(p.hand)].filter(k=>k&&k!==32).map(k=>[k,cards[k]])
 return null
}
function use(g,p,c,t){
 const i=p.pos,street=-tiles[i],l=g.land[i],q=g.ps[t],multi=p.boost?2:1
 check(p.hand.includes(c)&&Number.isInteger(c),'没有这张卡')
 const opts=choices(g,c)
 if(opts)check(opts.some(([k])=>k===t),'没有可选目标')
 if([5,6,21,22,31].includes(c))check(street>0,'请在街道的住宅格使用')
 if(c===8||c===20)check(l&&l.id!==p.id&&l.cells.length===1&&(c===8||p.money>=asset(g,i)),'请站在对方的单格地块上并备足现金')
 if(c===18)check(!p.bad,'衰神附身中')
 p.hand.splice(p.hand.indexOf(c),1);p.boost=c===33
 log(g,p.name+' 使用'+cards[c])
 if(c===1){p.free=30*multi;p.money+=(1+rng(5))*10000*multi}
 if(c===2){p.luck=30*multi;draw(g,p,5*multi)}
 if(c===3){q.curse=30*multi;pay(g,q,10000*(1+rng(3))*multi);if(q.out&&g.ps.filter(a=>!a.out).length===1)next(g)}
 if(c===4)q.bad=30*multi
 if(c===5||c===6)for(const j of estates)if(tiles[j]===-street&&g.land[j]?.cells[0]===j&&!g.land[j].special)change(g,j,c===5?multi:-multi)
 if(c===7)adopt(p,rng(9))
 if(c===8||c===20){if(c===20)pay(g,p,asset(g,i),g.ps[l.id]);l.id=p.id}
 if(c>=9&&c<=13)return move(g,p,c-8)
 if(c===14)p.dir*=-1
 if(c===15)return move(g,p,12*multi,true)
 if(c===16)return move(g,p,t)
 if(c===17){change(g,i,0,t);if(t===7)g.factor[street]=Math.max(5,g.factor[street]-10)}
 if(c===18||c===19)change(g,t,c===18?multi:-multi)
 if(c===21||c===22)g.factor[street]=Math.max(5,g.factor[street]+(c===21?5:-5)*multi)
 if(c===23)g.blocks[wrap(i-p.dir)]='地雷'
 if(c===24)g.blocks[t]='路障'
 if(c===25)p.free=20*multi
 if(c===26)p.ward=3*multi
 if(c===27||c===42){
  const hit=new Set()
  for(const j of estates){
   const h=g.land[j]
   if(h&&dist(j,t)<=5&&!hit.has(h.cells[0])){hit.add(h.cells[0]);change(g,j,c===42?-4:-multi)}
  }
  for(const a of g.ps)if(!a.out&&!a.ward&&!a.hide&&dist(a.pos,t)<=5){
   a.hp-=c===42?1000:Math.round(700*(6-dist(a.pos,t))/6)
   if(a.hp<=0)hospital(g,a)
  }
  if(p.rest)next(g)
 }
 if(c===28)for(const a of g.ps)if(a!==p&&!a.ward&&!a.hide&&dist(a.pos,i)<=5)a.rest=3*multi
 if(c===29||c===30)g.market[t].price=Math.max(1,Math.round(g.market[t].price*(1+(c===29?.2:-.2)*multi)))
 if(c===31)g.sealed[street]=g.day+5*multi
 if(c===32)receive(p,t)
 if(c===34)p.hp=Math.min(600,p.hp+500*multi)
 if(c===35){adopt(p,q.pet);q.pet=-1}
 if(c===36)pay(g,q,Math.floor(q.money*(5+rng(6))/100)*multi,p)
 if(c===37)receive(p,q.hand.splice(rng(q.hand.length),1)[0])
 if(c===38){const v=p.money+q.money;p.money=Math.ceil(v/2);q.money=v-p.money}
 if(c===39)for(let k=1;k<=12*multi;k++)delete g.blocks[wrap(i+k*p.dir)]
 if(c===40)return move(g,p,0)
 if(c===41)p.hide=3*multi
}

export function act(g,id,a){
 check(g.phase!=='end'&&g.active===id,'请等待你的回合')
 const p=g.ps[id],i=p.pos,k=a.k,t=a.t
 g.seq++;g.path=[]
 if(g.phase==='roll'){
  if(k==='roll'){
   if(p.hp<240){p.hp=Math.min(600,p.hp+168);log(g,p.name+' 休息恢复体力');return next(g)}
   const n=1+rng(6);log(g,p.name+' 掷出 '+n+' 点');return move(g,p,n)
  }
  if(k==='card')return use(g,p,a.c,t)
  if(k==='sell'){check(Number.isInteger(t)&&g.land[t]?.id===id);return auction(g,t,id)}
  if(k==='trade'){
   check(!(g.closed>g.day),'股市休市中');const s=g.market[t],n=a.n
   check(Number.isInteger(t)&&s&&Number.isInteger(n)&&n&&n<=s.available&&n>=-p.shares[t],'数量有误')
   const sum=s.price*n,price=sum+Math.ceil(Math.abs(sum)*.01)
   check(price<=p.money,'现金不足')
   p.money-=price;p.shares[t]+=n;s.available-=n;log(g,p.name+(n>0?' 买入 ':' 卖出 ')+s.name+' '+Math.abs(n)+' 股');return
  }
  if(k==='summon'){
   check(!p.petUsed&&p.pet>=0&&p.points>=petCost(p),'本回合已使用技能或点券不足')
   const c=petSkill[p.pet],opts=choices(g,c)
   if(opts)check(opts.some(([k])=>k===t))
   p.petUsed=true;p.points-=petCost(p)
   if(p.pet===0||p.pet===1||p.pet===8){
    const q=g.ps[t]
    if(p.pet===0)q.curse=30
    if(p.pet===1)q.rest++
    if(p.pet===8)q.pet=-1
    log(g,pets[p.pet]+' 对 '+q.name+' 使用'+petInfo[p.pet]);return
   }
   p.hand.push(c);return use(g,p,c,t)
  }
  check(false)
 }
 if(g.phase==='auction'){check(['bid','pass'].includes(k));return bid(g,p,k==='bid')}
 if(k==='pass')return next(g)
 check(k===g.phase)
 if(k==='buy'){
  check(p.money>=value(g,i),'现金不足')
  p.money-=value(g,i);g.land[i]={id,lv:0,cells:[i]};log(g,p.name+' 买下 '+place(i))
 }else if(k==='build'){
  const o=buildOptions(g)[t]
  check(Number.isInteger(t)&&o&&p.money>=o.cost,'建设资金不足')
  p.money-=o.cost
  for(const j of o.cells)g.land[j]={id,lv:o.lv,cells:o.cells}
  log(g,p.name+' 建成 '+title(g.land[i]))
 }else if(k==='shop'){
  check(Number.isInteger(t)&&cards[t]&&t>0&&p.points>=cardPrice(t),'点券不足')
  receive(p,t);p.points-=cardPrice(t);log(g,p.name+' 购买'+cards[t])
 }else if(k==='pet'){
  check(Number.isInteger(t)&&pets[t]&&p.points>=30,'点券不足')
  adopt(p,t);p.points-=30;log(g,p.name+' 领养'+pets[t])
 }else if(k==='game'){
  check(t>=1&&t<=6&&Number.isInteger(t))
  const diff=Math.abs(t-g.offer)
  if(tiles[i]===16){check(p.money>=2500,'现金不足');p.money-=2500;p.money+=diff===0?10000:diff===1?3000:0}
  else award(g,p,diff===0?100:diff===1?50:10)
  log(g,'开奖 '+g.offer+' 点，'+(diff===0?'头奖':diff===1?'中奖':'未猜中'))
 }
 next(g)
}
export function automatic(g,bot=false){
 const p=g.ps[g.active],i=p.pos,phase=g.phase
 if(phase==='roll'){
  if(bot&&!(g.closed>g.day)&&p.money<2000&&p.shares.some(n=>n>0)){
   const t=p.shares.findIndex(n=>n>0);return {k:'trade',t,n:-p.shares[t]}
  }
  if(bot){
   const c=p.hand.find(c=>[1,2,7,25,26,34,41].includes(c))
   if(c)return {k:'card',c}
   const step=p.hand.find(c=>c>=9&&c<=13&&tiles[wrap(i+p.dir*(c-8))]<0&&!g.land[wrap(i+p.dir*(c-8))])
   if(step)return {k:'card',c:step}
  }
  return {k:'roll'}
 }
 if(phase==='buy'&&value(g,i)<=p.money)return {k:'buy'}
 if(phase==='build'){
  const opts=buildOptions(g),t=opts.findLastIndex(o=>p.money>=o.cost)
  if(t>=0)return {k:'build',t}
 }
 if(bot&&phase==='shop'&&p.points>=25)return {k:'shop',t:9+rng(5)}
 if(bot&&phase==='auction'&&g.auction.price<=Math.min(p.money*.2,value(g,g.auction.i)*1.5))return {k:'bid'}
 return {k:'pass'}
}
