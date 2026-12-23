import { cardExitDirection } from './cardExit';

describe('cardExitDirection', () => {
  it('follows the tip when tilted', () => {
    expect(cardExitDirection('tilt', 'correct')).toBe('down');
    expect(cardExitDirection('tilt', 'pass')).toBe('up');
  });

  it('follows the finger when swiped or tapped', () => {
    expect(cardExitDirection('finger', 'correct')).toBe('up');
    expect(cardExitDirection('finger', 'pass')).toBe('down');
  });
});
