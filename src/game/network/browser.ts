import { validateDevelopmentMetadata } from './recovery.ts';
import type { GameState } from '../rules/state.ts';
import { RoomClient, RoomError, type CheckpointMeta, type StoredCheckpoint } from '../../rooms';
import { HostSession } from './session';
import type { projectState, projectSpectatorState } from './authority';
import { EXPANDED_EXPANDED_VERSION, GENERATOR_VERSION, LAKEHEART_VERSION } from '../board/setup';
import { parseSessionRecovery } from './recovery';
import { isTwoPlayerQa } from './qa';
import type { GameMode } from '../rules/harbor';
import { boardPlayerRange, boardRequiresShips, isBoardLayout, type BoardLayout } from '../board/geometry';
import { validateOptionalRules, type OptionalRules } from '../rules/optional-rules.ts';
import type { TurnClockSnapshot } from '../rules/turn-clock.ts';
import { isRoomMusicMessage, RoomMusicGuest, type RoomMusicBus } from './room-music.ts';

type Snapshot = ReturnType<typeof projectState> | ReturnType<typeof projectSpectatorState>;
export interface RoomTableLobby {
 mode:GameMode; boardLayout:BoardLayout; mapSeed:number; rules:OptionalRules;
 started:boolean; recovering:boolean; spectators:number;
 seats:Array<{id:string;name:string;connected:boolean;ready:boolean}>;
}
type Callbacks = { snapshot:(value:Snapshot,playerId:string,metadata:{baseline:boolean})=>void; status:(message:string)=>void; clock?:(clock:TurnClockSnapshot|null)=>void; timedOut?:(playerId:string)=>void; discardPending?:()=>void; reset?:()=>void; enterRoom?:()=>void; lobby?:(view:RoomTableLobby)=>void; musicState?:(value:RoomMusicState)=>void;
 musicFrame?:(frame:RoomMusicFrame)=>void; musicSubscribers?:(hasSubscribers:boolean,bus:RoomMusicBus)=>void; musicReset?:()=>void;
};
export type RoomMusicState = {role:'host'|'guest'|null; offered:boolean};
export type RoomMusicFrame = {base64:string; seq:number; generation:number};
export interface BrowserGame {
 submit:(command:Record<string,unknown>,revision:number)=>void;
 canPause:()=>boolean;
 setPaused:(paused:boolean)=>void;
 setMusicSharing:(enabled:boolean)=>void;
 setMusicListening:(enabled:boolean)=>void;
 publishMusicFrame:(base64:string,bus?:RoomMusicBus)=>void;
 resetMusicPlayback:(bus?:RoomMusicBus)=>void;
}
type SavedRoom = {version:1;role:'host'|'guest';room:string;capability:string};

