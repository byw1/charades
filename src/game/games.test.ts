import { ALL_PLAY_ONE_IN, isAllPlayCard, stolenCounts } from './allPlay';
import { createPool, type PoolCard } from './cardDrawer';
import { fuseMs, holder, hotPotatoPoints, MIN_FUSE_SECONDS } from './hotPotato';
import { FREEZE_MS, powerUpsLeft, powerUpsOn } from './powerUps';
import { seededRandom } from './random';
import { armDouble, createRound, elapsedMs, end, freeze, isFrozen, resolveCard, start, tick } from './round';
import { evaluateWinCondition, roundPoints, roundScore, standings, withOutcome } from './scoring';
import { createSession } from './session';
import { SPEED_RUN_CARDS, speedRunBonus, speedRunCardsLeft, speedRunClearedAtMs } from './speedRun';
import { currentStreak, streakBonusPoints } from './streak';
import { defaultSettings, settingsForMode, type Round, type RoundResult, type Session, type Team } from './types';
import { parseSession } from '@/storage/sessionSchema';

const teams: Team[] = [
  { id: 't1', name: 'Reds', color: '#FF3B47', playerNames: [], nextPlayerIndex: 0 },
  { id: 't2', name: 'Blues', color: '#2EA8FF', playerNames: [], nextPlayerIndex: 0 },
  { id: 't3', name: 'Greens', color: '#2EE86F', playerNames: [], nextPlayerIndex: 0 },
];

function pool(count: number): PoolCard[] {
  return createPool(
    [{ id: 'dck', accentColor: '#000', cards: Array.from({ length: count }, (_, i) => ({ id: `c${i}`, text: `Card ${i}`, note: null })) }],
    { seed: 1 },
  );
}

const got = (atMs = 0, extra: Partial<RoundResult> = {}): RoundResult => ({ cardId: `x${Math.random()}`, outcome: 'correct', atMs, ...extra });
const passed = (extra: Partial<RoundResult> = {}): RoundResult => ({ cardId: `p${Math.random()}`, outcome: 'pass', atMs: 0, ...extra });

function round(teamId: string, results: RoundResult[], extra: Partial<Round> = {}): Round {
  return { id: `r${Math.random()}`, teamId, playerName: null, startedAt: '', endedAt: 'done', results, ...extra };
}

function game(settings = defaultSettings, rounds: Round[] = [], teamList = teams.slice(0, 2)): Session {
  return { ...createSession({ id: 's', deckIds: ['dck'], teams: teamList, settings, now: '' }), rounds };
}

describe('speed run', () => {
  it('ends the round the moment the tenth card is got', () => {
    const cards = pool(30);
    let state = start(createRound(120_000, { seen: [], reshuffleCount: 0 }, { targetCorrect: SPEED_RUN_CARDS }), cards, 0);
    for (let i = 1; i <= 9; i += 1) state = resolveCard(state, cards, 'correct', i * 1000);
    state = resolveCard(state, cards, 'pass', 9_500);
    expect(state.phase).toBe('running');
    state = resolveCard(state, cards, 'correct', 30_000);
    expect(state.phase).toBe('ended');
    expect(state.cleared).toBe(true);
    expect(state.timedOut).toBe(false);
  });

  it('turns every whole second to spare into a point', () => {
    const results = Array.from({ length: 10 }, (_, i) => got((i + 1) * 4_000)); // cleared at 40s
    expect(speedRunClearedAtMs(results)).toBe(40_000);
    expect(speedRunBonus({ results, speedRunMs: 120_000 })).toBe(80);
    expect(roundScore({ results, speedRunMs: 120_000 }, 0)).toBe(90);
  });

  it('gives no bonus to a run that ran out of time, but keeps its cards', () => {
    const results = [got(1_000), got(2_000), passed()];
    expect(speedRunCardsLeft(results)).toBe(8);
    expect(speedRunBonus({ results, speedRunMs: 120_000 })).toBe(0);
    expect(roundScore({ results, speedRunMs: 120_000 }, 0)).toBe(2);
  });

  it('has a longer time limit than a normal round', () => {
    expect(settingsForMode('speedRun').roundSeconds).toBeGreaterThan(defaultSettings.roundSeconds);
  });
});

