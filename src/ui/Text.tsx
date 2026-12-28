import { Text as RNText, type TextProps as RNTextProps, StyleSheet, type TextStyle } from 'react-native';
import { launchPrefs } from './launchPrefs';
import { color, type } from './tokens';

type Variant = keyof typeof type;
export type Tone =
  | 'default'
  | 'muted'
  | 'faint'
  | 'inverse'
  | 'brand'
  | 'focus'
  | 'correct'
  | 'pass';

export type TextProps = RNTextProps & {
  variant?: Variant;
  tone?: Tone;
  align?: 'left' | 'center' | 'right';
};

const DISPLAY: ReadonlySet<Variant> = new Set(['hero', 'display', 'title']);

/** The most the phone's text size can grow each kind of text. */
const DISPLAY_CAP = 1.2;
const READING_CAP = 1.6;

/**
 * The Larger text setting: reading text a size up (16pt body becomes 20pt).
 * Headlines are already huge and stay as they are.
 */
export const LARGER_TEXT_SCALE = 1.25;

const tones: Record<Tone, string> = {
  default: color.text,
  muted: color.textMuted,
  faint: color.textFaint,
  inverse: color.ink,
  brand: color.brandText,
  focus: color.focus,
  correct: color.correct,
  pass: color.pass,
};

/**
 * How much bigger reading text is drawn, and how much further the phone's
 * text size may then grow it. The two multiply to the same cap as without
 * the setting, so the largest text any screen has to fit never changes:
 * Larger text only lifts the smaller sizes up toward it.
 */
export function textScaling(variant: Variant, largerText: boolean): { scale: number; maxMultiplier: number } {
  if (DISPLAY.has(variant)) return { scale: 1, maxMultiplier: DISPLAY_CAP };
  if (!largerText) return { scale: 1, maxMultiplier: READING_CAP };
  return { scale: LARGER_TEXT_SCALE, maxMultiplier: READING_CAP / LARGER_TEXT_SCALE };
}

/**
 * How many times bigger reading text is drawn than its base size, from the
 * phone's text size and the Larger text setting together. For layouts that
 * need to make room, such as a row of choices that should wrap.
 */
export function readingTextGrowth(fontScale: number, largerText: boolean = launchPrefs.largerText): number {
  const { scale, maxMultiplier } = textScaling('body', largerText);
  return scale * Math.min(Math.max(fontScale, 1), maxMultiplier);
}

/**
 * UI text. Card text in a round is its own component, since it auto-fits the
 * screen rather than following the type scale.
 *
 * Dynamic Type stays on, capped so the largest accessibility sizes still fit a
 * pill button rather than breaking out of it. The display sizes are already
 * huge, so they grow less: at the full cap a 44pt headline was wider than an
 * upright phone. `inverse` is dark text, for the
 * few light surfaces in a dark app: the yellow button, a white sticker.
 */
export function Text({ variant = 'body', tone = 'default', align, style, ...rest }: TextProps) {
  const { scale, maxMultiplier } = textScaling(variant, launchPrefs.largerText);
  const composed = StyleSheet.compose(
    [type[variant], { color: tones[tone] }, align ? { textAlign: align } : null],
    style,
  );
  return (
    <RNText style={scale === 1 ? composed : scaled(composed, scale)} maxFontSizeMultiplier={maxMultiplier} {...rest} />
  );
}

/** The style with its font size and line height grown, whatever set them. */
function scaled(style: RNTextProps['style'], scale: number): TextStyle {
  const flat = StyleSheet.flatten(style) ?? {};
  return {
    ...flat,
    ...(typeof flat.fontSize === 'number' ? { fontSize: flat.fontSize * scale } : null),
    ...(typeof flat.lineHeight === 'number' ? { lineHeight: flat.lineHeight * scale } : null),
  };
}
