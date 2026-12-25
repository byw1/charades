import { DEFAULTS_VERSION, parseDefaultsVersion, upgradeSettings } from './settingsUpgrade';

describe('upgradeSettings', () => {
  it('brings a phone from before tilt was the default all the way to swipe', () => {
    expect(upgradeSettings({ inputMode: 'tap' as const, sound: true, haptics: false }, 1)).toMatchObject({
      inputMode: 'swipe',
      haptics: false,
    });
  });

  it('moves a phone on tilt to swipe once, when swipe became the default', () => {
    expect(upgradeSettings({ inputMode: 'tilt' as const, sound: true }, 3)).toEqual({ inputMode: 'swipe', sound: true });
  });

  it('keeps tap for someone who picked it before swipe became the default', () => {
    expect(upgradeSettings({ inputMode: 'tap' as const, sound: true }, 3)).toEqual({ inputMode: 'tap', sound: true });
  });

  it('keeps tilt for someone who picks it again after the switch', () => {
    expect(upgradeSettings({ inputMode: 'tilt' as const, sound: true }, 4)).toEqual({ inputMode: 'tilt', sound: true });
  });

  it('turns sound effects on once for phones that saved the old dead switch', () => {
    expect(upgradeSettings({ inputMode: 'swipe' as const, sound: false }, 2)).toEqual({ inputMode: 'swipe', sound: true });
  });

  it('leaves a phone alone once it has had the upgrades, so choices stick', () => {
    expect(upgradeSettings({ inputMode: 'tap' as const, sound: false }, DEFAULTS_VERSION)).toEqual({ inputMode: 'tap', sound: false });
  });
});

describe('parseDefaultsVersion', () => {
  it('treats a missing or unreadable marker as the oldest version', () => {
    expect(parseDefaultsVersion(null)).toBe(1);
    expect(parseDefaultsVersion('banana')).toBe(1);
    expect(parseDefaultsVersion('2')).toBe(2);
  });
});
