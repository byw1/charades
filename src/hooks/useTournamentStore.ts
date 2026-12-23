import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { parseTournament, recordMatch, beginMatch, type Tournament } from '@/game/tournament';
import type { Session } from '@/game/types';

/**
 * The tournament in progress, if there is one.
 *
 * Small and read on the first render, so it lives in the same key-value store
 * as the settings rather than in a table. Each match is an ordinary game in
 * the sessions table; this only remembers the bracket around them.
 */

const STORAGE_KEY = 'tournament.v1';

function load(): Tournament | null {
  try {
    return parseTournament(Storage.getItemSync(STORAGE_KEY));
  } catch {
    return null;
  }
}

function persist(tournament: Tournament | null): void {
  const write = tournament ? Storage.setItem(STORAGE_KEY, JSON.stringify(tournament)) : Storage.removeItem(STORAGE_KEY);
  void write.catch(() => undefined);
}

type TournamentStore = {
  tournament: Tournament | null;
  /** Replaces any tournament already running. */
  start(tournament: Tournament): void;
  /** Links a match to the game it is being played as. */
  beginMatch(matchId: string, sessionId: string): void;
  /** Sends the winner of a finished match through. Safe to call twice. */
  recordMatch(session: Session, now: string): void;
  end(): void;
};

export const useTournamentStore = create<TournamentStore>((set, get) => ({
  tournament: load(),

  start(tournament) {
    set({ tournament });
    persist(tournament);
  },

  beginMatch(matchId, sessionId) {
    const current = get().tournament;
    if (!current) return;
    const next = beginMatch(current, matchId, sessionId);
    set({ tournament: next });
    persist(next);
  },

  recordMatch(session, now) {
    const current = get().tournament;
    if (!current) return;
    const next = recordMatch(current, session, now);
    if (next === current) return;
    set({ tournament: next });
    persist(next);
  },

  end() {
    set({ tournament: null });
    persist(null);
  },
}));
