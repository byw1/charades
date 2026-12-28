import { COLOR_BLIND_TEAM_COLORS, STANDARD_TEAM_COLORS } from '@/game/teams';
import { closestPair, difference, VISIONS } from './colorVision';
import { contrastRatio } from './contrast';
import { colorBlindOutcomes, themes } from './tokens';

describe('difference', () => {
  it('is zero for the same colour and large for black and white', () => {
    expect(difference('#3D8BFF', '#3D8BFF', 'deuteranopia')).toBe(0);
    expect(difference('#000000', '#FFFFFF', 'typical')).toBeGreaterThan(99);
  });

  it('shows why the standard got-it and pass colours needed an alternative', () => {
    // Green and orange are 125 apart to typical eyes, about a fifth of that
    // with red-green colour blindness.
    expect(difference('#2EE86F', '#FF6B2C', 'typical')).toBeGreaterThan(100);
    expect(difference('#2EE86F', '#FF6B2C', 'deuteranopia')).toBeLessThan(30);
  });
});

describe('colour-blind got it and pass', () => {
  it.each(['dark', 'light'] as const)('stay far apart for every kind of vision (%s)', (scheme) => {
    const { correct, pass } = colorBlindOutcomes[scheme];
    for (const vision of VISIONS) expect(difference(correct, pass, vision)).toBeGreaterThan(60);
    // And further apart than the standard pair, for both kinds of red-green colour blindness.
    const standard = themes[scheme];
    for (const vision of ['deuteranopia', 'protanopia'] as const) {
      expect(difference(correct, pass, vision)).toBeGreaterThan(2 * difference(standard.correct, standard.pass, vision));
    }
  });

  it.each(['dark', 'light'] as const)('keep the flash word readable (%s)', (scheme) => {
    const { correct, pass } = colorBlindOutcomes[scheme];
    // The flash word is dark ink, and huge.
    expect(contrastRatio(correct, themes[scheme].ink)).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(pass, themes[scheme].ink)).toBeGreaterThanOrEqual(3);
  });

  it('read as text on the light canvas', () => {
    const { correct, pass } = colorBlindOutcomes.light;
    expect(contrastRatio(correct, themes.light.background)).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(pass, themes.light.background)).toBeGreaterThanOrEqual(3);
  });
});

describe('team colours', () => {
  it('colour-blind teams stay apart for every kind of vision', () => {
    expect(COLOR_BLIND_TEAM_COLORS).toHaveLength(STANDARD_TEAM_COLORS.length);
    expect(closestPair(COLOR_BLIND_TEAM_COLORS).delta).toBeGreaterThan(30);
  });

  it('colour-blind teams are easier to tell apart than the standard ones', () => {
    expect(closestPair(COLOR_BLIND_TEAM_COLORS).delta).toBeGreaterThan(closestPair(STANDARD_TEAM_COLORS).delta + 10);
  });

  it('colour-blind teams keep dark text readable on them', () => {
    for (const team of COLOR_BLIND_TEAM_COLORS) expect(contrastRatio(team, themes.dark.ink)).toBeGreaterThanOrEqual(4.5);
  });
});
