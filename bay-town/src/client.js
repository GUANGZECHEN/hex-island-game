const $=id=>document.getElementById(id)
const esc=x=>String(x??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]))
const money=v=>v.toLocaleString('zh-CN')+' 元'
const get=k=>{try{return JSON.parse(localStorage.getItem('bay40-'+k))}catch{return null}}
function save(k,v){try{localStorage.setItem('bay40-'+k,JSON.stringify(v))}catch{}}
const btn=(key,label,cls='',off=false)=>`<button data-act="${key}" class="${cls}" ${off?'disabled':''}>${label}</button>`
const opt=(v,label,yes=false)=>`<option value="${v}" ${yes?'selected':''}>${esc(label)}</option>`
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))
let mode='home',g=null,me=0,hero=get('hero')??0,name=get('name')||'',count=3,chosen=0,zoom=false,slot=null,first=null,aim=null
let edition=0,deadline=0,timer,busy=false,handOff=false,toastTimer,historyStack=[],testEvent=-1,forced=0,fast=false
let room=null,ws=null,code='',retries=0,rejoin='',waiting=false,queue=Promise.resolve(),audio,sound=get('sound')!==false
const localFile=location.protocol==='file:'
const invite=new URLSearchParams(location.search).get('room')
const flatMap=makeMap(pick)
const map=install3D(flatMap,pick)
const labels={卡:'抽一张牌',事:'随机事件',医:'海湾医院'}
const landTitle=i=>num(i)+' · '+streets[street(i)]+' · '+(prices[i]?prices[i]+' 元':labels[board[i]])
$('location').innerHTML=map.tiles.map(t=>opt(t.i,landTitle(t.i))).join('')
const myTurn=()=>g&&(mode==='test'||mode==='pass'||g.active===me)
const actor=()=>g.ps[g.active]
const viewer=()=>mode==='test'||mode==='pass'?actor():g.ps[me]
function toast(text){$('toast').textContent=text;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,3100)}
function tone(hz=600,d=.09){
 if(!sound||!audio)return
 const osc=audio.createOscillator(),gain=audio.createGain()
 osc.frequency.value=hz;gain.gain.value=.06;gain.gain.exponentialRampToValueAtTime(.0001,audio.currentTime+d)
 osc.connect(gain).connect(audio.destination);osc.start();osc.stop(audio.currentTime+d)
}
function modal(html,label='知道了'){
 $('content').innerHTML=html;$('close').textContent=label
 if(!$('dialog').open)$('dialog').showModal()
}
function help(){
 modal(`<h2>环湾地产棋</h2><p>每条街从转角开始，长街五块、中街四块、短街三块地产在同一侧连成一排。街与街之间有一至四格特殊格。买地后会出现棋子色框和缩小的棋子。选择相同棋子时用座位符号区分。每人带 ${money(startingCash)}空降在不同的特殊格，落地不触发效果。每人向前累计走满 40 格领 1,000 元，后退扣减进度，送医位移不计，最后一位未破产的玩家获胜。</p>
 <p>停在无主地可以买下空地，之后恰好停在自己的地上才能盖房。升至一至四级依次花费 400、600、800、1,000 元。</p>
 <p>空地只收本格地价的 20%。一至四级房租分别为地价的 80%、160%、260%、400%。停在对手的房屋上，须支付该业主在同一街上所有房屋的租金总和。</p>
 <p>现金不足以支付租金或强制费用，立即破产，地产恢复无主。付清剩零元仍能继续。</p>
 <p>停在抽卡格时，只有落在该格的玩家领 1 张牌，路过不领。事为事件，医为医院。普通路过或停在医院无需住院。住院期间跳过两次行动，名下空地和房屋全部免租。轮到本人出院时恢复收租。</p>
 <hr><h3>手牌 · 移动前可连续使用</h3><p>每回合掷骰前可连续使用多张卡，同种卡也能连用，每次消耗一张。骰子卡选点后立即移动。若被自己的飞弹炸进医院，回合立即结束。</p><p>开局固定发 1 张骰子卡，再随机抽 1 张。每次随机抽取的概率相同，可以重复。手牌上限 5 张，满手时可以换掉一张或放弃新牌。</p>${cards.map((c,i)=>`<div class="guide">${cardArt(i)}<div><b>${c}</b>　${cardWeights[i]}/${drawPool.length}（${(100*cardWeights[i]/drawPool.length).toFixed(2)}%）<br>${tips[i]}</div></div>`).join('')}
 <hr><h3>十二种事件</h3>${events.map((e,i)=>`<p><b>${e}</b>　${story[i]}</p>`).join('')}`)
}
$('sound').textContent=sound?'音效开':'音效关'
$('sound').onclick=()=>{sound=!sound;save('sound',sound);$('sound').textContent=sound?'音效开':'音效关';tone()}
$('close').onclick=()=>$('dialog').close()
$('help').onclick=help
$('zoom').onclick=()=>{zoom=!zoom;paint()}
$('track').onclick=()=>{chosen=actor().pos;paint()}
$('location').onchange=e=>pick(+e.target.value)
function clearTarget(){slot=null;first=null;aim=null}
function pick(i){
 if(!g||busy)return
 chosen=i
 if(slot!==null){
  const c=actor().hand[slot]
  if([1,3,4,5].includes(c)){
   if(targets(g,c,first).includes(i)){
    if(c===5&&first===null)first=i
    else aim=i
   }else{
     aim=null
     toast(c===3?'请选择前后 5 格内可加盖的自有地产':c===4?'只能瞄准当前位置及前后各 5 格':c===5?'请选择你前后 5 格内高亮的同价一级房屋':'请选择前后 1～7 格内没有路障的格子')
   }
  }
 }
 paint();panel()
}
function describe(i){
 if(!prices[i])return labels[board[i]]
 const id=g.owner[i]
 if(id===-1)return '无主空地 · '+money(prices[i])
 return displayName(g.ps[id])+' · '+(g.level[i]?g.level[i]+' 级':'空地')+(g.ps[id].inHospital?' · 业主住院，免租':' · 收租 '+money(rent(g,i)))
}
function paint(){
 const c=slot!==null?actor().hand[slot]:null
 const opts=c!==null&&c!==0?targets(g,c,first):[]
 const range=c===4&&aim!==null?blast(aim):c===2?ahead(actor().pos,7):[]
 map.draw(g,chosen,opts,range);map.focus(chosen,zoom)
 $('location').value=chosen;$('zoom').textContent=zoom?'全岛':'跟随'
 $('info').textContent=describe(chosen)+(g.blocks.includes(chosen)?' · 路障':'')
}
function heroes(){
 return `<div class="heroes">${pieces.map((c,i)=>`<button class="hero" style="--piece:${colors[i]}" data-act="hero:${i}" aria-pressed="${hero===i}" >${face(i)}${c}</button>`).join('')}</div>`
}
function landing(){
 $('frame').className='welcome';$('home').hidden=true;$('tools').hidden=true;$('status').textContent='环湾地产棋'
 map.focus(0,false);map.draw(null,-1)
 const last=get('save'),testSave=get('testSave')
 $('lobby').innerHTML=`<div><div class="eyebrow">环岛一周 · 六街四十格</div><h1>海湾小镇</h1></div>
 <div><div class="heading"><b>选择棋子</b><small>可重复选择</small></div>${heroes()}</div>
 <input id="nick" maxlength="10" placeholder="自填昵称，留空显示座位符号" aria-label="昵称" value="${esc(name)}">
 <div class="row stretch"><select id="count" aria-label="总人数">${[2,3,4,5].map(n=>opt(n,n+' 人局',n===count)).join('')}</select>${btn('solo','电脑陪练','yellow')}${btn('pass','同屏玩')}</div>
 ${btn('test','自定义测试','testEntry')}
 ${testSave?.g?btn('resumeTest','继续测试局 · 第 '+testSave.g.round+' 轮'):''}
 ${last?.g?btn('resume','继续上次'+({solo:'陪练',pass:'同屏',test:'测试'}[last.mode]||'')+'局 · 第 '+last.g.round+' 轮','go'):''}
 ${localFile?'<small>离线版可直接试玩，好友联机请打开服务器版。</small>':`<div class="row">${btn('create','创建房间','go')}<input id="roomId" placeholder="六位房号" aria-label="六位房间号" maxlength="6" inputmode="numeric" value="${esc(invite||get('lastRoom')||'')}">${btn('join','加入')}</div>`}
 <small>2～5 人 · 买地建房，留到最后获胜</small>`
 $('nick').oninput=e=>name=e.target.value
 $('count').onchange=e=>count=+e.target.value
}
function lobby(){
 $('status').textContent='房间 '+code;$('home').hidden=false;$('frame').className='welcome';$('tools').hidden=true
 const host=me===room.host
 hero=room.seats[me].hero
 $('lobby').innerHTML=`<div class="heading"><h2>房间 ${code}</h2>${btn('invite','复制邀请')}</div>
 <div class="row"><input id="rename" placeholder="自填昵称" maxlength="10" value="${esc(room.seats[me].name)}" aria-label="修改昵称">${btn('rename','改名')}</div><div>${heroes()}</div><div>${room.seats.map((p,i)=>`<div class="row">${face(p.hero)}<b style="color:${p.hero===5?'#796000':pieceColor(p)}">${marks[i]} ${esc(p.name)}</b><small>${i===me?'我 ':''}${!p.online?'离线':i===room.host?'房主':p.ready?'已准备':'等待准备'}</small></div>`).join('')}</div>
 ${host?btn('start','开始游戏','yellow',room.seats.length<2||room.seats.some((p,i)=>!p.online||i!==me&&!p.ready)):btn('ready',room.seats[me].ready?'取消准备':'准备好了','go')}
 <small>2～5 人 · 选好棋子后由房主开始</small>`
}
function localStart(type,old,custom){
 save('name',name.trim());save('hero',hero)
 mode=type;me=0;historyStack=[];testEvent=old?.testEvent??-1;forced=old?.forced??0;handOff=false;zoom=true
 const pool=[hero,...[1,2,4,3,5,0].filter(h=>h!==hero)]
 const seats=custom||pool.slice(0,count).map((h,i)=>({hero:h,name:i?'':name.trim(),bot:type==='solo'&&!!i}))
 g=upgradeLayout(old?.g)||newGame(seats)
 if(mode==='test'){
   fast=true
   if(!old){g.order=seats.map((_,i)=>i);g.active=0;g.log=[{round:1,text:'测试局已开启，可修改玩家和棋盘。'}]}
 }else fast=false
 handOff=mode==='pass'&&g.phase!=='end'
 selectedTurn()
 if(!old)arrival()
}
async function arrival(){
 if(!map.drop)return
 const epoch=edition
 clearTimeout(timer)
 zoom=false;paint()
 const landing=map.drop()
 if(landing){
   busy=true
   const controls=[$('tools'),$('viewbar'),$('action')]
   controls.forEach(v=>v.inert=true)
   const skip=$('skipDrop')
   skip.onclick=landing.finish;skip.hidden=false
   await landing.promise
   skip.hidden=true;skip.onclick=null
   controls.forEach(v=>v.inert=false)
   busy=false
 }
 if(epoch===edition&&g){zoom=true;chosen=actor().pos;paint();schedule()}
}
function selectedTurn(){
 clearTarget();chosen=actor().pos
 if(mode!=='online'){
   deadline=g.phase==='choice'&&mode!=='test'?Date.now()+12000:0
   save(mode==='test'?'testSave':'save',g.phase==='end'&&mode!=='test'?null:{g,mode,forced,testEvent})
 }
 render()
}
function handMeter(count){
 return `<span>手牌 <strong>${count}</strong> 张</span><span class="backs" aria-hidden="true">${Array.from({length:5},(_,i)=>`<i class="${i<count?'filled':''}"></i>`).join('')}</span>`
}
function showHandChange(f){
 const meter=$('handCount-'+f.id)
 if(!meter||!Number.isInteger(f.remaining))return
 meter.innerHTML=handMeter(f.remaining)
 meter.className='handCount '+(f.kind==='card'?'spent':'gained')
 // 牌面栏只显示当前查看者的牌，电脑出牌时不动人类玩家的牌。
 const row=$('visibleHand')
 if(row?.dataset.player===String(f.id)&&f.kind==='card'){
   const played=Array.from(row.children).find(b=>b.textContent===cards[f.card])
   played?.remove()
   if(!row.childElementCount)row.innerHTML='<small>暂无手牌</small>'
 }
}
function render(){
 $('frame').className='match';$('home').hidden=false;$('tools').hidden=false
 $('status').textContent=({solo:'陪练',pass:'同屏',test:'自定义测试',online:'房间 '+code})[mode]+' · 第 '+g.round+' 轮'
 $('players').innerHTML=g.order.map(i=>{
   const p=g.ps[i],current=g.active===p.id
   return `<div class="player ${current?'current':''} ${p.out?'out':''}" style="--color:${pieceColor(p)}">
    <div class="nameplate">${face(p.hero)}<span><span style="color:${p.hero===5?'#796000':pieceColor(p)}">${marks[i]}</span> ${i===me&&!['pass','test'].includes(mode)?'我 ':''}${esc(p.name)}</span></div>
    <div class="cash">${p.out?'已破产':money(p.money)}</div>
    <div class="cols"><span>地 ${own(g,i).length}</span><span>房 ${houses(g,i).length}</span><span title="个人环岛进度">${p.distance}/40 格</span></div>
    <div class="handCount" aria-live="polite" id="handCount-${p.id}">${handMeter(p.hand.length)}</div>
    ${p.inHospital?`<small>住院免租 · ${p.rest?'还需跳过 '+p.rest+' 次':'下次行动出院'}</small>`:''}${mode==='online'&&!room.seats[i].online?'<small> · 暂离</small>':''}</div>`
 }).join('')
 $('log').innerHTML=`<div class="heading"><b>小镇动态</b><small>${g.ps.filter(p=>!p.out).length} 人在局</small></div><div class="logs">${g.log.map(x=>`<div class="entry"><b>${x.round}轮</b>${esc(x.text)}</div>`).join('')}</div>`
 paint();panel();schedule()
}
function panel(){
 const p=actor(),self=viewer(),mine=myTurn(),live=g.phase!=='end',isTest=mode==='test'
 let box=`<div class="heading"><h3>${live?esc(displayName(p))+' 的回合':'本局结束'}</h3><small id="clock"></small></div>`
 if(isTest)box+=`<div class="actions testbar">${btn('edit','调整局面','go')}${btn('undo','撤销','',!historyStack.length)}${btn('speed',fast?'开启动画':'加速')}</div>`
 if(!live){
   box+=`<h2>🏆 ${esc(displayName(p))} 获胜</h2><p>最后一位未破产的玩家</p>${btn('again','再来一局','yellow')}`
 }else if(handOff){
   box+=btn('unlock','交给 '+esc(displayName(p))+' 后查看','go')
 }else{
   const use=mine&&g.phase==='roll'
   const countPlayed=g.played?.length||0
   const hint=use&&p.hand.length?(countPlayed?'本回合已用 '+countPlayed+' 张':'可连续出牌'):''
   box+=`<div class="handLabel">${isTest||mode==='pass'?esc(displayName(self))+' 的手牌':'我的手牌'}${hint?`　<small>${hint}</small>`:''}</div>
   <div class="cards" id="visibleHand" data-player="${self.id}">${self.hand.map((c,i)=>btn('card:'+i,cardArt(c)+cards[c],'hand '+(slot===i?'on':''),!use)).join('')||'<small>暂无手牌</small>'}</div>`
   if(!mine)box+=`<p>${self.out?'你已破产，正在观战':p.bot?'电脑正在行动…':'等待对方行动…'}</p>`
   else if(g.phase==='roll'){
     if(slot===null){
       if(isTest)box+=`<div class="row"><select aria-label="指定骰点" id="force">${[0,1,2,3,4,5,6].map(n=>opt(n,n?'指定 '+n+' 点':'随机骰点',n===forced)).join('')}</select>${btn('skip','跳过')}</div>`
       box+=`<div class="actions">${btn('roll',cardArt(0)+(forced&&isTest?'走 '+forced+' 步':'掷骰子'),'yellow roll')}</div>`
     }else{
       const c=p.hand[slot],list=targets(g,c,first)
       box+=`<p><b>${cards[c]}</b>　${tips[c]}</p><div class="actions">`
       if(!list.length)box+=c===5?'<small>你前后 5 格内没有可互换的同价一级房屋</small>':'<small>当前没有可用目标</small>'
       else if(c===0)box+=list.map(i=>btn('step:'+i,i+' 点','yellow')).join('')
       else if(c===2)box+=btn('use','拆除 '+list.length+' 个路障','yellow')
       else{
         const targetLabel=i=>{
           if(c!==1)return landTitle(i)
           const d=wrap(i-p.pos)
           return (d<size/2?'前方 '+d:'后方 '+(size-d))+' 格 · '+landTitle(i)
         }
         box+=`<select id="aim" class="fill" aria-label="卡片目标"><option value="">${c===5?(first===null?'先选自己的房屋':'再选对手房屋'):'点击地图或选择目标'}</option>${list.map(i=>opt(i,targetLabel(i),i===aim)).join('')}</select>`
         if(c===4&&aim!==null){
           const cells=blast(aim)
           const victims=g.ps.filter(a=>!a.out&&!a.inHospital&&cells.includes(a.pos))
           box+=`<small>命中 ${cells.filter(i=>g.level[i]>0).length} 栋 · ${victims.map(a=>a.id===p.id?'自己':esc(displayName(a))).join('、')||'无人'} </small>`
         }
         box+=btn('use',c===4?'确认发射':'确认使用',c===4?'danger':'yellow',aim===null)
       }
       box+=btn('cancel','取消')+'</div>'
     }
   }else if(g.phase==='buy'||g.phase==='build'){
     const i=p.pos,buy=g.phase==='buy',cost=buy?prices[i]:costs[g.level[i]]
     const future=buy?prices[i]*.2:rent(g,i)-prices[i]*rates[g.level[i]]/100+prices[i]*rates[g.level[i]+1]/100+(g.level[i]?0:houses(g,p.id).filter(j=>street(j)===street(i)).reduce((v,j)=>v+prices[j]*rates[g.level[j]]/100,0))
     box+=`<b>${streets[street(i)]} · ${num(i)} 格</b><p>${buy?'买入空地':'建到 '+(g.level[i]+1)+' 级'}后可收租 ${money(future)}</p>
       <div class="actions">${btn('yes',(buy?'买地 ':'建设 ')+cost+' 元','yellow')}${btn('no','放弃')}</div>`
   }else if(g.phase==='replace'){
     box+=`<p>新牌为${cards[g.pending]}，选择一张替换。</p><div class="actions">${p.hand.map((c,i)=>btn('replace:'+i,cards[c])).join('')}${btn('replace:-1','放弃新卡')}</div>`
   }else if(g.phase==='choice'){
     box+=`<b>${events[g.choice]}</b><p>${story[g.choice]}</p><div class="actions">`
     if(g.choice===9)box+=[-1,0,1].map(d=>{
       const i=wrap(p.pos+d)
       return btn('choose:'+d,d?(d===1?'前进':'后退')+' · '+esc(describe(i))+(g.owner[i]!==p.id&&rent(g,i)>p.money?'（会破产）':''):'留在原地')
     }).join('')
     else box+=btn('choose:0',g.choice===10?'领 300 元':'领 200 元')+btn('choose:1',g.choice===10?'抽一张卡':'试试手气','yellow')
     box+='</div>'
   }
 }
 $('action').innerHTML=box
 if($('force'))$('force').onchange=e=>{forced=+e.target.value;panel()}
 if($('aim'))$('aim').onchange=e=>{if(e.target.value!=='')pick(+e.target.value)}
}


