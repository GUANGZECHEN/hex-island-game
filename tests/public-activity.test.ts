import test from 'node:test';
import assert from 'node:assert/strict';
import { derivePublicActivity, playedDevelopment, turnAnnouncement, type PublicActivityState } from '../src/game/ui/activity.ts';
import { projectSpectatorState, projectState } from '../src/game/network/authority.ts';
import { applyEconomyCommand } from '../src/game/rules/economy.ts';
import { createGame } from '../src/game/rules/state.ts';

const base=():PublicActivityState=>({
  players:[{id:'Player 1',resources:4,developmentCards:0},{id:'Player 2',resources:5,developmentCards:0},{id:'Player 3',resources:3,developmentCards:0}],
  currentSeat:0,turn:3,phase:'roll',dice:null,victims:[],
  board:{robberHexId:'h0'},roads:{},buildings:{},playedCards:[],bank:{lumber:19,brick:19,wool:19,grain:19,ore:19},deckCount:25

});

test('public activity announces dice, robber and theft without revealing resource identity',()=>{
  const a=base();
  const rolled={...a,phase:'robber',dice:[1,2] as [number,number]};
  assert.equal(derivePublicActivity(a,rolled),'Player 1 rolled dice: 1 + 2 = 3.');

  const moved={...rolled,phase:'steal',victims:['Player 2'],board:{robberHexId:'h1'}};
  assert.equal(derivePublicActivity(rolled,moved),'Player 1 moved the robber.');

  const stolen={...moved,phase:'action',victims:[],players:[{id:'Player 1',resources:5,developmentCards:0},{id:'Player 2',resources:4,developmentCards:0},{id:'Player 3',resources:3,developmentCards:0}]};
  assert.equal(derivePublicActivity(moved,stolen),'Player 1 stole 1 card from Player 2.');
  assert.ok(!derivePublicActivity(moved,stolen)!.match(/lumber|brick|wool|grain|ore/));
});

test('public activity announces builds and normal turn end',()=>{
  const a={...base(),phase:'action'};
  const road={...a,roads:{e1:'Player 1'}};
  assert.equal(derivePublicActivity(a,road),'Player 1 built a road.');

  const settlement={...road,buildings:{v1:{playerId:'Player 1',kind:'settlement' as const}}};
  assert.equal(derivePublicActivity(road,settlement),'Player 1 built a settlement.');

  const city={...settlement,buildings:{v1:{playerId:'Player 1',kind:'city' as const}}};
  assert.equal(derivePublicActivity(settlement,city),'Player 1 upgraded a settlement to a city.');

  const next={...a,currentSeat:1,turn:4,phase:'roll'};
  assert.equal(derivePublicActivity(a,next),'Player 1 ended the turn.');
  assert.equal(turnAnnouncement(next),'It’s Player 2’s turn.');
});


test('public activity uses nicknames while rule ownership stays on stable player IDs',()=>{
  const a={...base(),players:[
    {id:'Player 1',name:'Alice',resources:4,developmentCards:0},
    {id:'Player 2',name:'Bob',resources:5,developmentCards:0},
    {id:'Player 3',name:'Carol',resources:3,developmentCards:0},
  ]};
  const rolled={...a,phase:'robber',dice:[3,4] as [number,number]};
  assert.equal(derivePublicActivity(a,rolled),'Alice rolled dice: 3 + 4 = 7.');
  const moved={...rolled,phase:'steal',victims:['Player 2'],board:{robberHexId:'h1'}};
  const stolen={...moved,phase:'action',victims:[],players:[
    {id:'Player 1',name:'Alice',resources:5,developmentCards:0},
    {id:'Player 2',name:'Bob',resources:4,developmentCards:0},
    {id:'Player 3',name:'Carol',resources:3,developmentCards:0},
  ]};
  assert.equal(derivePublicActivity(moved,stolen),'Alice stole 1 card from Bob.');
  assert.equal(turnAnnouncement({...a,currentSeat:1}),'It’s Bob’s turn.');
  assert.equal(derivePublicActivity(a,{...a,roads:{e1:'Player 1'}}),'Alice built a road.');
});

