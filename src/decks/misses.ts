import { makeCardId, makeDeckId, type RandomSource } from './ids';
import { CURRENT_DECK_SCHEMA_VERSION, type Card, type Deck } from './types';
import { getLocale, t } from '@/i18n';

/**
 * "Make a deck from tonight's misses."
 *
 * The cards nobody could get are the ones the room is still arguing about,
 * so they make the best rematch. This copies them, with their notes, banned
 * words and photos, into a new deck of your own. It is a copy, not a link:
 * the original decks can change or go and this one stays as it was tonight.
 */

export type MissesInput = {
  /** The missed cards, most-passed first. */
  cards: readonly Card[];
  name?: string;
  accentColor?: string;
  now: string;
  random?: RandomSource;
};

/** Plum, so the deck reads as "the hard ones" next to the bright decks. */
export const MISSES_ACCENT = '#7C4DFF';

/**
 * The cards to copy, once each: the same card text from two decks is one
 * card here.
 */
export function missedCards(cards: readonly Card[], random?: RandomSource): Card[] {
  const seen = new Set<string>();
  const out: Card[] = [];
  for (const card of cards) {
    const key = card.text.trim().toLocaleLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const copy: Card = { id: makeCardId(random), text: card.text.trim(), note: card.note };
    if (card.taboo && card.taboo.length > 0) copy.taboo = [...card.taboo];
    if (card.image) copy.image = card.image;
    out.push(copy);
  }
  return out;
}

export function buildMissesDeck(input: MissesInput): Deck {
  return {
    schemaVersion: CURRENT_DECK_SCHEMA_VERSION,
    id: makeDeckId(input.random),
    name: input.name?.trim() || t('wrapped.misses.deckName'),
    description: t('wrapped.misses.deckDescription'),
    author: '',
    language: getLocale(),
    accentColor: input.accentColor ?? MISSES_ACCENT,
    emoji: '😵',
    tags: ['misses', 'custom'],
    createdAt: input.now,
    updatedAt: input.now,
    cards: missedCards(input.cards, input.random),
  };
}
