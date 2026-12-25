import type { PlayerStanding, Standing } from './scoring';

/**
 * What the winner screen shows at the end of a game: who won, by how much,
 * and the night's MVP. Pure, so it is tested without a renderer.
 *
 * - win: one team on top. The score line is theirs against the runner-up.
 * - tie: two or more teams share the top score.
 * - solo: everyone played as one team, so the total is the headline.
 */
export type WinnerCard =
  | { kind: 'win'; team: Standing; runnerUp: Standing | null; mvp: PlayerStanding | null }
  | { kind: 'tie'; teams: Standing[]; mvp: PlayerStanding | null }
  | { kind: 'solo'; team: Standing; mvp: PlayerStanding | null };

/**
 * The MVP is the player with the most points, if at least one player has a
 * name and scored. A shared top score has no MVP: crowning one at random
 * would be the screenshot someone argues with.
 */
export function mvpOf(players: readonly PlayerStanding[]): PlayerStanding | null {
  const sorted = [...players].sort((a, b) => b.score - a.score);
  const top = sorted[0];
  if (!top || top.score <= 0) return null;
  if (sorted[1] && sorted[1].score === top.score) return null;
  return top;
}

export function winnerCard(
  table: readonly Standing[],
  winners: readonly Standing[],
  players: readonly PlayerStanding[],
  solo: boolean,
): WinnerCard | null {
  const first = table[0];
  if (!first) return null;
  const mvp = mvpOf(players);
  if (solo) return { kind: 'solo', team: first, mvp };
  if (winners.length > 1) return { kind: 'tie', teams: [...winners], mvp };
  const team = winners[0] ?? first;
  const runnerUp = table.find((row) => row.teamId !== team.teamId) ?? null;
  return { kind: 'win', team, runnerUp, mvp };
}
