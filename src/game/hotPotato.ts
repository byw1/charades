import type { Random } from './random';
import type { Round, RoundResult, Team } from './types';

/**
 * Hot potato: a hidden fuse, and the phone changes hands on every card got.
 *
 * The clue-giver holds the phone where they can see it and describes; as
 * soon as someone on their team gets it, the phone goes to the next team.
 * Passing a card keeps the phone, which only burns time. Nobody knows how
 * long the fuse is, so the clock is never shown, and whichever team holds the
 * phone when it blows loses the round: every other team scores a point.
 *
 * Played as a single group, it is the same game without points: pass it
 * round the circle and see who it blows up on.
 */

/** The fuse is somewhere between half and one and a half rounds long. */
export const FUSE_MIN_SHARE = 0.5;
export const FUSE_MAX_SHARE = 1.5;
/** And never so short it blows before anyone has had a go. */
export const MIN_FUSE_SECONDS = 15;

/** A fresh, secret fuse for a round of hot potato, in milliseconds. */
export function fuseMs(roundSeconds: number, random: Random): number {
  const share = FUSE_MIN_SHARE + random() * (FUSE_MAX_SHARE - FUSE_MIN_SHARE);
  return Math.round(Math.max(MIN_FUSE_SECONDS, roundSeconds * share) * 1000);
}

/** How many times the phone has changed hands: once for every card got. */
export function passes(results: readonly RoundResult[]): number {
  return results.filter((result) => result.outcome === 'correct').length;
}

/**
 * The team holding the phone after these results, when the round started
 * with `startTeamId`. The phone goes round the teams in order.
 */
export function holder(teams: readonly Team[], startTeamId: string, results: readonly RoundResult[]): Team | undefined {
  if (teams.length === 0) return undefined;
  const start = Math.max(0, teams.findIndex((team) => team.id === startTeamId));
  return teams[(start + passes(results)) % teams.length];
}

/**
 * Points from a hot potato round: one for every team but the one left
 * holding the phone. Nothing if the fuse never blew (the round was ended by
 * hand) or there is only one team.
 */
export function hotPotatoPoints(round: Pick<Round, 'teamId' | 'results' | 'hotPotato'>, teams: readonly Team[]): Map<string, number> {
  const points = new Map<string, number>();
  if (!round.hotPotato || teams.length < 2) return points;
  const loser = holder(teams, round.teamId, round.results);
  for (const team of teams) if (team.id !== loser?.id) points.set(team.id, 1);
  return points;
}
