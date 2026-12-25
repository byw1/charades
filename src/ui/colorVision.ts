import { parseHexColor } from './contrast';

/**
 * Colour-blindness simulation, so tests can check two colours stay apart.
 *
 * Machado, Oliveira & Fernandes (2009) matrices at full severity, applied in
 * linear sRGB, then compared as CIE76 ΔE in Lab. Around 2 is the smallest
 * difference anyone notices; colours meant to be told apart at a glance
 * across a room want well over 20.
 */
export type Vision = 'typical' | 'deuteranopia' | 'protanopia' | 'tritanopia';
export const VISIONS: readonly Vision[] = ['typical', 'deuteranopia', 'protanopia', 'tritanopia'];

type Matrix = readonly [readonly [number, number, number], readonly [number, number, number], readonly [number, number, number]];

const MATRICES: Record<Exclude<Vision, 'typical'>, Matrix> = {
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  tritanopia: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
};

type Linear = [number, number, number];

function toLinear(hex: string): Linear {
  const rgb = parseHexColor(hex) ?? { r: 0, g: 0, b: 0 };
  const channel = (value: number) => {
    const s = value / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return [channel(rgb.r), channel(rgb.g), channel(rgb.b)];
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** The colour as seen with the given vision, in linear sRGB. */
export function simulate(hex: string, vision: Vision): Linear {
  const linear = toLinear(hex);
  if (vision === 'typical') return linear;
  const m = MATRICES[vision];
  return m.map((row) => clamp(row[0] * linear[0] + row[1] * linear[1] + row[2] * linear[2])) as Linear;
}

function toLab([r, g, b]: Linear): [number, number, number] {
  const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}

/** How different two colours look with the given vision (CIE76 ΔE). */
export function difference(a: string, b: string, vision: Vision): number {
  const [l1, a1, b1] = toLab(simulate(a, vision));
  const [l2, a2, b2] = toLab(simulate(b, vision));
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
}

/** The closest pair in a set, across every kind of vision. */
export function closestPair(colors: readonly string[]): { delta: number; a: string; b: string; vision: Vision } {
  let worst = { delta: Infinity, a: '', b: '', vision: 'typical' as Vision };
  for (const vision of VISIONS) {
    for (let i = 0; i < colors.length; i++) {
      for (let j = i + 1; j < colors.length; j++) {
        const delta = difference(colors[i]!, colors[j]!, vision);
        if (delta < worst.delta) worst = { delta, a: colors[i]!, b: colors[j]!, vision };
      }
    }
  }
  return worst;
}
