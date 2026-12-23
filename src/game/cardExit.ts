import type { Outcome } from './types';

export type InputMode = 'tilt' | 'swipe' | 'tap';
export type ExitDirection = 'up' | 'down';

/**
 * Which way an answered card flies off the screen: the way the holder moved.
 *
 * Tilt is tip down for got it and up to pass, so the card follows the tip.
 * Swipe and tap put got it at the top and pass at the bottom, so the card
 * follows the finger.
 */
export function cardExitDirection(inputMode: InputMode, outcome: Outcome): ExitDirection {
  const gotItGoesUp = inputMode !== 'tilt';
  return (outcome === 'correct') === gotItGoesUp ? 'up' : 'down';
}