describe('hot potato', () => {
  it('hides a fuse between half and one and a half rounds, never too short', () => {
    const random = seededRandom(4);
    for (let i = 0; i < 200; i += 1) {
      const ms = fuseMs(60, random);
      expect(ms).toBeGreaterThanOrEqual(30_000);
      expect(ms).toBeLessThanOrEqual(90_000);
    }
    expect(fuseMs(10, () => 0)).toBe(MIN_FUSE_SECONDS * 1000);
  });

  it('passes the phone to the next team on every card got, not on a pass', () => {
    expect(holder(teams, 't1', [])?.id).toBe('t1');
    expect(holder(teams, 't1', [got()])?.id).toBe('t2');
    expect(holder(teams, 't1', [got(), passed()])?.id).toBe('t2');
    expect(holder(teams, 't2', [got(), got()])?.id).toBe('t1');
  });

  it('gives every team but the one left holding it a point', () => {
    const blown = round('t1', [got(), got()], { hotPotato: true });
    expect([...hotPotatoPoints(blown, teams)]).toEqual([
      ['t1', 1],
      ['t2', 1],
    ]);
    // Ended by hand, the fuse never blew.
    expect(hotPotatoPoints(round('t1', [got()]), teams).size).toBe(0);
    // One group, no teams to score.
    expect(hotPotatoPoints(blown, teams.slice(0, 1)).size).toBe(0);
  });

  it('counts each round as a go for every team in the standings', () => {
    const settings = settingsForMode('hotPotato');
    const s = game(settings, [round('t1', [got()], { hotPotato: true }), round('t2', [got()], { hotPotato: true })]);
    const table = standings(s);
    // Round one: t2 left holding it, t1 scores. Round two: t1 left holding it, t2 scores.
    expect(table.map((row) => [row.teamId, row.score, row.roundsPlayed])).toEqual([
      ['t1', 1, 2],
      ['t2', 1, 2],
    ]);
    expect(evaluateWinCondition({ ...s, settings: { ...settings, winCondition: { kind: 'rounds', count: 2 } } }).over).toBe(true);
  });

  it('marks a round the clock ended as timed out, and one ended by hand as not', () => {
    const cards = pool(10);
    const running = start(createRound(30_000, { seen: [], reshuffleCount: 0 }), cards, 0);
    expect(tick(running, 30_000).timedOut).toBe(true);
    expect(end(running, 10_000).timedOut).toBe(false);
  });
});

describe('all-play cards', () => {
  it('is never the first card, and comes up about one card in six', () => {
    expect(isAllPlayCard('rnd_a', 0)).toBe(false);
    let count = 0;
    for (let r = 0; r < 100; r += 1) for (let i = 1; i <= 20; i += 1) if (isAllPlayCard(`rnd_${r}`, i)) count += 1;
    expect(count / 2000).toBeGreaterThan(1 / ALL_PLAY_ONE_IN - 0.04);
    expect(count / 2000).toBeLessThan(1 / ALL_PLAY_ONE_IN + 0.04);
    expect(isAllPlayCard('rnd_x', 5)).toBe(isAllPlayCard('rnd_x', 5));
  });

  it('gives a stolen card to the team that stole it, not the one playing', () => {
    const r = round('t1', [got(), got(0, { allPlay: true, stolenBy: 't2' }), got(0, { allPlay: true })]);
    expect(roundScore(r, 0)).toBe(2);
    expect([...stolenCounts(r.results)]).toEqual([['t2', 1]]);
    const s = game({ ...defaultSettings, allPlay: true }, [r]);
    expect(Object.fromEntries(roundPoints(r, s))).toEqual({ t1: 2, t2: 1 });
    expect(standings(s).map((row) => [row.teamId, row.score, row.correct])).toEqual([
      ['t1', 2, 2],
      ['t2', 1, 1],
    ]);
  });

  it('records the steal on the round result', () => {
    const cards = pool(10);
    let state = start(createRound(60_000, { seen: [], reshuffleCount: 0 }), cards, 0);
    state = resolveCard(state, cards, 'correct', 1_000, { allPlay: true, stolenBy: 't2' });
    expect(state.results[0]).toMatchObject({ allPlay: true, stolenBy: 't2' });
  });

  it('breaks the playing team’s streak when another team steals', () => {
    expect(currentStreak([got(), got(), got(0, { stolenBy: 't2' })])).toBe(0);
  });
});

