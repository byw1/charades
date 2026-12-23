import type { Outcome } from './types';

/**
 * Touch input: swipe up anywhere for got it, down anywhere to pass.
 *
 * Up and down rather than left and right on purpose. The holder's hand is on a
 * screen that faces away from them, so their left is the screen's right; up
 * stays up. It also matches tap, where the top half is got it.
 *
 * Swiping works in every input mode and either way up, so a finger is always
 * a way to answer, even in a tilt game. A swipe has to travel far enough and
 * be more vertical than sideways, so a palm resting on the screen, a sideways
 * brush or a tap does nothing.
 */

/** How far a finger must travel, in points, to count. Short on purpose. */
export const SWIPE_DISTANCE = 40;

/** A fast flick counts sooner than a slow drag. Points per millisecond. */
export const SWIPE_FLICK_SPEED = 0.5;
export const SWIPE_FLICK_DISTANCE = 20;

/** A touch that moves less than this, in points, and lifts quickly is a tap. */
export const TAP_SLOP = 12;
export const TAP_MAX_MS = 450;

/**
 * The answer a finger has given so far, or null for none yet. Checked while
 * the finger is still moving, so a swipe answers the moment it has gone far
 * enough rather than waiting for the finger to lift.
 */
export function swipeOutcome(dx: number, dy: number, vy = 0): Outcome | null {
  // More sideways than up or down is not an answer.
  if (Math.abs(dy) < Math.abs(dx)) return null;

  const far = Math.abs(dy) >= SWIPE_DISTANCE;
  const flicked = Math.abs(vy) >= SWIPE_FLICK_SPEED && Math.abs(dy) >= SWIPE_FLICK_DISTANCE;
  if (!far && !flicked) return null;

  return dy < 0 ? 'correct' : 'pass';
}

/**
 * Tap input: a quick touch on the top half is got it, the bottom half a pass.
 * Null when the touch moved or lingered, which makes it something else.
 */
export function tapOutcome(dx: number, dy: number, ms: number, y: number, height: number): Outcome | null {
  if (Math.hypot(dx, dy) > TAP_SLOP || ms > TAP_MAX_MS || height <= 0) return null;
  return y < height / 2 ? 'correct' : 'pass';
}
