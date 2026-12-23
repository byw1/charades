import { create } from 'qrcode/lib/core/qrcode';

export type QrErrorCorrection = 'L' | 'M' | 'Q' | 'H';

/**
 * Encodes `value` as one SVG path in module units, so the caller can scale it
 * with a viewBox. Each run of dark modules in a row becomes one rectangle,
 * which keeps the path short and the edges crisp at any size.
 */
export function qrPath(value: string, ecl: QrErrorCorrection): { modules: number; d: string } {
  const { size, data } = create(value, { errorCorrectionLevel: ecl }).modules;
  const parts: string[] = [];
  for (let y = 0; y < size; y++) {
    let x = 0;
    while (x < size) {
      if (!data[y * size + x]) {
        x++;
        continue;
      }
      const start = x;
      while (x < size && data[y * size + x]) x++;
      parts.push(`M${start} ${y}h${x - start}v1h${start - x}z`);
    }
  }
  return { modules: size, d: parts.join('') };
}