const token=()=>{const bytes=crypto.getRandomValues(new Uint8Array(32));return btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');};
const random=()=>crypto.getRandomValues(new Uint32Array(1))[0];
const el=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T;
const ROOM_STORAGE='hex-room-recovery-v1';
const NICKNAME_STORAGE='hex-nickname-v1';
const safeGet=(key:string)=>{try{return localStorage.getItem(key)??sessionStorage.getItem(key)}catch{return null}};
const safeSet=(key:string,value:string)=>{try{localStorage.setItem(key,value)}catch{}try{sessionStorage.setItem(key,value)}catch{}};
const seatKey=(room:string)=>`hex-seat:${room}`;
const gameKey=(room:string)=>`hex-game:${room}`;
const roleKey=(room:string)=>`hex-room-role:${room}`;
const clearSafe=(key:string)=>{try{localStorage.removeItem(key)}catch{}try{sessionStorage.removeItem(key)}catch{}};
const saveRoom=(value:SavedRoom)=>safeSet(ROOM_STORAGE,JSON.stringify(value));
const loadRoom=():SavedRoom|null=>{
 try{
  const current=JSON.parse(safeGet(ROOM_STORAGE)??'null') as Partial<SavedRoom>|null;
  if(current?.version===1&&(current.role==='host'||current.role==='guest')&&typeof current.room==='string'&&typeof current.capability==='string')return current as SavedRoom;
  const legacy=JSON.parse(sessionStorage.getItem('hex-room')??'null') as {room?:unknown;capability?:unknown}|null;
  if(legacy&&typeof legacy.room==='string'&&typeof legacy.capability==='string')return {version:1,role:'guest',room:legacy.room,capability:legacy.capability};
 }catch{}
 return null;
};

/** Bind a host-only authority to authenticated Cloudflare room relays. */
export function initializeNetwork(callbacks:Callbacks):BrowserGame {
 let role:'host'|'guest'|null=null,host:HostSession|null=null,client:RoomClient,playerId='',room='',gameId='',counter=0,hostReady=false,open=false,spectator=false;
 let baselinePending=false;
 let acceptedGameId='',acceptedRevision=-1,awaitingSnapshot=false,syncAttempts=0,syncTimer:number|null=null;
 let recoveryMode=false,recoveryItems:CheckpointMeta[]=[],pendingResumeId='',bootstrapCheckpointId='',lastLobbySeats:Array<{id?:unknown;name?:unknown;connected?:unknown;ready?:unknown}>=[],gameFinished=false;
 const pendingHostMessages:Array<{id:string;text:string}>=[];
 let musicRoom='', musicRoomRole:RoomMusicState['role']=null, musicGuestAdmitted=false;
 let musicState:RoomMusicState={role:null,offered:false};
 const send=(peer:string,data:string,bestEffort=false)=>{
  if(bestEffort)return client.trySendOptional(peer,data);
  client.send(peer,data);
 };
 const reportMusicState=(role:RoomMusicState['role'],offered:boolean)=>{
  if(musicState.role===role&&musicState.offered===offered)return;
  musicState={role,offered};callbacks.musicState?.(musicState);
 };
 const guestMusic=new RoomMusicGuest(text=>{
  if(!musicGuestAdmitted||!open)return false;
  try{send('host',text);return true;}catch{return false;}
 },{
  availability:offered=>{if(musicState.role==='guest')reportMusicState('guest',offered);},
  frame:(base64,seq,generation)=>callbacks.musicFrame?.({base64,seq,generation}),
  reset:()=>callbacks.musicReset?.(),
 });
 const resetGuestMusic=()=>{
  if(!musicGuestAdmitted)return;
  musicGuestAdmitted=false;guestMusic.reset();
 };
 const admitGuestMusic=()=>{
  if(musicGuestAdmitted)return;
  musicGuestAdmitted=true;reportMusicState('guest',false);
 };
 const enterMusicRoom=(nextRoom:string,nextRole:RoomMusicState['role'])=>{
  if(musicRoom!==nextRoom||musicRoomRole!==nextRole){
   host?.setMusicSharing(false);
   musicRoom=nextRoom;musicRoomRole=nextRole;
   reportMusicState(null,false);
   resetGuestMusic();guestMusic.setListening(true);
  }else if(nextRole==='guest')resetGuestMusic();
 };
 const rawEndpoints=((import.meta.env.VITE_SIGNALING_URLS as string|undefined)??(import.meta.env.VITE_SIGNALING_URL as string|undefined)??'')
  .split(',').map(value=>value.trim().replace(/\/$/,'')).filter(Boolean);
 const endpoints=rawEndpoints.filter(value=>{try{const u=new URL(value);return !u.username&&!u.password&&!u.search&&!u.hash&&(u.protocol==='https:'||(u.protocol==='http:'&&['localhost','127.0.0.1'].includes(u.hostname)));}catch{return false;}});
 const allowed=endpoints.length>0;
 const status=(s:string)=>{el('network-status').textContent=s;callbacks.status(s);};
 const cleanNickname=(value:string)=>value.replace(/\s+/g,' ').trim().slice(0,20);
 const nicknameInput=el<HTMLInputElement>('room-nickname');
 nicknameInput.value=cleanNickname(safeGet(NICKNAME_STORAGE)??'');
 const nickname=()=>cleanNickname(nicknameInput.value);
 const clearSyncTimer=()=>{if(syncTimer!==null){window.clearTimeout(syncTimer);syncTimer=null;}};
 const setSynchronizing=(value:boolean,message?:string)=>{
  awaitingSnapshot=value;
  if(value)baselinePending=true;
  document.body.classList.toggle('network-resyncing',value);
  el('game').setAttribute('aria-busy',String(value));
  if(message)status(message);
 };
 const saveSyncPoint=(snapshot:Snapshot)=>{if(room)safeSet(gameKey(room),JSON.stringify({gameId:snapshot.gameId,revision:snapshot.revision}));};
 const requestSync=()=>{
  if(role!=='guest'||!open||(!playerId&&!spectator))return;
  try{send('host',JSON.stringify({protocol:1,type:'sync'}));}catch{/* A waking relay may need the retry below. */}
  if(!awaitingSnapshot)return;
  clearSyncTimer();
  if(syncAttempts>=5){status('Connected, but game state could not resynchronize. Use Rejoin previous room to retry.');return;}
  syncAttempts++;
  syncTimer=window.setTimeout(()=>requestSync(),1200);
 };

 // A mobile browser can resume with an open socket and a stale private hand.
 // Request the seated player's absolute snapshot even when no reconnect event fires.
 const resyncVisibleGame=()=>{
  if(document.hidden||role!=='guest'||!open||acceptedRevision<0||awaitingSnapshot||(!playerId&&!spectator))return;
  syncAttempts=0;setSynchronizing(true);requestSync();
 };
 document.addEventListener('visibilitychange',resyncVisibleGame);
 window.addEventListener('pageshow',resyncVisibleGame);

 const renderRecovery=()=>{
  const panel=el('room-recovery-panel'),options=el('room-recovery-options'),message=el('room-recovery-status');
  if(role!=='host'||!recoveryMode||!recoveryItems.length){panel.hidden=true;options.replaceChildren();return;}
  panel.hidden=false;options.replaceChildren();
  const allConnected=host?.allSeatsConnected()??false;
  message.textContent=allConnected?'All original players are connected. Choose a saved state to continue.':'Saved game found. Reconnect all original players before resuming.';
  for(const item of recoveryItems){
   const button=document.createElement('button');button.type='button';button.className='recovery-option';
   const point=item.round===0?'setup':`round ${item.round}`;
   button.textContent=`${item.latest?'Resume latest':'Resume'} · ${point} · revision ${item.revision}`;
   button.disabled=!allConnected||!!pendingResumeId;
   button.onclick=()=>{try{pendingResumeId=item.id;renderRecovery();status('Loading saved game…');client.loadCheckpoint(item.id);}catch(error){pendingResumeId='';renderRecovery();status(error instanceof Error?error.message:'Could not load saved game.');}};
   options.append(button);
  }
 };

 let confirmedMap:{layout:BoardLayout;seed:number}|null=null;
 const showLobby=(data:unknown)=>{
  const lobby=data as {mode?:GameMode;rules?:unknown;seats?:unknown;qaTwoPlayers?:unknown;boardLayout?:unknown;mapSeed?:unknown;mapVersion?:unknown;started?:unknown;recovering?:unknown;spectators?:unknown};
  if(!lobby||!Array.isArray(lobby.seats)||typeof lobby.qaTwoPlayers!=='boolean'||!isBoardLayout(lobby.boardLayout))return;
  const seats=lobby.seats as Array<{id?:unknown;name?:unknown;connected?:unknown;ready?:unknown}>;
  lastLobbySeats=seats;
  el('qa-indicator').hidden=!lobby.qaTwoPlayers;
  const boardLayout=lobby.boardLayout,boardVersion=el<HTMLSelectElement>('room-board-version');boardVersion.value=boardLayout;
  const mapSeed=el<HTMLInputElement>('room-seed');
  if(Number.isSafeInteger(lobby.mapSeed)&&Number(lobby.mapSeed)>=0&&Number(lobby.mapSeed)<=0xffffffff)mapSeed.value=String(lobby.mapSeed);
  // Older Twin Capes hosts did not advertise a generator version.
  if(boardRequiresShips(boardLayout)||boardLayout==='expanded-expanded')mapSeed.dataset.generatorVersion=typeof lobby.mapVersion==='string'?lobby.mapVersion:boardLayout==='lakeheart'?LAKEHEART_VERSION:boardLayout==='expanded-expanded'?EXPANDED_EXPANDED_VERSION:GENERATOR_VERSION;
  else delete mapSeed.dataset.generatorVersion;
  confirmedMap={layout:boardLayout,seed:mapSeed.valueAsNumber};
  const canEditMap=role==='host'&&!lobby.started&&!lobby.recovering;
  const rules=validateOptionalRules(lobby.rules),canEditRules=canEditMap&&lobby.mode!=='harbor-coop';
  const catchUp=el<HTMLInputElement>('room-rule-catch-up'),ships=el<HTMLInputElement>('room-rule-ships'),richman=el<HTMLInputElement>('room-rule-richman');
  catchUp.checked=rules.catchUp;ships.checked=rules.ships;richman.checked=!!rules.richmanCards;
  richman.disabled=!canEditRules;catchUp.disabled=!canEditRules;ships.disabled=!canEditRules||boardRequiresShips(boardLayout);
  // Guests and spectators only need the compact checked/unchecked rule state.
  // `hidden` also removes the host-only explanation from the accessibility tree.
  document.querySelectorAll<HTMLElement>('[data-room-rule-host-detail]').forEach(detail=>{detail.hidden=role!=='host';});
  const modeInput=el<HTMLSelectElement>('room-game-mode');
  const setHostRules=()=>{
   if(role!=='host'||!host)return;
   try{host.setOptionalRules({catchUp:el<HTMLInputElement>('room-rule-catch-up').checked,ships:el<HTMLInputElement>('room-rule-ships').checked,richmanCards:richman.checked});}
   catch(e){status(e instanceof Error?e.message:'Could not set optional rules.');}
  };
  catchUp.onchange=setHostRules;ships.onchange=setHostRules;richman.onchange=setHostRules;modeInput.value=lobby.mode??'classic';modeInput.disabled=!canEditMap;
  boardVersion.disabled=!canEditMap||lobby.mode==='harbor-coop';mapSeed.disabled=!canEditMap;
  el('room-map-lobby').hidden=!room;
  el('room-optional-rules').classList.toggle('optional-rules-disabled',lobby.mode==='harbor-coop');
  const rolePicker=el('room-role-picker'),roleSelect=el<HTMLSelectElement>('room-role');
  rolePicker.hidden=role!=='guest'||!!lobby.started||!!lobby.recovering;
  roleSelect.value=spectator?'spectator':'player';
  document.dispatchEvent(new Event('hex-room-map-updated'));
  const running=!!lobby.started&&!lobby.recovering;
  el('room-restart').hidden=role!=='host'||!running;
  el('game-restart').hidden=role!=='host'||!running;
  el('game-change-map').hidden=role!=='host'||!running;
  if(running){el('room-ready').hidden=true;el('room-start').hidden=true;}
  else if(!lobby.recovering){
   const own=seats.find(seat=>seat.id===playerId);
   if(own&&typeof own.ready==='boolean'){hostReady=own.ready;el('room-ready').textContent=hostReady?'Mark not ready':'Mark ready';}
   el('room-ready').hidden=role==='guest'?spectator:false;
   el<HTMLButtonElement>('room-ready').disabled=role==='guest'&&(!own||own.connected!==true);
   el('room-start').hidden=role!=='host';
  }
  const spectatorCount=Number.isSafeInteger(lobby.spectators)?Number(lobby.spectators):0;
  el('lobby').textContent=[lobby.mode==='harbor-coop'?'Harbor Co-op · two-player team':'Classic',rules.catchUp?'Catch-up ON':'Catch-up OFF',rules.ships?'Harbor ships ON':'Harbor ships OFF',rules.richmanCards?'Richman cards ON':'Richman cards OFF',boardLayout==='lakeheart'?'Board: Lakeheart · island in a lake · unlimited ships':boardLayout==='twin-capes'?'Board: Twin Capes · unlimited ships':boardLayout==='expanded-expanded'?'Board: Expanded Expanded · 29 hexes':boardLayout==='expanded-5-6'?'Board: expanded':'Board: standard',seats.map(s=>`${typeof s.name==='string'?s.name:String(s.id)}: ${s.connected?'connected':'disconnected'}, ${s.ready?'ready':'not ready'}`).join(' | '),`Map seed: ${mapSeed.value}`,spectatorCount?`Spectators: ${spectatorCount}`:''].filter(Boolean).join(' | ');
  if(room)callbacks.lobby?.({mode:lobby.mode==='harbor-coop'?'harbor-coop':'classic',boardLayout,mapSeed:mapSeed.valueAsNumber,rules,started:!!lobby.started,recovering:!!lobby.recovering,spectators:spectatorCount,seats:seats.map(s=>({id:String(s.id??''),name:typeof s.name==='string'?s.name:String(s.id??''),connected:s.connected===true,ready:s.ready===true}))});
  if(role==='guest'&&lobby.recovering===true&&(playerId||spectator)){
   clearSyncTimer();syncAttempts=0;setSynchronizing(true,spectator?'Spectating paused saved game. Waiting for host to resume.':`Seat restored as ${playerId}. Waiting for host to resume saved game.`);
   el('room-ready').hidden=true;
  }
  if(role==='host'&&host){
   if(recoveryMode||lobby.recovering===true){el('room-ready').hidden=true;el('room-start').hidden=true;renderRecovery();return;}
   const {min,max}=boardPlayerRange(boardLayout);
   const validCount=lobby.mode==='harbor-coop'?seats.length===2:seats.length>=min&&seats.length<=max;
   const allReady=validCount&&seats.every(s=>s.connected===true&&s.ready===true);
   const start=el<HTMLButtonElement>('room-start');
   start.disabled=!allReady;
   if(allReady&&el('network-status').textContent?.includes('required'))status('All players are ready. You can start the game.');
  }
 };
 const publish=(event:unknown)=>{
  const x=event as {type:string;bus?:unknown;lobby?:unknown;data?:unknown;revision?:unknown;round?:unknown;replace?:unknown};
  if(x.type==='lobby')showLobby(x.lobby);
  if(x.type==='music-subscribers'&&typeof x.data==='boolean')callbacks.musicSubscribers?.(x.data,x.bus==='opposite'?'opposite':'table');
  if(x.type==='clock')callbacks.clock?.(x.data as TurnClockSnapshot|null);
  if(x.type==='clock-timeout'&&typeof (x.data as {playerId?:unknown}|null)?.playerId==='string')callbacks.timedOut?.((x.data as {playerId:string}).playerId);
  if(x.type==='abort'){callbacks.reset?.();acceptedGameId='';acceptedRevision=-1;gameId='';gameFinished=false;networkResetForResume();clearSafe(gameKey(room));status('Game ended. Choose the next map and mode in this room.');}
  if(x.type==='checkpoint-clear')client.clearCheckpoints();
  if(x.type==='snapshot'&&x.data){const snapshot=x.data as Snapshot;gameId=snapshot.gameId;gameFinished=snapshot.public.phase==='finished';callbacks.snapshot(snapshot,'Player 1',{baseline:false});}
  if(x.type==='discard-pending')callbacks.discardPending?.();
  if(x.type==='checkpoint'&&x.data&&Number.isSafeInteger(x.revision)&&Number.isSafeInteger(x.round)&&typeof x.replace==='boolean'){
   try{client.saveCheckpoint(JSON.stringify(x.data),Number(x.revision),Number(x.round),x.replace);}catch{status('Game continues, but the recovery checkpoint could not be saved.');}
  }
 };
 const flushPendingHostMessages=()=>{if(!host)return;for(const item of pendingHostMessages.splice(0))host.receive(item.id,item.text);};
 const disconnectHostPeers=(ids:readonly string[])=>{
  host?.disconnectMany(ids);
  for(let i=pendingHostMessages.length-1;i>=0;i--){
   if(ids.includes(pendingHostMessages[i].id))pendingHostMessages.splice(i,1);
  }
 };

 const handleCheckpoint=(item:StoredCheckpoint)=>{
  let recovery;
  try{recovery=parseSessionRecovery(JSON.parse(item.data));}catch{pendingResumeId='';status('Saved game data is invalid.');renderRecovery();return;}
  if(!host&&bootstrapCheckpointId===item.id){
   recoveryMode=true;
   host=HostSession.fromRecovery(send,publish,token,random,recovery);
   if(musicState.role==='host'&&musicState.offered)host.setMusicSharing(true);
   bootstrapCheckpointId='';
   flushPendingHostMessages();
   el('room-ready').hidden=true;el('room-start').hidden=true;
   status('Saved game found. Reconnect all original players, then choose a checkpoint.');
   renderRecovery();
   return;
  }
  if(host&&pendingResumeId===item.id){
   try{
    callbacks.reset?.();acceptedGameId='';acceptedRevision=-1;networkResetForResume();
    host.resume(recovery);recoveryMode=false;pendingResumeId='';el('room-recovery-panel').hidden=true;
    status('Saved game resumed.');
   }catch(error){pendingResumeId='';status(error instanceof Error?error.message:'Could not resume saved game.');renderRecovery();}
  }
 };
 const networkResetForResume=()=>{clearSyncTimer();syncAttempts=0;setSynchronizing(false);};

 client=new RoomClient(allowed?endpoints:['http://127.0.0.1:1'],{
  status,error:status,
  checkpoints:items=>{
   if(role!=='host')return;
   recoveryItems=[...items].sort((a,b)=>Number(b.latest)-Number(a.latest)||b.savedAt-a.savedAt);
   if(!recoveryItems.length){recoveryMode=false;status('No saved game was found for this room.');renderRecovery();return;}
   recoveryMode=true;renderRecovery();
   if(!host){bootstrapCheckpointId=recoveryItems.find(item=>item.latest)?.id??recoveryItems[0].id;client.loadCheckpoint(bootstrapCheckpointId);}
  },
  checkpoint:handleCheckpoint,
  peer:(id,_status,isOpen)=>{
   if(!isOpen)status(`Connecting peer: ${_status}`);
   if(role==='guest'&&id==='host'){
    if(isOpen&&!open){
     open=true;
     if(acceptedRevision>=0)setSynchronizing(true,'Room connection restored. Synchronizing game state…');
     const credential=safeGet(seatKey(room))??'';
     send('host',JSON.stringify({protocol:1,type:'hello',token:credential,name:nickname(),role:safeGet(roleKey(room))==='spectator'?'spectator':'player'}));
    }else if(!isOpen&&open){
     open=false;resetGuestMusic();clearSyncTimer();
     if(acceptedRevision>=0)setSynchronizing(true,'Host connection interrupted. Automatic reconnect is in progress.');
     else status('Host connection interrupted. Automatic reconnect is in progress.');
    }
   }
   if(role==='host'&&!isOpen)disconnectHostPeers([id]);
  },
  removeMany:ids=>{
   if(role==='host')disconnectHostPeers(ids);
   else if(ids.includes('host')){open=false;resetGuestMusic();clearSyncTimer();if(acceptedRevision>=0)setSynchronizing(true,'Host connection interrupted. Automatic reconnect is in progress.');else status('Host connection interrupted. Automatic reconnect is in progress.');}
  },
  remove:id=>{
   if(role==='host')disconnectHostPeers([id]);
   else if(id==='host'){open=false;resetGuestMusic();clearSyncTimer();if(acceptedRevision>=0)setSynchronizing(true,'Host connection interrupted. Automatic reconnect is in progress.');else status('Host connection interrupted. Automatic reconnect is in progress.');}
  },
  message:(id,text)=>{
   if(role==='host'){
    if(host)host.receive(id,text);
    else{
     try{if(!isRoomMusicMessage(JSON.parse(text)))pendingHostMessages.push({id,text});}catch{}
    }
    return;
   }
   if(role!=='guest'||id!=='host'||text.length>16384)return;
   let message:{protocol?:number;type?:string;data?:unknown};try{message=JSON.parse(text);}catch{return;}
   if(isRoomMusicMessage(message)){
    if(open&&musicGuestAdmitted)guestMusic.receive(message);
    return;
   }
   if(message?.protocol!==1)return;
   if(message.type==='seat'){
    const value=message.data as {id?:unknown;token?:unknown;gameId?:unknown};
    if(typeof value?.id==='string'&&typeof value.token==='string'&&/^[A-Za-z0-9_-]{43}$/.test(value.token)){
     if(typeof value.gameId==='string'&&acceptedGameId&&acceptedGameId!==value.gameId){callbacks.reset?.();acceptedGameId='';acceptedRevision=-1;}
     spectator=false;playerId=value.id;safeSet(seatKey(room),value.token);safeSet(roleKey(room),'player');
     admitGuestMusic();
     el<HTMLButtonElement>('room-ready').disabled=false;
     if(awaitingSnapshot)status(`Seat restored as ${playerId}. Synchronizing game state…`);
     else status(`Connected as ${playerId}.`);
     requestSync();
    }
   }
   else if(message.type==='spectator'){
    const info=message.data as {watching?:unknown;gameId?:unknown}|null;
    if(typeof info?.gameId==='string'&&acceptedGameId&&info.gameId!==acceptedGameId){callbacks.reset?.();acceptedGameId='';acceptedRevision=-1;}
    spectator=true;playerId='';hostReady=false;clearSafe(seatKey(room));safeSet(roleKey(room),'spectator');
    admitGuestMusic();
    el('room-ready').hidden=true;el('room-start').hidden=true;
    clearSyncTimer();syncAttempts=0;setSynchronizing(false);
    status(info?.watching?'Watching live game as spectator.':'In the lobby as spectator.');
   }
   else if(message.type==='abort'){
    callbacks.reset?.();acceptedGameId='';acceptedRevision=-1;gameId='';gameFinished=false;clearSyncTimer();syncAttempts=0;clearSafe(gameKey(room));setSynchronizing(false);status('Host ended the game. The room remains open for a new map.');
   }
   else if(message.type==='restart'){
    const info=message.data as {gameId?:unknown}|null;
    if(typeof info?.gameId==='string'){callbacks.reset?.();acceptedGameId=info.gameId;acceptedRevision=-1;gameId=info.gameId;clearSyncTimer();syncAttempts=0;setSynchronizing(true,'Host restarted the game. Synchronizing the new round…');}
   }
   else if(message.type==='resume'){
    const value=message.data as {gameId?:unknown;revision?:unknown};
    if(typeof value?.gameId==='string'&&Number.isSafeInteger(value.revision)){
     callbacks.reset?.();acceptedGameId=value.gameId;acceptedRevision=-1;gameId=value.gameId;setSynchronizing(true,'Saved game selected. Restoring game state…');
    }
   }
   else if(message.type==='lobby')showLobby(message.data);
   else if(message.type==='clock')callbacks.clock?.(message.data as TurnClockSnapshot|null);
   else if(message.type==='clock-timeout'&&typeof (message.data as {playerId?:unknown}|null)?.playerId==='string')callbacks.timedOut?.((message.data as {playerId:string}).playerId);
   else if(message.type==='discard-pending'&&playerId&&!spectator){callbacks.discardPending?.();status('Discard submitted. Waiting for the other players.');}
   else if(message.type==='snapshot'&&(playerId||spectator)){
    const snapshot=message.data as Snapshot;
    try{validateDevelopmentMetadata(snapshot.public as unknown as GameState);}catch{return;}
    if(snapshot?.protocol===1&&typeof snapshot.gameId==='string'&&Number.isSafeInteger(snapshot.revision)){
     if(acceptedGameId&&snapshot.gameId!==acceptedGameId){if(awaitingSnapshot)requestSync();return;}
     if(snapshot.revision<acceptedRevision){if(awaitingSnapshot)requestSync();return;}
     const baseline=baselinePending||acceptedRevision<0;baselinePending=false;
     acceptedGameId=snapshot.gameId;acceptedRevision=snapshot.revision;gameId=snapshot.gameId;gameFinished=snapshot.public.phase==='finished';saveSyncPoint(snapshot);
     clearSyncTimer();syncAttempts=0;setSynchronizing(false);callbacks.snapshot(snapshot,spectator?'':playerId,{baseline});status(spectator?'Watching live game as spectator.':`Connected as ${playerId}.`);
    }
   }
   else if(message.type==='error'||message.type==='rejection'){status(`Room action rejected: ${String((message.data as {code?:string})?.code??message.data)}`);el<HTMLSelectElement>('room-role').value=spectator?'spectator':'player';}
  }
 });

 if(isTwoPlayerQa(location.search)){
  const qaWindow=window as Window & {__hexQaDropRoomConnection?:()=>void;__hexQaReconnectCount?:()=>number};
  qaWindow.__hexQaDropRoomConnection=()=>client.qaDropConnection();
  qaWindow.__hexQaReconnectCount=()=>client.qaReconnects();
 }

 const clearRecoveryUi=()=>{recoveryMode=false;recoveryItems=[];pendingResumeId='';bootstrapCheckpointId='';el('room-recovery-panel').hidden=true;el('room-recovery-options').replaceChildren();};
 const boardVersionInput=el<HTMLSelectElement>('room-board-version');
 const mapSeedInput=el<HTMLInputElement>('room-seed');
 const modeInput=el<HTMLSelectElement>('room-game-mode');
 modeInput.addEventListener('change',()=>{if(role!=='host'||!host)return;try{host.setGameMode(modeInput.value as GameMode);}catch(e){modeInput.value=modeInput.value==='harbor-coop'?'classic':'harbor-coop';status(e instanceof Error?e.message:'Invalid game mode.');}});
 const updateHostMap=()=>{if(role!=='host'||!host)return;try{host.setMapSelection(boardVersionInput.value as BoardLayout,mapSeedInput.valueAsNumber);}catch(e){if(confirmedMap){boardVersionInput.value=confirmedMap.layout;mapSeedInput.value=String(confirmedMap.seed);document.dispatchEvent(new Event('hex-room-map-updated'));}status(e instanceof Error?e.message:'Invalid map selection.');}};
 boardVersionInput.addEventListener('change',updateHostMap);
 mapSeedInput.addEventListener('change',updateHostMap);
 el<HTMLSelectElement>('room-role').onchange=()=>{
  if(role!=='guest'||!open)return;
  send('host',JSON.stringify({protocol:1,type:'role',role:el<HTMLSelectElement>('room-role').value,name:nickname()}));
 };
 const restartInRoom=()=>{
  if(role!=='host'||!host||recoveryMode)return;
  if(!gameFinished&&!window.confirm('End this game for everyone and choose new settings? Players will stay in the room.'))return;
  try{host.abortToSetup();status('Game ended. Choose new settings; all players must ready up again.');}
  catch(e){status(e instanceof Error?e.message:'Could not return to game setup.');}
 };
 el('room-restart').onclick=restartInRoom;
 el('game-restart').onclick=restartInRoom;
 el('game-change-map').onclick=restartInRoom;
 el<HTMLButtonElement>('room-create').disabled=!allowed;
 el('room-create').onclick=async()=>{
  try{
   enterMusicRoom('',null);
   clearRecoveryUi();role='host';spectator=false;playerId='Player 1';
   host=new HostSession(send,publish,token,random,{qaTwoPlayers:isTwoPlayerQa(location.search),boardLayout:'standard',mapSeed:1});
   const invite=await client.create();const info=client.connectionInfo();if(!info||info.role!=='host')throw new Error('Host room capability was unavailable.');
   room=info.room;enterMusicRoom(room,'host');reportMusicState('host',false);
   saveRoom({version:1,role:'host',room:info.room,capability:info.token});callbacks.enterRoom?.();host.setHostName(nickname()||'Player 1');
   boardVersionInput.disabled=false;mapSeedInput.disabled=false;el('room-map-lobby').hidden=false;hostReady=false;el('room-ready').textContent='Mark ready';el<HTMLInputElement>('room-invite').value=invite;el('room-ready').hidden=false;el('room-start').hidden=false;el<HTMLButtonElement>('room-start').disabled=true;host.setHostReady(false);status('Room created. Share the invitation privately.');
  }catch(error){status(error instanceof RoomError ? error.message : error instanceof Error?error.message:'Signaling WebSocket connection or authentication failed.');}
 };
 el('room-save-nickname').onclick=()=>{try{
   const name=nickname();if(!name)throw new Error('Enter a nickname first.');
   nicknameInput.value=name;safeSet(NICKNAME_STORAGE,name);
   if(role==='host'&&host)host.setHostName(name);
   else if(role==='guest'&&playerId&&!spectator)send('host',JSON.stringify({protocol:1,type:'name',name}));
   status(role?'Nickname updated.':'Nickname saved.');
  }catch(error){status(error instanceof Error?error.message:'Could not update nickname.');}};
  el('room-ready').onclick=()=>{try{const nextReady=!hostReady;if(role==='host'&&host)host.setHostReady(nextReady);else if(role==='guest')send('host',JSON.stringify({protocol:1,type:'ready',ready:nextReady}));else throw new Error('No room.');hostReady=nextReady;el('room-ready').textContent=hostReady?'Mark not ready':'Mark ready';}catch{status('Could not update readiness.');}};
 el('room-start').onclick=()=>{
  try{
   const seed=el<HTMLInputElement>('room-seed');
   if(!seed.value||!seed.validity.valid)throw new Error('Enter a valid board seed.');
   if(role!=='host'||!host)throw new Error('Only the host can start the game.');
   host.setMapSelection(boardVersionInput.value as BoardLayout,seed.valueAsNumber);
   host.start(seed.valueAsNumber);gameFinished=false;
   el('room-ready').hidden=true;
   el('room-start').hidden=true;
   status('Game started on this board.');
  }catch(e){status(e instanceof Error?e.message:'Could not start.');}
 };

 async function join(roomId:string,capability:string,rejoining=false){
  enterMusicRoom(roomId,'guest');
  clearRecoveryUi();role='guest';spectator=false;boardVersionInput.disabled=true;mapSeedInput.disabled=true;el('room-map-lobby').hidden=true;room=roomId;open=false;hostReady=false;playerId='';clearSyncTimer();syncAttempts=0;callbacks.enterRoom?.();
  saveRoom({version:1,role:'guest',room:roomId,capability});
  if(!rejoining){acceptedGameId='';acceptedRevision=-1;gameId='';setSynchronizing(false);}
  else{
   try{
    const saved=JSON.parse(safeGet(gameKey(roomId))??'null') as {gameId?:unknown;revision?:unknown}|null;
    if(saved&&typeof saved.gameId==='string'&&Number.isSafeInteger(saved.revision)){acceptedGameId=saved.gameId;acceptedRevision=Number(saved.revision);}
   }catch{}
   if(acceptedRevision>=0)setSynchronizing(true,'Rejoining room. Synchronizing game state…');
  }
  const ready=el<HTMLButtonElement>('room-ready');ready.textContent='Mark ready';ready.hidden=false;ready.disabled=true;el('room-start').hidden=true;
  try{await client.join(roomId,capability);}
  catch(error){clearSyncTimer();ready.disabled=true;status(error instanceof RoomError?error.message:'Could not join the room.');}
 }

 async function restoreHost(roomId:string,capability:string){
  enterMusicRoom(roomId,'host');host?.setMusicSharing(false);
  role='host';spectator=false;boardVersionInput.disabled=true;room=roomId;playerId='Player 1';open=false;hostReady=false;host=null;pendingHostMessages.splice(0);recoveryMode=true;recoveryItems=[];pendingResumeId='';bootstrapCheckpointId='';callbacks.reset?.();callbacks.enterRoom?.();
  el('room-map-controls').hidden=false;el('room-ready').hidden=true;el('room-start').hidden=true;el('room-recovery-panel').hidden=false;el('room-recovery-status').textContent='Reconnecting hosted room and looking for saved games…';el('room-recovery-options').replaceChildren();
  try{await client.restoreHost(roomId,capability);reportMusicState('host',musicState.offered);saveRoom({version:1,role:'host',room:roomId,capability});status('Hosted room reconnected. Looking for saved games…');client.requestCheckpoints();}
  catch{status('Could not rejoin the hosted room.');}
 }

 el('qa-indicator').hidden=!isTwoPlayerQa(location.search);
 const params=new URLSearchParams(location.hash.slice(1)),fragment=params.get('join');if(fragment){document.documentElement.classList.add('invite-entry');history.replaceState(null,'',location.pathname+location.search);const parts=fragment.split('.');if(parts.length===2&&parts.every(x=>/^[A-Za-z0-9_-]{43}$/.test(x)))void join(parts[0],parts[1]);else status('Invalid invitation.');}
 el('room-reconnect').onclick=()=>{const saved=loadRoom();if(!saved){status('No room to rejoin.');return;}if(saved.role==='host')void restoreHost(saved.room,saved.capability);else void join(saved.room,saved.capability,true);};
 if(!allowed)status('Automatic rooms unavailable: signaling endpoint is not configured.');
 // The host's authority checks deadlines. Hidden tabs may throttle the callback,
 // but the next tick catches up without trusting a guest's device clock.
 window.setInterval(()=>{if(role==='host'&&host&&!recoveryMode)host.tick();},300);
 return {
  setMusicSharing(enabled){
   if(musicState.role!=='host')return;
   reportMusicState('host',enabled);host?.setMusicSharing(enabled);
  },
  setMusicListening(enabled){if(musicRoomRole==='guest')guestMusic.setListening(enabled);},
  publishMusicFrame(base64,bus){if(musicState.role==='host'&&musicState.offered)host?.publishMusicFrame(base64,bus);},
  resetMusicPlayback(bus){if(musicState.role==='host'&&musicState.offered)host?.resetMusicPlayback(bus);},
  canPause(){return role==='host'&&!!host;},setPaused(paused){if(role!=='host'||!host)throw new Error('Only the host can pause.');host.setPaused(paused);},submit(command,revision){if(spectator)throw new Error('Spectators cannot submit game actions.');if(awaitingSnapshot)throw new Error('Game state is synchronizing.');if(!gameId||!playerId)throw new Error('Game is not connected.');const commandId=`${Date.now().toString(36)}-${++counter}-${token().slice(0,12)}`;if(role==='host'){const result=host!.submit(command,commandId,revision);if(!result.ok)throw new Error(`Command rejected: ${result.code}`);}else if(role==='guest'){send('host',JSON.stringify({protocol:1,type:'command',command:JSON.stringify({protocol:1,gameId,revision,commandId,sender:playerId,command:{...command,playerId}})}));}else throw new Error('Not in a room.');}};
}
