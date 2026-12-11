import type { Development } from './state.ts';

export const DEVELOPMENT_TYPES: readonly Development[] = ['knight', 'road-building', 'invention', 'monopoly', 'victory-point'];
export type DevelopmentStock = Record<Development, number>;

/** Counts only the cards still in the authoritative deck, never its order. */
export function developmentStock(deck: readonly Development[]): DevelopmentStock {
 const counts: DevelopmentStock = {knight:0, 'road-building':0, invention:0, monopoly:0, 'victory-point':0};
 for (const card of deck) counts[card]++;
 return counts;
}
