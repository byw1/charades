import { tapOutcome, throwOutcome } from './swipe';

describe('tapOutcome', () => {
  it('reads the top half as got it and the bottom half as a pass', () => {
    expect(tapOutcome(0, 0, 80, 100, 800)).toBe('correct');
    expect(tapOutcome(2, 3, 80, 700, 800)).toBe('pass');
  });

  it('ignores a touch that moved or lingered', () => {
    expect(tapOutcome(0, 30, 80, 100, 800)).toBeNull();
    expect(tapOutcome(0, 0, 900, 100, 800)).toBeNull();
  });
});

describe('throwOutcome', () => {
  it('throws right or up for got it, left or down to pass', () => {
    expect(throwOutcome(120, 10)).toEqual({ outcome: 'correct', direction: 'right' });
    expect(throwOutcome(-120, 10)).toEqual({ outcome: 'pass', direction: 'left' });
    expect(throwOutcome(10, -120)).toEqual({ outcome: 'correct', direction: 'up' });
    expect(throwOutcome(10, 120)).toEqual({ outcome: 'pass', direction: 'down' });
  });

  it('springs back from a short, slow drag', () => {
    expect(throwOutcome(40, 10, 0.1, 0)).toBeNull();
  });

  it('throws on a short flick', () => {
    expect(throwOutcome(30, 0, 0.9, 0)).toEqual({ outcome: 'correct', direction: 'right' });
  });

  it('goes the way a card was flung, not the way it was first pulled', () => {
    expect(throwOutcome(40, 0, -1.2, 0)).toEqual({ outcome: 'pass', direction: 'left' });
  });
});
