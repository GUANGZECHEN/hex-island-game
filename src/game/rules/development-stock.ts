import type { Development } from './state.ts';

export const DEVELOPMENT_TYPES: readonly Development[] = ['knight', 'road-building', 'invention', 'monopoly', 'victory-point', 'equalize-rich', 'equalize-poor', 'swap-terrain', 'earthquake', 'hibernate', 'controlled-roll'];
export type DevelopmentStock = Record<Development, number>;

/** Counts only the cards still in the authoritative deck, never its order. */
export function developmentStock(deck: readonly Development[], richmanCards = false): DevelopmentStock {
 const counts = {knight:0, 'road-building':0, invention:0, monopoly:0, 'victory-point':0} as DevelopmentStock;
 if(richmanCards)Object.assign(counts,{'equalize-rich':0,'equalize-poor':0,'swap-terrain':0,earthquake:0,hibernate:0,'controlled-roll':0});
 for (const card of deck) counts[card]=(counts[card]??0)+1;
 return counts;
}
