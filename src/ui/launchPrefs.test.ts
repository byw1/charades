import { DEFAULT_LAUNCH_PREFS, parseLaunchPrefs } from './launchPrefs';

describe('parseLaunchPrefs', () => {
  it('falls back to the defaults with nothing saved, or junk', () => {
    expect(parseLaunchPrefs(null, 'light')).toEqual(DEFAULT_LAUNCH_PREFS);
    expect(parseLaunchPrefs('not json', 'light')).toEqual(DEFAULT_LAUNCH_PREFS);
    expect(parseLaunchPrefs('42', 'light')).toEqual(DEFAULT_LAUNCH_PREFS);
  });

  it('reads the theme, following the phone for system', () => {
    expect(parseLaunchPrefs('{"theme":"light"}', 'dark').scheme).toBe('light');
    expect(parseLaunchPrefs('{"theme":"system"}', 'light').scheme).toBe('light');
    expect(parseLaunchPrefs('{"theme":"system"}', 'dark').scheme).toBe('dark');
    expect(parseLaunchPrefs('{"theme":"neon"}', 'light').scheme).toBe('dark');
  });

  it('turns colour-blind colours and larger text on only when saved as true', () => {
    expect(parseLaunchPrefs('{"colorBlind":true,"largerText":true}', null)).toMatchObject({ colorBlind: true, largerText: true });
    expect(parseLaunchPrefs('{"colorBlind":"yes","largerText":1}', null)).toMatchObject({ colorBlind: false, largerText: false });
    expect(parseLaunchPrefs('{"theme":"dark"}', null)).toMatchObject({ colorBlind: false, largerText: false });
  });
});
