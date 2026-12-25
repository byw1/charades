import { clampRoundSeconds, defaultSettings, GAME_MODES, inputModeFor, isGameMode, nextRoundSeconds, settingsForMode, warmUpSeconds } from './types';

describe('round length', () => {
  it('cycles 30, 60, 90 and back to 30', () => {
    expect(nextRoundSeconds(30)).toBe(60);
    expect(nextRoundSeconds(60)).toBe(90);
    expect(nextRoundSeconds(90)).toBe(30);
  });

  it('steps a custom length to the next preset up', () => {
    expect(nextRoundSeconds(45)).toBe(60);
    expect(nextRoundSeconds(120)).toBe(30);
  });

  it('keeps lengths within limits', () => {
    expect(clampRoundSeconds(3)).toBe(15);
    expect(clampRoundSeconds(500)).toBe(180);
    expect(clampRoundSeconds(Number.NaN)).toBe(60);
  });

  it('keeps the warm-up round to thirty seconds at most', () => {
    expect(warmUpSeconds(60)).toBe(30);
    expect(warmUpSeconds(90)).toBe(30);
    expect(warmUpSeconds(15)).toBe(15);
  });
});

describe('sound-effects and draw modes', () => {
  it('knows every mode, and nothing else', () => {
    for (const mode of GAME_MODES) expect(isGameMode(mode)).toBe(true);
    expect(isGameMode('charades')).toBe(false);
    expect(isGameMode(undefined)).toBe(false);
  });

  it('starts both from the defaults', () => {
    expect(settingsForMode('sounds')).toEqual({ ...defaultSettings, mode: 'sounds' });
    expect(settingsForMode('draw')).toEqual({ ...defaultSettings, mode: 'draw' });
  });

  it('answers with buttons in draw mode, whatever input was chosen', () => {
    expect(inputModeFor('draw', 'tilt')).toBe('buttons');
    expect(inputModeFor('draw', 'swipe')).toBe('buttons');
  });

  it('keeps the chosen input in every other mode', () => {
    expect(inputModeFor('sounds', 'tilt')).toBe('tilt');
    expect(inputModeFor('classic', 'swipe')).toBe('swipe');
  });
});
