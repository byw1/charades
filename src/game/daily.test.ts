import { bundledDeckDocuments } from '@/decks/bundled';
import { deckOfTheDay } from '@/decks/deckOfTheDay';
import { emptyDrawerState, type PoolCard } from './cardDrawer';
import {
  dailyCards,
  dailyClock,
  dailyGrid,
  dailyNumber,
  dailyResult,
  dailyStreak,
  parseDailyHistory,
  withDailyResult,
  DAILY_CARD_COUNT,
} from './daily';
import { createRound, resolveCard, start } from './round';
import { createSession } from './session';
import { defaultSettings } from './types';
import { parseSession } from '@/storage/sessionSchema';

type Doc = { id: string; tags: string[]; cards: { id: string; difficulty?: string }[] };
const docs = bundledDeckDocuments as Doc[];
const day = new Date(2027, 0, 12, 9);

describe('daily challenge', () => {
  it('numbers the days from 1 December 2026', () => {
    expect(dailyNumber(new Date(2026, 11, 1, 23))).toBe(1);
    expect(dailyNumber(new Date(2026, 11, 25, 8))).toBe(25);
    expect(dailyNumber(new Date(2027, 0, 1, 0, 5))).toBe(32);
    // Across a clock change the count still moves by exactly one a day.
    expect(dailyNumber(new Date(2027, 2, 15)) - dailyNumber(new Date(2027, 2, 14))).toBe(1);
  });

  it('deals the same ten cards for a day, whatever order the phone holds them in', () => {
    const deck = deckOfTheDay(docs, day)!;
    const a = dailyCards(deck.cards, day);
    const b = dailyCards([...deck.cards].reverse(), day);
    expect(a).toHaveLength(DAILY_CARD_COUNT);
    expect(b.map((c) => c.id)).toEqual(a.map((c) => c.id));
    expect(new Set(a.map((c) => c.id)).size).toBe(DAILY_CARD_COUNT);
  });

  it('deals different cards on different days', () => {
    const deck = docs[0]!;
    const one = dailyCards(deck.cards, new Date(2027, 0, 1)).map((c) => c.id);
    const two = dailyCards(deck.cards, new Date(2027, 0, 2)).map((c) => c.id);
    expect(one).not.toEqual(two);
  });

  it('leaves out your own added cards and, when it can, the hard ones', () => {
    const cards = [
      ...Array.from({ length: 12 }, (_, i) => ({ id: `c${i}` })),
      { id: 'hard', difficulty: 'hard' },
      { id: 'mine', mine: true },
    ];
    const dealt = dailyCards(cards, day).map((c) => c.id);
    expect(dealt).not.toContain('hard');
    expect(dealt).not.toContain('mine');
  });

  it('plays every card once and ends when the last is answered', () => {
    const pool: PoolCard[] = Array.from({ length: 10 }, (_, i) => ({
      deckId: 'd',
      cardId: `c${i}`,
      text: `Card ${i}`,
      note: null,
      accentColor: '#000000',
    }));
    let state = start(createRound(60_000, emptyDrawerState, { oneShot: true }), pool, 0);
    for (let i = 0; i < 10; i += 1) {
      expect(state.phase).toBe('running');
      state = resolveCard(state, pool, i % 3 === 0 ? 'pass' : 'correct', 1_000 * (i + 1));
    }
    expect(state.phase).toBe('ended');
    expect(state.cleared).toBe(true);
    expect(new Set(state.results.map((r) => r.cardId)).size).toBe(10);
    expect(state.bankedMs).toBe(10_000);
  });

  it('scores, times and draws the share grid', () => {
    const result = dailyResult({
      date: day,
      deckId: 'dck_x',
      results: [
        { cardId: 'a', outcome: 'correct', atMs: 1 },
        { cardId: 'b', outcome: 'pass', atMs: 2 },
        { cardId: 'c', outcome: 'correct', atMs: 3 },
      ],
      endedAtMs: 60_000,
    });
    expect(result).toMatchObject({ day: '2027-01-12', correct: 2, total: 10, ms: 60_000, grid: 'cpc' });
    expect(dailyGrid(result)).toBe('🟩⬜🟩⬛⬛⬛⬛⬛⬛⬛');
    expect(dailyClock(47_400)).toBe('0:47');
    expect(dailyClock(60_000)).toBe('1:00');
  });

  it('keeps the first score of a day and counts the streak', () => {
    const base = { number: 1, deckId: 'd', total: 10, ms: 1, grid: '' };
    let history = withDailyResult([], { ...base, day: '2027-01-10', correct: 3 });
    history = withDailyResult(history, { ...base, day: '2027-01-11', correct: 5 });
    history = withDailyResult(history, { ...base, day: '2027-01-11', correct: 10 });
    expect(history.map((r) => r.correct)).toEqual([3, 5]);
    expect(dailyStreak(history, new Date(2027, 0, 12, 9))).toBe(2);
    expect(dailyStreak(history, new Date(2027, 0, 14, 9))).toBe(0);
  });

  it('reads back what it wrote and drops anything malformed', () => {
    const good = { day: '2027-01-11', number: 42, deckId: 'd', correct: 5, total: 10, ms: 60_000, grid: 'ccppc' };
    expect(parseDailyHistory(JSON.stringify([good, { day: 'nope' }, 7]))).toEqual([good]);
    expect(parseDailyHistory('not json')).toEqual([]);
    expect(parseDailyHistory(null)).toEqual([]);
  });

  it('keeps the daily tag when a game is saved and read back', () => {
    const session = createSession({
      id: 's1',
      deckIds: ['d'],
      teams: [{ id: 't', name: 'Just play', color: '#fff', playerNames: [], nextPlayerIndex: 0 }],
      settings: defaultSettings,
      now: '2027-01-12T09:00:00.000Z',
      daily: { day: '2027-01-12', deckId: 'd' },
    });
    expect(parseSession(JSON.stringify(session))?.daily).toEqual({ day: '2027-01-12', deckId: 'd' });
  });
});
