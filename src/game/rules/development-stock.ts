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
const RICHMAN_COUNTS_V4 = Object.freeze({
 knight:7, gem:3, 'road-building':3, invention:3, monopoly:1, 'swap-terrain':2, earthquake:3, missile:3,
} satisfies DevelopmentCounts);
const RICHMAN_TYPES_V4 = Object.freeze(Object.keys(RICHMAN_COUNTS_V4) as Development[]);
const decks = {
 1: {counts:RICHMAN_COUNTS_V1, types:RICHMAN_TYPES, order:RICHMAN_DECK_ORDER},
 2: {counts:RICHMAN_COUNTS_V2, types:RICHMAN_TYPES_V2, order:RICHMAN_DECK_ORDER_V2},
 3: {counts:RICHMAN_COUNTS_V3, types:RICHMAN_TYPES_V3, order:RICHMAN_TYPES_V3},
 4: {counts:RICHMAN_COUNTS_V4, types:RICHMAN_TYPES_V4, order:RICHMAN_TYPES_V4},
};
export type DeckVersion=keyof typeof decks;
export const CURRENT_RICHMAN_VERSION:DeckVersion=4;
export function isDeckVersion(value:unknown):value is DeckVersion{
 return typeof value==='number'&&Object.hasOwn(decks,value);
}

/** The opening gift is separate from the public purchase deck. */
export function developmentCardCounts(richmanCards = false, version:DeckVersion = CURRENT_RICHMAN_VERSION): DevelopmentCounts {
 return richmanCards ? decks[version].counts : CLASSIC_COUNTS;
}

export function developmentTypes(richmanCards = false, version:DeckVersion = CURRENT_RICHMAN_VERSION): readonly Development[] {
 return richmanCards ? decks[version].types : CLASSIC_TYPES;
}

/** Preserve each historical pre-shuffle order for seeded games. */
export function developmentDeck(richmanCards = false, version:DeckVersion = CURRENT_RICHMAN_VERSION): Development[] {
 const counts = developmentCardCounts(richmanCards, version);
 const order = richmanCards ? decks[version].order : CLASSIC_DECK_ORDER;
 return order.flatMap(type => Array.from({length: counts[type] ?? 0}, () => type));
}
