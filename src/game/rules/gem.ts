import { createIslandBoard } from '../board/geometry.ts';
import type { Development, GameState } from './state.ts';

export const FUSIONS = {
 knight:'征服骑士', 'road-building':'高速公路', invention:'大发明',
 'swap-terrain':'时空换地', earthquake:'大地震', upgrade:'全面升级', missile:'核弹',
} as const;
export type Fusion = keyof typeof FUSIONS;
export function canFuse(card:Development):card is Fusion { return Object.hasOwn(FUSIONS,card); }
export type SwapMode = 'terrain'|'numbers'|'both';

export function quakeHexes(state:GameState,vertexId?:string) {
 return createIslandBoard(state.board.layout,state.board.version).hexes.filter(h=>vertexId&&h.vertexIds.includes(vertexId));
}

/** A district must be upgraded in full, including its entire city-piece cost. */
export function districtTargets(state:GameState,id:string) {
 const player=state.players.find(p=>p.id===id)!;
 const budget=Math.min(player.cities,player.hand.grain,player.hand.ore);
 return createIslandBoard(state.board.layout,state.board.version).hexes.map(h=>({
  hexId:h.id,vertexIds:h.vertexIds.filter(v=>state.buildings[v]?.playerId===id&&state.buildings[v].kind==='settlement'),
 })).filter(h=>h.vertexIds.length>0&&h.vertexIds.length<=budget);
}
