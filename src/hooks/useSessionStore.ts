import type { SQLiteDatabase } from 'expo-sqlite';
import { create } from 'zustand';
import { createPool, filterByDifficulty, poolCardKey, type PoolCard, type PoolSourceDeck } from '@/game/cardDrawer';
import { seededRandom, shuffle } from '@/game/random';
import * as round from '@/game/round';
import { BUZZER_BEATER_MS, type RoundState } from '@/game/round';
import { withOutcome } from '@/game/scoring';
import * as session from '@/game/session';
import { fuseMs } from '@/game/hotPotato';
import { FREEZE_MS } from '@/game/powerUps';
import { SPEED_RUN_CARDS } from '@/game/speedRun';
import { fillHat, hatProgress } from '@/game/threeRounds';
import { pickTwist, roundSeconds } from '@/game/twists';
import { warmUpSeconds, type Outcome, type Round, type Session, type SessionSettings, type Team } from '@/game/types';
import { MIN_PLAYABLE_CARDS } from '@/decks/types';
import { saveSession } from '@/storage/sessionRepo';

/**
 * The live game.
 *
 * A thin shell over the pure logic in /src/game. All the rules live there; this
 * holds the current values, owns the card pool, and decides when to write to
 * disk.
 *
 * Persistence happens at round completion rather than continuously. An
 * interrupted round is not scored, and the cards it showed were never folded
 * into seenCardIds, so they return to the pool with no rollback needed.
 */

export type PlayableDeck = PoolSourceDeck & { name: string };

export type SessionStore = {
  session: Session | null;
  /** Every card the game can show. In three-round mode, the hat. */
  pool: PoolCard[];
  /**
   * What the current round draws from. The whole pool in a normal game; in
   * three-round mode, the cards still in the hat for this phase, shuffled.
   */
  roundPool: PoolCard[];
  roundState: RoundState;
  deckNames: string[];
  /** Set once the pool has been used up, for the deckExhausted win condition. */
  poolExhausted: boolean;

  startSession(input: {
    id: string;
    decks: readonly PlayableDeck[];
    teams: Team[];
    settings: SessionSettings;
    now: string;
    seed: number;
  }): Session;

  /** Rehydrates a stored session. Decks are reloaded and the pool rebuilt. */
  resumeSession(stored: Session, decks: readonly PlayableDeck[], seed: number): void;

  /**
   * Opens the next round. `warmUp` asks for a new player's short first round;
   * it only applies to the first round of a game.
   */
  beginRound(roundId: string, nowIso: string, seed?: number, options?: { warmUp?: boolean }): void;
  start(now: number): void;
  resolve(outcome: Outcome, now: number, extra?: { busted?: string; allPlay?: boolean; stolenBy?: string; skip?: boolean }): void;
  /** Power-ups: stop the clock for a while, or make the next card count twice. */
  freeze(now: number): void;
  armDouble(): void;
  pauseRound(now: number): void;
  resumeRound(now: number): void;
  endRound(now: number): void;
  tick(now: number): void;
  /**
   * Flips one answer from the round just played, by its place in the results.
   * Not by card: a passed card can come round again in the same round (the
   * hat in three-round mode, or a small deck recycling), and fixing one of
   * those answers must not flip the other.
   */
  overrideResult(index: number, outcome: Outcome): void;
  /** A new round length from the next round on, saved with the game. */
  setRoundSeconds(db: SQLiteDatabase, seconds: number): Promise<void>;

  /** Folds the round into the session and writes it. */
  commitRound(db: SQLiteDatabase, nowIso: string): Promise<Session | null>;
  completeSession(db: SQLiteDatabase, nowIso: string): Promise<void>;

  reset(): void;
};

const emptyRound: RoundState = round.createRound(60_000, { seen: [], reshuffleCount: 0 });

function poolFor(decks: readonly PlayableDeck[], settings: SessionSettings, seed: number) {
  const playable = filterByDifficulty(decks, settings.difficulty, MIN_PLAYABLE_CARDS);
  return createPool(playable, { seed, shuffleAcrossDecks: settings.shuffleAcrossDecks });
}

