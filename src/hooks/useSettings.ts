import { reloadAppAsync } from 'expo';
import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { useShallow } from 'zustand/react/shallow';
import { clampRoundSeconds, type GameMode } from '@/game/types';
import { DECK_SORTS, type DeckSort } from '@/home/deckOrder';
import type { ThemeChoice } from '@/ui/tokens';
import { DEFAULTS_VERSION, parseDefaultsVersion, upgradeSettings } from './settingsUpgrade';

/**
 * App settings.
 *
 * Backed by expo-sqlite/kv-store rather than react-native-mmkv. MMKV v4 is a
 * Nitro module and cannot run in Expo Go, which would force a development build
 * for every review. kv-store fills the same role — synchronous reads, tiny
 * values — with no extra native dependency. See ROADMAP.md; this is the M3
 * decision the spec's stack list points at.
 *
 * Reads are synchronous so the first render already has the right values and
 * nothing flickers from a default to a stored setting.
 */

export type Settings = {
  haptics: boolean;
  /** Sound effects: got it, pass, the countdown, time's up, a win. */
  sound: boolean;
  /**
   * How the holder answers. Swipe is the default: drag the card and throw it,
   * right or up for got it, left or down to pass, like a dating app. Tilt
   * (tip the phone down for got it, up to pass) and tap (top half, bottom
   * half) are there for anyone who prefers them. A finger throw works in
   * every mode.
   */
  inputMode: InputMode;
  /** Dark, light for daylight, or whatever the phone is set to. */
  theme: ThemeChoice;
  /** How decks are ordered after favourites. */
  deckSort: DeckSort;
  boostBrightness: boolean;
  /** Whether the first-launch how-to-play has been seen. */
  onboarded: boolean;
  /** The mode the one-tap shutter on the Play screen starts. */
  quickMode: GameMode;
  /** Round length for one-tap play, in seconds. */
  quickSeconds: number;
  /**
   * Whether this phone has finished a round. Until it has, the first round of
   * a game is a short warm-up (see WARM_UP_SECONDS).
   */
  warmedUp: boolean;
  /**
   * Family mode: the teen decks are hidden and the kids' decks come first.
   * Your own decks are always shown.
   */
  familyMode: boolean;
  /**
   * Colour-blind colours: blue and amber for got it and pass, and team
   * colours that stay apart for every kind of colour blindness.
   */
  colorBlind: boolean;
  /** Menu text a size up, on top of the phone's own text size. */
  largerText: boolean;
};

export type InputMode = 'tilt' | 'swipe' | 'tap';
export const INPUT_MODES: readonly InputMode[] = ['tilt', 'swipe', 'tap'];
const THEMES: readonly ThemeChoice[] = ['dark', 'light', 'system'];

export const defaultAppSettings: Settings = {
  haptics: true,
  sound: true,
  inputMode: 'swipe',
  theme: 'dark',
  deckSort: 'played',
  boostBrightness: true,
  onboarded: false,
  quickMode: 'classic',
  quickSeconds: 60,
  warmedUp: false,
  familyMode: false,
  colorBlind: false,
  largerText: false,
};

/**
 * Settings every style is built from when the app loads (see
 * src/ui/launchPrefs). Changing one saves straight away and reloads the app.
 */
export type LaunchSetting = 'theme' | 'colorBlind' | 'largerText';
const LAUNCH_SETTINGS: readonly LaunchSetting[] = ['theme', 'colorBlind', 'largerText'];

const SETTING_KEYS = Object.keys(defaultAppSettings) as (keyof Settings)[];

/** Keeps a stored value only when it has the type the default has. */
function sanitise(stored: Partial<Record<keyof Settings, unknown>>): Settings {
  const out: Record<string, unknown> = { ...defaultAppSettings };
  for (const key of SETTING_KEYS) {
    const value = stored[key];
    if (value !== undefined && typeof value === typeof defaultAppSettings[key]) out[key] = value;
  }
  const settings = out as Settings;
  // Settings saved before the warm-up round existed belong to someone who has
  // been through the intro, and most likely played: no warm-up for them.
  if (stored.warmedUp === undefined && stored.onboarded === true) settings.warmedUp = true;
  if (!['classic', 'taboo', 'threeRounds'].includes(settings.quickMode)) settings.quickMode = 'classic';
  settings.quickSeconds = clampRoundSeconds(settings.quickSeconds);
  if (!INPUT_MODES.includes(settings.inputMode)) settings.inputMode = defaultAppSettings.inputMode;
  if (!THEMES.includes(settings.theme)) settings.theme = defaultAppSettings.theme;
  if (!DECK_SORTS.some((s) => s.key === settings.deckSort)) settings.deckSort = defaultAppSettings.deckSort;
  return settings;
}

