/**
 * Draw mode's sketches, as plain data: a stroke is the points one finger
 * went through, in the drawing's own coordinates.
 */
export type Point = { x: number; y: number };
export type Stroke = Point[];

const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * An SVG path for a stroke. A single touch with no movement still leaves a
 * dot, the way a pen would: a zero-length line with round caps.
 */
export function strokePath(stroke: readonly Point[]): string {
  const [first, ...rest] = stroke;
  if (!first) return '';
  const start = `M${round1(first.x)} ${round1(first.y)}`;
  if (rest.length === 0) return `${start} L${round1(first.x)} ${round1(first.y)}`;
  return `${start} ${rest.map((p) => `L${round1(p.x)} ${round1(p.y)}`).join(' ')}`;
}
