import { seedFromString } from '@/game/random';
import { dayKey } from '@/game/stats';
import { inSeason, isTeenDeck, SEASONS } from './audience';

/**
 * The deck of the day: one built-in deck a day, the same on every phone.
 *
 * The app has no server, so "the same on every phone" comes from the date
 * alone: the day's key is hashed and picks from a fixed, sorted list. Two
 * friends who open the app on the same day see the same deck and get the same
 * daily challenge, with nothing sent anywhere.
 *
 * The home screen widget works this out again in Swift, from a list of the
 * built-in decks generated at build time (see widgets/), so the rules here
 * must stay simple enough to repeat there exactly: which decks can be picked,
 * the order they are in, and the hash. daily.test.ts pins a few dates so a
 * change on either side shows up.
 */

type Candidate = { id: string; tags: readonly string[]; source?: string };

/** The day as YYYY-MM-DD in the phone's own time zone: a new pick at local midnight. */
export { dayKey };

/**
 * The decks the pick is made from, in pick order: built-in only (your own
 * decks differ from phone to phone), no teen decks (so family mode and
 * everyone else agree), and a seasonal deck only in its season.
 */
export function deckOfTheDayCandidates<T extends Candidate>(decks: readonly T[], date: Date): T[] {
  const seasonal = new Map(SEASONS.map((season) => [season.deckId, season]));
  return decks
    .filter((deck) => deck.source === undefined || deck.source === 'bundled')
    .filter((deck) => !isTeenDeck(deck))
    .filter((deck) => {
      const season = seasonal.get(deck.id);
      return !season || inSeason(season, date);
    })
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** Where in the candidate list the day lands. Pinned by test; the widget repeats it. */
export function deckOfTheDayIndex(date: Date, count: number): number {
  if (count <= 0) return -1;
  return seedFromString(`deck-of-the-day:${dayKey(date)}`) % count;
}

/** Today's deck, or null if there are no built-in decks to pick from. */
export function deckOfTheDay<T extends Candidate>(decks: readonly T[], date: Date): T | null {
  const candidates = deckOfTheDayCandidates(decks, date);
  return candidates[deckOfTheDayIndex(date, candidates.length)] ?? null;
}
