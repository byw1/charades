import { swipeOutcome, tapOutcome } from './swipe';

describe('swipeOutcome', () => {
  it('reads a swipe up as got it and down as a pass', () => {
    expect(swipeOutcome(0, -120)).toBe('correct');
    expect(swipeOutcome(5, 120)).toBe('pass');
  });

  it('counts a short, easy swipe', () => {
    expect(swipeOutcome(0, -45)).toBe('correct');
    expect(swipeOutcome(20, 42)).toBe('pass');
  });

  it('ignores a tap or a short nudge', () => {
    expect(swipeOutcome(0, 0)).toBeNull();
    expect(swipeOutcome(0, -15)).toBeNull();
  });

  it('ignores a mostly sideways brush', () => {
    expect(swipeOutcome(150, -80)).toBeNull();
  });

  it('takes a diagonal that is still more up than across', () => {
    expect(swipeOutcome(50, -60)).toBe('correct');
  });

  it('takes a short fast flick', () => {
    expect(swipeOutcome(0, -25, -1.2)).toBe('correct');
    expect(swipeOutcome(0, -25, -0.1)).toBeNull();
  });
});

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
