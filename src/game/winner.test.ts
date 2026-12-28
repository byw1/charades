import type { PlayerStanding, Standing } from './scoring';
import { mvpOf, winnerCard } from './winner';

const team = (teamId: string, score: number): Standing => ({
  teamId,
  teamName: teamId,
  teamColor: '#000000',
  correct: score,
  passed: 0,
  score,
  roundsPlayed: 2,
});

const player = (playerName: string, score: number): PlayerStanding => ({
  playerName,
  teamId: 'a',
  correct: score,
  passed: 0,
  score,
  roundsPlayed: 1,
});

describe('winnerCard', () => {
  it('shows one winner against the runner-up', () => {
    const table = [team('a', 12), team('b', 9), team('c', 4)];
    expect(winnerCard(table, [table[0]!], [], false)).toEqual({ kind: 'win', team: table[0], runnerUp: table[1], mvp: null });
  });

  it('shows every team sharing the top score as a tie', () => {
    const table = [team('a', 10), team('b', 10), team('c', 3)];
    const card = winnerCard(table, [table[0]!, table[1]!], [], false);
    expect(card).toMatchObject({ kind: 'tie', teams: [table[0], table[1]] });
  });

  it('shows the total when everyone played as one team', () => {
    const table = [team('solo', 17)];
    expect(winnerCard(table, table, [player('Sam', 9), player('Ana', 8)], true)).toEqual({
      kind: 'solo',
      team: table[0],
      mvp: player('Sam', 9),
    });
  });

  it('has nothing to show with no teams', () => {
    expect(winnerCard([], [], [], false)).toBeNull();
  });
});

describe('mvpOf', () => {
  it('crowns the top scorer', () => {
    expect(mvpOf([player('Ana', 3), player('Sam', 7)])?.playerName).toBe('Sam');
  });

  it('crowns nobody on a shared top score or no points', () => {
    expect(mvpOf([player('Ana', 5), player('Sam', 5)])).toBeNull();
    expect(mvpOf([player('Ana', 0)])).toBeNull();
    expect(mvpOf([])).toBeNull();
  });
});
