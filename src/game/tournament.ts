import type { RandomSource } from './ids';
import { shuffle } from './random';
import { standings } from './scoring';
import { completedRounds, sessionWinState } from './session';
import { MAX_TEAMS } from './teams';
import { defaultSettings, type Session, type SessionSettings, type Team, type WinCondition } from './types';

/**
 * Tournament mode: three to six teams, a knockout bracket, and a final.
 *
 * Every match is an ordinary two-team game, so the round, the recap and the
 * standings work exactly as they do in any other game. This file only knows
 * who plays whom and who went through. Like the rest of /src/game it is pure:
 * nothing reads a clock or touches storage.
 *
 * The bracket is the next power of two up from the team count. Teams are
 * drawn at random into seeds, and the seeds left over are byes, which always
 * fall to the top seeds so no team gets two free passes. However many teams
 * enter, there are exactly one fewer matches than teams.
 */

export const MIN_TOURNAMENT_TEAMS = 3;
export const MAX_TOURNAMENT_TEAMS = MAX_TEAMS;

export const TOURNAMENT_ID_PREFIX = 'trn_';

export type Match = {
  id: string;
  /** 0 is the first round of the bracket; the last round is the final. */
  round: number;
  /** Position within the round, top to bottom. */
  index: number;
  /** Null until the team is known: a bye, or the winner of an earlier match. */
  teamA: string | null;
  teamB: string | null;
  /** True when one side of a first-round match is empty: the team walks through. */
  bye: boolean;
  /** The game this match is being played as, once it has started. */
  sessionId: string | null;
  winnerId: string | null;
  /** Final score of each team, by team id, for the bracket to show. */
  scores: Record<string, number> | null;
};

export type Tournament = {
  id: string;
  deckIds: string[];
  /** The settings every match is played with. */
  settings: SessionSettings;
  /** In seed order. Player rotation carries from match to match. */
  teams: Team[];
  matches: Match[];
  createdAt: string;
  completedAt: string | null;
};

export function makeTournamentId(random: RandomSource = Math.random): string {
  return TOURNAMENT_ID_PREFIX + Math.floor(random() * 0x100000000).toString(16).padStart(8, '0');
}

export type RoundStage = 'final' | 'semi' | 'quarter';

export function canHaveTournament(teamCount: number): boolean {
  return teamCount >= MIN_TOURNAMENT_TEAMS && teamCount <= MAX_TOURNAMENT_TEAMS;
}

/**
 * The settings a match is played with.
 *
 * A knockout match has to finish and has to have a winner, so the open-ended
 * ways to end a game become a fixed number of rounds, and three-round mode —
 * whose hat cannot be topped up for a tiebreak — plays as classic.
 */
export function tournamentSettings(settings: SessionSettings): SessionSettings {
  const mode = settings.mode === 'threeRounds' ? 'classic' : settings.mode;
  const winCondition: WinCondition =
    settings.winCondition.kind === 'rounds' || settings.winCondition.kind === 'score'
      ? settings.winCondition
      : TOURNAMENT_WIN_CONDITION;
  return { ...settings, mode, winCondition };
}

/** Two rounds a team keeps a five-match tournament to about half an hour. */
export const TOURNAMENT_WIN_CONDITION: WinCondition = { kind: 'rounds', count: 2 };

/**
 * Seed order for a bracket of `size`, top to bottom, so that seed 1 and seed
 * 2 can only meet in the final. For 8: 1 8 4 5 2 7 3 6.
 */
export function seedOrder(size: number): number[] {
  let order = [1];
  while (order.length < size) {
    const next = order.length * 2 + 1;
    order = order.flatMap((seed) => [seed, next - seed]);
  }
  return order;
}

function bracketSize(teams: number): number {
  let size = 2;
  while (size < teams) size *= 2;
  return size;
}

