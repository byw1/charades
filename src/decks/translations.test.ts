import { SUPPORTED_LOCALES } from '@/i18n';
import translatedDeckIndex from '../../assets/decks/i18n/index.json';
import { bundledDeckDocuments } from './bundled';
import { loadTranslationFile } from './testTranslations';
import { deckLanguageFor, fingerprintCards, parseDeckTranslations, translateDeck } from './translations';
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
  const translations = parseDeckTranslations(loadTranslationFile(locale));

  /** Built from the English decks as they are now, so none falls back to English by mistake. */
  it('matches the current English decks', () => {
    const byId = new Map(englishDecks.map((d) => [d.id, d]));
    for (const [deckId, entry] of translations) {
      const deck = byId.get(deckId);
      expect(deck).toBeDefined();
      expect(entry.lines).toHaveLength(deck!.cards.length);
      expect(entry.fingerprint).toBe(fingerprintCards(deck!.cards.map((c) => c.id)));
    }
  });

  it('agrees with the index the app checks before reading a file', () => {
    expect([...translations.keys()].sort()).toEqual([...(translatedDeckIndex as Record<string, string[]>)[locale]!].sort());
    for (const deck of englishDecks) {
      expect(deckLanguageFor(deck.id, locale)).toBe(translations.has(deck.id) ? locale : 'en');
    }
  });

  /** A half-translated deck would deal a mix of two languages. */
  it('translates every card of a deck it translates', () => {
    for (const entry of translations.values()) {
      expect(entry.lines.every((line) => line.length > 0)).toBe(true);
    }
  });

  it('translates every deck that shipped with the first translation', () => {
    // The seventeen decks of the first release. Decks added later may arrive
    // in English first.
    expect(translations.size).toBeGreaterThanOrEqual(17);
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
      if (!translations.has(deck.id)) continue;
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

  const [first, second] = deck.cards;
  const small = { ...deck, cards: [{ ...first!, hidden: true }, second!] };
  const file = (fingerprint: string) =>
    `@${deck.id}\t${fingerprint}\tNombre\tDescripción\nHola\tuno\tdos\n\n`;

  it('leaves English alone', () => {
    expect(translateDeck(deck, 'en', null)).toEqual(deck);
    expect(deckLanguageFor(deck.id, 'en')).toBe('en');
  });

  it('keeps a deck with no translation in English', () => {
    const result = translateDeck(deck, 'es', parseDeckTranslations(''));
    expect(result.language).toBe('en');
    expect(result.cards).toEqual(deck.cards);
  });

  it('keeps an untranslated card in English and other card fields as they are', () => {
    const fp = fingerprintCards(small.cards.map((c) => c.id));
    const result = translateDeck(small, 'es', parseDeckTranslations(file(fp)));
    expect(result.language).toBe('es');
    expect(result.name).toBe('Nombre');
    expect(result.cards[0]).toMatchObject({ id: first!.id, text: 'Hola', taboo: ['uno', 'dos'], hidden: true });
    expect(result.cards[1]).toEqual(second);
  });

  it('ignores a translation built from other English cards', () => {
    const result = translateDeck(small, 'es', parseDeckTranslations(file('00000000')));
    expect(result.language).toBe('en');
    expect(result.cards).toEqual(small.cards);
  });
});
