// 棋盘和规则由浏览器本地局与云端房间共同使用。格号在内部从 0 起算。
export const streets=['鱼市街','帆船街','茶楼街','温泉街','白沙街','灯塔街']
// 每个街段从转角起算。价格以百元计，非数字表示特殊格。
const districts=['事 8 10 12 10 12 卡 事','卡 事 12 10 8','卡 8 10 12 8 事 卡',
                 '医 8 10 12 10 12 卡 事','卡 事 12 10 8','卡 8 10 12 8 事 卡'].map(s=>s.split(' '))
export const bounds=[0]
for(const d of districts)bounds.push(bounds.at(-1)+d.length)
export const board=districts.flat().map(v=>Number(v)?'地':v).join('')
export const prices=districts.flat().map(v=>Number(v)*100||0)
export const size=board.length, hospital=board.indexOf('医')
export const pieces=['钻石','爱心','礼帽','相机','耳机','闪电']
export const colors=['#1642f7','#f50691','#141325','#8024ef','#940038','#ffea05']
export const tokenInk=c=>c===colors[5]?'#19162b':'#ffffff'
export const pieceColor=p=>colors[p.hero]
export const displayName=p=>p.name||marks[p.id]
export const marks=['●','◆','▲','★','■']
export const cards=['骰子卡','路障卡','拆障卡','加盖卡','飞弹卡','换铺卡']
export const tips=['代替掷骰，选定后立即前进 1～5 步。想连用其他卡时，请最后使用骰子卡。','在前方或后方 1～7 格设置路障，下次有人到达时拦停。','移除自己前方 7 格内的全部路障。','当前位置及前后各 5 格内，自有地产免费升一级，本次不能再付费建设。','可瞄准当前位置及前后各 5 格。落点及前后各 3 格的房屋降一级，玩家住院两轮，包括自己。','交换自己与对手各一处同地价的一级房屋。两处都须在你所在格或前后各 5 格内。']
export const events=['失物招领','海湾摄影奖','最美街坊','海鸥抢餐','打碎古董','台风过境','今天我请客','生日惊喜','寄错包裹','巷口抄近路','码头盲盒','海湾猜大小']
export const story=['物归原主，游客送你 200 元谢礼。','你的照片印上明信片，获得 400 元。','奖励 100 元，每栋房再加 100 元，最多 500 元。','午餐被抢，补买花费 100 元。','打碎茶壶，赔偿 300 元。','每栋房维修费 100 元，不设上限。','向其他每位玩家发 100 元红包。','每位对手送你至多 100 元。','与随机对手交换一张牌，无法交换则获 100 元。','前后各一条小巷，也可以不动。','码头商人送你一只神秘包裹。','领 200 元，或掷出 4～6 点赢 500 元，小点无奖励。']
export const startingCash=12000
export const costs=[400,600,800,1000], rates=[20,80,160,260,400]
export const sites=[...board].flatMap((c,i)=>c==='地'?[i]:[])
export const street=i=>bounds.findIndex(v=>v>i)-1