test('public activity announces the actual Hibernate target once for players and spectators',()=>{
 const previous={...base(),players:[
  {id:'Player 1',name:'Alice',resources:4,developmentCards:0},
  {id:'Player 2',name:'Bob',resources:5,developmentCards:0},
  {id:'Player 3',name:'Carol',resources:3,developmentCards:0},
 ],sleepMarks:{'Player 3':'Player 2'}};
 const next={...previous,playedCards:['hibernate'],sleepMarks:{'Player 3':'Player 2','Player 2':'Player 1'}};
 const notice='Alice 使用了冬眠卡：Bob 将在下一回合冬眠。';
 assert.equal(derivePublicActivity(previous,next),notice);
 assert.equal(playedDevelopment(notice),'hibernate');
 assert.equal(playedDevelopment('played Knight 使用了冬眠卡：Bob 将在下一回合冬眠。'),'hibernate');
 assert.equal(derivePublicActivity(next,next),null);
 assert.equal(derivePublicActivity(null,next),null);
 assert.equal(derivePublicActivity(next,{...next,sleepMarks:{'Player 3':'Player 2'}}),null);
});

test('all public player and spectator projections announce the same Hibernate target',()=>{
 const before=createGame(24680,['caster','target','third'],undefined,{rules:{catchUp:false,ships:false,richmanCards:true}});
 before.richmanDeckVersion=1;before.phase='action';before.turn=10;before.currentSeat=0;before.players[0].cards=[{type:'hibernate',boughtTurn:0}];
 const after=applyEconomyCommand(before,{type:'play-card',playerId:'caster',card:'hibernate',targetPlayerId:'target'});
 const views=[
  projectState(before,'caster',0,'hibernate').public,projectState(after,'caster',1,'hibernate').public,
  projectState(before,'target',0,'hibernate').public,projectState(after,'target',1,'hibernate').public,
  projectState(before,'third',0,'hibernate').public,projectState(after,'third',1,'hibernate').public,
  projectSpectatorState(before,0,'hibernate').public,projectSpectatorState(after,1,'hibernate').public,
 ];
 const notices=[0,2,4,6].map(index=>derivePublicActivity(views[index] as unknown as PublicActivityState,views[index+1] as unknown as PublicActivityState));
 assert.deepEqual(notices,Array(4).fill('caster 使用了冬眠卡：target 将在下一回合冬眠。'));
});

test('Hibernate falls back to generic card activity when its target cannot be inferred',()=>{
 const previous={...base(),phase:'action'};
 const next={...previous,playedCards:['hibernate']};
 assert.equal(derivePublicActivity(previous,next),'Player 1 played hibernate.');
});

test('Invention falls back to its public card label without an effect payload',()=>{
 const previous={...base(),phase:'action'};
 const next={...previous,playedCards:['invention']};
 assert.equal(derivePublicActivity(previous,next),'Player 1 played Invention.');
});


test('public activity announces development-card purchases without exposing the card type',()=>{
  const a={...base(),phase:'action',players:[
    {id:'Player 1',resources:6,developmentCards:1},
    {id:'Player 2',resources:5,developmentCards:0},
    {id:'Player 3',resources:3,developmentCards:0},
  ],deckCount:20};
  const next={...a,players:[
    {id:'Player 1',resources:3,developmentCards:2},
    {id:'Player 2',resources:5,developmentCards:0},
    {id:'Player 3',resources:3,developmentCards:0},
  ],bank:{...a.bank,wool:20,grain:20,ore:20},deckCount:19};
  assert.equal(derivePublicActivity(a,next),'Player 1 bought a development card.');
  assert.ok(!derivePublicActivity(a,next)!.match(/knight|monopoly|victory|road building|invention/i));
});

