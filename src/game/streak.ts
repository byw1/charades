import type { RoundResult } from './types';

/** A run this long earns the room's fire pill. */
export const STREAK_SHOWN_FROM = 3;

/** A free skip is spent so a run survives a hard card: it neither adds nor breaks. */
const isSkip = (result: RoundResult | undefined) => result?.powerUp === 'skip';
/** A card another team stole was not the playing team's, so it breaks their run. */
const isOwnCorrect = (result: RoundResult | undefined) => result?.outcome === 'correct' && !result.stolenBy;

/** Correct answers in a row, counted back from the latest card. */
export function currentStreak(results: readonly RoundResult[]): number {
  let run = 0;
  for (let i = results.length - 1; i >= 0; i -= 1) {
    if (isSkip(results[i])) continue;
    if (!isOwnCorrect(results[i])) break;
    run += 1;
  }
  return run;
}

/** The streak-bonus house rule: every run of this many earns a point. */
export const STREAK_BONUS_EVERY = 5;

/**
 * Bonus points a round's results earn under the streak-bonus house rule:
 * one for every five in a row, so a run of ten earns two. A pass breaks the
 * run and the count starts again.
 */
export function streakBonusPoints(results: readonly RoundResult[]): number {
  let bonus = 0;
  let run = 0;
  for (const result of results) {
    if (isSkip(result)) continue;
    if (isOwnCorrect(result)) {
      run += 1;
      if (run % STREAK_BONUS_EVERY === 0) bonus += 1;
    } else run = 0;
  }
  return bonus;
}

/** Whether the latest card just completed a bonus run. */
export function justEarnedStreakBonus(results: readonly RoundResult[]): boolean {
  if (!isOwnCorrect(results[results.length - 1])) return false;
  const run = currentStreak(results);
  return run > 0 && run % STREAK_BONUS_EVERY === 0;
}
