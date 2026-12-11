import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../src/game/rules/state.ts';
import { HostAuthority, projectSpectatorState, projectState } from '../src/game/network/authority.ts';
import { parseSessionRecovery } from '../src/game/network/recovery.ts';
import { generateBoardSetup, GENERATOR_VERSION } from '../src/game/board/setup.ts';
import { createIslandBoard } from '../src/game/board/geometry.ts';

test('projections hide other hands, shuffled deck and random state',()=>{
 const state=createGame(9,['a','b','c'],()=>123456);state.players[0].hand.brick=7;state.players[0].cards=[{type:'monopoly',boughtTurn:1}];
 const other=projectState(state,'b',0,'game1');const text=JSON.stringify(other);assert.deepEqual(other.private.cards,[]);assert.ok(!text.includes('randomState'));assert.ok(!('deck' in other.public));assert.equal(other.public.players[0].resources,7);
 assert.equal(projectState(state,'a',0,'game1').private.cards[0].type,'monopoly');
 assert.notDeepEqual(createGame(9,['a','b','c'],()=>123456).deck,createGame(9,['a','b','c'],()=>123457).deck);
});
test('host rejects stale, duplicate, spoofed, malformed and oversized commands',()=>{
 const state=createGame(7,['a','b','c']);const active=state.players[state.currentSeat].id;const host=new HostAuthority('game1',state,()=>42);
 const vertex=createIslandBoard().vertices[0].id;
 const message={protocol:1,gameId:'game1',revision:0,commandId:'one',sender:active,command:{type:'place-settlement',playerId:active,vertexId:vertex}};
 const send=(body:unknown,peer=active)=>host.receive(peer,JSON.stringify(body));
 assert.equal(send({...message,sender:'not-player'}).code,'unauthorized');assert.equal(send({...message,revision:1}).code,'stale');
 assert.equal(send({...message,command:{type:'toString',playerId:active}}).code,'malformed');
 assert.equal(host.receive(active,'x'.repeat(20000)).code,'malformed');
 assert.equal(send(message).ok,true);assert.equal(send(message).code,'duplicate');
 assert.equal(send({...message,commandId:'two'}).code,'stale');
 const snapshot=host.snapshot(active);assert.equal(snapshot.revision,1);assert.equal(snapshot.public.phase,'setup-road');
});
test('victory is projected and commands after finish are rejected',()=>{
 const state=createGame(1,['a','b','c']);state.phase='action';state.currentSeat=0;state.players[0].cards=Array.from({length:10},()=>({type:'victory-point' as const,boughtTurn:1}));const host=new HostAuthority('endgame',state,()=>0);
 const msg={protocol:1,gameId:'endgame',revision:0,commandId:'win',sender:'a',command:{type:'claim-victory',playerId:'a'}};
 assert.equal(host.receive('a',JSON.stringify(msg)).ok,true);assert.equal(host.snapshot('b').public.winner,'a');assert.equal(host.snapshot('b').public.phase,'finished');
 assert.equal(host.receive('a',JSON.stringify({...msg,revision:1,commandId:'late'})).code,'illegal');
});
test('an authoritative roll and end-turn advance public revision and player',()=>{
 const state=createGame(5,['a','b','c']);state.phase='roll';state.currentSeat=0;state.turn=1;const host=new HostAuthority('turn',state,()=>0);
 const message=(revision:number,id:string,type:string)=>JSON.stringify({protocol:1,gameId:'turn',revision,commandId:id,sender:'a',command:{type,playerId:'a'}});
 assert.equal(host.receive('a',message(0,'roll','roll')).ok,true);assert.deepEqual(host.snapshot('b').public.dice,[1,1]);
 assert.equal(host.receive('a',message(1,'end','end-turn')).ok,true);assert.equal(host.snapshot('c').public.currentSeat,1);assert.equal(host.snapshot('c').revision,2);
});


