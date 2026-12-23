import { seededRandom } from './random';
import { beginRound, completeRound, createSession } from './session';
import { makeTeams } from './teams';
import {
  beginMatch,
  champion,
  createTournament,
  matchResult,
  matchTeams,
  nextMatch,
  parseTournament,
  playableMatches,
  recordMatch,
  roundStage,
  seedOrder,
  tournamentProgress,
  tournamentSettings,
  withTiebreak,
  type Tournament,
} from './tournament';
import { defaultSettings, type RoundResult, type Session } from './types';

const NOW = '2026-12-23T00:00:00.000Z';

function make(teamCount: number, seed = 1): Tournament {
  return createTournament({
    id: 'trn_test',
    teams: makeTeams(teamCount),
    deckIds: ['dk_a'],
    settings: { ...defaultSettings, winCondition: { kind: 'rounds', count: 1 } },
    now: NOW,
    random: seededRandom(seed),
  });
}

const got = (n: number): RoundResult[] =>
  Array.from({ length: n }, (_, i) => ({ cardId: `dk_a/c${i}`, outcome: 'correct' as const, atMs: i }));

/** Plays one round per team with the given scores, in team order. */
function playMatch(tournament: Tournament, scores: [number, number], sessionId = `ses_${Math.random()}`) {
  const match = nextMatch(tournament)!;
  const teams = matchTeams(tournament, match)!;
  let session: Session = createSession({
    id: sessionId,
    deckIds: tournament.deckIds,
    teams,
    settings: tournament.settings,
    now: NOW,
  });
  for (const score of scores) {
    session = beginRound(session, `rnd_${Math.random()}`, NOW);
    session = completeRound(session, { results: got(score), seenCardIds: [], now: NOW });
  }
  const begun = beginMatch(tournament, match.id, session.id);
  return { tournament: begun, session, match, teams };
}

describe('seedOrder', () => {
  it('keeps the top two seeds apart until the final', () => {
    expect(seedOrder(4)).toEqual([1, 4, 2, 3]);
    expect(seedOrder(8)).toEqual([1, 8, 4, 5, 2, 7, 3, 6]);
  });
});

describe('createTournament', () => {
  it.each([3, 4, 5, 6])('has one fewer real match than the %i teams', (count) => {
    const t = make(count);
    expect(playableMatches(t)).toHaveLength(count - 1);
    expect(t.teams).toHaveLength(count);
  });

  it('gives three teams one semi-final and a bye straight into the final', () => {
    const t = make(3);
    const semis = t.matches.filter((m) => m.round === 0);
    expect(semis.filter((m) => m.bye)).toHaveLength(1);
    const final = t.matches.find((m) => m.round === 1)!;
    // The bye team is already waiting.
    expect([final.teamA, final.teamB].filter(Boolean)).toHaveLength(1);
    expect(roundStage(t, 1)).toBe('final');
    expect(roundStage(t, 0)).toBe('semi');
  });

  it('never gives a team two byes or pairs two byes', () => {
    for (const count of [3, 5, 6]) {
      const t = make(count);
      for (const m of t.matches.filter((x) => x.round === 0)) {
        expect(m.teamA !== null || m.teamB !== null).toBe(true);
      }
    }
  });

  it('labels a six-team bracket quarter, semi, final', () => {
    const t = make(6);
    expect([0, 1, 2].map((r) => roundStage(t, r))).toEqual(['quarter', 'semi', 'final']);
  });

  it('draws the seeds at random', () => {
    const orders = new Set([1, 2, 3, 4, 5, 6].map((seed) => make(4, seed).teams.map((x) => x.id).join()));
    expect(orders.size).toBeGreaterThan(1);
  });

  it('refuses fewer than three teams', () => {
    expect(() => make(2)).toThrow();
  });
});

