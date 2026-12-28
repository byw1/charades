import type { Scheme } from './tokens';

/**
 * The settings every style depends on, read once at launch.
 *
 * Styles across the app are built once when their file loads, so anything
 * that changes them has to be known before any of them are: the theme, the
 * colour-blind palette and the larger-text switch. They are read
 * synchronously from the saved settings, and changing one reloads the app
 * (see useSettings). Anywhere without native modules (the logic tests) gets
 * the defaults.
 */
export type LaunchPrefs = {
  scheme: Scheme;
  /** Blue and amber for got it and pass, and team colours that stay apart for every kind of colour blindness. */
  colorBlind: boolean;
  /** Menu text a size up, on top of the phone's own text size. */
  largerText: boolean;
};

export const DEFAULT_LAUNCH_PREFS: LaunchPrefs = { scheme: 'dark', colorBlind: false, largerText: false };

/** Works out the launch preferences from the saved settings blob. Pure, so it is tested. */
export function parseLaunchPrefs(raw: string | null, systemScheme: Scheme | null): LaunchPrefs {
  if (!raw) return DEFAULT_LAUNCH_PREFS;
  let saved: { theme?: unknown; colorBlind?: unknown; largerText?: unknown };
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return DEFAULT_LAUNCH_PREFS;
    saved = parsed as typeof saved;
  } catch {
    return DEFAULT_LAUNCH_PREFS;
  }
  const choice = saved.theme;
  const scheme: Scheme =
    choice === 'light' || choice === 'dark' ? choice : choice === 'system' ? (systemScheme === 'light' ? 'light' : 'dark') : 'dark';
  return { scheme, colorBlind: saved.colorBlind === true, largerText: saved.largerText === true };
}

function readLaunchPrefs(): LaunchPrefs {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- must run before any style is built
    const Storage = (require('expo-sqlite/kv-store') as { default: { getItemSync(key: string): string | null } }).default;
    const raw = Storage.getItemSync('settings.v1');
    if (!raw) return DEFAULT_LAUNCH_PREFS;
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- see above
    const { Appearance } = require('react-native') as typeof import('react-native');
    return parseLaunchPrefs(raw, Appearance.getColorScheme() === 'light' ? 'light' : 'dark');
  } catch {
    return DEFAULT_LAUNCH_PREFS;
  }
}

export const launchPrefs: LaunchPrefs = readLaunchPrefs();
