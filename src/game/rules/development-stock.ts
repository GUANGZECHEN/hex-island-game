import type { Development } from './state.ts';

const CLASSIC_TYPES: readonly Development[] = ['knight', 'road-building', 'invention', 'monopoly', 'victory-point'];
const RICHMAN_TYPES: readonly Development[] = [...CLASSIC_TYPES, 'equalize-rich', 'equalize-poor', 'swap-terrain', 'earthquake', 'hibernate', 'controlled-roll'];

/** Fixed catalogue based only on the enabled rules, independent of the deck. */
export function developmentTypes(richmanCards = false): readonly Development[] {
 return richmanCards ? RICHMAN_TYPES : CLASSIC_TYPES;
}
