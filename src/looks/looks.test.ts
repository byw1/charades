import type { PlayStats } from '@/game/stats';
import { ACCENT_IDS } from '@/ui/accents';
import { LOOKS, lookByIconName, unlockLooks } from './looks';

const stats = (over: Partial<PlayStats> = {}): PlayStats => ({
  games: 0,
  rounds: 0,
  cardsGuessed: 0,
  bestRound: 0,
  streak: 0,
  playedToday: false,
  ...over,
});

describe('looks', () => {
  it('has one look per color theme, in the same order', () => {
    expect(LOOKS.map((look) => look.id)).toEqual(ACCENT_IDS);
  });

  it('gives a new player only the main look', () => {
    expect(unlockLooks(stats(), new Set())).toEqual({ unlocked: ['sunshine'], fresh: [] });
  });

  it('unlocks a look the moment its milestone is reached', () => {
    const { unlocked, fresh } = unlockLooks(stats({ games: 1, rounds: 2, cardsGuessed: 12, bestRound: 7 }), new Set(['sunshine']));
    expect(unlocked).toEqual(['sunshine', 'bubblegum']);
    expect(fresh).toEqual(['bubblegum']);
  });

  it('unlocks everything for a regular', () => {
    const { unlocked } = unlockLooks(stats({ games: 12, cardsGuessed: 300, bestRound: 14 }), new Set());
    expect(unlocked).toEqual(ACCENT_IDS);
  });

  it('never locks a look again once earned, even with the games gone', () => {
    const { unlocked, fresh } = unlockLooks(stats(), new Set(['sunshine', 'gold', 'lagoon']));
    expect(unlocked).toEqual(['sunshine', 'lagoon', 'gold']);
    expect(fresh).toEqual([]);
  });

  it('says how close a locked look is, never past done', () => {
    const lagoon = LOOKS.find((look) => look.id === 'lagoon')!;
    expect(lagoon.progress(stats({ cardsGuessed: 31 }))).toEqual([31, 50]);
    expect(lagoon.progress(stats({ cardsGuessed: 90 }))).toEqual([50, 50]);
  });

  it('matches the icons app.json builds in', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- reading the config as data
    const { expo } = require('../../app.json') as { expo: { plugins: unknown[] } };
    const plugin = expo.plugins.find((p) => Array.isArray(p) && p[0] === './plugins/withAlternateAppIcons') as [string, { icons: Record<string, string> }];
    const built = Object.keys(plugin[1].icons).sort();
    const named = LOOKS.flatMap((look) => (look.iconName ? [look.iconName] : [])).sort();
    expect(built).toEqual(named);
    expect(lookByIconName(null)?.id).toBe('sunshine');
  });
});
