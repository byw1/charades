import type { Session } from './types';

/**
 * Lifetime stats.
 *
 * Everything is derived from stored sessions, the same way score is derived
 * from rounds: there is no counter on disk that could drift out of step with
 * the games it claims to count. A round counts once it has ended; a round
 * abandoned mid-way never happened.
 */

export type PlayStats = {
  /** Games with at least one finished round. */
  games: number;
  rounds: number;
  /** Cards guessed correctly, across every finished round. */
  cardsGuessed: number;
  /** Most cards guessed in a single round. */
  bestRound: number;
};

/**
 * A calendar day in the phone's own time zone, as yyyy-mm-dd. Local rather
 * than UTC because a night is about the days the person lives in: a game at
 * 11pm counts for that evening, not for tomorrow in Greenwich.
 */
export function dayKey(at: Date): string {
  const y = at.getFullYear();
  const m = String(at.getMonth() + 1).padStart(2, '0');
  const d = String(at.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function playStats(sessions: readonly Session[]): PlayStats {
  let games = 0;
  let rounds = 0;
  let cardsGuessed = 0;
  let bestRound = 0;

  for (const session of sessions) {
    const finished = session.rounds.filter((round) => round.endedAt !== null);
    if (finished.length === 0) continue;
    games += 1;

    for (const round of finished) {
      rounds += 1;
      const correct = round.results.filter((result) => result.outcome === 'correct').length;
      cardsGuessed += correct;
      bestRound = Math.max(bestRound, correct);
    }
  }

  return {
    games,
    rounds,
    cardsGuessed,
    bestRound,
  };
}

export type Badge = {
  id: string;
  emoji: string;
  title: string;
  /** How to earn it, shown while it is still locked. */
  hint: string;
  earned: boolean;
};

/**
 * Small achievements, earned from the same stats. Nothing to grind and nothing
 * to buy: a few milestones that happen naturally over a handful of parties.
 */
export function badges(stats: PlayStats): Badge[] {
  return [
    { id: 'first', emoji: '🎉', title: 'First game', hint: 'Finish a round', earned: stats.rounds >= 1 },
    { id: 'ten', emoji: '🧠', title: 'Big brain', hint: '10 in one round', earned: stats.bestRound >= 10 },
    { id: 'hundred', emoji: '💯', title: 'Hundred club', hint: '100 cards guessed', earned: stats.cardsGuessed >= 100 },
    { id: 'regular', emoji: '🪩', title: 'Party regular', hint: 'Play 10 games', earned: stats.games >= 10 },
  ];
}
