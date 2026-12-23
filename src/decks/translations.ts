import type { Locale } from '@/i18n/locale';
import type { Card, Deck } from './types';

/**
 * Translations of the built-in decks.
 *
 * Built by spec/generate-deck-translations.js from spec/decks/i18n into one
 * file per language, keyed by bundled deck id and then card id. The ids are
 * the English ones, so a card keeps its seen-card history and stays hidden or
 * not when the phone's language changes. A card a language has not
 * translated stays in English.
 */

export type CardTranslation = { text: string; note?: string; taboo?: string[] };

export type DeckTranslation = {
  name: string;
  description: string;
  cards: Record<string, CardTranslation>;
};

export type DeckTranslations = Record<string, DeckTranslation>;

/**
 * The phone's language's file, or null for English.
 *
 * One require per case, so only the file for the language in use is read:
 * each is 100 KB or more and the rest would only slow launch.
 */
export function loadDeckTranslations(locale: Locale): DeckTranslations | null {
  switch (locale) {
    case 'en':
      return null;
    case 'es':
      return require('../../assets/decks/i18n/es.json') as DeckTranslations;
    case 'fr':
      return require('../../assets/decks/i18n/fr.json') as DeckTranslations;
    case 'de':
      return require('../../assets/decks/i18n/de.json') as DeckTranslations;
    case 'pt-BR':
      return require('../../assets/decks/i18n/pt-BR.json') as DeckTranslations;
    case 'it':
      return require('../../assets/decks/i18n/it.json') as DeckTranslations;
    case 'ja':
      return require('../../assets/decks/i18n/ja.json') as DeckTranslations;
    case 'ko':
      return require('../../assets/decks/i18n/ko.json') as DeckTranslations;
    case 'zh-Hans':
      return require('../../assets/decks/i18n/zh-Hans.json') as DeckTranslations;
  }
}

/**
 * A built-in deck in `locale`, card by card. With no translation for the
 * deck it comes back unchanged, still marked English, so seeding can tell an
 * English deck from a translated one by its language.
 */
export function translateDeck(deck: Deck, locale: Locale, translations: DeckTranslations | null): Deck {
  const translation = translations?.[deck.id];
  if (!translation) return { ...deck, language: 'en' };

  return {
    ...deck,
    language: locale,
    name: translation.name,
    description: translation.description,
    cards: deck.cards.map((card): Card => {
      const t = translation.cards[card.id];
      if (!t) return card;
      const out: Card = { ...card, text: t.text, note: t.note ?? card.note };
      if (t.taboo && t.taboo.length > 0) out.taboo = t.taboo;
      else delete out.taboo;
      return out;
    }),
  };
}
