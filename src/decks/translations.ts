import type { Locale } from '@/i18n/locale';
import translatedDeckIndex from '../../assets/decks/i18n/index.json';
import type { Card, Deck } from './types';

/**
 * Translations of the built-in decks.
 *
 * Built by spec/generate-deck-translations.js from spec/decks/i18n into one
 * plain text file per language, assets/decks/i18n/<locale>.txt. Those files
 * ship as app assets, not in the JavaScript bundle, and are read only while
 * decks are being installed in that language (src/storage/seed.ts), which on
 * most launches is never. The generator documents the file format.
 *
 * Cards keep their English ids, so a card keeps its seen-card history and
 * stays hidden or not when the phone's language changes. A card a language
 * has not translated stays in English.
 */

type DeckEntry = {
  fingerprint: string;
  name: string;
  description: string;
  /** One per English card, in order. Empty means left in English. */
  lines: string[];
};

/** A language's file, parsed. */
export type DeckTranslations = ReadonlyMap<string, DeckEntry>;

/** Reads a language's file as text, or null when it cannot. */
export type DeckTranslationLoader = (locale: Locale) => Promise<string | null>;

const index = translatedDeckIndex as Partial<Record<Locale, string[]>>;

/** The language a built-in deck is installed in for a phone set to `locale`. */
export function deckLanguageFor(deckId: string, locale: Locale): Locale {
  return index[locale]?.includes(deckId) ? locale : 'en';
}

/** FNV-1a over the card ids. Same function as in spec/generate-deck-translations.js. */
export function fingerprintCards(cardIds: readonly string[]): string {
  let hash = 0x811c9dc5;
  const input = cardIds.join(',');
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

export function parseDeckTranslations(text: string): DeckTranslations {
  const decks = new Map<string, DeckEntry>();
  let current: DeckEntry | null = null;
  const lines = text.split('\n');
  if (lines[lines.length - 1] === '') lines.pop();
  for (const line of lines) {
    if (line.startsWith('@')) {
      const [deckId = '', fingerprint = '', name = '', description = ''] = line.slice(1).split('\t');
      current = { fingerprint, name, description, lines: [] };
      decks.set(deckId, current);
    } else if (current) {
      current.lines.push(line);
    }
  }
  return decks;
}

/**
 * A built-in deck in `locale`, card by card. With no usable translation (none
 * for this deck, or one built from different English cards) it comes back
 * unchanged and marked English.
 */
export function translateDeck(deck: Deck, locale: Locale, translations: DeckTranslations | null): Deck {
  const entry = translations?.get(deck.id);
  if (
    !entry ||
    entry.lines.length !== deck.cards.length ||
    entry.fingerprint !== fingerprintCards(deck.cards.map((c) => c.id))
  ) {
    return { ...deck, language: 'en' };
  }

  return {
    ...deck,
    language: locale,
    name: entry.name || deck.name,
    description: entry.description || deck.description,
    cards: deck.cards.map((card, i): Card => {
      const line = entry.lines[i];
      if (!line) return card;
      const fields = line.split('\t');
      const text = fields.shift()!;
      const note = card.note !== null ? (fields.shift() ?? card.note) : null;
      const out: Card = { ...card, text, note };
      if (fields.length > 0) out.taboo = fields;
      else delete out.taboo;
      return out;
    }),
  };
}
