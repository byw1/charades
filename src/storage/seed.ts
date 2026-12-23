import { bundledDeckDocuments } from '@/decks/bundled';
import {
  deckLanguageFor,
  parseDeckTranslations,
  translateDeck,
  type DeckTranslationLoader,
  type DeckTranslations,
} from '@/decks/translations';
import type { Deck } from '@/decks/types';
import { validateDeck } from '@/decks/validate';
import { getLocale, type Locale } from '@/i18n';
import { upsertDeck } from './deckRepo';
import type { Sql } from './sql';

/**
 * Installs the bundled decks.
 *
 * Runs on every launch, but writes only what changed:
 *
 *   - A bundled deck the device has never seen is inserted.
 *   - A bundled deck whose updatedAt has moved forward in an app update is
 *     rewritten, so content fixes reach existing installs.
 *   - A bundled deck stored in another language than the one it should be in
 *     for the phone is rewritten in that language (see
 *     src/decks/translations.ts). Card ids do not change with the language,
 *     so hidden cards, added cards and seen-card history all carry over.
 *   - Anything else is left alone.
 *
 * Launch cost matters here because Home waits for it: one query reads what
 * is installed, and only a deck that will be written is validated. The
 * language's translation file is read only if a deck is written, so on a
 * normal launch nothing is.
 *
 * Only rows already marked `bundled` are ever rewritten. A custom deck cannot
 * be touched by seeding, which is what keeps the rule that nothing the user
 * creates can be lost true across updates.
 */

export type SeedReport = {
  inserted: string[];
  updated: string[];
  unchanged: string[];
  /** A bundled deck that failed validation. Should be empty; see seed.test.ts. */
  rejected: { name: string; problems: string[] }[];
};

export type SeedOptions = {
  /** Defaults to the phone's language. */
  locale?: Locale;
  /** Reads a language's translation file. Without one, decks install in English. */
  loadTranslations?: DeckTranslationLoader;
};

export async function seedBundledDecks(
  db: Sql,
  { locale = getLocale(), loadTranslations }: SeedOptions = {},
): Promise<SeedReport> {
  const report: SeedReport = { inserted: [], updated: [], unchanged: [], rejected: [] };

  const installed = new Map(
    (
      await db.getAllAsync<{ id: string; source: string; updatedAt: string; language: string }>(
        'SELECT id, source, updatedAt, language FROM decks',
        [],
      )
    ).map((row) => [row.id, row]),
  );

  // Read at most once, and only when a deck is about to be written.
  let translations: Promise<DeckTranslations | null> | null = null;
  const translationsFor = (): Promise<DeckTranslations | null> => {
    translations ??=
      locale === 'en' || !loadTranslations
        ? Promise.resolve(null)
        : loadTranslations(locale).then((text) => (text ? parseDeckTranslations(text) : null));
    return translations;
  };

  for (const document of bundledDeckDocuments) {
    const { id, updatedAt } = document as { id?: unknown; updatedAt?: unknown };
    const existing = typeof id === 'string' ? installed.get(id) : undefined;
    const language = typeof id === 'string' ? deckLanguageFor(id, locale) : 'en';

    // Already installed at this version and in this language, or a custom
    // deck that happens to share the id (a duplicated bundled deck gets a new
    // id, so this is only a guard): nothing will be written, so skip the
    // validation pass.
    if (
      existing &&
      (existing.source !== 'bundled' ||
        (typeof updatedAt === 'string' &&
          !(Date.parse(updatedAt) > Date.parse(existing.updatedAt)) &&
          existing.language === language))
    ) {
      report.unchanged.push(existing.id);
      continue;
    }

    const result = validateDeck(document);

    if (!result.ok) {
      // A broken bundled deck is a build error, not a user problem. Skip it and
      // let the rest install rather than leaving the app with no decks at all.
      const name =
        typeof document === 'object' && document !== null && 'name' in document
          ? String((document as { name: unknown }).name)
          : 'unknown deck';
      report.rejected.push({ name, problems: result.errors.map((e) => e.message) });
      continue;
    }

    const deck = language === 'en' ? result.deck : localized(result.deck, locale, await translationsFor());
    await upsertDeck(db, deck, 'bundled');
    (existing ? report.updated : report.inserted).push(deck.id);
  }

  return report;
}

/**
 * The deck in the phone's language, checked by the same validator. A
 * translation that fails it, or one that could not be read, leaves the deck
 * in English rather than leaving it out; the next launch tries again.
 */
function localized(deck: Deck, locale: Locale, translations: DeckTranslations | null): Deck {
  if (!translations) return deck;
  const result = validateDeck(translateDeck(deck, locale, translations));
  return result.ok ? result.deck : deck;
}
