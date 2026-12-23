import { clockBeat } from './clock';
import { currentStreak } from './streak';
import type { RoundResult } from './types';

const r = (outcome: RoundResult['outcome']): RoundResult => ({ cardId: 'x', outcome, atMs: 0 });

describe('currentStreak', () => {
  it('is zero with no answers', () => expect(currentStreak([])).toBe(0));
  it('counts the trailing run of correct answers', () => {
    expect(currentStreak([r('correct'), r('pass'), r('correct'), r('correct'), r('correct')])).toBe(3);
  });
  it('resets on a pass', () => expect(currentStreak([r('correct'), r('correct'), r('pass')])).toBe(0));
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