test('authority checkpoint round-trips full private state and revision',()=>{
 const state=createGame(17,['a','b','c']);state.phase='action';state.currentSeat=0;state.turn=5;state.players[0].hand.brick=3;state.players[1].cards=[{type:'knight',boughtTurn:2}];
 const now=()=>1000,host=new HostAuthority('recover1',state,()=>7,12,now);
 const saved=host.checkpoint();
 const restored=HostAuthority.fromRecovery(saved,()=>9,now);
 assert.equal(restored.currentRevision(),12);
 assert.deepEqual(restored.checkpoint(),saved);
 assert.equal(restored.snapshot('a').private.hand.brick,3);
 assert.equal(restored.snapshot('b').private.cards[0].type,'knight');
 assert.equal(restored.snapshot('c').revision,12);
});


test('spectator projection is public-only and hides private trade details',()=>{
 const state=createGame(23,['a','b']);
 state.players[0].hand.brick=2;state.players[0].cards=[{type:'monopoly',boughtTurn:1}];
 state.offer={id:'offer1',proposer:'a',targets:['b'],give:{lumber:0,brick:1,wool:0,grain:0,ore:0},receive:{lumber:1,brick:0,wool:0,grain:0,ore:0}};
 const view=projectSpectatorState(state,4,'spectate1');
 assert.equal(view.private,null);
 assert.equal(view.public.offer,null);
 assert.equal(view.public.players[0].resources,2);
 const text=JSON.stringify(view);
 assert.ok(view.public.players.every(player=>!('cards' in player)));
 assert.ok(!text.includes('randomState'));
 assert.ok(!text.includes('"brick":2'));
});

test('standard authority supports two-player games',()=>{
 const state=createGame(29,['a','b']);
 assert.equal(state.players.length,2);
 const host=new HostAuthority('twoplayer',state,()=>0);
 assert.equal(host.snapshot('a').public.players.length,2);
});

test('players may submit roll-seven discards concurrently from the same authoritative snapshot',()=>{
 const state=createGame(29,['a','b','c']);state.phase='roll';state.currentSeat=0;state.turn=3;
 state.players[1].hand.lumber=8;state.players[2].hand.brick=9;state.bank.lumber-=8;state.bank.brick-=9;
 const entropy=[2,3];const host=new HostAuthority('discard-race',state,()=>entropy.shift()??0);
 const send=(sender:string,revision:number,commandId:string,command:Record<string,unknown>)=>host.receive(sender,JSON.stringify({protocol:1,gameId:'discard-race',revision,commandId,sender,command}));
 assert.equal(send('a',0,'roll7',{type:'roll',playerId:'a'}).ok,true);
 const afterRoll=host.snapshot('a');assert.equal(afterRoll.revision,1);assert.equal(afterRoll.public.phase,'discard');assert.equal(afterRoll.public.discards.b,4);assert.equal(afterRoll.public.discards.c,4);
 const bCards={lumber:4,brick:0,wool:0,grain:0,ore:0},cCards={lumber:0,brick:4,wool:0,grain:0,ore:0};
 const beforeB=host.snapshot('b'),beforeC=host.snapshot('c');
 const first=send('b',1,'discard-b',{type:'discard',playerId:'b',cards:bCards});
 assert.equal(first.ok,true);assert.equal(first.pending,true);assert.equal(first.revision,1);
 assert.equal(host.hasPendingDiscard('b'),true);
 assert.deepEqual(host.snapshot('b'),beforeB);assert.deepEqual(host.snapshot('c'),beforeC);
 assert.equal(send('b',1,'repeat',{type:'discard',playerId:'b',cards:bCards}).code,'already-submitted');
 const saved=host.checkpoint();assert.equal(saved.pendingDiscards?.b.lumber,4);
 const restored=HostAuthority.fromRecovery(saved,()=>0);
 assert.equal(restored.hasPendingDiscard('b'),true);assert.deepEqual(restored.snapshot('c'),beforeC);
 const cResult=send('c',1,'discard-c',{type:'discard',playerId:'c',cards:cCards});
 assert.equal(cResult.ok,true);assert.equal(cResult.revision,2);
 const done=host.snapshot('a');assert.equal(done.public.phase,'robber');assert.deepEqual(done.public.discards,{});
 assert.equal(done.public.players[1].resources,4);assert.equal(done.public.players[2].resources,5);
 assert.deepEqual(done.private.hand,afterRoll.private.hand);
 const restoredResult=restored.receive('c',JSON.stringify({protocol:1,gameId:'discard-race',revision:1,commandId:'c-from-restore',sender:'c',command:{type:'discard',playerId:'c',cards:cCards}}));
 assert.equal(restoredResult.ok,true);assert.equal(restored.snapshot('a').public.phase,'robber');
});