function snapshot(){
 historyStack.push(structuredClone({g,chosen,forced,testEvent}))
 if(historyStack.length>70)historyStack.shift()
}
function mutate(change){
 if(mode!=='test')return
 snapshot();change();g.seq++;g.fx=[];clearTarget();$('dialog').close()
 save('testSave',{g,mode,forced,testEvent});render()
}
function testTurn(id){
 g.active=id;g.phase='roll';g.choice=null;g.pending=null;g.played=[]
 const p=actor();p.out=false;p.rest=0;p.inHospital=false;chosen=p.pos
}
function editor(id=g.active,tile=chosen){
 if(mode!=='test')return
 const p=g.ps[id],land=!!prices[tile],names=g.ps.map(a=>opt(a.id,marks[a.id]+' '+a.name,id===a.id)).join('')
 const positions=sel=>map.tiles.map(o=>opt(o.i,landTitle(o.i),sel===o.i)).join('')
 modal(`<div class="heading"><h2>自定义测试</h2><small>只影响本局 · 可撤销</small></div>
 <div class="actions">${btn('preset:4','三维街景','go')}${btn('preset:0','飞弹与医院')}${btn('preset:1','同街收租')}${btn('preset:5','住院免租')}${btn('preset:2','台风破产')}${btn('preset:3','路障与换铺')}</div>
 <hr><h3>操控玩家</h3><div class="actions"><select id="who">${names}</select>${btn('take','切到该玩家行动','go')}</div>
 <div class="row edit"><input id="editname" placeholder="自填昵称" maxlength="10" aria-label="昵称" value="${esc(p.name)}"><select id="editface">${pieces.map((n,j)=>opt(j,n,j===p.hero)).join('')}</select></div><div class="row edit"><label>现金<input id="cash" type="number" min="0" max="999999" value="${p.money}"></label>
 <label>住院次数<select id="rest">${[0,1,2].map(v=>opt(v,v,p.rest===v)).join('')}</select></label></div>
 <p>位置 <select id="pp">${positions(p.pos)}</select></p>
 <div class="actions">${Array.from({length:5},(_,i)=>`<select aria-label="手牌${i+1}" id="hand${i}">${opt(-1,'空位',p.hand[i]==null)}${cards.map((c,j)=>opt(j,c,p.hand[i]===j)).join('')}</select>`).join('')}</div>
 <div class="actions">${btn('person','保存玩家并切到其回合','go')}</div>
 <hr><h3>道路与房屋</h3><div class="actions"><select id="plot">${positions(tile)}</select>
 <select id="owner" ${land?'':'disabled'}>${opt(-1,'无主',g.owner[tile]===-1)}${g.ps.filter(a=>!a.out).map(a=>opt(a.id,marks[a.id]+' '+a.name,g.owner[tile]===a.id)).join('')}</select>
 <select id="floor" ${land?'':'disabled'}>${[0,1,2,3,4].map(v=>opt(v,v?v+' 级':'空地',g.level[tile]===v)).join('')}</select>
 <label><input type="checkbox" id="roadblock" ${g.blocks.includes(tile)?'checked':''}> 路障</label>${btn('property','保存格子','go')}</div>
 <hr><h3>事件测试</h3><div class="actions"><select id="ev">${events.map((e,i)=>opt(i,e,testEvent===i)).join('')}</select>
 ${btn('trigger','立即触发','yellow')}${btn('prepare','下次触发')}</div>
 <p class="muted">立即触发会将当前玩家移到 08 格。切换玩家会结束待处理的选择，并让该玩家出院。测试局关闭倒计时。</p>`,'返回棋盘')
 $('who').onchange=e=>editor(+e.target.value,tile)
 $('plot').onchange=e=>editor(id,+e.target.value)
}
function preset(n){
 const roster=g.ps.map(p=>({hero:p.hero,name:p.name}))
 g=newGame(roster);g.order=roster.map((_,i)=>i);testTurn(0)
 const [a,b]=g.ps
 g.ps.forEach((p,i)=>{p.pos=10+i*6;p.hand=[0,1,2,3,4]})
 const set=(i,owner,level)=>{g.owner[i]=owner;g.level[i]=level}
 forced=0;testEvent=-1
 if(n===4){
   zoom=true
   sites.forEach((i,k)=>set(i,k%g.ps.length,k<4?0:1+k%4))
   g.ps.forEach((p,k)=>{p.pos=[3,5,1,7,0][k]})
 }else if(n===0){
   a.pos=5;b.pos=39;chosen=0
   set(37,1,3);set(1,0,1);set(2,1,4)
 }else if(n===1||n===5){
   a.pos=0;set(1,1,1);set(3,1,2);set(2,1,0);forced=1
   if(n===5){b.pos=hospital;b.inHospital=true;b.rest=2}
 }else if(n===2){
   a.pos=6;a.money=599;sites.slice(0,6).forEach(i=>set(i,0,1));forced=1;testEvent=5
 }else{
   a.pos=0;a.hand=[0,1,2,3,5];g.blocks=[1,7,8];set(1,0,1);set(37,1,1);set(12,1,1)
 }
 if(n!==0)chosen=a.pos
 g.log=[{round:1,text:['从 06 格向后瞄准 01 格，正好相距 5 格。爆炸会波及 40 格。','走 1 格，合收 2,560 元。','走 1 格，六栋房付 600 元。可先补 1 元。','拆障只清前七格。可交换 02 和 38 格，13 格同价但超出范围。','鱼市街的四块空地有各自的棋子和色框。拖动旋转，滚轮缩放。','走 1 格，业主住院，免付同街租金 2,560 元。'][n]}]
}
function testAction(key,v){
 if(mode!=='test')return false
 if(key==='edit')editor()
 else if(key==='speed'){fast=!fast;panel()}
 else if(key==='undo'){
   const state=historyStack.pop()
   if(state){({g,chosen,forced,testEvent}=state);clearTarget();save('testSave',{mode,g,forced,testEvent});render()}
 }else if(key==='preset')mutate(()=>preset(v))
 else if(key==='skip')mutate(()=>{next(g);chosen=actor().pos})
 else if(key==='take')mutate(()=>testTurn(+$('who').value))
 else if(key==='person')mutate(()=>{
   testTurn(+$('who').value)
   const p=actor();p.name=$('editname').value.trim();p.hero=+$('editface').value;p.money=Math.min(999999,Math.max(0,Math.floor(+$('cash').value||0)))
   p.pos=+$('pp').value;p.hand=Array.from({length:5},(_,i)=>+$('hand'+i).value).filter(x=>x!==-1)
   p.rest=+$('rest').value
   if(p.rest){p.inHospital=true;p.pos=hospital;next(g)}
   chosen=p.pos
 })
 else if(key==='property')mutate(()=>{
   const i=+$('plot').value;chosen=i
   g.blocks=g.blocks.filter(v=>v!==i);if($('roadblock').checked)g.blocks.push(i)
   if(prices[i]){g.owner[i]=+$('owner').value;g.level[i]=g.owner[i]===-1?0:+$('floor').value}
 })
 else if(key==='prepare'){testEvent=+$('ev').value;$('dialog').close();toast('下次事件为'+events[testEvent])}
 else if(key==='trigger'){
   if(g.phase==='end')return true
   const n=+$('ev').value
   $('dialog').close();execute({type:'testEvent',n})
 }else return false
 return true
}
function schedule(){
 clearTimeout(timer)
 if(!g||g.phase==='end'||mode==='online'||busy||handOff)return
 if(actor().bot)timer=setTimeout(()=>execute(automatic(g,true)),fast?130:760)
 else if(g.phase==='choice'&&mode!=='test')timer=setTimeout(()=>execute(automatic(g)),Math.max(1,deadline-Date.now()))
}
setInterval(()=>{
 if($('clock'))$('clock').textContent=deadline&&g?.phase!=='end'?Math.max(0,Math.ceil((deadline-Date.now())/1000))+' 秒':''
},250)
async function animate(old,after){
 const epoch=edition,notice=$('notice')
 busy=true
 const wait=ms=>delay(fast?Math.min(ms,65):ms)
 const show=async (text,art='',ms=720)=>{
    if(epoch!==edition)return
    notice.innerHTML=art+esc(text);notice.hidden=false
    await wait(ms)
    if(epoch!==edition)return
    notice.hidden=true
 }
 let others=[]
 for(const f of after.fx){
   if(epoch!==edition)return
   if(f.kind==='move'){
     if(f.dice)await show('掷出 '+f.dice+' 点','<div class="dice" style="font-size:42px">'+['','⚀','⚁','⚂','⚃','⚄','⚅'][f.dice]+'</div>',500)
     for(const i of f.path){
       if(epoch!==edition)return
       old.ps[f.id].pos=i;map.focus(i,zoom);map.draw(old,i);tone(310+i%6*28);await wait(118)
     }
   }else if(f.kind==='card'||f.kind==='draw'){
     showHandChange(f)
     const spent=f.kind==='card'
     tone(spent?750:940)
     await show(f.text,spent?cardArt(f.card):'',950)
   }
   else if(f.kind==='event'){tone(830);await show(f.text,'',1450)}
   else if(f.kind==='boom'){
     map.focus(f.target,zoom);map.draw(old,f.target,[],f.cells);map.burst(f.target);tone(95,.55);await wait(920);others.push(f.text)
   }else if(f.cells){
     map.draw(old,f.cells[0],[],f.cells);tone(550);await wait(330);others.push(f.text)
   }else if(f.kind==='bust'){await show(f.text,'',1400)}
   else others.push(f.text)
 }
 if(epoch!==edition)return
 if(others.length){map.draw(after,-1);await show(others.join(' · '),'',800)}
 if(epoch===edition)busy=false
}
async function execute(a){
 if(busy||waiting||!g)return
 if(mode==='online'){sendOp({op:'act',rev:room.rev,action:a});return}
 const old=structuredClone(g),epoch=edition
 try{
   if(mode==='test'){
     snapshot();g.fx=[]
     if(testEvent>=0){
       if(!g.deck.length)g.deck=shuffle(events.map((_,j)=>j))
       g.deck=g.deck.filter(e=>e!==testEvent);g.deck.push(testEvent)
     }
     if(a.type==='testEvent'){g.deck=[a.n];actor().pos=7;g.choice=null;g.pending=null;event(g,actor());g.seq++}
     else if(a.type==='roll'&&forced&&g.phase==='roll'){move(g,actor(),forced,true);g.seq++;forced=0}
     else act(g,g.active,a)
     if(g.fx.some(x=>x.kind==='event'))testEvent=-1
   }else act(g,g.active,a)
   clearTarget();await animate(old,g)
   if(epoch!==edition)return
   handOff=mode==='pass'&&g.active!==old.active&&g.phase!=='end'
   selectedTurn()
 }catch(e){g=old;busy=false;toast(e.message);render()}
}


