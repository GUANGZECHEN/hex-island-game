import {developmentDeck} from '../src/game/rules/development-stock.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, type GameState } from '../src/game/rules/state.ts';
import { createIslandBoard } from '../src/game/board/geometry.ts';
import { HostAuthority } from '../src/game/network/authority.ts';
import { HostSession } from '../src/game/network/session.ts';

const ids=['a','b','c'];
const hand=(lumber=0)=>({lumber,brick:0,wool:0,grain:0,ore:0});
function fixture():GameState {
 const state=createGame(7,ids,undefined,{rules:{catchUp:false,ships:false,richmanCards:true}});
 state.richmanDeckVersion=3;state.deck=developmentDeck(true,3);for(const p of state.players)p.cards=[];
 state.currentSeat=0;state.phase='action';state.turn=3;return state;
}
function send(host:HostAuthority,playerId:string,revision:number,commandId:string,command:object){
 return host.receive(playerId,JSON.stringify({protocol:1,gameId:'richman',revision,commandId,sender:playerId,command:{...command,playerId}}));
}

test('lobby and public snapshots show total deck count without revealing composition or private cards',()=>{
 const messages=new Map<string,any[]>();let serial=0;
 const host=new HostSession((peer,text)=>messages.set(peer,[...(messages.get(peer)??[]),JSON.parse(text)]),()=>{},()=>String(++serial).padStart(43,'x'),()=>0);
 const receive=(peer:string,message:object)=>host.receive(peer,JSON.stringify({protocol:1,...message}));
 receive('guest',{type:'hello'});host.setOptionalRules({catchUp:false,ships:false,richmanCards:true});
 assert.equal(messages.get('guest')!.filter(m=>m.type==='lobby').at(-1).data.rules.richmanCards,true);
 receive('guest',{type:'ready',ready:true});host.setHostReady(true);host.start(7);
 const pub=messages.get('guest')!.filter(m=>m.type==='snapshot').at(-1).data.public;
 assert.equal(pub.richmanDeckVersion,4);assert.ok(pub.players.every((p:any)=>p.developmentCards===1));
 assert.deepEqual(messages.get('guest')!.filter(m=>m.type==='snapshot').at(-1).data.private.cards,[{type:'gem',boughtTurn:0}]);
 assert.equal(pub.deckCount,25);assert.equal(Object.hasOwn(pub,'developmentStock'),false);
 assert.equal(Object.hasOwn(pub,'deck'),false);assert.ok(pub.players.every((p:any)=>!Object.hasOwn(p,'cards')&&!Object.hasOwn(p,'hand')));
 const classic=createGame(7,ids);assert.equal(classic.deck.length,25);assert.equal(classic.deck.filter(card=>card==='knight').length,14);
 const authority=new HostAuthority('richman',fixture(),()=>0);assert.equal(authority.spectatorSnapshot().private,null);
 assert.equal(Object.hasOwn(authority.spectatorSnapshot().public,'developmentStock'),false);
});

test('host validates remote targeting and blocks special cards when mode is off',()=>{
 const state=fixture();state.players[0].cards=[{type:'swap-terrain',boughtTurn:1}];
 const hexes=state.board.hexes.filter(hex=>hex.resource).slice(0,2).map(hex=>hex.hexId);
 const host=new HostAuthority('richman',state,()=>0);
 assert.equal(send(host,'a',0,'bad',{type:'play-card',card:'swap-terrain',hexIds:'bad'}).ok,false);
 assert.equal(send(host,'a',0,'bad2',{type:'play-card',card:'swap-terrain',hexIds:[hexes[0],hexes[0]]}).ok,false);
 assert.equal(send(host,'b',0,'other',{type:'play-card',card:'swap-terrain',hexIds:hexes}).ok,false);
 assert.equal(send(host,'a',0,'good',{type:'play-card',card:'swap-terrain',hexIds:hexes}).ok,true);
 const result=host.spectatorSnapshot().public;
 assert.equal(result.board.hexes.find(h=>h.hexId===hexes[0])!.resource,state.board.hexes.find(h=>h.hexId===hexes[1])!.resource);
 const disabled=fixture();disabled.rules!.richmanCards=false;disabled.players[0].cards=[{type:'earthquake',boughtTurn:1}];
 const noCards=new HostAuthority('richman',disabled,()=>0);
 assert.equal(send(noCards,'a',0,'off',{type:'play-card',card:'earthquake',hexId:disabled.board.hexes[0].hexId}).ok,false);
});

