import type { PowerUp, Round, Session } from './types';

/**
 * Power-ups: each team gets one of each a game, to spend whenever it likes.
 *
 * - skip: pass the card for free, with no penalty and no broken streak.
 * - freeze: the clock stops for ten seconds.
 * - double: the next card got is worth twice as much.
 *
 * What a team has left is counted from the rounds it played, never stored,
 * for the same reason score is not.
 */

export const POWER_UPS: readonly PowerUp[] = ['skip', 'freeze', 'double'];

export const POWER_UP_EMOJI: Record<PowerUp, string> = { skip: '⏭️', freeze: '🧊', double: '✖️2' };

/** How many of each a team gets a game. */
export const POWER_UPS_PER_GAME = 1;

/** How long a freeze stops the clock. */
export const FREEZE_MS = 10_000;

export type PowerUpsLeft = Record<PowerUp, number>;

/**
 * What a team has left to spend: its allowance, less what it used in rounds
 * already played and, if given, in the round being played now.
 */
export function powerUpsLeft(
  rounds: readonly Pick<Round, 'teamId' | 'powerUps' | 'endedAt'>[],
  teamId: string,
  usedNow: readonly PowerUp[] = [],
): PowerUpsLeft {
  const left: PowerUpsLeft = { skip: POWER_UPS_PER_GAME, freeze: POWER_UPS_PER_GAME, double: POWER_UPS_PER_GAME };
  const spent = rounds
    .filter((round) => round.teamId === teamId && round.endedAt !== null)
    .flatMap((round) => round.powerUps ?? [])
    .concat(usedNow);
  for (const powerUp of spent) left[powerUp] = Math.max(0, left[powerUp] - 1);
  return left;
}

/** Whether power-ups are in play this game. Hot potato has no clock to freeze, and no one turn to boost. */
export function powerUpsOn(session: Pick<Session, 'settings'>): boolean {
  return session.settings.powerUps && session.settings.mode !== 'hotPotato';
}