function sendOp(data){
 if(ws?.readyState!==1)return toast('正在重新连接')
 waiting=true;ws.send(JSON.stringify(data))
}
function back(){
 edition++;clearTimeout(timer);$('dialog').close();$('notice').hidden=true
 if(ws?.readyState===1&&room&&!g)ws.send(JSON.stringify({op:'leave'}))
 const sock=ws;ws=null;sock?.close()
 mode='home';room=null;g=null;busy=false;waiting=false;zoom=false;deadline=0;clearTarget()
 if(!localFile)history.replaceState(null,'',location.pathname)
 landing()
}
function connect(create=false,retry=false){
 if(localFile)return toast('请使用服务器版联机')
 if(!retry){
   code=create?String(100000+Math.floor(Math.random()*900000)):$('roomId').value.trim()
   if(!/^[0-9]{6}$/.test(code))return toast('请输入六位数字房间号')
   retries=0;save('name',name.trim());save('hero',hero)
 }
 const epoch=edition
 mode='online';fast=false;waiting=true
 $('home').hidden=false;$('status').textContent=retry?'正在重连…':'正在连接…'
 const socket=ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/room/'+code)
 socket.onopen=()=>socket.send(JSON.stringify({op:'hello',name:name.trim(),hero,create,token:create?null:get('token-'+code)}))
 socket.onmessage=e=>{
   const data=JSON.parse(e.data)
   if(socket!==ws)return
   if(data.error){
     waiting=false
     if(data.fatal)back()
     toast(data.error);return
   }
   if(data.token){
     save('token-'+code,data.token);save('lastRoom',code);retries=0
     history.replaceState(null,'','?room='+code);return
   }
   const received=Date.now()
   queue=queue.then(async()=>{
     if(socket!==ws||epoch!==edition)return
     waiting=false
     const old=g,launch=room&&!room.game&&data.game?.seq===0
     room=data;me=data.id
     if(!data.game){g=null;deadline=0;clearTimeout(timer);clearTarget();map.focus(0,false);map.draw(null,-1);lobby();return}
     const changed=!old||data.game.seq!==old.seq
     if(old&&changed&&data.game.seq===old.seq+1)await animate(structuredClone(old),data.game)
     if(socket!==ws||epoch!==edition){busy=false;return}
     if(!old)zoom=true
     g=data.game;deadline=received+data.deadline-data.now
     if(changed){clearTarget();chosen=actor().pos}
     render()
     if(launch)await arrival()
   }).catch(()=>{busy=false;waiting=false;toast('同步异常，正在重连');socket.close()})
 }
 socket.onclose=e=>{
   if(socket!==ws||epoch!==edition)return
   if(e.code===4001||e.code===4002||retries>=6||!room&&!get('token-'+code)){
     back();toast(e.reason||'连接失败，请检查联机服务');return
   }
   $('status').textContent='正在重连…'
   waiting=true
   setTimeout(()=>{if(socket===ws)connect(false,true)},Math.min(6000,700*2**retries++))
 }
}
$('home').onclick=()=>{
 if(busy)return
 if(!g||g.phase==='end')back()
 else modal('<h2>返回大厅？</h2><p>'+(mode==='online'?'对局将继续，稍后可以用原设备和房间号重连。':'已保存本局，开始其他本地对局会覆盖存档。')+'</p>'+btn('return','返回大厅','go'),'取消')
}
document.addEventListener('click',e=>{
 if(!audio&&window.AudioContext){try{audio=new AudioContext()}catch{}}
 const el=e.target.closest('[data-act]')
 if(!el||busy)return
 const [key,number]=el.dataset.act.split(':'),v=Number(number)
 if(key==='return')return back()
 if(waiting)return
 if(key==='hero'){
    if(room){if(v!==hero)sendOp({op:'hero',hero:v})}
    else{const val=$('roomId')?.value;hero=v;landing();if($('roomId'))$('roomId').value=val}
    return
 }
 if(key==='pass'){
   modal('<h2>同屏玩家</h2><p>每位玩家都可以选相同的棋子。</p>'+Array.from({length:count},(_,i)=>'<div class="row edit"><input id="pname'+i+'" placeholder="'+marks[i]+' 自填昵称" aria-label="昵称" maxlength="10" value="'+esc(i?'':name)+'"><select id="phero'+i+'">'+pieces.map((n,j)=>opt(j,n,(hero+i)%6===j)).join('')+'</select></div>').join('')+'<hr>'+btn('passgo','开始同屏游戏','go'),'取消');return
 }
 if(key==='passgo'){
   $('dialog').close();return localStart('pass',null,Array.from({length:count},(_,i)=>({name:$('pname'+i).value.trim(),hero:+$('phero'+i).value})))
 }
 if(['solo','test'].includes(key))return localStart(key)
 if(key==='resume'){const old=get('save');return localStart(old.mode,old)}
 if(key==='resumeTest'){const old=get('testSave');return localStart('test',old)}
 if(key==='create'||key==='join')return connect(key==='create')
 if(key==='rename'){name=$('rename').value.trim();save('name',name);return sendOp({op:'name',name})}
 if(key==='start')return sendOp({op:'start'})
 if(key==='ready')return sendOp({op:'ready',value:!room.seats[me].ready})
 if(key==='invite'){
   const url=location.href
   if(navigator.clipboard)navigator.clipboard.writeText(url).then(()=>toast('邀请链接已复制')).catch(()=>modal('<p>'+esc(url)+'</p>'))
   else modal('<p>'+esc(url)+'</p>')
   return
 }
 if(!g)return
 if(testAction(key,v))return
 if(key==='again')return mode==='online'?sendOp({op:'again'}):back()
 if(key==='unlock'){handOff=false;panel();schedule();return}
 if(!myTurn()||handOff)return
 if(key==='card'){
    const old=slot;clearTarget()
    if(old!==v)slot=v
    if(slot!==null&&[1,3,4,5].includes(actor().hand[slot]))zoom=false
 }else if(key==='cancel')clearTarget()
 else if(key==='step'||key==='use')return execute({type:'card',slot,target:key==='step'?v:first??aim,second:aim})
 else if(key==='roll')return execute({type:'roll'})
 else if(key==='yes'||key==='no')return execute({type:'decide',value:key==='yes'})
 else if(key==='replace'||key==='choose')return execute({type:key,value:v})
 paint();panel()
})
landing()
if(!localFile&&invite&&get('token-'+invite)){code=invite;connect(false,true)}