test('safe undo reverts a single deterministic action while preserving revision monotonicity',()=>{
 const state=createGame(33,['a','b','c']);state.currentSeat=0;
 const host=new HostAuthority('undo-game',state,()=>1);
 const send=(sender:string,revision:number,commandId:string,command:Record<string,unknown>)=>
  host.receive(sender,JSON.stringify({protocol:1,gameId:'undo-game',revision,commandId,sender,command}));
 const vertex=createIslandBoard().vertices[0].id;
 const before=host.snapshot('a');
 assert.equal(send('a',0,'place',{type:'place-settlement',playerId:'a',vertexId:vertex}).ok,true);
 assert.equal(host.snapshot('a').public.undoPlayerId,'a');
 assert.equal(send('b',1,'steal-undo',{type:'undo',playerId:'b'}).code,'illegal');
 assert.equal(send('a',0,'old-undo',{type:'undo',playerId:'a'}).code,'stale');
 assert.equal(send('a',1,'undo',{type:'undo',playerId:'a'}).ok,true);
 const restored=host.snapshot('a');
 assert.equal(restored.revision,2);assert.deepEqual(restored.public.buildings,before.public.buildings);
 assert.deepEqual(restored.private.hand,before.private.hand);assert.equal(restored.public.undoPlayerId,null);
 assert.equal(send('a',2,'undo-again',{type:'undo',playerId:'a'}).code,'illegal');
});
test('random dice and other irreversible operations clear safe undo eligibility',()=>{
 const state=createGame(33,['a','b']);state.phase='roll';state.currentSeat=0;
 const host=new HostAuthority('no-undo',state,()=>0);
 const send=(revision:number,commandId:string,command:Record<string,unknown>)=>
  host.receive('a',JSON.stringify({protocol:1,gameId:'no-undo',revision,commandId,sender:'a',command}));
 assert.equal(send(0,'roll',{type:'roll',playerId:'a'}).ok,true);
 assert.equal(host.snapshot('a').public.undoPlayerId,null);
 assert.equal(send(1,'undo-roll',{type:'undo',playerId:'a'}).code,'illegal');
});

test('invalid staged discard is rejected without blocking the other submitter',()=>{
 const state=createGame(33,['a','b','c']);state.phase='discard';state.currentSeat=0;
 state.players[1].hand.lumber=8;state.players[2].hand.brick=8;state.discards={b:4,c:4};
 const host=new HostAuthority('stage-check',state,()=>0,7);
 const send=(sender:string,id:string,cards:Record<string,number>,revision=7)=>host.receive(sender,JSON.stringify({protocol:1,gameId:'stage-check',revision,commandId:id,sender,command:{type:'discard',playerId:sender,cards}}));
 assert.equal(send('b','bad',{lumber:3,brick:0,wool:0,grain:0,ore:0}).code,'illegal');
 assert.equal(host.currentRevision(),7);assert.equal(host.hasPendingDiscard('b'),false);
 const b={lumber:4,brick:0,wool:0,grain:0,ore:0},c={lumber:0,brick:4,wool:0,grain:0,ore:0};
 assert.equal(send('c','first-c',c).pending,true);
 assert.equal(send('b','old-rev',b,6).code,'stale');
 assert.equal(send('b','last-b',b).ok,true);
 assert.equal(host.currentRevision(),8);assert.equal(host.snapshot('a').public.phase,'robber');
 assert.deepEqual(host.checkpoint().pendingDiscards,{});
});

