import test from 'node:test';
import assert from 'node:assert/strict';
import { HostSession } from '../src/game/network/session.ts';
import { parseSessionRecovery } from '../src/game/network/recovery.ts';
import { EXPANDED_EXPANDED_VERSION, GENERATOR_VERSION } from '../src/game/board/setup.ts';
import { createLocalRoomSettings } from '../src/game/ui/local-room.ts';

for(const ships of [false,true])for(const count of [2,3,4,5,6])test(`29-hex host/guest recovery: ${count} seats, ships ${ships}`,()=>{
 const messages=new Map<string,any[]>(),published:any[]=[];let serial=0;
 const send=(peer:string,text:string)=>messages.set(peer,[...(messages.get(peer)??[]),JSON.parse(text)]);
 const token=()=>String(++serial).padStart(43,'x');
 const host=new HostSession(send,event=>published.push(event),token,()=>0);
 const deliver=(peer:string,message:object)=>host.receive(peer,JSON.stringify({protocol:1,...message}));
 host.setMapSelection('expanded-expanded',24680);host.setOptionalRules({catchUp:true,ships});
 for(let i=2;i<=count;i++){deliver('p'+i,{type:'hello'});deliver('p'+i,{type:'ready',ready:true});}
 const last=(peer:string,type:string)=>messages.get(peer)!.filter(item=>item.type===type).at(-1).data;
 assert.equal(last('p2','lobby').boardLayout,'expanded-expanded');assert.equal(last('p2','lobby').mapVersion,EXPANDED_EXPANDED_VERSION);
 assert.equal(last('p2','lobby').rules.ships,ships);host.setHostReady(true);host.start(24680);
 const first=last('p2','snapshot');assert.equal(first.public.board.version,EXPANDED_EXPANDED_VERSION);assert.equal(first.public.board.hexes.length,29);assert.equal(first.public.board.ports.length,14);
 const seat=last('p2','seat');host.disconnect('p2');deliver('rejoin',{type:'hello',token:seat.token});
 assert.deepEqual(last('rejoin','snapshot').public.board,first.public.board);
 const saved=JSON.parse(JSON.stringify(host.recovery()));const parsed=parseSessionRecovery(saved);assert.equal(parsed.boardLayout,'expanded-expanded');assert.equal(parsed.authority.state.rules.ships,ships);
 const restored=HostSession.fromRecovery(send,event=>published.push(event),token,()=>0,parsed);assert.deepEqual(restored.recovery().authority.state.board,first.public.board);
 const badVersion=structuredClone(saved);badVersion.authority.state.board.version=GENERATOR_VERSION;assert.throws(()=>parseSessionRecovery(badVersion),/version|Expanded Expanded/i);
 const badPort=structuredClone(saved);badPort.authority.state.board.ports[0].type='invalid';assert.throws(()=>parseSessionRecovery(badPort),/Expanded Expanded map/);
 const badHex=structuredClone(saved);badHex.authority.state.board.hexes[0].token=42;assert.throws(()=>parseSessionRecovery(badHex),/Expanded Expanded map/);
 host.restart();assert.deepEqual(last('rejoin','snapshot').public.board,first.public.board);
});

test('29-hex local and online maps preserve manual ship selection across forced maps',()=>{
 for(const ships of [false,true]){
  const local=createLocalRoomSettings(21,2,1,'classic',{catchUp:false,ships},'expanded-expanded');assert.equal(local.rules.ships,ships);
  const published:any[]=[],host=new HostSession(()=>{},event=>published.push(event),()=> 'x'.repeat(43),()=>0);
  host.setOptionalRules({catchUp:false,ships});host.setMapSelection('lakeheart',21);host.setMapSelection('expanded-expanded',21);
  assert.equal(published.filter(x=>x.type==='lobby').at(-1).lobby.rules.ships,ships);
 }
 assert.throws(()=>createLocalRoomSettings(21,2,0,'harbor-coop',undefined,'expanded-expanded'),/Classic/);
});
