import type { RoundResult } from './types';

/** A run this long earns the room's fire pill. */
export const STREAK_SHOWN_FROM = 3;

/** Correct answers in a row, counted back from the latest card. */
export function currentStreak(results: readonly RoundResult[]): number {
  let run = 0;
  for (let i = results.length - 1; i >= 0; i -= 1) {
    if (results[i]?.outcome !== 'correct') break;
    run += 1;
  }
  return run;
}
