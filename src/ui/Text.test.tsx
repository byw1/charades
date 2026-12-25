import { LARGER_TEXT_SCALE, readingTextGrowth, textScaling } from './Text';

describe('textScaling', () => {
  it('leaves text alone without Larger text', () => {
    expect(textScaling('body', false)).toEqual({ scale: 1, maxMultiplier: 1.6 });
    expect(textScaling('hero', false)).toEqual({ scale: 1, maxMultiplier: 1.2 });
  });

  it('grows reading text with Larger text, never headlines', () => {
    expect(textScaling('body', true).scale).toBe(LARGER_TEXT_SCALE);
    expect(textScaling('caption', true).scale).toBe(LARGER_TEXT_SCALE);
    expect(textScaling('title', true)).toEqual({ scale: 1, maxMultiplier: 1.2 });
  });

  it.each(['body', 'label', 'caption', 'heading', 'overline'] as const)(
    'never makes %s bigger than the largest phone text size already could',
    (variant) => {
      const off = textScaling(variant, false);
      const on = textScaling(variant, true);
      expect(on.scale * on.maxMultiplier).toBeCloseTo(off.scale * off.maxMultiplier);
    },
  );
});

describe('readingTextGrowth', () => {
  it('combines the phone text size with Larger text, up to the cap', () => {
    expect(readingTextGrowth(1, false)).toBe(1);
    expect(readingTextGrowth(1, true)).toBe(LARGER_TEXT_SCALE);
    expect(readingTextGrowth(1.2, false)).toBeCloseTo(1.2);
    expect(readingTextGrowth(3, false)).toBeCloseTo(1.6);
    expect(readingTextGrowth(3, true)).toBeCloseTo(1.6);
  });
});