describe('tournamentSettings', () => {
  it('turns open-ended games into a fixed number of rounds', () => {
    expect(tournamentSettings({ ...defaultSettings, winCondition: { kind: 'endless' } }).winCondition).toEqual({
      kind: 'rounds',
      count: 2,
    });
    expect(tournamentSettings({ ...defaultSettings, winCondition: { kind: 'deckExhausted' } }).winCondition.kind).toBe(
      'rounds',
    );
  });

  it('keeps rounds and first-to targets', () => {
    const score = { kind: 'score', target: 10 } as const;
    expect(tournamentSettings({ ...defaultSettings, winCondition: score }).winCondition).toEqual(score);
  });

  it('plays three-round mode as classic', () => {
    expect(tournamentSettings({ ...defaultSettings, mode: 'threeRounds' }).mode).toBe('classic');
  });
});

describe('playing it out', () => {
  it('runs a four-team bracket to a champion', () => {
    let t = make(4);
    const order: string[] = [];

    while (nextMatch(t)) {
      const { tournament, session, teams } = playMatch(t, [3, 1]);
      t = recordMatch(tournament, session, NOW);
      order.push(teams[0].id);
    }

    expect(order).toHaveLength(3);
    // Team A wins every match, so the champion is whoever was first in the final.
    expect(champion(t)?.id).toBe(order[2]);
    expect(t.completedAt).toBe(NOW);
    expect(tournamentProgress(t)).toEqual({ played: 3, total: 3 });
  });

  it('puts the winner in the right slot of the next match', () => {
    let t = make(4);
    const first = playMatch(t, [0, 5]);
    t = recordMatch(first.tournament, first.session, NOW);
    const final = t.matches.find((m) => m.round === 1)!;
    expect(final.teamA).toBe(first.teams[1].id);
    expect(t.matches.find((m) => m.id === first.match.id)?.scores).toEqual({
      [first.teams[0].id]: 0,
      [first.teams[1].id]: 5,
    });
  });

  it('does not advance anyone from a tie', () => {
    const t = make(3);
    const { tournament, session } = playMatch(t, [2, 2]);
    expect(matchResult(session)).toEqual({ kind: 'tied' });
    expect(recordMatch(tournament, session, NOW)).toBe(tournament);
  });

  it('breaks a tie with one more round each', () => {
    const t = make(3);
    const played = playMatch(t, [2, 2]);
    let session = withTiebreak({ ...played.session, completedAt: NOW });
    expect(session.completedAt).toBeNull();
    expect(matchResult(session)).toEqual({ kind: 'playing' });

    session = beginRound(session, 'rnd_tb1', NOW);
    session = completeRound(session, { results: got(1), seenCardIds: [], now: NOW });
    expect(matchResult(session)).toEqual({ kind: 'playing' });
    session = beginRound(session, 'rnd_tb2', NOW);
    session = completeRound(session, { results: got(0), seenCardIds: [], now: NOW });

    const result = matchResult(session);
    expect(result.kind).toBe('won');
    const next = recordMatch(played.tournament, session, NOW);
    expect(next.matches.find((m) => m.id === played.match.id)?.winnerId).toBe(played.teams[0].id);
  });

  it('records a match only once', () => {
    const t = make(4);
    const { tournament, session } = playMatch(t, [3, 1]);
    const once = recordMatch(tournament, session, NOW);
    expect(recordMatch(once, session, NOW)).toBe(once);
  });

  it('carries each team’s player rotation into its next match', () => {
    const teams = makeTeams(3).map((team) => ({ ...team, playerNames: ['A', 'B', 'C'] }));
    let t = createTournament({ id: 'trn_x', teams, deckIds: ['dk_a'], settings: tournamentSettings({ ...defaultSettings, winCondition: { kind: 'rounds', count: 1 } }), now: NOW, random: seededRandom(3) });
    const { tournament, session, teams: playing } = playMatch(t, [4, 1]);
    t = recordMatch(tournament, session, NOW);
    expect(t.teams.find((x) => x.id === playing[0].id)?.nextPlayerIndex).toBe(1);
  });
});

describe('parseTournament', () => {
  it('round-trips', () => {
    const t = make(5);
    expect(parseTournament(JSON.stringify(t))).toEqual(t);
  });

  it('rejects junk', () => {
    expect(parseTournament(null)).toBeNull();
    expect(parseTournament('nope')).toBeNull();
    expect(parseTournament('{"id":1}')).toBeNull();
  });
});