const DEFAULTS_KEY = 'settings.defaults';

/** Runs any pending one-time default changes, and remembers that it has. */
function applyNewDefaults(settings: Settings): Settings {
  try {
    const saved = parseDefaultsVersion(Storage.getItemSync(DEFAULTS_KEY));
    if (saved >= DEFAULTS_VERSION) return settings;
    const next = upgradeSettings(settings, saved);
    Storage.setItemSync(STORAGE_KEY, JSON.stringify(pick(next)));
    Storage.setItemSync(DEFAULTS_KEY, String(DEFAULTS_VERSION));
    return next;
  } catch {
    return settings;
  }
}

const STORAGE_KEY = 'settings.v1';

function load(): Settings {
  try {
    const raw = Storage.getItemSync(STORAGE_KEY);
    if (!raw) {
      // A fresh install already has the current defaults.
      Storage.setItemSync(DEFAULTS_KEY, String(DEFAULTS_VERSION));
      return defaultAppSettings;
    }

    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return defaultAppSettings;

    // Merged over defaults rather than trusted wholesale, so a settings blob
    // written by an older build gains new keys instead of leaving them
    // undefined.
    return applyNewDefaults(sanitise(parsed as Partial<Record<keyof Settings, unknown>>));
  } catch {
    return defaultAppSettings;
  }
}

type SettingsStore = Settings & {
  set<K extends keyof Settings>(key: K, value: Settings[K]): void;
  /**
   * Every style in the app is built for one theme, palette and text size when
   * it loads, so a change to one of those is saved straight away and the app
   * reloads into it. It takes about a second and nothing is lost: the game,
   * decks and settings are all saved.
   */
  setLaunch<K extends LaunchSetting>(key: K, value: Settings[K]): void;
  setTheme(theme: ThemeChoice): void;
  resetAll(): void;
};

export const useSettingsStore = create<SettingsStore>((set, get) => ({
  ...load(),

  set(key, value) {
    set({ [key]: value } as Pick<Settings, typeof key>);
    persist(get());
  },

  setLaunch(key, value) {
    const next = { ...get(), [key]: value };
    set({ [key]: value } as Pick<Settings, typeof key>);
    try {
      Storage.setItemSync(STORAGE_KEY, JSON.stringify(pick(next)));
    } catch {
      return;
    }
    void reloadAppAsync('Look changed').catch(() => undefined);
  },

  setTheme(theme) {
    get().setLaunch('theme', theme);
  },

  resetAll() {
    // Resetting preferences is not a reason to sit through the intro again.
    const before = get();
    const next = { ...defaultAppSettings, onboarded: before.onboarded, warmedUp: before.warmedUp };
    set(next);
    // A reset look only shows once the styles are rebuilt, so it is saved
    // before the reload rather than in the background.
    if (!LAUNCH_SETTINGS.some((key) => before[key] !== next[key])) {
      persist(next);
      return;
    }
    try {
      Storage.setItemSync(STORAGE_KEY, JSON.stringify(pick(next)));
    } catch {
      return;
    }
    void reloadAppAsync('Settings reset').catch(() => undefined);
  },
}));

function pick(settings: Settings): Settings {
  const out: Record<string, unknown> = {};
  for (const key of SETTING_KEYS) out[key] = settings[key];
  return out as Settings;
}

function persist(settings: Settings): void {
  void Storage.setItem(STORAGE_KEY, JSON.stringify(pick(settings))).catch(() => undefined);
}

/**
 * The settings values alone, without the setters.
 *
 * useShallow is load bearing: zustand v5 compares with Object.is, so a selector
 * building a fresh object every call would re-render forever without it.
 */
export function useSettings(): Settings {
  return useSettingsStore(useShallow(pick));
}
