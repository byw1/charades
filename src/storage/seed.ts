import { bundledDeckDocuments } from '@/decks/bundled';
import { loadDeckTranslations, translateDeck } from '@/decks/translations';
import { validateDeck } from '@/decks/validate';
import { getLocale, type Locale } from '@/i18n';
import { getDeck, upsertDeck } from './deckRepo';
import type { Sql } from './sql';
import type { Deck } from '@/decks/types';

/**
 * Installs the bundled decks.
 *
 * Runs on every launch, but writes only what changed:
 *
 *   - A bundled deck the device has never seen is inserted.
 *   - A bundled deck whose updatedAt has moved forward in an app update is
 *     rewritten, so content fixes reach existing installs.
 *   - A bundled deck stored in another language than the phone's is
 *     rewritten in the phone's language (see src/decks/translations.ts).
 *     Card ids do not change with the language, so hidden cards, added cards
 *     and seen-card history all carry over.
 *   - Anything else is left alone.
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

export async function seedBundledDecks(db: Sql, locale: Locale = getLocale()): Promise<SeedReport> {
  const report: SeedReport = { inserted: [], updated: [], unchanged: [], rejected: [] };
  const translations = loadDeckTranslations(locale);

  for (const document of bundledDeckDocuments) {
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

    const deck = localized(result.deck, locale, translations);
    const existing = await getDeck(db, deck.id);

    if (!existing) {
      await upsertDeck(db, deck, 'bundled');
      report.inserted.push(deck.id);
      continue;
    }

    // A user who duplicated a bundled deck has a custom deck with a different
    // id, so this only ever matches the bundled original. Guarded anyway.
    if (existing.source !== 'bundled') {
      report.unchanged.push(deck.id);
      continue;
    }

    if (Date.parse(deck.updatedAt) > Date.parse(existing.updatedAt) || existing.language !== deck.language) {
      await upsertDeck(db, deck, 'bundled');
      report.updated.push(deck.id);
    } else {
      report.unchanged.push(deck.id);
    }
  }

  return report;
}

/**
 * The deck in the phone's language, checked by the same validator. A
 * translation that fails it is a build problem; the English deck is used
 * rather than leaving the deck out.
 */
function localized(
  deck: Deck,
  locale: Locale,
  translations: ReturnType<typeof loadDeckTranslations>,
): Deck {
  if (!translations) return deck;
  const result = validateDeck(translateDeck(deck, locale, translations));
  return result.ok ? result.deck : deck;
}
