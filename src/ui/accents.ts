/**
 * Accent colours for the unlockable color themes.
 *
 * Only the accent changes: the yellow of "do the thing" becomes pink, blue
 * and so on. The canvas, the deck colours and the correct and pass flashes
 * stay as they are, which is why green and orange are not offered here.
 *
 * Every accent must keep ink text readable on it (buttons put ink on the
 * accent) and `lightText` readable on the light canvas; accents.test.ts holds
 * them to that. Pure data with no imports, because tokens.ts reads it before
 * any style is built.
 */

export type AccentId = 'sunshine' | 'bubblegum' | 'electric' | 'lagoon' | 'grape' | 'gold';

export type Accent = {
  /** The fill: primary buttons, switches, the streak. */
  brand: string;
  /** Its pressed or shaded edge. */
  brandDeep: string;
  /** The accent as text on the light canvas, darkened so it still reads. */
  lightText: string;
};

export const ACCENTS: Record<AccentId, Accent> = {
  sunshine: { brand: '#FFE500', brandDeep: '#E6CE00', lightText: '#8F7300' },
  bubblegum: { brand: '#FF3D8B', brandDeep: '#E0226F', lightText: '#C2185B' },
  electric: { brand: '#2EA8FF', brandDeep: '#1388E0', lightText: '#0A63A8' },
  lagoon: { brand: '#00C2B2', brandDeep: '#00A396', lightText: '#006B62' },
  grape: { brand: '#A878FF', brandDeep: '#8A55F0', lightText: '#6A2FD6' },
  gold: { brand: '#FFC93C', brandDeep: '#E0A800', lightText: '#7F5A00' },
};

export const ACCENT_IDS = Object.keys(ACCENTS) as AccentId[];

export const DEFAULT_ACCENT: AccentId = 'sunshine';

export function isAccentId(value: unknown): value is AccentId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(ACCENTS, value);
}
