import { useRouter } from 'expo-router';
import Storage from 'expo-sqlite/kv-store';
import { useCallback, useState } from 'react';
import { create } from 'zustand';
import { bundledDeckDocuments } from '@/decks/bundled';
import { dayKey, deckOfTheDay } from '@/decks/deckOfTheDay';
import type { Deck } from '@/decks/types';
import { dailyCards, dailySeed, parseDailyHistory, withDailyResult, DAILY_ROUND_SECONDS, type DailyResult } from '@/game/daily';
import { makeSessionId } from '@/game/ids';
import { makeJustPlayTeam } from '@/game/teams';
import { defaultSettings } from '@/game/types';
import { getDeck } from '@/storage/deckRepo';
import { useDatabase } from './useDatabase';
import { useSessionStore } from './useSessionStore';
import { useSettings } from './useSettings';

/**
 * The daily challenge: today's deck, the scores kept so far, and the way in.
 *
 * Scores are small and read on the first render, so they live in the
 * key-value store beside the settings, like the tournament bracket. The game
 * itself is an ordinary one-round session in the sessions table, so it counts
 * toward the play streak and lifetime stats like any other game.
 */

const STORAGE_KEY = 'daily.v1';

function load(): DailyResult[] {
  try {
    return parseDailyHistory(Storage.getItemSync(STORAGE_KEY));
  } catch {
    return [];
  }
}

type DailyStore = {
  history: DailyResult[];
  /** Keeps the first score for a day; a replay does not overwrite it. */
  record(result: DailyResult): void;
};

export const useDailyStore = create<DailyStore>((set, get) => ({
  history: load(),
  record(result) {
    const next = withDailyResult(get().history, result);
    set({ history: next });
    void Storage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => undefined);
  },
}));

type BundledDeck = Pick<Deck, 'id' | 'name' | 'accentColor' | 'emoji' | 'tags' | 'cards'>;

/**
 * Today's deck, picked from the decks that ship with the app rather than from
 * what is on this phone, so it is the same everywhere (and on the widget),
 * even for someone who deleted a built-in deck.
 */
export function todaysBundledDeck(now: Date): BundledDeck | null {
  return deckOfTheDay(bundledDeckDocuments as BundledDeck[], now);
}

/** Today's result, if the challenge has been played today. */
export function useTodaysDaily(now: Date = new Date()): DailyResult | null {
  const today = dayKey(now);
  return useDailyStore((s) => s.history.find((r) => r.day === today) ?? null);
}

/** Starts today's challenge and takes the phone into the round. */
export function useStartDaily(): { start: () => Promise<boolean>; starting: boolean } {
  const router = useRouter();
  const database = useDatabase();
  const startSession = useSessionStore((s) => s.startSession);
  const appSettings = useSettings();
  const [starting, setStarting] = useState(false);

  const start = useCallback(async (): Promise<boolean> => {
    if (database.status !== 'ready' || starting) return false;
    setStarting(true);
    try {
      const now = new Date();
      const bundled = todaysBundledDeck(now);
      if (!bundled) return false;
      // The phone's copy carries the cards in the phone's language. Hidden
      // cards are kept, so every phone draws the same ten.
      const stored = await getDeck(database.db, bundled.id, { withHidden: true });
      const deck = stored ?? bundled;
      const cards = dailyCards(deck.cards, now);
      if (cards.length === 0) return false;

      startSession({
        id: makeSessionId(),
        decks: [{ id: deck.id, name: deck.name, accentColor: deck.accentColor, cards }],
        teams: [makeJustPlayTeam()],
        settings: {
          ...defaultSettings,
          roundSeconds: DAILY_ROUND_SECONDS,
          winCondition: { kind: 'rounds', count: 1 },
          inputMode: appSettings.inputMode,
        },
        now: now.toISOString(),
        seed: dailySeed(now),
        daily: { day: dayKey(now), deckId: deck.id },
      });

      // Not written until the round is played: a daily you back out of is
      // simply not played, and a half-played party game saved earlier stays
      // there to resume.
      if (router.canDismiss()) router.dismissAll();
      router.push('/round/intro');
      return true;
    } finally {
      setStarting(false);
    }
  }, [appSettings.inputMode, database, router, startSession, starting]);

  return { start, starting };
}
