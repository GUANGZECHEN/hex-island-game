import { createIslandBoard } from '../board/geometry.ts';
import { districtTargets, type SwapMode } from '../rules/gem.ts';
import type { GameState } from '../rules/state.ts';
import type { EconomyCommand } from '../rules/economy.ts';

export type SpecialTarget={card:'knight'|'swap-terrain'|'earthquake'|'upgrade'|'missile';playerId:string;turn:number;first?:string;fused?:true;swapMode?:SwapMode};
/** Pause does not invalidate a draft; legality and the identity of its owner do. */
export function specialTargetValid(state:GameState,viewer:string,draft:SpecialTarget):boolean {
 const player=state.players.find(p=>p.id===viewer);
 if(draft.playerId!==viewer||draft.turn!==state.turn||state.mode==='harbor-coop'||!state.rules?.richmanCards||state.players[state.currentSeat]?.id!==viewer||!['roll','action'].includes(state.phase)||state.playedDevelopment||state.sleepMarks?.[viewer]||!player?.cards.some(c=>c.type===draft.card&&c.boughtTurn<state.turn))return false;
 if(draft.fused&&((state.richmanDeckVersion??1)<3||!player.cards.some(c=>c.type==='gem'&&c.boughtTurn<state.turn)))return false;
 if(draft.first!==undefined&&(draft.card!=='swap-terrain'||!state.board.hexes.some(h=>h.hexId===draft.first&&!!h.resource)))return false;
 return draft.card!=='swap-terrain'||state.board.hexes.filter(h=>!!h.resource&&h.hexId!==draft.first).length>=(draft.first?1:2);
}

export function specialIds(s:GameState,d:SpecialTarget):string[]{
 switch(d.card){
  case 'earthquake':return d.fused?createIslandBoard(s.board.layout,s.board.version).vertices.map(v=>v.id):s.board.hexes.map(h=>h.hexId);
  case 'knight':return s.board.hexes.filter(h=>h.resource&&h.hexId!==s.board.robberHexId).map(h=>h.hexId);
  case 'swap-terrain':return s.board.hexes.filter(h=>h.resource&&h.hexId!==d.first).map(h=>h.hexId);
  case 'upgrade':return d.fused?districtTargets(s,d.playerId).map(h=>h.hexId):Object.keys(s.buildings).filter(v=>s.buildings[v].kind==='settlement'&&s.buildings[v].playerId===d.playerId);
  case 'missile':return Object.keys(s.buildings).filter(v=>s.buildings[v].kind==='city'||(d.fused&&s.buildings[v].kind==='settlement'));
 }
}
export function specialCommand(d:SpecialTarget,id:string):EconomyCommand{
 const {playerId,card}=d;
 const base={type:'play-card' as const,playerId,card,...(d.fused?{fused:true as const}:{})};
 if(card==='swap-terrain')return {...base,hexIds:[d.first!,id],...(d.swapMode?{swapMode:d.swapMode}:{})};
 if(card==='missile'||(card==='upgrade'&&!d.fused)||(card==='earthquake'&&d.fused))return {...base,vertexId:id};
 return {...base,hexId:id};
}
export function targetHint(d:SpecialTarget){
 switch(d.card){
  case 'knight':return '选择产资源地块，移动盗贼并垄断该资源，随后可偷一张。';
  case 'upgrade':return d.fused?'选择地块，升级所有己方村庄，每栋消耗一麦一矿。':'Choose your settlement to upgrade.';
  case 'missile':return d.fused?'核弹会彻底摧毁选中的村庄或城市。':'Choose any city for Missile.';
  case 'earthquake':return d.fused?'选择一个顶点，摧毁相邻地块的全部道路。':'Choose a land hex for Earthquake.';
  case 'swap-terrain':return d.first?'Choose the second productive terrain hex.':'Choose the first productive terrain hex.';
 }
}
