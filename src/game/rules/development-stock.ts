import type { Development } from './state.ts';

export type DevelopmentCounts = Readonly<Partial<Record<Development, number>>>;

const CLASSIC_TYPES: readonly Development[] = ['knight', 'road-building', 'invention', 'monopoly', 'victory-point'];
const RICHMAN_TYPES: readonly Development[] = [...CLASSIC_TYPES, 'equalize-rich', 'equalize-poor', 'swap-terrain', 'earthquake', 'hibernate', 'controlled-roll'];
const CLASSIC_DECK_ORDER: readonly Development[] = ['knight', 'monopoly', 'road-building', 'invention', 'victory-point'];
const RICHMAN_DECK_ORDER: readonly Development[] = ['knight', 'road-building', 'invention', 'victory-point', 'monopoly', 'equalize-rich', 'equalize-poor', 'swap-terrain', 'earthquake', 'hibernate', 'controlled-roll'];

// These are the complete initial deck compositions. Keep them independent of
// the live deck so the public catalogue can remain stable after draws.
const CLASSIC_COUNTS = Object.freeze({
 knight: 14, 'road-building': 2, invention: 2, monopoly: 2, 'victory-point': 5,
} satisfies DevelopmentCounts);
const RICHMAN_COUNTS_V1 = Object.freeze({
 knight: 12, 'road-building': 2, invention: 2, 'victory-point': 2, monopoly: 1,
 'equalize-rich': 1, 'equalize-poor': 1, 'swap-terrain': 1,
 earthquake: 1, hibernate: 1, 'controlled-roll': 1,
} satisfies DevelopmentCounts);

const RICHMAN_COUNTS_V2 = Object.freeze({...RICHMAN_COUNTS_V1, knight:11, hibernate:0, upgrade:1, missile:1} satisfies DevelopmentCounts);
const RICHMAN_TYPES_V2: readonly Development[] = [...RICHMAN_TYPES.filter(x=>x!=='hibernate'), 'upgrade', 'missile'];
const RICHMAN_DECK_ORDER_V2: readonly Development[] = [...RICHMAN_DECK_ORDER.filter(x=>x!=='hibernate'), 'upgrade', 'missile'];

const RICHMAN_COUNTS_V3 = Object.freeze({...RICHMAN_COUNTS_V2, knight:10, 'victory-point':0, gem:3} satisfies DevelopmentCounts);
const RICHMAN_TYPES_V3: readonly Development[] = ['knight','gem',...RICHMAN_TYPES_V2.filter(x=>x!=='knight'&&x!=='victory-point')];
export type DeckVersion=1|2|3;

/** Fixed initial card totals for the enabled rules, independent of the deck. */
export function developmentCardCounts(richmanCards = false, version:DeckVersion = 3): DevelopmentCounts {
 return richmanCards ? (version===1 ? RICHMAN_COUNTS_V1 : version===2 ? RICHMAN_COUNTS_V2 : RICHMAN_COUNTS_V3) : CLASSIC_COUNTS;
}

/** Fixed catalogue based only on the enabled rules, independent of the deck. */
export function developmentTypes(richmanCards = false, version:DeckVersion = 3): readonly Development[] {
 return richmanCards ? (version===1 ? RICHMAN_TYPES : version===2 ? RICHMAN_TYPES_V2 : RICHMAN_TYPES_V3) : CLASSIC_TYPES;
}

/** Build the canonical, unshuffled initial deck for the selected rules. */
export function developmentDeck(richmanCards = false, version:DeckVersion = 3): Development[] {
 const counts = developmentCardCounts(richmanCards, version);
 // Preserve the historical pre-shuffle order so seeded games keep their
 // existing card outcomes while counts remain defined in one canonical map.
 const order = richmanCards ? (version===1 ? RICHMAN_DECK_ORDER : version===2 ? RICHMAN_DECK_ORDER_V2 : RICHMAN_TYPES_V3) : CLASSIC_DECK_ORDER;
 return order.flatMap(type => Array.from({length: counts[type] ?? 0}, () => type));
}