test('sleeping seven discards normally, gives robber choice to caster, and steals for roller once',()=>{
 const state=fixture();state.currentSeat=1;state.turn=4;state.phase='roll';state.sleepMarks={b:'a'};state.players[1].hand=hand(8);state.players[2].hand=hand(3);
 const hex=createIslandBoard(state.board.layout,state.board.version).hexes.find(h=>h.id!==state.board.robberHexId)!;
 state.buildings[hex.vertexIds[0]]={playerId:'c',kind:'settlement'};
 let draw=0;const host=new HostAuthority('richman',state,()=>[0,5,0,0][draw++]??0);
 assert.equal(send(host,'b',0,'roll',{type:'roll'}).ok,true);assert.equal(host.spectatorSnapshot().public.phase,'discard');
 assert.equal(send(host,'b',1,'discard',{type:'discard',cards:hand(4)}).ok,true);
 assert.equal(host.spectatorSnapshot().public.phase,'robber');assert.equal(host.clockStatus()?.playerId,'a');
 assert.equal(send(host,'b',2,'bad-roller',{type:'move-robber',hexId:hex.id}).ok,false);
 assert.equal(send(host,'c',2,'bad-third',{type:'move-robber',hexId:hex.id}).ok,false);
 assert.equal(send(host,'a',2,'choose',{type:'move-robber',hexId:hex.id}).ok,true);
 const saved=host.checkpoint().state;assert.equal(saved.phase,'roll');assert.equal(saved.currentSeat,2);assert.equal(saved.turn,5);
 assert.equal(saved.players[1].hand.lumber,5);assert.equal(saved.players[2].hand.lumber,2);assert.equal(saved.sleepMarks?.b,undefined);
 assert.equal(send(host,'a',3,'choose',{type:'move-robber',hexId:hex.id}).ok,false);
 assert.equal(host.checkpoint().state.players[1].hand.lumber,5);
});

test('sleeping robber timeout and paused checkpoint recover caster clock',()=>{
 let now=0;const state=fixture();state.richmanDeckVersion=1;state.deck=state.deck.filter(c=>c!=='upgrade'&&c!=='missile'&&c!=='gem');state.currentSeat=1;state.phase='robber';state.sleepMarks={b:'a'};
 const host=new HostAuthority('richman',state,()=>0,0,()=>now);assert.equal(host.clockStatus()?.playerId,'a');
 now=12_345;assert.equal(host.setPaused(true),true);const saved=host.checkpoint();now=200_000;
 const restored=HostAuthority.fromRecovery(saved,()=>0,()=>now);assert.deepEqual(restored.clockStatus(),{playerId:'a',remainingMs:47_655,paused:true});
 assert.equal(restored.advanceTimeout().handled,false);assert.equal(restored.setPaused(false),true);
 now+=47_654;assert.equal(restored.advanceTimeout().handled,false);now++;
 const timeout=restored.advanceTimeout();assert.equal(timeout.handled,true);assert.equal(timeout.playerId,'a');
 assert.equal(restored.checkpoint().state.currentSeat,2);
});

test('controlled roll accepts only legal numeric totals and resolves exactly once on host roll',()=>{
 const state=fixture();state.phase='roll';state.players[0].cards=[{type:'controlled-roll',boughtTurn:1}];
 const host=new HostAuthority('richman',state,()=>0);
 for(const [i,total] of ['9',7,6,13,null].entries())assert.equal(send(host,'a',0,`invalid-${i}`,{type:'play-card',card:'controlled-roll',total}).ok,false);
 assert.equal(send(host,'a',0,'stage',{type:'play-card',card:'controlled-roll',total:9}).ok,true);
 assert.equal(host.spectatorSnapshot().public.pendingControlledRoll,9);
 assert.equal(send(host,'a',1,'roll',{type:'roll',total:12}).ok,false);
 assert.equal(send(host,'a',1,'roll-good',{type:'roll'}).ok,true);
 const after=host.checkpoint().state;assert.equal(after.dice![0]+after.dice![1],9);assert.equal(after.pendingControlledRoll,undefined);
 assert.equal(send(host,'a',2,'roll-again',{type:'roll'}).ok,false);
});

