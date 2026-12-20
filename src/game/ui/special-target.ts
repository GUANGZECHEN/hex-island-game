import type { GameState } from '../rules/state.ts';

export type SpecialTarget={card:'swap-terrain'|'earthquake'|'upgrade'|'missile';playerId:string;turn:number;first?:string};
/** Pause does not invalidate a draft; legality and the identity of its owner do. */
export function specialTargetValid(state:GameState,viewer:string,draft:SpecialTarget):boolean {
 const player=state.players.find(p=>p.id===viewer);
 if(draft.playerId!==viewer||draft.turn!==state.turn||state.mode==='harbor-coop'||!state.rules?.richmanCards||state.players[state.currentSeat]?.id!==viewer||!['roll','action'].includes(state.phase)||state.playedDevelopment||state.sleepMarks?.[viewer]||!player?.cards.some(c=>c.type===draft.card&&c.boughtTurn<state.turn))return false;
 if(draft.first!==undefined&&(draft.card!=='swap-terrain'||!state.board.hexes.some(h=>h.hexId===draft.first&&!!h.resource)))return false;
 return draft.card!=='swap-terrain'||state.board.hexes.filter(h=>!!h.resource&&h.hexId!==draft.first).length>=(draft.first?1:2);
}