export function createTournament(input: {
  id: string;
  teams: readonly Team[];
  deckIds: readonly string[];
  settings: SessionSettings;
  now: string;
  random: RandomSource;
}): Tournament {
  if (!canHaveTournament(input.teams.length)) {
    throw new Error(`A tournament needs ${MIN_TOURNAMENT_TEAMS} to ${MAX_TOURNAMENT_TEAMS} teams`);
  }

  const seeded = shuffle([...input.teams], input.random);
  const size = bracketSize(seeded.length);
  const rounds = Math.log2(size);
  const order = seedOrder(size);
  const teamAt = (seed: number) => seeded[seed - 1]?.id ?? null;

  const matches: Match[] = [];
  for (let round = 0; round < rounds; round += 1) {
    const count = size / 2 ** (round + 1);
    for (let index = 0; index < count; index += 1) {
      const teamA = round === 0 ? teamAt(order[index * 2]!) : null;
      const teamB = round === 0 ? teamAt(order[index * 2 + 1]!) : null;
      matches.push({
        id: `m${round}_${index}`,
        round,
        index,
        teamA,
        teamB,
        bye: round === 0 && (teamA === null || teamB === null),
        sessionId: null,
        winnerId: null,
        scores: null,
      });
    }
  }

  let tournament: Tournament = {
    id: input.id,
    deckIds: [...input.deckIds],
    settings: tournamentSettings(input.settings),
    teams: seeded,
    matches,
    createdAt: input.now,
    completedAt: null,
  };

  // Byes go through at once, so the bracket shows them already waiting in the
  // next round.
  for (const match of matches) {
    if (!match.bye) continue;
    const through = match.teamA ?? match.teamB;
    if (through) tournament = advance(tournament, match.id, through, null);
  }

  return tournament;
}

export function roundCount(tournament: Tournament): number {
  return Math.max(0, ...tournament.matches.map((m) => m.round + 1));
}

/** Final, semi-final or quarter-final, counted back from the end. */
export function roundStage(tournament: Tournament, round: number): RoundStage {
  const fromEnd = roundCount(tournament) - 1 - round;
  return fromEnd === 0 ? 'final' : fromEnd === 1 ? 'semi' : 'quarter';
}

export function findTeam(tournament: Tournament, teamId: string | null): Team | null {
  if (!teamId) return null;
  return tournament.teams.find((team) => team.id === teamId) ?? null;
}

/** Matches a person would watch: byes are not games. */
export function playableMatches(tournament: Tournament): Match[] {
  return tournament.matches.filter((match) => !match.bye);
}

/**
 * The match to play next: the first one, round by round, with both teams
 * known and no winner yet. Null once the champion is decided.
 */
export function nextMatch(tournament: Tournament): Match | null {
  return (
    [...tournament.matches]
      .sort((a, b) => a.round - b.round || a.index - b.index)
      .find((m) => !m.bye && m.winnerId === null && m.teamA !== null && m.teamB !== null) ?? null
  );
}

export function matchForSession(tournament: Tournament, sessionId: string): Match | null {
  return tournament.matches.find((match) => match.sessionId === sessionId) ?? null;
}

export function champion(tournament: Tournament): Team | null {
  const final = tournament.matches.find((match) => match.round === roundCount(tournament) - 1);
  return findTeam(tournament, final?.winnerId ?? null);
}

/** The two teams of a match, as they should start the game. */
export function matchTeams(tournament: Tournament, match: Match): [Team, Team] | null {
  const a = findTeam(tournament, match.teamA);
  const b = findTeam(tournament, match.teamB);
  return a && b ? [a, b] : null;
}

/** Records which game a match is being played as. */
export function beginMatch(tournament: Tournament, matchId: string, sessionId: string): Tournament {
  return {
    ...tournament,
    matches: tournament.matches.map((m) => (m.id === matchId ? { ...m, sessionId } : m)),
  };
}

export type MatchResult =
  | { kind: 'playing' }
  /** Level at the end: the match needs a tiebreak before anyone goes through. */
  | { kind: 'tied' }
  | { kind: 'won'; winnerId: string; scores: Record<string, number> };

