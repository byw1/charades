import Storage from 'expo-sqlite/kv-store';
import type { PlayStats } from '@/game/stats';
import { LOOKS, unlockLooks, type LookId } from './looks';

/**
 * Which looks this phone has unlocked, kept on disk so a look never locks
 * again once earned. Stats are derived from stored games, and games can be
 * deleted; a reward should not vanish with them.
 */

const KEY = 'looks.unlocked.v1';

export function readUnlocked(): Set<string> {
  try {
    const raw = Storage.getItemSync(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : []);
  } catch {
    return new Set();
  }
}

/**
 * Adds anything these stats have earned and saves it. Returns the looks that
 * were unlocked just now, so the caller can celebrate them.
 */
export function recordUnlocks(stats: PlayStats): LookId[] {
  const before = readUnlocked();
  const { unlocked, fresh } = unlockLooks(stats, before);
  if (fresh.length > 0 || unlocked.length !== before.size) {
    try {
      Storage.setItemSync(KEY, JSON.stringify(unlocked));
    } catch {
      // Worked out again from the stats next time.
    }
  }
  return fresh.filter((id) => LOOKS.some((look) => look.id === id && look.iconName !== null));
}
