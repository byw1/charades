import { strokePath } from './draw';

describe('strokePath', () => {
  it('is empty for no points', () => {
    expect(strokePath([])).toBe('');
  });

  it('leaves a dot for a single touch', () => {
    expect(strokePath([{ x: 3, y: 4 }])).toBe('M3 4 L3 4');
  });

  it('joins the points with straight lines, to a tenth of a point', () => {
    expect(strokePath([{ x: 0, y: 0 }, { x: 10.04, y: 5.26 }, { x: 20, y: 0 }])).toBe('M0 0 L10 5.3 L20 0');
  });
});
