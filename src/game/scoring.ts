import { stolenCounts } from './allPlay';
import { hotPotatoPoints } from './hotPotato';
import { speedRunBonus } from './speedRun';
import { streakBonusPoints } from './streak';
import { hatProgress } from './threeRounds';
import { correctValue } from './twists';
import type { Round, RoundResult, Session, Team, WinCondition } from './types';

/**
 * Score derivation.
 *
 * Score is never stored. Every standing here is computed from rounds, so a
 * recap edit changes a RoundResult and the standings recompute with no separate
 * field to drift out of sync.
 */

export type Standing = {
  teamId: string;
  teamName: string;
  teamColor: string;
  correct: number;
  passed: number;
  score: number;
  roundsPlayed: number;
};

export type PlayerStanding = {
  playerName: string;
  teamId: string;
  correct: number;
  passed: number;
  score: number;
  roundsPlayed: number;
};

/**
 * Score for one round, for the team that played it. Passes only cost anything
 * when a penalty is set, and a free skip never does. A correct card is worth
 * more than one only under the double points twist or power-up, and a card
 * another team stole scores for them, not here.
 */
export function scoreRound(results: readonly RoundResult[], passPenalty: number, perCorrect = 1): number {
  return results.reduce((total, result) => {
    if (result.outcome === 'correct') {
      if (result.stolenBy) return total;
      return total + perCorrect * (result.powerUp === 'double' ? 2 : 1);
    }
    return result.powerUp === 'skip' ? total : total - passPenalty;
  }, 0);
}

/**
 * Score for a round, with its twist applied, plus a point for every five in a
 * row when the streak-bonus house rule is on, and a speed run's time bonus.
 * A hot potato round scores nothing for the cards: see roundPoints.
 */
export function roundScore(
  round: Pick<Round, 'results' | 'twist'> & Partial<Pick<Round, 'speedRunMs' | 'hotPotato'>>,
  passPenalty: number,
  streakBonus = false,
): number {
  if (round.hotPotato) return 0;
  const bonus = streakBonus ? streakBonusPoints(round.results) : 0;
  return scoreRound(round.results, passPenalty, correctValue(round.twist)) + bonus + speedRunBonus(round);
}

/**
 * Every team's points from one round: the playing team's score, any
 * all-play cards other teams stole, and in hot potato a point for every team
 * not left holding the phone.
 */
export function roundPoints(round: Round, session: Pick<Session, 'settings' | 'teams'>): Map<string, number> {
  const { passPenalty, streakBonus, mode } = session.settings;
  if (mode === 'hotPotato') return hotPotatoPoints(round, session.teams);

  const points = new Map<string, number>([[round.teamId, roundScore(round, passPenalty, streakBonus)]]);
  const perStolen = correctValue(round.twist);
  for (const [teamId, count] of stolenCounts(round.results)) {
    points.set(teamId, (points.get(teamId) ?? 0) + count * perStolen);
  }
  return points;
}

export function countOutcomes(results: readonly RoundResult[]): { correct: number; passed: number } {
  let correct = 0;
  let passed = 0;
  for (const result of results) {
    if (result.outcome === 'correct') correct += 1;
    else passed += 1;
  }
  return { correct, passed };
}

/**
 * Cumulative standings, highest first.
 *
 * Ties break on fewest passes, then on team order, so the table is stable
 * rather than reshuffling between renders on an equal score.
 */
export function standings(session: Session): Standing[] {
  const byTeam = new Map<string, Standing>();

  session.teams.forEach((team) => {
    byTeam.set(team.id, {
      teamId: team.id,
      teamName: team.name,
      teamColor: team.color,
      correct: 0,
      passed: 0,
      score: 0,
      roundsPlayed: 0,
    });
  });

  const hotPotato = session.settings.mode === 'hotPotato';
  for (const round of session.rounds) {
    const standing = byTeam.get(round.teamId);
    if (!standing) continue;

    const { correct, passed } = countOutcomes(round.results.filter((result) => !result.stolenBy));
    standing.correct += correct;
    standing.passed += passed;
    for (const [teamId, points] of roundPoints(round, session)) {
      const team = byTeam.get(teamId);
      if (team) team.score += points;
    }
    for (const [teamId, count] of stolenCounts(round.results)) {
      const team = byTeam.get(teamId);
      if (team) team.correct += count;
    }
    // Every team plays in a hot potato round, so every team has had a go.
    if (hotPotato) byTeam.forEach((team) => (team.roundsPlayed += 1));
    else standing.roundsPlayed += 1;
  }

  const order = new Map(session.teams.map((team, index) => [team.id, index]));

  return [...byTeam.values()].sort(
    (a, b) =>
      b.score - a.score ||
      a.passed - b.passed ||
      (order.get(a.teamId) ?? 0) - (order.get(b.teamId) ?? 0),
  );
}

