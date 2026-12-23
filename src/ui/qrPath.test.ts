import { create } from 'qrcode/lib/core/qrcode';
import { qrPath } from './qrPath';

/** Rebuilds the module grid from the path, to check it against the encoder. */
function rasterize(d: string, size: number): number[] {
  const grid = new Array<number>(size * size).fill(0);
  for (const match of d.matchAll(/M(\d+) (\d+)h(\d+)v1h-\d+z/g)) {
    const [x, y, w] = [Number(match[1]), Number(match[2]), Number(match[3])];
    for (let i = 0; i < w; i++) grid[y * size + x + i] = 1;
  }
  return grid;
}

describe('qrPath', () => {
  it.each([
    ['short', 'https://bywilliaml.com/charades'],
    ['long', 'x'.repeat(900)],
  ])('draws exactly the dark modules of a %s code', (_label, value) => {
    const { modules, d } = qrPath(value, 'L');
    const expected = Array.from(create(value, { errorCorrectionLevel: 'L' }).modules.data);
    expect(rasterize(d, modules)).toEqual(expected);
  });

  it('merges a row of dark modules into one rectangle', () => {
    const { d } = qrPath('a', 'L');
    // The finder pattern's top edge is seven dark modules in a row.
    expect(d.startsWith('M0 0h7v1h-7z')).toBe(true);
  });
});