test('broadcast trade reaches every target privately and the first valid acceptance wins atomically',()=>{
 const state=createGame(41,['a','b','c']);
 state.phase='action';state.currentSeat=0;state.turn=4;
 state.players[0].hand.lumber=2;
 state.players[1].hand.brick=2;
 state.players[2].hand.brick=2;
 const host=new HostAuthority('broadcast-trade',state,()=>0);
 const send=(sender:string,revision:number,id:string,command:Record<string,unknown>)=>
  host.receive(sender,JSON.stringify({protocol:1,gameId:'broadcast-trade',revision,commandId:id,sender,command}));
 assert.equal(send('a',0,'offer-all',{type:'offer',playerId:'a',id:'offer-all',targets:['b','c'],give:{lumber:1,brick:0,wool:0,grain:0,ore:0},receive:{lumber:0,brick:1,wool:0,grain:0,ore:0}}).ok,true);
 const offerB=host.snapshot('b').public.offer,offerC=host.snapshot('c').public.offer;
 assert.deepEqual(offerB?.targets,['b','c']);
 assert.deepEqual(offerC?.targets,['b','c']);
 assert.equal(host.snapshot('a').public.offer?.id,'offer-all');
 assert.equal(host.spectatorSnapshot().public.offer,null);
 const first=send('b',1,'accept-first',{type:'accept-offer',playerId:'b',id:'offer-all'});
 assert.deepEqual(first,{ok:true,revision:2});
 const proposer=host.snapshot('a'),winner=host.snapshot('b'),other=host.snapshot('c');
 assert.equal(proposer.private.hand.lumber,1);
 assert.equal(proposer.private.hand.brick,1);
 assert.equal(winner.private.hand.lumber,1);
 assert.equal(winner.private.hand.brick,1);
 assert.equal(other.private.hand.brick,2,'the other recipient cannot receive the same trade');
 assert.equal(other.private.hand.lumber,0);
 assert.equal(proposer.public.offer,null);
 assert.equal(other.public.offer,null,'the accepted offer disappears for every other recipient');
 assert.equal(other.public.tradeSummary?.accepter,'b');
 assert.equal(send('c',1,'simultaneous-stale',{type:'accept-offer',playerId:'c',id:'offer-all'}).code,'stale');
 assert.equal(send('c',2,'late-accept',{type:'accept-offer',playerId:'c',id:'offer-all'}).code,'illegal');
 assert.equal(host.snapshot('c').private.hand.brick,2,'a later accept cannot duplicate resource transfers');
});

test('legacy guest pirate relocation uses the validated harbor command, projects no hands and survives recovery',()=>{
 const game=createGame(17,['a','b'],()=>1,{boardLayout:'twin-capes'});game.board=generateBoardSetup(17,'twin-capes',GENERATOR_VERSION);game.phase='pirate';game.currentSeat=1;game.turn=4;
 game.players[0].hand.ore=2;game.players[1].hand.brick=1;game.resumePhase='action';
 const auth=new HostAuthority('twin',game,()=>1),before=auth.snapshot('b'),initial=game.board.piratePortEdgeId!;
 const port=game.board.ports.find(port=>port.edgeId!==initial)!;
 const request=(id:string,command:object)=>JSON.stringify({protocol:1,gameId:'twin',revision:0,commandId:id,sender:'b',command:{type:'move-pirate',playerId:'b',...command}});
 assert.equal(auth.receive('a',request('spoof',{edgeId:port.edgeId})).ok,false);
 assert.equal(auth.receive('b',request('invalid',{edgeId:'unrelated'})).ok,false);
 assert.equal(auth.receive('b',request('extra',{edgeId:port.edgeId,victimId:'a'})).ok,false);
 assert.equal(auth.receive('b',request('valid',{edgeId:port.edgeId})).ok,true);
 const next=auth.snapshot('b'),spectator=auth.spectatorSnapshot();assert.equal(next.public.board.piratePortEdgeId,port.edgeId);
 assert.equal(spectator.private,null);assert.equal(spectator.public.phase,'action');assert.deepEqual(spectator.public.victims,[]);
 assert.deepEqual(next.private,before.private);assert.deepEqual(next.public.players,before.public.players);
 const seats=[{id:'a',token:''},{id:'b',token:'b'.repeat(43)}];
 const checkpoint={version:1,qaTwoPlayers:false,boardLayout:'twin-capes',authority:auth.checkpoint(),seats};
 assert.deepEqual(parseSessionRecovery(checkpoint).authority.state.board,next.public.board);
 for(const change of [
  (copy:typeof checkpoint)=>{copy.boardLayout='standard';},
  (copy:typeof checkpoint)=>{copy.authority.state.board.piratePortEdgeId='missing';},
  (copy:typeof checkpoint)=>{copy.authority.state.board.robberHexId=game.board.hexes[0].hexId;},
  (copy:typeof checkpoint)=>{copy.authority.state.board.hexes=copy.authority.state.board.hexes.slice(1);},
  (copy:typeof checkpoint)=>{copy.authority.state.rules={catchUp:false,ships:false};},
 ]){
  const invalid=structuredClone(checkpoint);change(invalid);assert.throws(()=>parseSessionRecovery(invalid));
 }
});

