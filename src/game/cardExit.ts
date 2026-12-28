import type { Outcome } from './types';

/** How the holder answered: by tipping the phone, or with a finger. */
export type AnswerSource = 'tilt' | 'finger';
/** Up and down for a tilt or a tap; left and right too for a thrown card. */
export type ExitDirection = 'up' | 'down' | 'left' | 'right';

/**
 * Which way an answered card flies off the screen: the way the holder moved.
 *
 * Tilt is tip down for got it and up to pass, so the card follows the tip.
 * A swipe or a tap puts got it at the top and pass at the bottom, so the card
 * follows the finger. It goes by how this card was answered, not the game's
 * input setting, since a finger can answer in a tilt game too.
 */
export function cardExitDirection(by: AnswerSource, outcome: Outcome): ExitDirection {
  const gotItGoesUp = by === 'finger';
  return (outcome === 'correct') === gotItGoesUp ? 'up' : 'down';
}
