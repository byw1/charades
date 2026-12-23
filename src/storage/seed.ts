import { bundledDeckDocuments } from "@/decks/bundled";
import { validateDeck } from "@/decks/validate";
import { upsertDeck } from "./deckRepo";
import type { Sql } from "./sql";

/**
 * Installs the bundled decks.
 *
 * Runs on every launch, but writes only what changed:
 *
 *   - A bundled deck the device has never seen is inserted.
 *   - A bundled deck whose updatedAt has moved forward in an app update is
 *     rewritten, so content fixes reach existing installs.
 *   - Anything else is left alone.
 *
 * Launch cost matters here because Home waits for it: one query reads what is
 * installed, and only a deck that will be written is validated. On a normal
 * launch nothing is, so no card is parsed or read.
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

export async function seedBundledDecks(db: Sql): Promise<SeedReport> {
  const report: SeedReport = {
    inserted: [],
    updated: [],
    unchanged: [],
    rejected: [],
  };

  const installed = new Map(
    (
      await db.getAllAsync<{ id: string; source: string; updatedAt: string }>(
        "SELECT id, source, updatedAt FROM decks",
        [],
      )
    ).map((row) => [row.id, row]),
  );

  for (const document of bundledDeckDocuments) {
    const { id, updatedAt } = document as { id?: unknown; updatedAt?: unknown };
    const existing = typeof id === "string" ? installed.get(id) : undefined;

    // Already installed at this version, or a custom deck that happens to
    // share the id (a duplicated bundled deck gets a new id, so this is only a
    // guard): nothing will be written, so skip the validation pass.
    if (
      existing &&
      (existing.source !== "bundled" ||
        (typeof updatedAt === "string" &&
          !(Date.parse(updatedAt) > Date.parse(existing.updatedAt))))
    ) {
      report.unchanged.push(existing.id);
      continue;
    }

    const result = validateDeck(document);

    if (!result.ok) {
      // A broken bundled deck is a build error, not a user problem. Skip it and
      // let the rest install rather than leaving the app with no decks at all.
      const name =
        typeof document === "object" && document !== null && "name" in document
          ? String((document as { name: unknown }).name)
          : "unknown deck";
      report.rejected.push({
        name,
        problems: result.errors.map((e) => e.message),
      });
      continue;
    }

    const deck = result.deck;

    if (!existing) {
      await upsertDeck(db, deck, "bundled");
      report.inserted.push(deck.id);
      continue;
    }

    if (Date.parse(deck.updatedAt) > Date.parse(existing.updatedAt)) {
      await upsertDeck(db, deck, "bundled");
      report.updated.push(deck.id);
    } else {
      report.unchanged.push(deck.id);
    }
  }

  return report;
}
