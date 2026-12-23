import { WARNING_SECONDS } from './types';

/** The last few seconds tick out loud, like a game-show clock. */
export const TICK_FROM_SECONDS = 5;

export type ClockBeat = {
  /** Whole seconds left, rounded up, once inside the warning window; else null. */
  closingSecond: number | null;
  /** How long to wait before the clock next has something to say. */
  nextInMs: number;
};

/**
 * When the round screen next needs to wake up, given what is left.
 *
 * The screen used to redraw ten times a second to move the timer bar. The bar
 * now animates on the native side, so the screen only wakes for the moments
 * that change something: the warning, each closing second, and time up.
 */
export function clockBeat(leftMs: number): ClockBeat {
  if (leftMs <= 0) return { closingSecond: 0, nextInMs: 0 };
  const warningMs = WARNING_SECONDS * 1_000;
  if (leftMs > warningMs) return { closingSecond: null, nextInMs: leftMs - warningMs };
  const second = Math.ceil(leftMs / 1_000);
  return { closingSecond: second, nextInMs: leftMs - (second - 1) * 1_000 };
}
