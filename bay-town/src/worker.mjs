import {newGame, act, automatic, privateView} from './island.mjs'

export default {
  async fetch(req,env){
    const u=new URL(req.url)
    if(!u.pathname.startsWith('/room/'))return env.ASSETS.fetch(req)
    if(req.headers.get('Upgrade')?.toLowerCase()!=='websocket'||req.headers.get('Origin')!==u.origin)
      return new Response('仅限本站房间连接',{status:403})
    const code=u.pathname.split('/')[2]
    if(!/^[0-9]{6}$/.test(code))return new Response('房间号有误',{status:400})
    return env.ROOM.get(env.ROOM.idFromName('r6-'+code)).fetch(req)
  }
}
const send=(s,m)=>{try{s.send(JSON.stringify(m))}catch{}}
function requireThat(v,text='暂时不能这样操作'){if(!v)throw Error(text)}
const day=86400000
export class BayRoom{
  constructor(ctx){
    this.ctx=ctx
    this.db=ctx.storage
    ctx.blockConcurrencyWhile(async()=>{this.room=await this.db.get('room')})
  }
  fetch(){
    if(this.ctx.getWebSockets().length>=20)return new Response('房间繁忙',{status:429})
    const pair=new WebSocketPair()
    this.ctx.acceptWebSocket(pair[1])
    return new Response(null,{status:101,webSocket:pair[0]})
  }
  online(){
    return new Set(this.ctx.getWebSockets().filter(s=>s.readyState===1).map(s=>s.deserializeAttachment()?.key))
  }
  broadcast(){
    const r=this.room, online=this.online()
    if(!r)return
    const seats=r.seats.map(({name,hero,ready,key})=>({name,hero,ready,online:online.has(key)}))
    for(const s of this.ctx.getWebSockets()){
      const key=s.deserializeAttachment()?.key
      const id=r.seats.findIndex(p=>p.key===key)
      if(id<0)continue
      send(s,{id,seats,host:r.host,rev:r.rev,deadline:r.deadline,now:Date.now(),game:r.game?privateView(r.game,id):null})
    }
  }
  async save(r,change=false){
    r.rev++
    if(change||!r.game||r.game.phase==='end'){
      const phase=r.game?.phase
      const duration=!phase||phase==='end'?day:phase==='auction'?15000:phase==='roll'?45000:22000
      r.deadline=Date.now()+duration
    }
    this.room=r
    await Promise.all([this.db.put('room',r),this.db.setAlarm(r.deadline)])
    this.broadcast()
  }
  async webSocketMessage(ws,msg){
    await this.ctx.blockConcurrencyWhile(async()=>{
      try{
        requireThat(typeof msg==='string'&&msg.length<2048,'消息格式有误')
        const a=JSON.parse(msg)
        const key=ws.deserializeAttachment()?.key
        let r=structuredClone(this.room)
        if(!key){
          requireThat(a.op==='hello')
          if(a.create){
            requireThat(!r,'房间号已占用，请重新创建')
            r={seats:[],host:0,game:null,rev:0}
          }
          requireThat(r,'找不到此房间，请核对房间号')
          let seat=r.seats.find(p=>p.key===a.token)
          if(!seat){
            requireThat(!r.game,'对局已经开始，请使用原设备重连')
            requireThat(r.seats.length<5,'房间已满')
            requireThat(typeof a.name==='string'&&a.name.length<=10,'昵称最多 10 个字')
            seat={name:a.name.trim(),hero:Number.isInteger(a.hero)&&a.hero>=0&&a.hero<12?a.hero:0,key:crypto.randomUUID(),ready:false}
            r.seats.push(seat)
          }
          for(const s of this.ctx.getWebSockets()){
            if(s.deserializeAttachment()?.key===seat.key){s.serializeAttachment(null);s.close(4001,'已在另一页面接管')}
          }
          ws.serializeAttachment({key:seat.key})
          send(ws,{token:seat.key})
          const resume=!!r.paused
          delete r.paused
          await this.save(r,resume)
          return
        }
        requireThat(r)
        const id=r.seats.findIndex(p=>p.key===key)
        requireThat(id!==-1)
        const seat=r.seats[id]
        if(!r.game){
          if(a.op==='ready')seat.ready=!!a.value
          else if(a.op==='hero'){
            requireThat(Number.isInteger(a.hero)&&a.hero>=0&&a.hero<12,'请选择角色')
            seat.hero=a.hero;seat.ready=false
          }else if(a.op==='name'){
            requireThat(typeof a.name==='string'&&a.name.length<=10,'昵称最多 10 个字')
            seat.name=a.name.trim();seat.ready=false
          }else if(a.op==='leave'){
            r.seats.splice(id,1);ws.serializeAttachment(null);ws.close(1000,'离开房间')
            if(!r.seats.length){this.room=null;await this.db.deleteAll();return}
            r.host=0
          }else if(a.op==='start'){
            const present=this.online()
            requireThat(id===r.host&&r.seats.length>=2&&r.seats.every((s,i)=>present.has(s.key)&&(i===id||s.ready)),'需要至少两人且所有客人在线并已准备')
            r.game=newGame(r.seats)
          }else throw Error('请等待房主开始')
        }else if(a.op==='again'&&r.game.phase==='end'){
          const present=this.online()
          requireThat(id===r.host||!present.has(r.seats[r.host].key),'请等房主重新开局')
          r.seats=r.seats.filter(p=>present.has(p.key))
          r.host=0;r.game=null;r.seats.forEach(p=>p.ready=false)
        }else{
          requireThat(a.op==='act'&&a.rev===r.rev&&Date.now()<r.deadline,'操作已过期，请重试')
          const {phase,active,turn}=r.game
          act(r.game,id,a.action)
          if(phase===r.game.phase&&active===r.game.active&&turn===r.game.turn){await this.save(r);return}
        }
        await this.save(r,true)
      }catch(error){
        send(ws,{error:error.message||'操作无效',fatal:!ws.deserializeAttachment()?.key})
        if(!ws.deserializeAttachment()?.key)ws.close(4002,'无法加入')
        else this.broadcast()
      }
    })
  }
  async alarm(){
    await this.ctx.blockConcurrencyWhile(async()=>{
      const r=structuredClone(this.room)
      if(!r)return
      if(Date.now()<r.deadline){await this.db.setAlarm(r.deadline);return}
      if(!r.game||r.game.phase==='end'||r.paused){
        for(const s of this.ctx.getWebSockets())s.close(4002,'房间已过期')
        this.room=null;await this.db.deleteAll();return
      }
      // 所有玩家都离开后暂停回合，避免空房间一直触发定时器。
      const present=this.online()
      if(!r.seats.some(s=>present.has(s.key))){
        r.paused=true
        r.deadline=Date.now()+day
        await this.save(r)
        return
      }
      act(r.game,r.game.active,automatic(r.game))
      await this.save(r,true)
    })
  }
  async webSocketClose(ws,code){
    try{ws.close(code===1000?1000:4000,'已断开')}catch{}
    this.broadcast()
  }
  webSocketError(){this.broadcast()}
}
