import type { PlayStats } from '@/game/stats';
import type { AccentId } from '@/ui/accents';

/**
 * Looks: a color theme and an app icon, unlocked together by playing.
 *
 * Nothing to buy and nothing to grind. Each look comes from a milestone that
 * happens naturally over a few game nights, the same stats the badges use.
 * Once a look is unlocked it stays unlocked, even if the games that earned it
 * are deleted (see unlocked.ts).
 */

export type LookId = AccentId;

export type Look = {
  id: LookId;
  /** Shown on the swatch and beside the icon. */
  emoji: string;
  /**
   * The alternate icon's name in the iOS build, as listed for
   * plugins/withAlternateAppIcons.js in app.json. Null is the main icon.
   */
  iconName: string | null;
  /** Whether these stats have earned it. */
  earned: (stats: PlayStats) => boolean;
  /** How far along, for the locked hint: [done, needed]. */
  progress: (stats: PlayStats) => readonly [number, number];
};

const count = (value: number, needed: number) => [Math.min(value, needed), needed] as const;

export const LOOKS: readonly Look[] = [
  {
    id: 'sunshine',
    emoji: '🌞',
    iconName: null,
    earned: () => true,
    progress: () => [1, 1],
  },
  {
    id: 'bubblegum',
    emoji: '🍬',
    iconName: 'IconBubblegum',
    earned: (s) => s.games >= 1,
    progress: (s) => count(s.games, 1),
  },
  {
    id: 'electric',
    emoji: '⚡',
    iconName: 'IconElectric',
    earned: (s) => s.games >= 3,
    progress: (s) => count(s.games, 3),
  },
  {
    id: 'lagoon',
    emoji: '🌊',
    iconName: 'IconLagoon',
    earned: (s) => s.cardsGuessed >= 50,
    progress: (s) => count(s.cardsGuessed, 50),
  },
  {
    id: 'grape',
    emoji: '🍇',
    iconName: 'IconGrape',
    earned: (s) => s.bestRound >= 10,
    progress: (s) => count(s.bestRound, 10),
  },
  {
    id: 'gold',
    emoji: '🏆',
    iconName: 'IconGold',
    earned: (s) => s.games >= 10,
    progress: (s) => count(s.games, 10),
  },
];

export function lookById(id: string): Look | undefined {
  return LOOKS.find((look) => look.id === id);
}

export function lookByIconName(name: string | null): Look | undefined {
  return LOOKS.find((look) => look.iconName === name);
}

/**
 * The looks unlocked now: everything earned before, plus anything these stats
 * earn. Returns the full set, in LOOKS order, and which of them are new.
 */
export function unlockLooks(stats: PlayStats, before: ReadonlySet<string>): { unlocked: LookId[]; fresh: LookId[] } {
  const unlocked: LookId[] = [];
  const fresh: LookId[] = [];
  for (const look of LOOKS) {
    const had = before.has(look.id) || look.iconName === null;
    if (had || look.earned(stats)) {
      unlocked.push(look.id);
      if (!had) fresh.push(look.id);
    }
  }
  return { unlocked, fresh };
}
