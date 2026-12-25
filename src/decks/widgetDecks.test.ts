import { inSeason, SEASONS } from './audience';
import { bundledDeckDocuments } from './bundled';
import { deckOfTheDay, deckOfTheDayIndex } from './deckOfTheDay';
import widgetData from '../../targets/widget/decks.json';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { build } = require('../../spec/generate-widget-decks.js') as { build: () => unknown };

type WidgetDeck = { id: string; teen: boolean; names: Record<string, string> };
type Doc = { id: string; name: string; tags: string[] };
const docs = bundledDeckDocuments as Doc[];

/**
 * The widget's rule, as its Swift (targets/widget/DeckOfTheDay.swift) runs it:
 * over decks.json, which is sorted by id, skip teen decks and out-of-season
 * seasonal decks, then index by the day's hash.
 */
function widgetPick(date: Date): WidgetDeck | null {
  const seasons = new Map(widgetData.seasons.map((s) => [s.deckId, s]));
  const candidates = (widgetData.decks as WidgetDeck[]).filter((deck) => {
    if (deck.teen) return false;
    const season = seasons.get(deck.id);
    return !season || inSeason(season as (typeof SEASONS)[number], date);
  });
  return candidates[deckOfTheDayIndex(date, candidates.length)] ?? null;
}

describe('the widget deck list', () => {
  it('is up to date (run node spec/generate-widget-decks.js)', () => {
    expect(build()).toEqual(widgetData);
  });

  it('lists every built-in deck and every season', () => {
    expect(widgetData.decks.map((d) => d.id).sort()).toEqual(docs.map((d) => d.id).sort());
    expect(widgetData.seasons).toEqual(SEASONS.map((s) => ({ deckId: s.deckId, from: [...s.from], to: [...s.to] })));
  });

  it('gives the widget the same deck as the app, every day for two years', () => {
    for (let day = 0; day < 730; day += 1) {
      const date = new Date(2026, 11, 1 + day, 12);
      expect(widgetPick(date)?.id).toBe(deckOfTheDay(docs, date)?.id);
    }
  });
});