test('current Twin Capes restores a moved land robber and validates the pending mandatory theft',()=>{
 const game=createGame(107,['owner','mover','other'],()=>1,{boardLayout:'twin-capes'});
 game.phase='robber';game.currentSeat=1;game.turn=4;game.resumePhase='roll';
 const target=game.board.hexes.find(hex=>hex.resource!==null)!;
 const topology=createIslandBoard(game.board.layout,game.board.version);
 const vertex=topology.hexes.find(hex=>hex.id===target.hexId)!.vertexIds[0];
 game.buildings[vertex]={playerId:'owner',kind:'settlement'};game.players[0].hand.ore=1;
 const send=(host:HostAuthority,id:string,command:object)=>host.receive('mover',JSON.stringify({
  protocol:1,gameId:'lake-robber',revision:host.currentRevision(),commandId:id,sender:'mover',command:{playerId:'mover',...command}
 }));
 const host=new HostAuthority('lake-robber',game,()=>0);
 assert.equal(send(host,'move',{type:'move-robber',hexId:target.hexId}).ok,true);
 const saved=host.checkpoint();assert.equal(saved.state.board.robberHexId,target.hexId);
 assert.equal(saved.state.phase,'steal');assert.deepEqual(saved.state.victims,['owner']);
 for(const victims of [[],['other'],['mover'],['owner','owner']]){
  const invalid=structuredClone(saved);invalid.state.victims=victims;
  assert.throws(()=>HostAuthority.fromRecovery(invalid,()=>0),/robber victims/);
 }
 const wrong=structuredClone(saved);wrong.state.board.robberHexId='not-land';
 assert.throws(()=>HostAuthority.fromRecovery(wrong,()=>0),/robber position/);
 const restored=HostAuthority.fromRecovery(saved,()=>0);
 assert.equal(send(restored,'bad',{type:'steal',victimId:'other'}).ok,false);
 assert.equal(send(restored,'take',{type:'steal',victimId:'owner'}).ok,true);
 assert.equal(restored.snapshot('mover').private.hand.ore,1);assert.equal(restored.snapshot('owner').private.hand.ore,0);
 assert.equal(restored.spectatorSnapshot().public.phase,'roll');assert.equal(restored.spectatorSnapshot().private,null);
});


test('recovery preserves signed bank accounting and private hands through JSON',()=>{
 const state=createGame(19,['a','b']);state.phase='action';state.currentSeat=0;state.turn=2;state.bank.ore=-3;state.bank.brick=0;state.players[0].hand.ore=5;
 const saved=JSON.parse(JSON.stringify(new HostAuthority('negative-ledger',state,()=>0).checkpoint()));
 const restored=HostAuthority.fromRecovery(saved,()=>0);assert.deepEqual(restored.checkpoint().state.bank,state.bank);
 assert.equal(restored.snapshot('a').private.hand.ore,5);assert.equal((restored.snapshot('b').public.players[0] as any).hand,undefined);
 for(const invalid of [Infinity,NaN,1.5,Number.MAX_SAFE_INTEGER+1]){const bad=structuredClone(saved);bad.state.bank.ore=invalid;assert.throws(()=>HostAuthority.fromRecovery(bad,()=>0),/accounting/);}
 const missing=structuredClone(saved);delete missing.state.bank.ore;assert.throws(()=>HostAuthority.fromRecovery(missing,()=>0),/accounting/);
 const bad=structuredClone(saved);bad.state.players[0].hand.ore=-1;assert.throws(()=>HostAuthority.fromRecovery(bad,()=>0),/accounting/);
});
