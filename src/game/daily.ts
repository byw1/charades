import { seededRandom, seedFromString, shuffle } from './random';
import { dayKey, streakFrom } from './stats';
import type { RoundResult } from './types';

/**
 * The daily challenge: ten cards from the deck of the day, one minute, one
 * go, and a score to send to friends.
 *
 * Everything is worked out from the date, so everyone playing on the same day
 * gets the same ten cards in the same order without a server. Card ids do not
 * change between languages (translations are overlays keyed by id), so a
 * player in Madrid and one in Tokyo are acting out the same cards, each in
 * their own language, and their scores compare fairly.
 */

export const DAILY_CARD_COUNT = 10;
export const DAILY_ROUND_SECONDS = 60;

/** Day #1. The number is only for the share text, like a puzzle number. */
const FIRST_DAY = Date.UTC(2026, 11, 1);

/** The challenge's number for a day: #1 on 1 December 2026, counting up. */
export function dailyNumber(date: Date): number {
  const today = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.floor((today - FIRST_DAY) / 86_400_000) + 1;
}

type DailyCard = { id: string; difficulty?: string; mine?: boolean };

/**
 * The day's ten cards from the day's deck, in play order.
 *
 * Cards someone added to a built-in deck on their own phone are left out, so
 * every phone draws from the same set. Hard cards are left out too when there
 * are enough others: a daily score should be about how fast you are, not about
 * which obscure card came up.
 */
export function dailyCards<T extends DailyCard>(cards: readonly T[], date: Date): T[] {
  const shared = cards.filter((card) => !card.mine);
  const fair = shared.filter((card) => card.difficulty !== 'hard');
  const from = fair.length >= DAILY_CARD_COUNT ? fair : shared;
  const ordered = [...from].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return shuffle(ordered, seededRandom(seedFromString(`daily:${dayKey(date)}`))).slice(0, DAILY_CARD_COUNT);
}

/** The seed for the day's game, so the ten cards also come up in the same order. */
export function dailySeed(date: Date): number {
  return seedFromString(`daily-order:${dayKey(date)}`);
}

/** A finished daily challenge, as kept on the phone. */
export type DailyResult = {
  /** yyyy-mm-dd, local. */
  day: string;
  number: number;
  deckId: string;
  correct: number;
  total: number;
  /** How long it took: the whole minute unless every card was answered sooner. */
  ms: number;
  /** One letter per card in play order: c for got it, p for passed. */
  grid: string;
};

export function dailyResult(input: {
  date: Date;
  deckId: string;
  results: readonly RoundResult[];
  endedAtMs: number;
}): DailyResult {
  const correct = input.results.filter((r) => r.outcome === 'correct').length;
  return {
    day: dayKey(input.date),
    number: dailyNumber(input.date),
    deckId: input.deckId,
    correct,
    total: DAILY_CARD_COUNT,
    ms: Math.max(0, Math.min(DAILY_ROUND_SECONDS * 1_000, Math.round(input.endedAtMs))),
    grid: input.results.map((r) => (r.outcome === 'correct' ? 'c' : 'p')).join(''),
  };
}

/** Elapsed time as m:ss. */
export function dailyClock(ms: number): string {
  const seconds = Math.max(0, Math.round(ms / 1_000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/**
 * The squares for the share text: green for got it, white for passed, black
 * for a card that never came up before time ran out. Always ten, so every
 * share lines up the same.
 */
export function dailyGrid(result: Pick<DailyResult, 'grid' | 'total'>): string {
  const squares: string[] = [...result.grid].map((letter) => (letter === 'c' ? '🟩' : '⬜'));
  while (squares.length < result.total) squares.push('⬛');
  return squares.slice(0, result.total).join('');
}

/** Days in a row with a daily challenge played, ending today or yesterday. */
export function dailyStreak(results: readonly Pick<DailyResult, 'day'>[], now: Date): number {
  return streakFrom(new Set(results.map((r) => r.day)), now);
}

/** Keeps the history small: the store only ever needs recent days. */
export const DAILY_HISTORY_DAYS = 120;

/** Adds a result, keeping the first one for a day: the daily is one go. */
export function withDailyResult(history: readonly DailyResult[], result: DailyResult): DailyResult[] {
  if (history.some((r) => r.day === result.day)) return [...history];
  return [...history, result].sort((a, b) => (a.day < b.day ? -1 : 1)).slice(-DAILY_HISTORY_DAYS);
}

/** Proves a stored history's shape; anything unreadable is dropped, not trusted. */
export function parseDailyHistory(raw: string | null): DailyResult[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    return value.flatMap((item): DailyResult[] => {
      if (typeof item !== 'object' || item === null) return [];
      const r = item as Record<string, unknown>;
      const ok =
        typeof r.day === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(r.day) &&
        typeof r.number === 'number' &&
        typeof r.deckId === 'string' &&
        typeof r.correct === 'number' &&
        typeof r.total === 'number' &&
        typeof r.ms === 'number' &&
        typeof r.grid === 'string' &&
        /^[cp]*$/.test(r.grid);
      return ok
        ? [{ day: r.day as string, number: r.number as number, deckId: r.deckId as string, correct: r.correct as number, total: r.total as number, ms: r.ms as number, grid: r.grid as string }]
        : [];
    });
  } catch {
    return [];
  }
}
