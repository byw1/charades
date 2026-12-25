import type { Round, RoundResult } from './types';

/**
 * Speed run: each turn races to clear ten cards.
 *
 * Every card got is a point, as always. Clear all ten before the time limit
 * and every whole second left over is a bonus point too, so the fastest
 * team wins, and a team that runs out of time still keeps what it got.
 * Passing costs nothing but the seconds it takes.
 */

/** Cards to clear in a speed run. */
export const SPEED_RUN_CARDS = 10;

/** Cards the playing team got itself: a stolen all-play card is not theirs. */
function ownCorrect(results: readonly RoundResult[]): RoundResult[] {
  return results.filter((result) => result.outcome === 'correct' && !result.stolenBy);
}

/** Milliseconds into the round when the last card was cleared, or null. */
export function speedRunClearedAtMs(results: readonly RoundResult[]): number | null {
  return ownCorrect(results)[SPEED_RUN_CARDS - 1]?.atMs ?? null;
}

/** Cards still to clear. */
export function speedRunCardsLeft(results: readonly RoundResult[]): number {
  return Math.max(0, SPEED_RUN_CARDS - ownCorrect(results).length);
}

/** Bonus points for a speed run: whole seconds to spare, if it was cleared. */
export function speedRunBonus(round: Pick<Round, 'results' | 'speedRunMs'>): number {
  if (!round.speedRunMs) return 0;
  const at = speedRunClearedAtMs(round.results);
  if (at === null) return 0;
  return Math.max(0, Math.floor((round.speedRunMs - at) / 1000));
}