/**
 * Per-player standings.
 *
 * "Just play" mode is a single team, so this is what makes a cumulative score
 * per player possible without teams existing as a concept for the group.
 */
export function playerStandings(session: Session): PlayerStanding[] {
  const byPlayer = new Map<string, PlayerStanding>();

  for (const round of session.rounds) {
    if (!round.playerName) continue;

    const key = `${round.teamId}/${round.playerName}`;
    const existing = byPlayer.get(key) ?? {
      playerName: round.playerName,
      teamId: round.teamId,
      correct: 0,
      passed: 0,
      score: 0,
      roundsPlayed: 0,
    };

    const { correct, passed } = countOutcomes(round.results.filter((result) => !result.stolenBy));
    existing.correct += correct;
    existing.passed += passed;
    existing.score += roundPoints(round, session).get(round.teamId) ?? 0;
    existing.roundsPlayed += 1;

    byPlayer.set(key, existing);
  }

  return [...byPlayer.values()].sort(
    (a, b) => b.score - a.score || a.passed - b.passed || a.playerName.localeCompare(b.playerName),
  );
}

export type WinState =
  | { over: false }
  | { over: true; reason: WinCondition['kind']; winners: Standing[] };

/**
 * Evaluates whether the session is over.
 *
 * Winners is a list because a draw is a real outcome and pretending otherwise
 * would mean inventing a tiebreak the group did not agree to.
 */
export function evaluateWinCondition(session: Session, poolExhausted = false): WinState {
  const table = standings(session);
  if (table.length === 0) return { over: false };

  const condition = session.settings.winCondition;

  const finish = (reason: WinCondition['kind']): WinState => {
    const top = table[0]!.score;
    return { over: true, reason, winners: table.filter((s) => s.score === top) };
  };

  switch (condition.kind) {
    case 'rounds': {
      // Every team plays the same number of rounds, so the session ends only
      // once the last team has had its turn. Otherwise whoever went first wins
      // on having had an extra go.
      const fewest = Math.min(...table.map((s) => s.roundsPlayed));
      return fewest >= condition.count ? finish('rounds') : { over: false };
    }

    case 'score': {
      const reached = table.some((s) => s.score >= condition.target);
      if (!reached) return { over: false };

      // Let the round out so teams behind in the rotation get their turn.
      const counts = table.map((s) => s.roundsPlayed);
      const even = Math.max(...counts) === Math.min(...counts);
      return even ? finish('score') : { over: false };
    }

    case 'deckExhausted':
      return poolExhausted ? finish('deckExhausted') : { over: false };

    case 'allPhases':
      return hatProgress(session).done ? finish('allPhases') : { over: false };

    case 'endless':
      return { over: false };
  }
}

/**
 * A result with a new outcome. Turning a busted card into a correct one drops
 * the busted word, since the room has just agreed nobody said it.
 */
export function withOutcome(result: RoundResult, outcome: RoundResult['outcome']): RoundResult {
  const next: RoundResult = { ...result, outcome };
  if (outcome === 'correct') {
    delete next.busted;
    if (next.powerUp === 'skip') delete next.powerUp;
  } else {
    // Nor is a card the room took back a buzzer beater, a steal, or doubled.
    delete next.buzzerBeater;
    delete next.stolenBy;
    if (next.powerUp === 'double') delete next.powerUp;
  }
  return next;
}

/** Applies a recap edit. Returns a new session; the original is untouched. */
export function editRoundResult(
  session: Session,
  roundId: string,
  cardId: string,
  outcome: RoundResult['outcome'],
): Session {
  return {
    ...session,
    rounds: session.rounds.map((round): Round => {
      if (round.id !== roundId) return round;
      return {
        ...round,
        results: round.results.map((result) => (result.cardId === cardId ? withOutcome(result, outcome) : result)),
      };
    }),
  };
}

/** Whose turn it is to hold the phone, and the team they play for. */
export function nextUp(session: Session): { team: Team; playerName: string | null } | null {
  if (session.teams.length === 0) return null;

  const teamIndex = session.rounds.length % session.teams.length;
  const team = session.teams[teamIndex]!;
  const playerName =
    team.playerNames.length > 0
      ? (team.playerNames[team.nextPlayerIndex % team.playerNames.length] ?? null)
      : null;

  return { team, playerName };
}
