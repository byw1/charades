import { bundledDeckDocuments } from './bundled';
import { SEASONS } from './audience';
import { dayKey, deckOfTheDay, deckOfTheDayCandidates, deckOfTheDayIndex } from './deckOfTheDay';

type Doc = { id: string; tags: string[] };
const docs = bundledDeckDocuments as Doc[];

const christmas = new Date(2026, 11, 25, 9);
const newYear = new Date(2027, 0, 1, 23);
const valentines = new Date(2027, 1, 14, 8);

describe('deck of the day', () => {
  // The home screen widget repeats this hash in Swift (widgets/). These pins
  // are copied into its own check; change one side and the other must follow.
  it('lands on the same index as the widget for pinned days', () => {
    expect(deckOfTheDayIndex(christmas, 19)).toBe(13);
    expect(deckOfTheDayIndex(newYear, 19)).toBe(8);
    expect(deckOfTheDayIndex(valentines, 19)).toBe(10);
    expect(deckOfTheDayIndex(christmas, 1_000_003)).toBe(270129);
    expect(deckOfTheDayIndex(newYear, 1_000_003)).toBe(178506);
    expect(deckOfTheDayIndex(valentines, 1_000_003)).toBe(841252);
  });

  it('keys the day by the local calendar date', () => {
    expect(dayKey(new Date(2027, 0, 5, 0, 1))).toBe('2027-01-05');
    expect(dayKey(new Date(2027, 0, 5, 23, 59))).toBe('2027-01-05');
    expect(deckOfTheDayIndex(new Date(2027, 0, 5, 0, 1), 50)).toBe(deckOfTheDayIndex(new Date(2027, 0, 5, 23, 59), 50));
  });

  it('only picks built-in decks that suit everyone', () => {
    const decks = [
      { id: 'b', tags: ['teen'], source: 'bundled' },
      { id: 'a', tags: [], source: 'bundled' },
      { id: 'c', tags: [], source: 'custom' },
    ];
    expect(deckOfTheDayCandidates(decks, christmas).map((d) => d.id)).toEqual(['a']);
    expect(deckOfTheDay(decks, christmas)?.id).toBe('a');
  });

  it('picks a seasonal deck only in its season', () => {
    const halloween = SEASONS[0]!.deckId;
    const ids = (date: Date) => deckOfTheDayCandidates(docs, date).map((d) => d.id);
    expect(ids(new Date(2027, 9, 20))).toContain(halloween);
    expect(ids(new Date(2027, 2, 20))).not.toContain(halloween);
  });

  it('gives one of the candidates every day, and null with none', () => {
    for (let day = 0; day < 60; day += 1) {
      const date = new Date(2027, 0, 1 + day, 12);
      const pick = deckOfTheDay(docs, date);
      expect(deckOfTheDayCandidates(docs, date)).toContain(pick);
    }
    expect(deckOfTheDay([], christmas)).toBeNull();
  });

  it('changes from day to day', () => {
    const picks = new Set<string>();
    for (let day = 0; day < 30; day += 1) picks.add(deckOfTheDay(docs, new Date(2027, 2, 1 + day, 12))!.id);
    expect(picks.size).toBeGreaterThan(5);
  });
});
