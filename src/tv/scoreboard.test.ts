import type { PoolCard } from '@/game/cardDrawer';
import { createRound, start, resolveCard } from '@/game/round';
import { seededRandom } from '@/game/random';
import { beginMatch, createTournament, nextMatch, matchTeams } from '@/game/tournament';
import { beginRound, completeRound, createSession } from '@/game/session';
import { makeJustPlayTeam, makeTeams } from '@/game/teams';
import { defaultSettings, type RoundResult, type Session } from '@/game/types';
import { buildTvPayload, formatClock, type TvInput } from './scoreboard';

const NOW = '2026-12-23T00:00:00.000Z';
const idleRound = createRound(60_000, { seen: [], reshuffleCount: 0 });
const pool: PoolCard[] = ['Volcano', 'Penguin', 'Rocket'].map((text, i) => ({
  deckId: 'dk_a',
  cardId: `c${i}`,
  text,
  note: null,
  accentColor: '#000000',
}));

const got = (n: number): RoundResult[] =>
  Array.from({ length: n }, (_, i) => ({ cardId: `dk_a/x${i}`, outcome: 'correct' as const, atMs: i }));

function game(rounds: number[] = [], settings = defaultSettings): Session {
  let session = createSession({ id: 'ses_1', deckIds: ['dk_a'], teams: makeTeams(2), settings, now: NOW });
  for (const score of rounds) {
    session = beginRound(session, `rnd_${Math.random()}`, NOW);
    session = completeRound(session, { results: got(score), seenCardIds: [], now: NOW });
  }
  return session;
}

const input = (over: Partial<TvInput>): TvInput => ({
  session: null,
  roundState: idleRound,
  poolExhausted: false,
  tournament: null,
  onBracket: false,
  now: 0,
  ...over,
});

describe('formatClock', () => {
  it('rounds up to whole seconds', () => {
    expect(formatClock(42_100)).toBe('0:43');
    expect(formatClock(60_000)).toBe('1:00');
    expect(formatClock(0)).toBe('0:00');
  });
});

describe('buildTvPayload', () => {
  it('shows the app name with no game', () => {
    expect(buildTvPayload(input({}))).toMatchObject({ headline: 'Charades', rows: [] });
  });

  it('shows who is up between rounds', () => {
    const payload = buildTvPayload(input({ session: game([3]) }));
    expect(payload.headline).toBe('Up next: Blues');
    expect(payload.rows.map((r) => [r.name, r.score])).toEqual([
      ['Reds', 3],
      ['Blues', 0],
    ]);
  });

  it('counts the live round and ticks the clock, but never shows the card', () => {
    let session = game();
    session = beginRound(session, 'rnd_live', NOW);
    let state = start(idleRound, pool, 1_000);
    state = resolveCard(state, pool, 'correct', 5_000);
    const payload = buildTvPayload(input({ session, roundState: state, now: 18_500 }));

    expect(payload.headline).toBe('Reds are playing');
    expect(payload.detail).toBe('1 got');
    expect(payload.clock).toBe('0:43');
    expect(payload.rows.find((r) => r.name === 'Reds')).toMatchObject({ score: 1, active: true });
    const shown = JSON.stringify(payload);
    for (const card of ['Volcano', 'Penguin', 'Rocket']) expect(shown).not.toContain(card);
  });

  it('celebrates a winner', () => {
    const session = game([5, 2], { ...defaultSettings, winCondition: { kind: 'rounds', count: 1 } });
    const payload = buildTvPayload(input({ session }));
    expect(payload).toMatchObject({ headline: 'Reds win!', celebrate: true });
    expect(payload.rows[0]).toMatchObject({ name: 'Reds', winner: true });
  });

  it('lists players when everyone plays as one team', () => {
    let session = createSession({
      id: 'ses_solo',
      deckIds: ['dk_a'],
      teams: [makeJustPlayTeam(['Sam', 'Alex'])],
      settings: defaultSettings,
      now: NOW,
    });
    session = beginRound(session, 'rnd_1', NOW);
    session = completeRound(session, { results: got(4), seenCardIds: [], now: NOW });
    const payload = buildTvPayload(input({ session }));
    expect(payload.rows.map((r) => r.name)).toEqual(['Sam']);
    expect(payload.headline).toBe('Alex has the phone');
  });

  it('counts the streak bonus live, so the score does not jump when the round is saved', () => {
    let session = game([], { ...defaultSettings, streakBonus: true });
    session = beginRound(session, 'rnd_live', NOW);
    let state = start(idleRound, pool, 1_000);
    for (let i = 0; i < 5; i += 1) state = resolveCard(state, pool, 'correct', 2_000 + i * 1_000);
    const payload = buildTvPayload(input({ session, roundState: state, now: 8_000 }));
    // Five in a row, plus a bonus point.
    expect(payload.rows.find((r) => r.name === 'Reds')).toMatchObject({ score: 6 });
  });

  it('shows the total when everyone plays as one team with no names', () => {
    let session = createSession({ id: 'ses_solo', deckIds: ['dk_a'], teams: [makeJustPlayTeam()], settings: defaultSettings, now: NOW });
    session = beginRound(session, 'rnd_1', NOW);
    session = completeRound(session, { results: got(4), seenCardIds: [], now: NOW });
    const payload = buildTvPayload(input({ session }));
    expect(payload.rows.map((r) => r.score)).toEqual([4]);
  });

  describe('in a tournament', () => {
    const tournament = createTournament({
      id: 'trn_1',
      teams: makeTeams(4),
      deckIds: ['dk_a'],
      settings: { ...defaultSettings, winCondition: { kind: 'rounds', count: 1 } },
      now: NOW,
      random: seededRandom(7),
    });

    it('shows the next match on the bracket', () => {
      const pair = matchTeams(tournament, nextMatch(tournament)!)!;
      const payload = buildTvPayload(input({ tournament, onBracket: true }));
      expect(payload.title).toBe('Semi-finals · Match 1 of 3');
      expect(payload.headline).toBe(`Next match: ${pair[0].name} v ${pair[1].name}`);
    });

    it('names the stage during a match and who goes through', () => {
      const match = nextMatch(tournament)!;
      const pair = matchTeams(tournament, match)!;
      let session = createSession({ id: 'ses_m1', deckIds: ['dk_a'], teams: pair, settings: tournament.settings, now: NOW });
      for (const score of [4, 1]) {
        session = beginRound(session, `rnd_${score}`, NOW);
        session = completeRound(session, { results: got(score), seenCardIds: [], now: NOW });
      }
      const linked = beginMatch(tournament, match.id, session.id);
      const payload = buildTvPayload(input({ session, tournament: linked }));
      expect(payload.title).toBe('Semi-finals · Match 1 of 3');
      expect(payload.headline).toBe(`${pair[0].name} go through!`);
    });
  });
});
