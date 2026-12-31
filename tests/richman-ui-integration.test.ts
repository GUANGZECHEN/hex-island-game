import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../src/game/rules/state.ts';
import { developmentDeck } from '../src/game/rules/development-stock.ts';
import { applyEconomyCommand } from '../src/game/rules/economy.ts';
import { createActionAvailabilityReader } from '../src/game/ui/action-availability.ts';
import { validateSavedBoard, validateRichmanState } from '../src/game/network/recovery.ts';
import { staticBoardKey } from '../src/game/board/three/model.ts';
import { isNewRoll } from '../src/game/board/three/roll-presentation.ts';

test('sleeping seven exposes robber targets only to the caster',()=>{
 const s=createGame(2,['a','b'],undefined,{rules:{catchUp:false,ships:false,richmanCards:true}});
 s.phase='robber';s.currentSeat=1;s.sleepMarks={b:'a'};
 assert.ok(createActionAvailabilityReader(s,'a')().robber.enabled);
 assert.equal(createActionAvailabilityReader(s,'b')().robber.enabled,false);
});
test('swapped terrain survives saved board validation without replacing board geometry',()=>{
 const s=createGame(12,['a','b'],undefined,{boardLayout:'expanded-expanded',rules:{catchUp:false,ships:false,richmanCards:true}});
 s.phase='action';s.turn=2;s.currentSeat=0;s.players[0].cards=[{type:'swap-terrain',boughtTurn:1}];
 const a=s.board.hexes.find(h=>h.resource)!;const b=s.board.hexes.find(h=>h.resource&&h.resource!==a.resource)!;
 const next=applyEconomyCommand(s,{type:'play-card',playerId:'a',card:'swap-terrain',hexIds:[a.hexId,b.hexId]});
 assert.equal(validateSavedBoard(next),'expanded-expanded');assert.equal(staticBoardKey(next.board),staticBoardKey(s.board));
 next.board.hexes[0].token=2;assert.throws(()=>validateSavedBoard(next));
});
test('sleeping roll animates once after turn advance, including the next roll',()=>{
 const before={turn:4,dice:null,lastRollPayout:{turn:3}};
 const after={turn:5,dice:[2,3] as [number,number],lastRollPayout:{turn:4}};
 assert.equal(isNewRoll(before,after),true);assert.equal(isNewRoll(after,after),false);
 assert.equal(isNewRoll(after,{turn:5,dice:[2,3],lastRollPayout:{turn:5}}),true);
});

test('saved pending Richman effects reject corrupted actors and totals',()=>{
 const s=createGame(2,['a','b'],undefined,{rules:{catchUp:false,ships:false,richmanCards:true}});
 s.richmanDeckVersion=1;s.deck=developmentDeck(true,1);for(const p of s.players)p.cards=[];
 s.currentSeat=0;s.phase='roll';s.playedDevelopment=true;s.pendingControlledRoll=9;s.sleepMarks={b:'a'};
 assert.doesNotThrow(()=>validateRichmanState(s));
 for(const invalid of [7,6,13]){s.pendingControlledRoll=invalid;assert.throws(()=>validateRichmanState(s));}
 s.pendingControlledRoll=9;s.phase='action';assert.throws(()=>validateRichmanState(s));s.phase='roll';
 s.sleepMarks={a:'a'};assert.throws(()=>validateRichmanState(s));s.sleepMarks={b:'unknown'};assert.throws(()=>validateRichmanState(s));
 s.sleepMarks={};s.rules!.richmanCards=false;assert.throws(()=>validateRichmanState(s));
});