/** Whether a match's game has produced a winner yet. */
export function matchResult(session: Session): MatchResult {
  const state = sessionWinState(session);
  if (!state.over) return { kind: 'playing' };
  if (state.winners.length !== 1) return { kind: 'tied' };
  const scores = Object.fromEntries(standings(session).map((s) => [s.teamId, s.score]));
  return { kind: 'won', winnerId: state.winners[0]!.teamId, scores };
}

/**
 * The same match with one more round for each team, played whenever it ends
 * level. Repeats until somebody is ahead after both have gone again.
 */
export function withTiebreak(session: Session): Session {
  const played = completedRounds(session);
  const perTeam = session.teams.map((team) => played.filter((round) => round.teamId === team.id).length);
  const count = Math.max(0, ...perTeam) + 1;
  return {
    ...session,
    settings: { ...session.settings, winCondition: { kind: 'rounds', count } },
    completedAt: null,
  };
}

/**
 * Folds a finished match's game into the tournament: the winner goes through,
 * and both teams keep their place in the player rotation for their next match.
 * Does nothing for a game that is not over, is tied, or was already recorded.
 */
export function recordMatch(tournament: Tournament, session: Session, now: string): Tournament {
  const match = matchForSession(tournament, session.id);
  if (!match || match.winnerId) return tournament;

  const result = matchResult(session);
  if (result.kind !== 'won') return tournament;

  const rotated: Tournament = {
    ...tournament,
    teams: tournament.teams.map((team) => {
      const played = session.teams.find((t) => t.id === team.id);
      return played ? { ...team, nextPlayerIndex: played.nextPlayerIndex } : team;
    }),
  };

  const advanced = advance(rotated, match.id, result.winnerId, result.scores);
  return champion(advanced) && !advanced.completedAt ? { ...advanced, completedAt: now } : advanced;
}

/** Puts the winner of a match into its slot in the next round. */
function advance(
  tournament: Tournament,
  matchId: string,
  winnerId: string,
  scores: Record<string, number> | null,
): Tournament {
  const match = tournament.matches.find((m) => m.id === matchId);
  if (!match) return tournament;

  const nextRound = match.round + 1;
  const nextIndex = Math.floor(match.index / 2);
  const side: 'teamA' | 'teamB' = match.index % 2 === 0 ? 'teamA' : 'teamB';

  return {
    ...tournament,
    matches: tournament.matches.map((m) => {
      if (m.id === matchId) return { ...m, winnerId, scores };
      if (m.round === nextRound && m.index === nextIndex) return { ...m, [side]: winnerId };
      return m;
    }),
  };
}

/** How far along the tournament is, for a banner or the TV. */
export function tournamentProgress(tournament: Tournament): { played: number; total: number } {
  const real = playableMatches(tournament);
  return { played: real.filter((m) => m.winnerId !== null).length, total: real.length };
}

/**
 * Reads a stored tournament back, or null if it is not one. Stored as JSON,
 * so a value written by a different build is checked rather than trusted.
 */
export function parseTournament(raw: string | null): Tournament | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<Tournament>;
    if (
      typeof value !== 'object' ||
      value === null ||
      typeof value.id !== 'string' ||
      !Array.isArray(value.teams) ||
      !Array.isArray(value.matches) ||
      !Array.isArray(value.deckIds) ||
      typeof value.settings !== 'object' ||
      value.settings === null
    ) {
      return null;
    }
    const teamsOk = value.teams.every(
      (team) => typeof team?.id === 'string' && typeof team.name === 'string' && Array.isArray(team.playerNames),
    );
    const matchesOk = value.matches.every(
      (m) => typeof m?.id === 'string' && typeof m.round === 'number' && typeof m.index === 'number',
    );
    if (!teamsOk || !matchesOk) return null;
    return {
      ...(value as Tournament),
      settings: { ...defaultSettings, ...value.settings },
      completedAt: value.completedAt ?? null,
    };
  } catch {
    return null;
  }
}
