import type { Outcome } from './types';

/**
 * Touch input: drag the card and throw it. Up or right for got it, down or
 * left to pass.
 *
 * Throwing works in every input mode and either way up, so a finger is always
 * a way to answer, even in a tilt game. A throw has to travel far enough or
 * be flicked, so a palm resting on the screen or a tap does nothing.
 */

/** A touch that moves less than this, in points, and lifts quickly is a tap. */
export const TAP_SLOP = 12;
export const TAP_MAX_MS = 450;

/**
 * Tap input: a quick touch on the top half is got it, the bottom half a pass.
 * Null when the touch moved or lingered, which makes it something else.
 */
export function tapOutcome(dx: number, dy: number, ms: number, y: number, height: number): Outcome | null {
  if (Math.hypot(dx, dy) > TAP_SLOP || ms > TAP_MAX_MS || height <= 0) return null;
  return y < height / 2 ? 'correct' : 'pass';
}

/** Which way a dragged card was thrown. */
export type ThrowDirection = 'up' | 'down' | 'left' | 'right';

/** How far a dragged card has to go, in points, to be thrown rather than spring back. */
export const THROW_DISTANCE = 70;
/** A flick throws from a shorter drag. Points per millisecond. */
export const THROW_FLICK_SPEED = 0.5;
export const THROW_FLICK_DISTANCE = 24;

/**
 * Dragging the card like a dating-app profile: it follows the finger, and on
 * letting go it is thrown if it went far enough or was flicked, or springs
 * back if not. Up or right is got it, down or left is a pass, as the screen
 * faces: right for yes, as on a dating app, and up as before.
 *
 * Whichever way the finger went further decides the direction.
 */
export function throwOutcome(
  dx: number,
  dy: number,
  vx = 0,
  vy = 0,
): { outcome: Outcome; direction: ThrowDirection } | null {
  const across = Math.abs(dx) > Math.abs(dy);
  const distance = across ? Math.abs(dx) : Math.abs(dy);
  const speed = across ? Math.abs(vx) : Math.abs(vy);
  const far = distance >= THROW_DISTANCE;
  const flicked = speed >= THROW_FLICK_SPEED && distance >= THROW_FLICK_DISTANCE;
  if (!far && !flicked) return null;
  // A flick against the drag (pulled right, flung back left) goes the way it was flung.
  const along = across ? (flicked && Math.sign(vx) !== Math.sign(dx) && vx !== 0 ? vx : dx) : flicked && Math.sign(vy) !== Math.sign(dy) && vy !== 0 ? vy : dy;
  if (across) return along > 0 ? { outcome: 'correct', direction: 'right' } : { outcome: 'pass', direction: 'left' };
  return along < 0 ? { outcome: 'correct', direction: 'up' } : { outcome: 'pass', direction: 'down' };
}