test('guest and spectator receive setup clock pulses and paused recovery resumes the same duration',()=>{
 let serial=0;const messages=new Map<string,any[]>();
 const sendText=(peer:string,text:string)=>messages.set(peer,[...(messages.get(peer)??[]),JSON.parse(text)]);
 const host=new HostSession(sendText,()=>{},()=>String(++serial).padStart(43,'x'),()=>0);
 const receive=(peer:string,message:object)=>host.receive(peer,JSON.stringify({protocol:1,...message}));
 receive('guest',{type:'hello'});receive('guest',{type:'ready',ready:true});host.setHostReady(true);host.start(7);
 receive('watcher',{type:'hello',role:'spectator'});
 const latest=(peer:string,type:string)=>messages.get(peer)!.filter(m=>m.type===type).at(-1).data;
 assert.ok(latest('guest','clock').remainingMs>89_000);assert.ok(latest('watcher','clock').remainingMs>89_000);
 assert.equal(host.setPaused(true),true);assert.equal(latest('watcher','clock').paused,true);
 const checkpoint=host.recovery();const remaining=Object.values(checkpoint.authority.clock!.remaining)[0];
 const restored=HostSession.fromRecovery(sendText,()=>{},()=>String(++serial).padStart(43,'x'),()=>0,checkpoint);
 assert.equal(Object.values(restored.recovery().authority.clock!.remaining)[0],remaining);assert.equal(restored.recovery().authority.clock!.paused,true);
});

test('malformed vertex targets are rejected atomically by authority',()=>{
 for(const card of ['upgrade','missile'] as const){const state=fixture();const vertex=createIslandBoard(state.board.layout,state.board.version).vertices[0].id;state.buildings[vertex]={playerId:'a',kind:card==='upgrade'?'settlement':'city'};state.players[0].cards=[{type:card,boughtTurn:1}];state.players[0].hand.grain=1;state.players[0].hand.ore=1;const host=new HostAuthority('richman',state,()=>0,0,()=>0);const before=host.checkpoint();assert.equal(send(host,'a',0,'malformed',{type:'play-card',card,vertexId:[vertex]}).ok,false);assert.deepEqual(host.checkpoint(),before);}
});

test('development event is public and recovery rejects invalid metadata',()=>{
 const state=fixture();const vertex=createIslandBoard(state.board.layout,state.board.version).vertices[0].id;state.buildings[vertex]={playerId:'b',kind:'city'};state.players[0].cards=[{type:'missile',boughtTurn:1}];const host=new HostAuthority('richman',state,()=>0,0,()=>0);
 assert.equal(send(host,'a',0,'missile',{type:'play-card',card:'missile',vertexId:vertex}).ok,true);const checkpoint=host.checkpoint(),pub=host.spectatorSnapshot().public;assert.equal(pub.richmanDeckVersion,3);assert.equal(pub.lastDevelopmentEffect?.vertexId,vertex);assert.equal(pub.lastDevelopmentEffect?.targetPlayerId,'b');assert.deepEqual(Object.keys(pub.lastDevelopmentEffect!).sort(),['card','playerId','sequence','targetPlayerId','turn','vertexId']);assert.doesNotThrow(()=>HostAuthority.fromRecovery(checkpoint,()=>0,()=>0));
 const bad=structuredClone(checkpoint);(bad.state.lastDevelopmentEffect as any).vertexId=[vertex];assert.throws(()=>HostAuthority.fromRecovery(bad,()=>0,()=>0));const badVersion=structuredClone(checkpoint);(badVersion.state as any).richmanDeckVersion=5;assert.throws(()=>HostAuthority.fromRecovery(badVersion,()=>0,()=>0));
});

test('recovery validates deck versions, private faces, played faces and target ownership',()=>{
 const fresh=fixture();const recovery=new HostAuthority('richman',fresh,()=>0,0,()=>0).checkpoint();const valid=(x:typeof recovery)=>HostAuthority.fromRecovery(x,()=>0,()=>0);assert.doesNotThrow(()=>valid(recovery));
 for(const mutate of [(s:GameState)=>{s.deck.push('hibernate')},(s:GameState)=>{s.players[0].cards.push({type:'hibernate',boughtTurn:0})},(s:GameState)=>{s.playedCards.push('hibernate')},(s:GameState)=>{s.sleepMarks={b:'a'}},(s:GameState)=>{s.rules!.richmanCards=false},(s:GameState)=>{delete s.richmanDeckVersion;s.deck.push('missile')}]){const bad=structuredClone(recovery);mutate(bad.state);assert.throws(()=>valid(bad));}
 const legacy=structuredClone(recovery);delete legacy.state.richmanDeckVersion;legacy.state.deck=legacy.state.deck.filter(c=>c!=='upgrade'&&c!=='missile'&&c!=='gem');legacy.state.deck.push('hibernate');legacy.state.sleepMarks={b:'a'};assert.doesNotThrow(()=>valid(legacy));
 const vertex=createIslandBoard(fresh.board.layout,fresh.board.version).vertices[0].id;const bad=structuredClone(recovery);bad.state.buildings[vertex]={playerId:'b',kind:'city'};bad.state.playedCards=['upgrade'];bad.state.lastDevelopmentEffect={sequence:1,turn:bad.state.turn,playerId:'a',card:'upgrade',vertexId:vertex,targetPlayerId:'b'};assert.throws(()=>valid(bad));
});