test('public activity reports only bank or port trade ratio',()=>{
  const a={...base(),phase:'action',players:[
    {id:'Player 1',resources:8,developmentCards:0},
    {id:'Player 2',resources:5,developmentCards:0},
    {id:'Player 3',resources:3,developmentCards:0},
  ]};
  const four={...a,players:[{id:'Player 1',resources:5,developmentCards:0},...a.players.slice(1)],bank:{...a.bank,lumber:23,ore:18}};
  assert.equal(derivePublicActivity(a,four),'Player 1 traded 4:1 with the bank.');

  const threeStart={...a,players:[{id:'Player 1',resources:7,developmentCards:0},...a.players.slice(1)]};
  const three={...threeStart,players:[{id:'Player 1',resources:5,developmentCards:0},...a.players.slice(1)],bank:{...a.bank,brick:22,grain:18}};
  assert.equal(derivePublicActivity(threeStart,three),'Player 1 traded 3:1 at a generic port.');

  const twoStart={...a,players:[{id:'Player 1',resources:6,developmentCards:0},...a.players.slice(1)]};
  const two={...twoStart,players:[{id:'Player 1',resources:5,developmentCards:0},...a.players.slice(1)],bank:{...a.bank,wool:21,grain:18}};
  assert.equal(derivePublicActivity(twoStart,two),'Player 1 traded 2:1 at a resource port.');

  for(const message of [derivePublicActivity(a,four),derivePublicActivity(threeStart,three),derivePublicActivity(twoStart,two)]){
    assert.ok(message);
    assert.ok(!message!.match(/lumber|brick|wool|grain|ore/));
  }
});

test('trade notices preserve 2:1, 3:1 and 4:1 ratios with negative ledger balances',()=>{
 for(const rate of [2,3,4]){
  const before={...base(),phase:'action',players:[{id:'Player 1',resources:8,developmentCards:0},...base().players.slice(1)],bank:{lumber:-8,brick:-4,wool:-3,grain:-5,ore:-10}};
  const after={...before,players:[{id:'Player 1',resources:9-rate,developmentCards:0},...before.players.slice(1)],bank:{...before.bank,lumber:before.bank.lumber+rate,ore:before.bank.ore-1}};
  const expected=rate===2?'at a resource port':rate===3?'at a generic port':'with the bank';
  assert.equal(derivePublicActivity(before,after),`Player 1 traded ${rate}:1 ${expected}.`);
 }
});

test('public pirate activity reports trade closure only when the pirate moves',()=>{
 const previous={...base(),phase:'pirate',board:{robberHexId:'h0',piratePortEdgeId:'west'}};
 const next={...previous,phase:'action',board:{...previous.board,piratePortEdgeId:'east'}};
 assert.equal(derivePublicActivity(previous,next),'Player 1 moved the pirate. Trading at the occupied port is blocked.');
 assert.equal(derivePublicActivity(next,next),null);
});

test('typed card activity takes priority over building changes and names its resource',()=>{
 const before=createGame(42,['actor','other'],undefined,{rules:{catchUp:false,ships:false,richmanCards:true}});
 before.phase='action';before.turn=5;before.currentSeat=0;before.players[0].cards=[{type:'monopoly',boughtTurn:0}];
 const after=applyEconomyCommand(before,{type:'play-card',playerId:'actor',card:'monopoly',resource:'ore'});
 const previous=projectSpectatorState(before,0,'cards').public as unknown as PublicActivityState;
 const next=projectSpectatorState(after,1,'cards').public as unknown as PublicActivityState;
 assert.equal(derivePublicActivity(previous,next),'actor played Monopoly with ore.');
 assert.equal(derivePublicActivity(next,next),null);
});

test('targeted card notices identify their card without matching words in player names',()=>{
 for(const card of ['upgrade','missile'] as const){
  assert.equal(playedDevelopment(`Alice played ${card==='upgrade'?'Upgrade':'Missile'} targeting Alice.`),card);
  assert.equal(playedDevelopment(`Alice played ${card==='upgrade'?'Upgrade':'Missile'} targeting played Knight.`),card);
 }
});