describe('power-ups', () => {
  const cards = pool(20);
  const running = () => start(createRound(60_000, { seen: [], reshuffleCount: 0 }), cards, 0);

  it('freezes the clock for ten seconds, once', () => {
    const frozen = freeze(running(), 20_000, FREEZE_MS);
    expect(isFrozen(frozen, 25_000)).toBe(true);
    expect(elapsedMs(frozen, 25_000)).toBe(20_000);
    expect(elapsedMs(frozen, 35_000)).toBe(25_000);
    expect(isFrozen(frozen, 35_000)).toBe(false);
    expect(freeze(frozen, 40_000, FREEZE_MS)).toBe(frozen);
    expect(frozen.usedPowerUps).toEqual(['freeze']);
  });

  it('does not let time run out during a freeze', () => {
    const frozen = freeze(running(), 55_000, FREEZE_MS);
    expect(tick(frozen, 62_000).phase).toBe('running');
    expect(tick(frozen, 70_000).phase).toBe('ended');
  });

  it('doubles the next card the team gets, not a pass or a steal', () => {
    let state = armDouble(running());
    state = resolveCard(state, cards, 'pass', 1_000);
    state = resolveCard(state, cards, 'correct', 2_000, { allPlay: true, stolenBy: 't2' });
    state = resolveCard(state, cards, 'correct', 3_000);
    state = resolveCard(state, cards, 'correct', 4_000);
    expect(state.results.map((r) => r.powerUp ?? null)).toEqual([null, null, 'double', null]);
    expect(roundScore({ results: state.results }, 1)).toBe(-1 + 2 + 1);
  });

  it('skips a card for free, without breaking a streak', () => {
    let state = running();
    state = resolveCard(state, cards, 'correct', 1_000);
    state = resolveCard(state, cards, 'pass', 2_000, { skip: true });
    state = resolveCard(state, cards, 'correct', 3_000);
    // A second skip is only a pass.
    state = resolveCard(state, cards, 'pass', 4_000, { skip: true });
    expect(state.results.map((r) => r.powerUp ?? null)).toEqual([null, 'skip', null, null]);
    expect(roundScore({ results: state.results }, 1)).toBe(2 - 1);
    expect(currentStreak(state.results.slice(0, 3))).toBe(2);
    expect(streakBonusPoints([got(), got(), passed({ powerUp: 'skip' }), got(), got(), got()])).toBe(1);
  });

  it('counts what each team has left from the rounds it played', () => {
    const rounds = [
      { teamId: 't1', powerUps: ['skip' as const], endedAt: 'x' },
      { teamId: 't2', powerUps: ['freeze' as const], endedAt: 'x' },
    ];
    expect(powerUpsLeft(rounds, 't1')).toEqual({ skip: 0, freeze: 1, double: 1 });
    expect(powerUpsLeft(rounds, 't1', ['double'])).toEqual({ skip: 0, freeze: 1, double: 0 });
    expect(powerUpsLeft(rounds, 't3')).toEqual({ skip: 1, freeze: 1, double: 1 });
  });

  it('is off in hot potato, which has no clock to freeze', () => {
    expect(powerUpsOn({ settings: { ...defaultSettings, powerUps: true } })).toBe(true);
    expect(powerUpsOn({ settings: { ...settingsForMode('hotPotato'), powerUps: true } })).toBe(false);
  });
});

describe('recap edits', () => {
  it('drops a steal or a double from a card taken back, and a skip from a card given', () => {
    expect(withOutcome(got(0, { stolenBy: 't2', allPlay: true }), 'pass')).not.toHaveProperty('stolenBy');
    expect(withOutcome(got(0, { powerUp: 'double' }), 'pass')).not.toHaveProperty('powerUp');
    expect(withOutcome(passed({ powerUp: 'skip' }), 'correct')).not.toHaveProperty('powerUp');
    expect(withOutcome(passed({ busted: 'word' }), 'correct')).not.toHaveProperty('busted');
  });
});

describe('saved games', () => {
  it('keeps the new modes, rules, steals and power-ups through a save', () => {
    const s = game({ ...settingsForMode('speedRun'), allPlay: true, powerUps: true }, [
      round('t1', [got(1_000, { allPlay: true, stolenBy: 't2' }), got(2_000, { powerUp: 'double' }), passed({ powerUp: 'skip' })], {
        powerUps: ['skip', 'double', 'freeze'],
        speedRunMs: 120_000,
      }),
      round('t2', [got()], { hotPotato: true }),
    ]);
    const back = parseSession(JSON.stringify(s));
    expect(back?.settings).toMatchObject({ mode: 'speedRun', allPlay: true, powerUps: true });
    expect(back?.rounds).toEqual(s.rounds);
  });
});