/** The cards in a hat, in hat order. */
function hatCards(pool: readonly PoolCard[], hat: readonly string[]): PoolCard[] {
  const byKey = new Map(pool.map((card) => [poolCardKey(card), card]));
  return hat.flatMap((key) => {
    const card = byKey.get(key);
    return card ? [card] : [];
  });
}

const isThreeRounds = (s: Session) => s.settings.mode === 'threeRounds';

export const useSessionStore = create<SessionStore>((set, get) => ({
  session: null,
  pool: [],
  roundPool: [],
  roundState: emptyRound,
  deckNames: [],
  poolExhausted: false,

  startSession(input) {
    const all = poolFor(input.decks, input.settings, input.seed);
    const threeRounds = input.settings.mode === 'threeRounds';

    // Three-round mode fills its hat once, here, so all three phases replay
    // the same cards. It always ends when the hat clears for the third time.
    const hat = threeRounds
      ? fillHat(all.map(poolCardKey), input.settings.hatSize, seededRandom(input.seed ^ 0x5eed))
      : undefined;
    const settings: SessionSettings = threeRounds
      ? { ...input.settings, winCondition: { kind: 'allPhases' }, chaos: false }
      : input.settings;

    const created = session.createSession({
      id: input.id,
      deckIds: input.decks.map((d) => d.id),
      teams: input.teams,
      settings,
      now: input.now,
      ...(hat ? { hat } : {}),
    });

    const pool = hat ? hatCards(all, hat) : all;

    set({
      session: created,
      pool,
      roundPool: pool,
      roundState: round.createRound(input.settings.roundSeconds * 1_000, {
        seen: [],
        reshuffleCount: 0,
      }),
      deckNames: input.decks.map((d) => d.name),
      poolExhausted: false,
    });

    return created;
  },

  resumeSession(stored, decks, seed) {
    // Any round that was open when the app died is dropped, so the team whose
    // turn was interrupted takes it again from the top.
    const clean = session.discardUnfinishedRound(stored);
    const all = poolFor(decks, clean.settings, seed);
    const pool = clean.hat ? hatCards(all, clean.hat) : all;

    set({
      session: clean,
      pool,
      roundPool: pool,
      roundState: round.createRound(clean.settings.roundSeconds * 1_000, {
        seen: clean.seenCardIds,
        reshuffleCount: 0,
      }),
      deckNames: decks.map((d) => d.name),
      poolExhausted: false,
    });
  },

  beginRound(roundId, nowIso, seed = Date.now() >>> 0, options = {}) {
    const current = get().session;
    // Already open (the intro screen mounting twice): keep the round going.
    if (!current || session.hasUnfinishedRound(current)) return;
    const random = seededRandom(seed);
    const warmUp = options.warmUp === true && current.rounds.length === 0;
    const lengthMs = (seconds: number) => (warmUp ? warmUpSeconds(seconds) : seconds) * 1_000;

    if (isThreeRounds(current)) {
      const progress = hatProgress(current);
      if (progress.done) return;

      // Only what is left in the hat for this phase, freshly shuffled, so the
      // next team does not start on the card the last one passed.
      const remaining = new Set(progress.remaining);
      const roundPool = shuffle(
        get().pool.filter((card) => remaining.has(poolCardKey(card))),
        random,
      );

      set({
        session: session.beginRound(current, roundId, nowIso, { phase: progress.phase, warmUp }),
        roundPool,
        roundState: round.createRound(
          lengthMs(current.settings.roundSeconds),
          { seen: [], reshuffleCount: 0 },
          { retireCorrect: true, buzzerMs: BUZZER_BEATER_MS },
        ),
      });
      return;
    }

    const { mode } = current.settings;
    const twist = current.settings.chaos ? pickTwist(session.previousTwist(current), random) : null;

    if (mode === 'speedRun' || mode === 'hotPotato') {
      // No warm-up and no buzzer beater: a speed run is a race against a
      // fixed limit every team gets, and a fuse that has blown has blown.
      const speedRun = mode === 'speedRun';
      const durationMs = speedRun ? roundSeconds(current.settings, twist) * 1_000 : fuseMs(current.settings.roundSeconds, random);
      const opened = session.beginRound(current, roundId, nowIso, { twist });
      set({
        session: speedRun ? withOpenRound(opened, { speedRunMs: durationMs }) : opened,
        roundPool: get().pool,
        roundState: round.createRound(
          durationMs,
          { seen: current.seenCardIds, reshuffleCount: 0 },
          speedRun ? { targetCorrect: SPEED_RUN_CARDS } : {},
        ),
      });
      return;
    }

    set({
      session: session.beginRound(current, roundId, nowIso, { twist, warmUp }),
      roundPool: get().pool,
      roundState: round.createRound(
        lengthMs(roundSeconds(current.settings, twist)),
        { seen: current.seenCardIds, reshuffleCount: 0 },
        { buzzerMs: BUZZER_BEATER_MS },
      ),
    });
  },

  start(now) {
    const next = round.start(get().roundState, get().roundPool, now);
    // The last round can end with the last unseen card on screen, so the
    // first card of this one is where the decks run out. That has to count
    // too, or a play-every-card game goes round the decks again.
    const exhausted = next.reshuffled && !next.retireCorrect;
    set({ roundState: next, poolExhausted: get().poolExhausted || exhausted });
  },

  resolve(outcome, now, extra) {
    const next = round.resolveCard(get().roundState, get().roundPool, outcome, now, extra);
    // A three-round hat emptying is the phase ending, not the decks running out.
    const exhausted = next.reshuffled && !next.retireCorrect;
    set({ roundState: next, poolExhausted: get().poolExhausted || exhausted });
  },

  freeze(now) {
    set({ roundState: round.freeze(get().roundState, now, FREEZE_MS) });
  },

  armDouble() {
    set({ roundState: round.armDouble(get().roundState) });
  },

  pauseRound(now) {
    set({ roundState: round.pause(get().roundState, now) });
  },

  resumeRound(now) {
    set({ roundState: round.resume(get().roundState, now) });
  },

  endRound(now) {
    set({ roundState: round.end(get().roundState, now) });
  },

  tick(now) {
    const next = round.tick(get().roundState, now);
    if (next !== get().roundState) set({ roundState: next });
  },

  async setRoundSeconds(db, seconds) {
    const current = get().session;
    if (!current) return;
    const next = session.withRoundSeconds(current, seconds);
    set({ session: next });
    await saveSession(db, next);
  },

  overrideResult(index, outcome) {
    set((current) => ({
      roundState: {
        ...current.roundState,
        results: current.roundState.results.map((result, i) => (i === index ? withOutcome(result, outcome) : result)),
      },
    }));
  },

  async commitRound(db, nowIso) {
    const { session: current, roundState } = get();
    if (!current) return null;

    // What the round spent and how it ended go on the round, so the
    // standings, power-ups left and a resumed game all agree.
    const stamped = withOpenRound(current, {
      ...(roundState.usedPowerUps.length > 0 ? { powerUps: [...roundState.usedPowerUps] } : {}),
      ...(current.settings.mode === 'hotPotato' && roundState.timedOut ? { hotPotato: true as const } : {}),
    });
    const committed = session.completeRound(stamped, {
      results: roundState.results,
      // The hat has its own bookkeeping; seen cards are for normal games.
      seenCardIds: isThreeRounds(current) ? current.seenCardIds : [...roundState.drawer.seen],
      now: nowIso,
    });

    set({ session: committed });
    await saveSession(db, committed);
    return committed;
  },

  async completeSession(db, nowIso) {
    const current = get().session;
    if (!current) return;

    const done = session.completeSession(current, nowIso);
    set({ session: done });
    await saveSession(db, done);
  },

  reset() {
    set({
      session: null,
      pool: [],
      roundPool: [],
      roundState: emptyRound,
      deckNames: [],
      poolExhausted: false,
    });
  },
}));

/** The session with extra fields set on the round in progress. */
function withOpenRound(current: Session, extra: Partial<Round>): Session {
  if (Object.keys(extra).length === 0) return current;
  return {
    ...current,
    rounds: current.rounds.map((r) => (r.endedAt === null ? { ...r, ...extra } : r)),
  };
}

/** Looks a card up by its composite key, for the recap. */
export function findPoolCard(pool: readonly PoolCard[], cardId: string): PoolCard | undefined {
  return pool.find((card) => `${card.deckId}/${card.cardId}` === cardId);
}