export const num=i=>String(i+1).padStart(2,'0')
export const wrap=i=>(i+size)%size
export const ahead=(i,n)=>Array.from({length:n},(_,j)=>wrap(i+j+1))
const around=(i,r)=>ahead(i-r-1,2*r+1)
export const blast=i=>around(i,3)
export const hasHouse=(g,i)=>g.level[i]>0
export const own=(g,id)=>sites.filter(i=>g.owner[i]===id)
export const houses=(g,id)=>own(g,id).filter(i=>hasHouse(g,i))
export const group=(g,i)=>g.level[i]?houses(g,g.owner[i]).filter(j=>street(i)===street(j)):[i]
export const rent=(g,i)=>g.owner[i]===-1||g.ps[g.owner[i]].inHospital?0:group(g,i).reduce((v,t)=>v+prices[t]*rates[g.level[t]]/100,0)
const random=n=>Math.floor(Math.random()*n)
function shuffle(list){
  for(let i=list.length-1;i>0;i--){const j=random(i+1);[list[i],list[j]]=[list[j],list[i]]}
  return list
}
export const cardWeights=[3,2,2,2,1,1]
const drawPool=cardWeights.flatMap((weight,id)=>Array(weight).fill(id))
const drawOne=()=>drawPool[random(drawPool.length)]
function check(ok,msg='此操作当前不可用'){if(!ok)throw Error(msg)}
function report(g,text,fx={}){
  g.log.unshift({round:g.round,text})
  g.log.length=Math.min(g.log.length,50)
  g.fx.push({text,...fx})
}
// 枚举特殊格组合，按环形间距的平方差选最均匀的落点，再随机分配座位。
const launchSets=new Map()
export function landingSpots(n){
  check(Number.isInteger(n)&&n>=2&&n<=5)
  if(!launchSets.has(n)){
    let best=Infinity,options=[]
    function search(from,chosen){
      if(chosen.length===n){
        const score=chosen.reduce((sum,x,j)=>sum+((chosen[j+1]??chosen[0]+size)-x)**2,0)
        if(score<best){best=score;options=[]}
        if(score===best)options.push(chosen)
        return
      }
      for(let i=from;i<=size-n+chosen.length;i++)if(!prices[i])search(i+1,[...chosen,i])
    }
    search(0,[])
    launchSets.set(n,options)
  }
  const options=launchSets.get(n)
  return shuffle([...options[random(options.length)]])
}
export function newGame(seats){
  check(seats.length>=2&&seats.length<=5)
  const drops=landingSpots(seats.length)
  const ps=seats.map(({name,hero,bot=false},id)=>({id,name:name?.trim()||"",hero,bot,money:startingCash,hand:[0,drawOne()],pos:drops[id],distance:0,out:false,rest:0,inHospital:false}))
  const order=shuffle(ps.map(p=>p.id))
  return {layout:2,ps,order,active:order[0],round:1,turn:1,seq:0,phase:'roll',played:[],owner:Array(size).fill(-1),level:Array(size).fill(0),blocks:[],deck:[],lastEvent:null,log:[{round:1,text:displayName(ps[order[0]])+' 先行，空降不触发格子效果。'}],fx:[]}
}
// 将旧八街存档按格子种类和地价一一迁移，避免覆盖已购地块。
export function upgradeLayout(g){
  if(!g)return g
  // 旧存档只记得本回合用过的一张牌。
  if(!g.played){g.played=g.used==null?[]:[g.used];delete g.used}
  if(g.layout===2)return g
  const previous=['事地地卡地','地事地卡地','地卡地事地','地事地卡地','医地地卡地','地事地卡地','地卡地事地','地事地卡地'].join('')
  const dest=[],available=new Set([...board].keys())
  let j=0
  for(const v of previous){
    const price=v==='地'?[800,1000,1200,1200,1000,800][j++%6]:0
    const to=[...available].find(i=>board[i]===v&&prices[i]===price)
    dest.push(to);available.delete(to)
  }
  for(const k of ['owner','level']){
    const old=[...g[k]]
    dest.forEach((to,from)=>g[k][to]=old[from])
  }
  for(const p of g.ps){p.distance=p.pos;p.pos=dest[p.pos]}
  g.blocks=g.blocks.map(i=>dest[i])
  g.fx=[];g.layout=2
  return g
}
export function privateView(g,id){
  const {deck,pending,...view}=g
  return {...view,ps:g.ps.map(p=>({...p,hand:p.id===id?p.hand:p.hand.map(()=>null)})),pending:id===g.active?pending:null}
}
function next(g){
  const left=g.ps.filter(p=>!p.out)
  g.pending=null;g.played=[];g.choice=null;g.phase='roll'
  if(left.length===1){g.phase='end';g.active=left[0].id;report(g,displayName(left[0])+' 成为海湾首富！');return}
  while(true){
    const idx=(g.order.indexOf(g.active)+1)%g.order.length
    if(idx===0)g.round++
    g.active=g.order[idx]
    const p=g.ps[g.active]
    if(p.out)continue
    if(p.rest){p.rest--;report(g,displayName(p)+' 正在住院，跳过本次行动');continue}
    if(p.inHospital){
      p.inHospital=false
      report(g,displayName(p)+' 出院，恢复收租')
    }
    g.turn++;return
  }
}
function income(g,p,value){
  p.money+=value
  report(g,displayName(p)+' 收到 '+value+' 元',{cash:value,id:p.id})
}
function pay(g,p,sum,targets=[]){
  const paid=Math.min(sum,p.money)
  p.money-=paid
  targets.forEach((o,j)=>{o.money+=Math.floor(paid/targets.length)+(j<paid%targets.length?1:0)})
  const to=targets.length===1?'给 '+displayName(targets[0])+' ':''
  report(g,displayName(p)+' 支付'+to+' '+paid+' 元',{cash:-paid,id:p.id})
  if(paid<sum){
    p.out=true;p.hand=[];p.rest=0;p.inHospital=false
    for(const i of own(g,p.id)){g.owner[i]=-1;g.level[i]=0}
    report(g,displayName(p)+' 无力支付 '+sum+' 元，破产！地产恢复无主。',{kind:'bust',id:p.id})
  }
}
function draw(g,p,source='抽卡格'){
  const c=drawOne()
  if(p.hand.length===5){g.pending=c;g.phase='replace';return}
  p.hand.push(c)
  const remaining=p.hand.length
  report(g,displayName(p)+' 从'+source+'领牌，手牌 '+(remaining-1)+' → '+remaining+' 张',{kind:'draw',id:p.id,remaining})
  next(g)
}
function event(g,p){
  if(!g.deck.length){
    g.deck=shuffle(events.map((_,j)=>j))
    if(g.deck.at(-1)===g.lastEvent)g.deck.unshift(g.deck.pop())
  }
  const e=g.lastEvent=g.deck.pop()
  report(g,events[e]+' · '+story[e],{kind:'event',event:e})
  const pos=g.order.indexOf(p.id)
  const others=g.order.slice(pos+1).concat(g.order.slice(0,pos)).map(i=>g.ps[i]).filter(a=>!a.out)
  const n=houses(g,p.id).length
  if(e<=2)income(g,p,[200,400,Math.min(500,100+n*100)][e])
  else if(e<=5)pay(g,p,[100,300,n*100][e-3])
  else if(e===6)pay(g,p,others.length*100,others)
  else if(e===7){
    let sum=0
    for(const a of others){const gift=Math.min(100,a.money);sum+=gift;a.money-=gift}
    income(g,p,sum)
  }else if(e===8){
    const available=others.filter(a=>a.hand.length)
    if(!p.hand.length||!available.length)income(g,p,100)
    else{
      const a=available[random(available.length)],i=random(a.hand.length),j=random(p.hand.length)
      ;[a.hand[i],p.hand[j]]=[p.hand[j],a.hand[i]]
      report(g,displayName(p)+' 和 '+displayName(a)+' 交换了一张手牌')
    }
  }else{g.phase='choice';g.choice=e;return}
  next(g)
}
function move(g,p,steps,dice=false){
  const path=[]
  for(let j=0;j<Math.abs(steps);j++){
    p.pos=wrap(p.pos+Math.sign(steps));path.push(p.pos)
    if(g.blocks.includes(p.pos))break
  }
  const i=p.pos
  report(g,displayName(p)+(dice?' 掷出 '+steps+' 点，':' ' )+'来到 '+num(i)+' 格',{kind:'move',id:p.id,path,dice:dice?steps:0})
  p.distance=Math.max(0,p.distance+Math.sign(steps)*path.length)
  if(p.distance>=size){p.distance-=size;income(g,p,1000)}
  if(g.blocks.includes(i)){g.blocks.splice(g.blocks.indexOf(i),1);report(g,'路障拦停，已移除')}
  if(board[i]==='卡')return draw(g,p)
  if(board[i]==='事')return event(g,p)
  if(prices[i]){
    const owner=g.owner[i]
    if(owner===-1 && p.money>=prices[i]){g.phase='buy';return}
    if(owner===p.id && !g.played.includes(3) && g.level[i]<4 && p.money>=costs[g.level[i]]){g.phase='build';return}
    if(owner!==-1&&owner!==p.id){
      const amount=rent(g,i)
      if(!amount)report(g,num(i)+' 格业主 '+displayName(g.ps[owner])+' 正在住院，本次免租')
      else{
        const cells=group(g,i)
        report(g,streets[street(i)]+' · '+cells.map(num).join('＋')+' 格租金 '+amount+' 元',{kind:'rent',cells})
        pay(g,p,amount,[g.ps[owner]])
      }
    }else if(owner===-1)report(g,'现金不足，无法买地')
  }
  next(g)
}
export function targets(g,c,first){
  const p=g.ps[g.active]
  if(c===0)return [1,2,3,4,5]
  if(c===1)return around(p.pos,7).filter(i=>i!==p.pos&&!g.blocks.includes(i))
  if(c===2)return ahead(p.pos,7).filter(i=>g.blocks.includes(i))
  const reach=around(p.pos,5)
  if(c===3)return reach.filter(i=>g.owner[i]===p.id&&g.level[i]<4)
  if(c===4)return reach
  if(c!==5)return []
  const eligible=reach.filter(i=>g.level[i]===1)
  const mine=eligible.filter(i=>g.owner[i]===p.id)
  const other=eligible.filter(i=>g.owner[i]!==p.id&&g.owner[i]!==-1)
  if(first==null)return mine.filter(i=>other.some(j=>prices[j]===prices[i]))
  return mine.includes(first)?other.filter(j=>prices[j]===prices[first]):[]
}
function playCard(g,p,{slot,target:i,second:j}){
  const c=p.hand[slot],t=targets(g,c)
  check(Number.isInteger(slot)&&c!=null&&t.length&&(c===2||t.includes(i)),'没有可用目标')
  if(c===5)check(targets(g,5,i).includes(j),'请选择同价的一级房屋')
  p.hand.splice(slot,1);g.played.push(c)
  const remaining=p.hand.length
  const msg=displayName(p)+' 使用了'+cards[c]+'，手牌 '+(remaining+1)+' → '+remaining+' 张'
  report(g,msg,{kind:'card',card:c,id:p.id,remaining,target:c===2?null:i})
  if(c===0)return move(g,p,i)
  if(c===1){g.blocks.push(i);report(g,num(i)+' 格设置了路障')}
  if(c===2){g.blocks=g.blocks.filter(i=>!t.includes(i));report(g,'清除 '+t.length+' 个路障')}
  if(c===3){g.level[i]++;report(g,num(i)+' 格升至 '+g.level[i]+' 级',{kind:'build',cells:[i]})}
  if(c===4){
    const range=blast(i),damaged=range.filter(j=>g.level[j]>0)
    damaged.forEach(j=>g.level[j]--)
    const hit=g.ps.filter(a=>!a.out&&!a.inHospital&&range.includes(a.pos))
    for(const a of hit){a.pos=hospital;a.rest=2;a.inHospital=true}
    report(g,num(i)+' 格爆炸，'+damaged.length+' 栋降级，'+(hit.length?hit.map(a=>displayName(a)).join('、')+' 入院两轮':'无人受伤'),{kind:'boom',target:i,cells:range})
    if(p.inHospital)next(g)
  }
  if(c===5){[g.owner[i],g.owner[j]]=[g.owner[j],g.owner[i]];report(g,num(i)+' 格与 '+num(j)+' 格交换产权',{kind:'build',cells:[i,j]})}
}
export function act(g,id,a){
  check(g.phase!=='end'&&g.active===id,'还没轮到你')
  const p=g.ps[id],v=a.value
  g.fx=[]
  if(g.phase==='roll'){
    if(a.type==='roll')move(g,p,random(6)+1,true)
    else{check(a.type==='card');playCard(g,p,a)}
  }else if(g.phase==='buy'||g.phase==='build'){
    check(a.type==='decide'&&typeof v==='boolean')
    if(v){
      const i=p.pos,buy=g.phase==='buy',cost=buy?prices[i]:costs[g.level[i]]
      check(p.money>=cost)
      p.money-=cost
      if(buy)g.owner[i]=id
      else g.level[i]++
      const detail=buy?'买下 '+num(i)+' 格':'付费建设，'+num(i)+' 格升至 '+g.level[i]+' 级'
      report(g,displayName(p)+' 支付 '+cost+' 元，'+detail,{kind:'build',cells:[i]})
    }
    next(g)
  }else if(g.phase==='replace'){
    check(a.type==='replace'&&Number.isInteger(v)&&v>=-1&&v<5)
    if(v!==-1)p.hand[v]=g.pending
    report(g,displayName(p)+(v===-1?' 放弃新卡，仍有 5 张手牌':' 更换一张手牌，仍有 5 张'));next(g)
  }else if(g.phase==='choice'){
    const e=g.choice
    check(a.type==='choose'&&(e===9?[-1,0,1]:[0,1]).includes(v))
    if(e===9&&v)move(g,p,v)
    else if(e===10&&v)draw(g,p,'码头盲盒')
    else{
      if(e===10)income(g,p,300)
      if(e===11){
        if(v){const roll=random(6)+1;report(g,'幸运骰子掷出 '+roll+' 点');income(g,p,roll>=4?500:0)}
        else income(g,p,200)
      }
      if(e===9)report(g,displayName(p)+' 留在原地')
      next(g)
    }
  }else check(false)
  g.seq++
  return g
}
export function automatic(g,bot=false){
  const p=g.ps[g.active]
  if(g.phase==='replace')return {type:'replace',value:-1}
  if(g.phase==='choice')return {type:'choose',value:0}
  if(g.phase!=='roll')return {type:'decide',value:bot&&p.money>=(g.phase==='buy'?prices[p.pos]+1000:costs[g.level[p.pos]]+350)}
  if(bot){
    for(const c of [3,4,0,2,1,5]){
      if(c===2&&g.played.includes(1))continue // 避免立刻拆掉自己刚放的路障
      const slot=p.hand.indexOf(c)
      if(slot<0)continue
      const t=targets(g,c)
      if(!t.length)continue
      let target=t[0],second
      if(c===4){
        target=t.find(i=>{
          const area=blast(i)
          return !area.includes(p.pos)&&g.ps.some(a=>!a.out&&!a.inHospital&&area.includes(a.pos))
        })
        if(target===undefined)continue
      }
      if(c===0){
        target=t.find(v=>{const i=wrap(p.pos+v);return g.owner[i]===p.id&&g.level[i]<4})??t.find(v=>board[wrap(p.pos+v)]==='卡')??1
      }
      if(c===1)target=t.at(-1)
      if(c===5)second=targets(g,c,target)[0]
      return {type:'card',slot,target,second}
    }
  }
  return {type:'roll'}
}
