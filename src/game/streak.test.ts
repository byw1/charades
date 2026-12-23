import { clockBeat } from './clock';
import { currentStreak, justEarnedStreakBonus, streakBonusPoints } from './streak';
import type { RoundResult } from './types';

const r = (outcome: RoundResult['outcome']): RoundResult => ({ cardId: 'x', outcome, atMs: 0 });

describe('currentStreak', () => {
  it('is zero with no answers', () => expect(currentStreak([])).toBe(0));
  it('counts the trailing run of correct answers', () => {
    expect(currentStreak([r('correct'), r('pass'), r('correct'), r('correct'), r('correct')])).toBe(3);
  });
  it('resets on a pass', () => expect(currentStreak([r('correct'), r('correct'), r('pass')])).toBe(0));
});

const run = (pattern: string) => [...pattern].map((c) => r(c === 'c' ? 'correct' : 'pass'));

describe('streakBonusPoints', () => {
  it('is zero short of five in a row', () => expect(streakBonusPoints(run('ccccpcccc'))).toBe(0));
  it('earns one per five in a row', () => {
    expect(streakBonusPoints(run('ccccc'))).toBe(1);
    expect(streakBonusPoints(run('cccccccccc'))).toBe(2);
    expect(streakBonusPoints(run('ccccccccc'))).toBe(1);
  });
  it('starts again after a pass', () => expect(streakBonusPoints(run('cccpccccc'))).toBe(1));
});

describe('justEarnedStreakBonus', () => {
  it('fires on the fifth and tenth in a row only', () => {
    expect(justEarnedStreakBonus(run('cccc'))).toBe(false);
    expect(justEarnedStreakBonus(run('ccccc'))).toBe(true);
    expect(justEarnedStreakBonus(run('cccccc'))).toBe(false);
    expect(justEarnedStreakBonus(run('cccccccccc'))).toBe(true);
    expect(justEarnedStreakBonus(run('cccccp'))).toBe(false);
  });
});

describe('clockBeat', () => {
  it('sleeps until the warning window', () => {
    expect(clockBeat(60_000)).toEqual({ closingSecond: null, nextInMs: 50_000 });
  });
  it('wakes on each closing second', () => {
    expect(clockBeat(10_000)).toEqual({ closingSecond: 10, nextInMs: 1_000 });
    expect(clockBeat(4_300)).toEqual({ closingSecond: 5, nextInMs: 300 });
    expect(clockBeat(1)).toEqual({ closingSecond: 1, nextInMs: 1 });
  });
  it('is done at zero', () => expect(clockBeat(0)).toEqual({ closingSecond: 0, nextInMs: 0 }));
});
