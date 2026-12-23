import { cardExitDirection } from './cardExit';

describe('cardExitDirection', () => {
  it('follows the tip when tilting', () => {
    expect(cardExitDirection('tilt', 'correct')).toBe('down');
    expect(cardExitDirection('tilt', 'pass')).toBe('up');
  });

  it('follows the finger when swiping or tapping', () => {
    expect(cardExitDirection('swipe', 'correct')).toBe('up');
    expect(cardExitDirection('swipe', 'pass')).toBe('down');
    expect(cardExitDirection('tap', 'correct')).toBe('up');
    expect(cardExitDirection('tap', 'pass')).toBe('down');
  });
});
