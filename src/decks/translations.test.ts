import { SUPPORTED_LOCALES } from '@/i18n';
import { bundledDeckDocuments } from './bundled';
import { loadDeckTranslations, translateDeck } from './translations';
import { CARD_TEXT_SOFT_CAP, MAX_TABOO_WORDS, type Deck } from './types';
import { validateDeck } from './validate';

/**
 * The translated built-in decks, built by spec/generate-deck-translations.js.
 * Checked here the way the English ones are in src/storage/seed.test.ts: a
 * translation is not trusted because it lives in the repo.
 */

const englishDecks: Deck[] = bundledDeckDocuments.map((document) => {
  const result = validateDeck(document);
  if (!result.ok) throw new Error('invalid bundled deck');
  return result.deck;
});

const locales = SUPPORTED_LOCALES.filter((l) => l !== 'en');

describe.each(locales)('%s deck translations', (locale) => {
  const translations = loadDeckTranslations(locale)!;

  it('exists', () => {
    expect(translations).not.toBeNull();
  });

  it('only names decks and cards that exist', () => {
    const byId = new Map(englishDecks.map((d) => [d.id, d]));
    for (const [deckId, translation] of Object.entries(translations)) {
      const deck = byId.get(deckId);
      expect(deck).toBeDefined();
      const cardIds = new Set(deck!.cards.map((c) => c.id));
      for (const cardId of Object.keys(translation.cards)) expect(cardIds.has(cardId)).toBe(true);
    }
  });

  /** A half-translated deck would deal a mix of two languages. */
  it('translates every card of a deck it translates', () => {
    for (const deck of englishDecks) {
      const translation = translations[deck.id];
      if (!translation) continue;
      expect(Object.keys(translation.cards).sort()).toEqual(deck.cards.map((c) => c.id).sort());
    }
  });

  it('translates every deck that shipped with the first translation', () => {
    // The seventeen decks of the first release. Decks added later may arrive
    // in English first.
    expect(Object.keys(translations).length).toBeGreaterThanOrEqual(17);
  });

  it.each(englishDecks.map((d) => [d.name, d] as const))('%s still validates, with the same ids', (_name, deck) => {
    const translated = translateDeck(deck, locale, translations);
    const result = validateDeck(translated);
    if (!result.ok) throw new Error(result.errors.map((e) => `${e.path}: ${e.message}`).join('\n'));
    expect(result.warnings).toEqual([]);
    expect(result.deck.id).toBe(deck.id);
    expect(result.deck.cards.map((c) => c.id)).toEqual(deck.cards.map((c) => c.id));
  });

  it('keeps cards short, distinct and shaped like the English ones', () => {
    for (const deck of englishDecks) {
      if (!translations[deck.id]) continue;
      const translated = translateDeck(deck, locale, translations);
      expect(translated.language).toBe(locale);

      const texts = translated.cards.map((c) => c.text.toLowerCase());
      expect(new Set(texts).size).toBe(texts.length);

      translated.cards.forEach((card, i) => {
        const english = deck.cards[i]!;
        expect([...card.text].length).toBeLessThanOrEqual(CARD_TEXT_SOFT_CAP);
        expect(card.note === null).toBe(english.note === null);
        expect((card.taboo?.length ?? 0) > 0).toBe((english.taboo?.length ?? 0) > 0);
        expect(card.taboo?.length ?? 0).toBeLessThanOrEqual(MAX_TABOO_WORDS);
      });
    }
  });
});

describe('translateDeck', () => {
  const deck = englishDecks[0]!;

  it('leaves English alone', () => {
    expect(loadDeckTranslations('en')).toBeNull();
    expect(translateDeck(deck, 'en', null)).toEqual(deck);
  });

  it('keeps a deck with no translation in English', () => {
    const result = translateDeck(deck, 'es', {});
    expect(result.language).toBe('en');
    expect(result.cards).toEqual(deck.cards);
  });

  it('keeps an untranslated card in English and other card fields as they are', () => {
    const [first, second] = deck.cards;
    const result = translateDeck({ ...deck, cards: [{ ...first!, hidden: true }, second!] }, 'es', {
      [deck.id]: { name: 'Nombre', description: 'Descripción', cards: { [first!.id]: { text: 'Hola', taboo: ['uno'] } } },
    });
    expect(result.name).toBe('Nombre');
    expect(result.cards[0]).toMatchObject({ id: first!.id, text: 'Hola', taboo: ['uno'], hidden: true });
    expect(result.cards[1]).toEqual(second);
  });
});
