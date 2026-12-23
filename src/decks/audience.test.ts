import { bundledDeckDocuments } from './bundled';
import { featuredDeckIds, inSeason, isKidsDeck, SEASONS, visibleDecks } from './audience';

type Doc = { id: string; tags: string[]; cards: { difficulty?: string }[] };
const docs = bundledDeckDocuments as Doc[];

describe('seasons', () => {
  it('names only real bundled decks', () => {
    const ids = new Set(docs.map((d) => d.id));
    for (const season of SEASONS) expect(ids.has(season.deckId)).toBe(true);
  });

  it('features Halloween in October and not in March', () => {
    const halloween = SEASONS[0]!;
    expect(inSeason(halloween, new Date(2026, 9, 31))).toBe(true);
    expect(inSeason(halloween, new Date(2026, 2, 10))).toBe(false);
  });

  it('wraps a season across New Year', () => {
    const winter = SEASONS[1]!;
    expect(inSeason(winter, new Date(2026, 11, 25))).toBe(true);
    expect(inSeason(winter, new Date(2027, 0, 3))).toBe(true);
    expect(inSeason(winter, new Date(2027, 0, 20))).toBe(false);
    expect(inSeason(winter, new Date(2026, 10, 30))).toBe(false);
  });

  it('features one deck on Christmas Day', () => {
    expect([...featuredDeckIds(new Date(2026, 11, 25))]).toEqual([SEASONS[1]!.deckId]);
  });
});

describe('family mode', () => {
  const decks = [
    { id: 'a', tags: ['teen'], source: 'bundled' },
    { id: 'b', tags: ['kids'], source: 'bundled' },
    { id: 'c', tags: ['teen'], source: 'custom' },
  ];

  it('hides teen free decks but never your own', () => {
    expect(visibleDecks(decks, true).map((d) => d.id)).toEqual(['b', 'c']);
    expect(visibleDecks(decks, false)).toHaveLength(3);
  });

  it('ships a kids deck that is easy throughout', () => {
    const kids = docs.filter(isKidsDeck);
    expect(kids).toHaveLength(1);
    expect(kids[0]!.cards.every((c) => c.difficulty === 'easy')).toBe(true);
  });

  it('gives every other deck enough cards at each level to play on its own', () => {
    for (const deck of docs.filter((d) => !isKidsDeck(d))) {
      for (const level of ['easy', 'medium', 'hard']) {
        expect(deck.cards.filter((c) => c.difficulty === level).length).toBeGreaterThanOrEqual(10);
      }
    }
  });

  it('rates every bundled card', () => {
    for (const deck of docs) for (const card of deck.cards) expect(['easy', 'medium', 'hard']).toContain(card.difficulty);
  });
});
