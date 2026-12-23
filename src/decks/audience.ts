/**
 * Who a deck is for, and when it is in season.
 *
 * Both ride on things decks already carry, so neither needs a new column or
 * a change to the deck file format: who a deck is for is a tag, and when a
 * bundled deck is featured is a table here keyed by its id, which never
 * changes (see bundled.ts).
 */

/** Tag on a deck that family mode hides. */
export const TEEN_TAG = 'teen';
/** Tag on a deck made for children; family mode puts it first. */
export const KIDS_TAG = 'kids';

type Tagged = { tags: readonly string[] };

export function isTeenDeck(deck: Tagged): boolean {
  return deck.tags.some((tag) => tag.toLowerCase() === TEEN_TAG);
}

export function isKidsDeck(deck: Tagged): boolean {
  return deck.tags.some((tag) => tag.toLowerCase() === KIDS_TAG);
}

/** Family mode leaves out the teen decks. Your own decks are never hidden. */
export function visibleDecks<T extends Tagged & { source?: string }>(decks: readonly T[], familyMode: boolean): T[] {
  if (!familyMode) return [...decks];
  return decks.filter((deck) => deck.source === 'custom' || !isTeenDeck(deck));
}

/** A window of the year, as month and day, inclusive. It may wrap past New Year. */
export type Season = { deckId: string; from: [month: number, day: number]; to: [month: number, day: number] };

/**
 * When each seasonal deck is featured. The ids are the bundled decks' ids
 * (printed by spec/generate-bundled-decks.js); audience.test.ts checks each
 * one is a real bundled deck.
 */
export const SEASONS: readonly Season[] = [
  // Halloween, through Día de Muertos.
  { deckId: 'dck_9eb7ee7f', from: [10, 1], to: [11, 2] },
  // Winter holidays, through New Year and Three Kings' Day.
  { deckId: 'dck_2788fedb', from: [12, 1], to: [1, 6] },
  // Valentine's Day.
  { deckId: 'dck_a1f9ed16', from: [2, 1], to: [2, 15] },
  // Summer, northern hemisphere.
  { deckId: 'dck_e8366425', from: [6, 1], to: [8, 31] },
];

function dayKey(month: number, day: number): number {
  return month * 100 + day;
}

/** True when the date falls in the season, in the phone's own time zone. */
export function inSeason(season: Season, date: Date): boolean {
  const today = dayKey(date.getMonth() + 1, date.getDate());
  const from = dayKey(...season.from);
  const to = dayKey(...season.to);
  return from <= to ? today >= from && today <= to : today >= from || today <= to;
}

/** Ids of the seasonal decks to feature on this date. */
export function featuredDeckIds(date: Date): Set<string> {
  return new Set(SEASONS.filter((season) => inSeason(season, date)).map((season) => season.deckId));
}

/** Every deck that has a season, featured or not. */
export const SEASONAL_DECK_IDS: ReadonlySet<string> = new Set(SEASONS.map((season) => season.deckId));
