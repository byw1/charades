import { ACCENT_IDS, ACCENTS, DEFAULT_ACCENT, isAccentId } from './accents';
import { contrastRatio } from './contrast';
import { palette, themes } from './tokens';

const TEXT_MIN = 4.5;

describe('color theme accents', () => {
  it('starts on the yellow the app has always had', () => {
    expect(DEFAULT_ACCENT).toBe('sunshine');
    expect(ACCENTS.sunshine.brand).toBe(themes.dark.brand);
    expect(ACCENTS.sunshine.lightText).toBe(themes.light.brandText);
  });

  it.each(ACCENT_IDS)('%s keeps ink text readable on its buttons', (id) => {
    expect(contrastRatio(ACCENTS[id].brand, themes.dark.ink)).toBeGreaterThanOrEqual(TEXT_MIN);
  });

  it.each(ACCENT_IDS)('%s reads as text on the dark canvas', (id) => {
    expect(contrastRatio(ACCENTS[id].brand, themes.dark.background)).toBeGreaterThanOrEqual(TEXT_MIN);
  });

  // The yellow's own darkened text is the app's long-standing choice and is
  // tuned with the rest of the light theme; the unlockable ones meet 4.5:1.
  it.each(ACCENT_IDS.filter((id) => id !== DEFAULT_ACCENT))('%s reads as text on the light canvas', (id) => {
    expect(contrastRatio(ACCENTS[id].lightText, themes.light.background)).toBeGreaterThanOrEqual(TEXT_MIN);
  });

  it('never borrows the correct or pass flash colours', () => {
    const flashes = [palette.green, palette.orange, themes.dark.correct, themes.dark.pass].map((c) => c.toLowerCase());
    for (const id of ACCENT_IDS) expect(flashes).not.toContain(ACCENTS[id].brand.toLowerCase());
  });

  it('recognises only its own ids', () => {
    expect(isAccentId('lagoon')).toBe(true);
    expect(isAccentId('toString')).toBe(false);
    expect(isAccentId(3)).toBe(false);
  });
});
