import {ocean,colors} from './ocean.js'
import {readPack,pixels} from './pck.mjs'
import {newGame,act,automatic,choices,petSkill,petCost,petInfo,roles,cards,tiles,place,pets,tips,value,rent,realty,title,buildOptions,cardPrice} from './island.mjs'
const $=s=>document.getElementById(s),esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const fmt=n=>n.toLocaleString('zh-CN')
const btn=(k,label,cls='',attr='')=>'<button data-ui="'+k+'" class="'+cls+'" '+attr+'>'+label+'</button>'
const row=(...items)=>'<div class="row">'+items.join('')+'</div>'
let files,world,hero=0,g,id=0,ws,snap,room,botTimer,toastTimer,skew=0
const online=location.protocol.startsWith('http'),url='https://bay-town-friends.1s2p3d4f.workers.dev/'
const last=localStorage.getItem('island-room')
$('code').value=new URLSearchParams(location.search).get('room')||last||''
function toast(msg){clearTimeout(toastTimer);$('toast').textContent=msg;$('toast').hidden=false;toastTimer=setTimeout(()=>$('toast').hidden=true,3500)}
function modal(heading,html){
 $('content').innerHTML='<h2>'+esc(heading)+'</h2>'+html
 $('dialog').showModal();$('dialog').scrollTop=0
}
function cache(mode,data){
 return new Promise((resolve,reject)=>{
  const op=indexedDB.open('island-assets',1)
  op.onupgradeneeded=()=>op.result.createObjectStore('files')
  op.onerror=()=>reject(op.error)
  op.onsuccess=()=>{
   const db=op.result,tx=db.transaction('files','readwrite'),store=tx.objectStore('files')
   const req=mode==='read'?store.get('pack'):mode==='save'?store.put(data,'pack'):store.clear()
   tx.oncomplete=()=>{resolve(req.result);db.close()};tx.onabort=()=>reject(tx.error)
  }
 })
}
function init(pack){
 files=pack
 world=ocean(files,$('view'),$('preview'),i=>{
  if(!g)return
  const l=g.land[i]
  modal(place(i),tiles[i]<0?'<p>'+(l?esc(g.ps[l.id].name)+' · '+title(l)+'<br>当前租金 '+fmt(rent(g,i))+' 元':'无主土地')+'<br>地价 '+fmt(value(g,i))+' 元</p>':'<p>道路事件格</p>')
 })
 $('intro').hidden=true;$('main').hidden=false;select(0)
}
function select(n){
 hero=n;world.select(n);$('hero').textContent=roles[n]
 $('roles').innerHTML=roles.map((r,i)=>btn('role-'+i,r,i===hero?'sel':'')).join('')
}
$('pack').onchange=async e=>{
 const file=e.target.files[0];if(!file)return
 $('status').textContent='正在读取未来人工岛…';e.target.disabled=true
 try{const pack=await readPack(file);init(pack);cache('save',pack).catch(()=>toast('此浏览器不支持保存，下次需重新选择'))}
 catch(err){$('status').textContent=err.message;console.error(err)}
 finally{e.target.disabled=false;e.target.value=''}
}
cache('read').then(pack=>{if(pack&&!world)init(pack)}).catch(()=>{})
const art={}
function thumb(c){
 if(art[c])return art[c]
 const key=[...files.keys()].find(k=>k.startsWith('card/'+c+'_'))
 if(!key)return ''
 const {w,h,rgba}=pixels(files.get(key)),canvas=document.createElement('canvas')
 canvas.width=w;canvas.height=h;canvas.getContext('2d').putImageData(new ImageData(rgba,w,h),0,0)
 return art[c]='<img alt="" src="'+canvas.toDataURL()+'">'
}
const send=data=>{if(ws?.readyState===1)ws.send(JSON.stringify(data));else toast('连接尚未就绪')}
function connect(create,retry=false){
 if(!online){location.href=url;return}
 const code=create?String(Math.floor(100000+Math.random()*900000)):retry?room:$('code').value.trim()
 if(!/^\d{6}$/.test(code))return toast('请输入六位房间号')
 const name=$('name').value.trim()
 room=code
 const socket=new WebSocket(location.origin.replace('http','ws')+'/room/'+code)
 ws=socket;toast('连接房间 '+room)
 socket.onopen=()=>socket.send(JSON.stringify({op:'hello',create,hero,name,token:create?undefined:localStorage.getItem('r6-'+code)}))
 socket.onmessage=e=>{
  if(socket!==ws)return
  const data=JSON.parse(e.data)
  if(data.error){toast(data.error);if(data.fatal){ws=null;home()}return}
  if(data.token){localStorage.setItem('r6-'+code,data.token);localStorage.setItem('island-room',code);$('code').value=code;$('toast').hidden=true;return}
  id=data.id;skew=data.now-Date.now();snap=data;g=data.game;render()
 }
 socket.onclose=e=>{
  if(ws!==socket)return
  if(e.code===4001||e.code===4002){toast(e.reason);ws=null;home();return}
  toast('连接中断，正在重连…');setTimeout(()=>{if(ws===socket)connect(false,true)},2000)
 }
}
function home(){
 clearTimeout(botTimer)
 const s=ws;ws=null;s?.close();room=null;snap=null;g=null;id=0;world.update(null)
 $('choose').hidden=false;$('panel').hidden=true;$('day').textContent='大富翁 6　·　回合制'
}
function command(k,t,c,n){
 const action={k,t,c,n}
 if(ws)return send({op:'act',rev:snap.rev,action})
 const copy=structuredClone(g)
 try{act(copy,id,action);g=copy;render()}catch(e){toast(e.message)}
}
function seat(p,i){
 if(!g)return '<div class="seat" style="--c:'+colors[i]+'"><div>'+esc(p.name||roles[p.hero])+'<small>'+roles[p.hero]+'</small></div><b>'+(!p.online?'离线':i===snap.host?'房主':p.ready?'已准备':'待准备')+'</b></div>'
 return '<div class="seat '+(i===g.active?'active':'')+'" style="--c:'+colors[i]+'"><div><b>'+esc(p.name)+(i===id?' · 我':'')+'</b><small>'+place(p.pos)+(snap&&!snap.seats[i].online?' 离线':'')+'</small></div><div><b>'+(p.out?'已破产':fmt(p.money)+' 元')+'</b><small>'+realty(g,i).length+' 地　'+p.hand.length+' 卡　'+p.points+' 券</small></div></div>'
}
const big=(k,label)=>btn(k,label,'primary full')
function turn(p){
 if(g.phase==='end')return '<b>'+esc(p.name)+' 获胜</b>'+(!ws?big('exit','返回大厅'):id===snap.host?big('again','再来一局'):'')
 const l=g.land[p.pos],mine=id===g.active
 const status='<h3>'+(mine?'轮到你了':esc(p.name)+' 行动中')+'　<span id="clock"></span></h3>'
 if(!mine)return status+'<small>'+place(p.pos)+' · '+(g.phase==='auction'?'竞拍中':'等待行动')+'</small>'
 let action=''
 switch(g.phase){
  case 'roll':return status+'<small>'+place(p.pos)+'　体力 '+p.hp+' / 600</small>'+big('roll',p.hp<240?'休息恢复体力':'掷骰子　⚄')
  case 'buy':action=big('buy','买下地块 · '+fmt(value(g,p.pos))+' 元');break
  case 'build':action=buildOptions(g).map((o,j)=>btn('build-'+j,(o.cells.length>l.cells.length?'合并 ':'加盖 ')+title(o)+' · '+fmt(o.cost)+' 元','full')).join('');break
  case 'shop':action=big('shop','进入卡片商店');break
  case 'pet':action=big('pet','精灵屋 · 30 点券');break
  case 'auction':action='<p>'+place(g.auction.i)+' 正在拍卖</p>'+big('bid','出价 '+fmt(g.auction.price)+' 元');break
  case 'game':action=big('game','猜点开奖'+(tiles[p.pos]===16?' · 2,500 元':''));break
 }
 return status+action+btn('pass','放弃','link')
}
function render(){
 $('dialog').close();$('choose').hidden=true;$('panel').hidden=false;world.update(g)
 $('day').textContent=(g?'第 '+g.day+' 天　':'')+(ws?'房间 '+room:'单机对战')
 let html=row(btn('help','玩法'),btn('exit',g?'离开对局':'退出房间'))
 if(!g){
  html+='<h2>房间 '+room+'</h2>'+btn('invite','复制邀请链接','full')+snap.seats.map(seat).join('')+(id===snap.host?big('start','开始游戏'):big('ready',snap.seats[id].ready?'取消准备':'准备'))+'<small>2–5 人，所有客人准备后由房主开始。</small>'
 }else{
  const p=g.ps[id],ready=g.active===id&&g.phase==='roll'
  html+='<div class="turn">'+turn(g.ps[g.active])+'</div>'+g.ps.map(seat).join('')
  html+=row(btn('stock','股市'),btn('estate','地产'),btn('summon',p.pet<0?p.egg?'孵化中':'小神仙':pets[p.pet]))
  html+='<div class="cards">'+[...new Set(p.hand)].map(c=>btn('card-'+c,thumb(c)+cards[c]+' ×'+p.hand.filter(x=>x===c).length)).join('')+'</div>'
  const effects=Object.entries({free:'免租',bad:'衰神',luck:'福神',curse:'穷神',hide:'隐形',ward:'无敌',rest:'休息',boost:'宝石'}).filter(([k])=>p[k]).map(([k,v])=>v+(k==='boost'?'':p[k]+(['ward','hide','rest'].includes(k)?'天':'步')))
  html+='<small>'+effects.join('　')+'</small><div style="margin-top:14px">'+g.log.map(l=>'<div class="log">第 '+l.day+' 天　'+esc(l.msg)+'</div>').join('')+'</div>'
  if(!ws&&g.phase!=='end'&&g.active!==id){
   clearTimeout(botTimer);botTimer=setTimeout(()=>{act(g,g.active,automatic(g,true));render()},g.path.length*190+1050)
  }
 }
 $('panel').innerHTML=html;tick()
}
function tick(){if(ws&&$('clock'))$('clock').textContent=Math.max(0,Math.ceil((snap.deadline-Date.now()-skew)/1000))+' 秒'}
setInterval(tick,500)
function menu(heading,info,list,action,ok=true){
 modal(heading,'<p>'+esc(info)+'</p>'+(list?.length?'<select id="target">'+list.map(([i,s])=>'<option value="'+i+'">'+esc(s)+'</option>').join('')+'</select>':list?'当前没有可选目标':'')+(ok&&(!list||list.length)?big(action,'确定'):''))
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button')
 if(!b)return
 if(b.dataset.cam)return world.control(b.dataset.cam)
 if(!b.dataset.ui)return
 const [k,v]=b.dataset.ui.split('-'),n=Number(v),p=g?.ps[id],ready=g&&g.active===id&&g.phase==='roll'
 const t=Number($('target')?.value)
 $('dialog').close()
 switch(k){
  case 'role':return select(n)
  case 'help':return modal('未来人工岛','<p>按顺序行动。掷骰前可以用卡、交易股票或拍卖土地。落在空地上可购买，再次经过并停留可以加盖，连续的自有地块可合建住宅。其他人停留会付租金。现金不足时先变卖股票，最后未破产者获胜。</p><p>每步消耗 20 体力，低于 240 可休息。经过卡片点领卡，商店可用点券购卡，超过五种时替换最早一组。点击地图地块可查地价，拖动可平移。</p><p>联机每回合掷骰前 45 秒，竞拍 15 秒，其余选择 22 秒。超时自动行动。重新输入房间号可在原浏览器重连。</p><small>这是浏览器适配版。初始现金 5 万，抽卡、竞拍、股市、小游戏和部分卡片、精灵及新闻效果采用简化规则。</small>')
  case 'reset':return cache('clear').then(()=>location.reload())
  case 'create':return connect(true)
  case 'join':return connect(false)
  case 'local':{
   const seats=[{hero,name:$('name').value.trim()}]
   for(let j=1;j<=+$('count').value;j++)seats.push({hero:(j+hero)%12})
   id=0;g=newGame(seats);return render()
  }
  case 'invite':return navigator.clipboard.writeText(location.origin+'/?room='+room).then(()=>toast('邀请链接已复制'),()=>toast('房间号 '+room))
  case 'exit':if(g&&g.phase!=='end')return modal('离开对局？',ws?'同一浏览器可凭房间号重连。'+big('leave','离开'):'单机进度会结束。'+big('leave','离开'))
  case 'leave':if(ws&&!g)send({op:'leave'});return home()
  case 'ready':return send({op:k,value:!snap.seats[id].ready})
  case 'start':case 'again':return send({op:k})
  case 'card':case 'summon':{
   const c=k==='card'?n:petSkill[p.pet]
   if(!c)return toast('拾取精灵蛋或前往精灵屋领养')
   return menu(k==='card'?cards[c]:pets[p.pet]+' · '+p.petLevel+' 级 · '+petCost(p)+' 点券',(k==='card'?tips[c]:petInfo[p.pet])+(ready?'':'（自己的掷骰阶段可使用）'),choices(g,c),'use-'+(k==='card'?c:0),ready&&(k==='card'||!p.petUsed))
  }
  case 'use':return command(n?'card':'summon',t,n)
  case 'shop':return menu('卡片商店 · '+p.points+' 券','购买一张卡片，最多保留五种。',cards.map((s,i)=>[i,s+' · '+cardPrice(i)+' 券　'+tips[i]]).slice(1),'get')
  case 'get':return command('shop',t)
  case 'pet':return menu('精灵屋','使用 30 点券领养小神仙。',pets.map((s,i)=>[i,s]),'adopt')
  case 'adopt':return command('pet',t)
  case 'game':return menu(place(p.pos),'猜 1–6 点，猜中得头奖，相差一点得次奖。',[1,2,3,4,5,6].map(i=>[i,i+' 点']),'guess')
  case 'guess':return command('game',t)
  case 'stock':return modal(g.closed>g.day?'休市至第 '+g.closed+' 天':'股票交易','<small>每笔手续费 1%　现金 '+fmt(p.money)+' 元</small>'+g.market.map((s,i)=>row('<div>'+esc(s.name)+' · '+s.price+' 元<br><small>持有 '+p.shares[i]+' 股　余 '+s.available+'</small></div>',ready&&!(g.closed>g.day)?btn('trade-'+i,'交易'):'')).join(''))
  case 'trade':return modal(g.market[n].name,'<p>每股 '+g.market[n].price+' 元，持有 '+p.shares[n]+' 股</p><input type="number" min="1" max="10000" id="target" value="100">'+row(btn('in-'+n,'买入'),btn('out-'+n,'卖出')))
  case 'in':case 'out':if(t>0)return command('trade',n,0,k==='in'?t:-t);return toast('请输入正整数')
  case 'estate':return modal('我的地产',realty(g,id).filter(i=>g.land[i].cells[0]===i).map(i=>row('<div>'+place(i)+'<br><small>'+title(g.land[i])+' · 租金 '+fmt(rent(g,i))+'</small></div>',ready?btn('sell-'+i,'拍卖'):'')).join('')||'还没有购入土地')
  default:return command(k,n)
 }
})
