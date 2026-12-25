import { drawNext, poolCardKey, type DrawerState, type PoolCard } from './cardDrawer';
import type { Outcome, RoundResult } from './types';

/**
 * The round, as a pure state machine.
 *
 * No timers live here. The caller supplies the current time on every
 * transition, which is what makes the whole thing testable and what lets
 * backgrounding be handled honestly: a paused round stops accumulating elapsed
 * time rather than pretending the clock did not move.
 */

/**
 * `buzzer` is the buzzer-beater window: the clock has run out but the card on
 * screen can still be got for a moment, the way a shot in the air at the
 * buzzer still counts.
 */
export type RoundPhase = 'intro' | 'running' | 'paused' | 'buzzer' | 'ended';

/** How long the buzzer-beater window stays open after time runs out. */
export const BUZZER_BEATER_MS = 2_000;

export type RoundState = {
  phase: RoundPhase;
  /** Card currently on screen. Null before the round starts and after it ends. */
  card: PoolCard | null;
  results: RoundResult[];
  drawer: DrawerState;
  /** Total round length in milliseconds. */
  durationMs: number;
  /**
   * Milliseconds of running time already banked, excluding any currently
   * running stretch. Pausing adds to this; resuming starts a new stretch.
   */
  bankedMs: number;
  /** Timestamp the current running stretch began, or null when not running. */
  runningSince: number | null;
  /** Set when the pool recycled mid-round, so the recap can mention it. */
  reshuffled: boolean;
  /**
   * Three-round mode: a correct card leaves the hat for the rest of the
   * phase, rather than coming back when the pool recycles.
   */
  retireCorrect: boolean;
  /** Set when retiring emptied the hat, which ends the round early. */
  cleared: boolean;
  /**
   * The daily challenge: every card comes up once, got or passed, and the
   * round ends when the last one is answered rather than recycling.
   */
  oneShot: boolean;
  /** Length of the buzzer-beater window; zero for none. */
  buzzerMs: number;
  /** In the buzzer-beater window: when it closes. Null otherwise. */
  buzzerUntil: number | null;
};

export function createRound(
  durationMs: number,
  drawer: DrawerState,
  options: { retireCorrect?: boolean; buzzerMs?: number; oneShot?: boolean } = {},
): RoundState {
  return {
    phase: 'intro',
    card: null,
    results: [],
    drawer,
    durationMs,
    bankedMs: 0,
    runningSince: null,
    reshuffled: false,
    retireCorrect: options.retireCorrect ?? false,
    cleared: false,
    oneShot: options.oneShot ?? false,
    buzzerMs: Math.max(0, options.buzzerMs ?? 0),
    buzzerUntil: null,
  };
}

/** Cards that may not be drawn again this round. */
function retiredKeys(state: Pick<RoundState, 'retireCorrect' | 'oneShot'>, results: readonly RoundResult[]): string[] {
  if (state.oneShot) return results.map((r) => r.cardId);
  return state.retireCorrect ? results.filter((r) => r.outcome === 'correct').map((r) => r.cardId) : [];
}

/** Milliseconds elapsed into the round at the given moment. */
export function elapsedMs(state: RoundState, now: number): number {
  const running = state.runningSince === null ? 0 : Math.max(0, now - state.runningSince);
  return Math.min(state.durationMs, state.bankedMs + running);
}

export function remainingMs(state: RoundState, now: number): number {
  return Math.max(0, state.durationMs - elapsedMs(state, now));
}

export function isTimeUp(state: RoundState, now: number): boolean {
  return remainingMs(state, now) <= 0;
}

/** Starts the round and deals the first card. */
export function start(state: RoundState, pool: readonly PoolCard[], now: number): RoundState {
  if (state.phase !== 'intro') return state;

  const draw = drawNext(pool, state.drawer);
  if (!draw) return { ...state, phase: 'ended', runningSince: null };

  return {
    ...state,
    phase: 'running',
    card: draw.card,
    drawer: draw.state,
    reshuffled: state.reshuffled || draw.reshuffled,
    runningSince: now,
  };
}

/**
 * Records an outcome for the card on screen and deals the next one.
 *
 * Ignored unless the round is running, so a tap landing during the flash after
 * time-up cannot score a card the player never saw.
 */
export function resolveCard(
  state: RoundState,
  pool: readonly PoolCard[],
  outcome: Outcome,
  now: number,
  extra: { busted?: string } = {},
): RoundState {
  if (state.phase === 'buzzer') return beatTheBuzzer(state, outcome);
  if (state.phase !== 'running' || !state.card) return state;

  const at = elapsedMs(state, now);
  const result: RoundResult = { cardId: poolCardKey(state.card), outcome, atMs: at };
  // A busted card is a pass with a reason, so it can only ever be a pass.
  if (extra.busted && outcome === 'pass') result.busted = extra.busted;
  const results = [...state.results, result];

  // The card counts even if the clock ran out while it was on screen — the
  // player saw it and answered. Ending is checked after recording, not before.
  if (at >= state.durationMs) {
    return { ...state, phase: 'ended', results, card: null, bankedMs: state.durationMs, runningSince: null };
  }

  const draw = drawNext(pool, state.drawer, retiredKeys(state, results));
  if (!draw) {
    return {
      ...state,
      phase: 'ended',
      results,
      card: null,
      bankedMs: at,
      runningSince: null,
      cleared: state.retireCorrect || state.oneShot,
    };
  }

  return {
    ...state,
    results,
    card: draw.card,
    drawer: draw.state,
    reshuffled: state.reshuffled || draw.reshuffled,
  };
}

/**
 * An answer in the buzzer-beater window. Got it counts, at the buzzer; a pass
 * just lets the round end, scoring nothing, as time running out always has.
 */
function beatTheBuzzer(state: RoundState, outcome: Outcome): RoundState {
  const ended = end(state);
  if (outcome !== 'correct' || !state.card) return ended;
  const result: RoundResult = { cardId: poolCardKey(state.card), outcome, atMs: state.durationMs, buzzerBeater: true };
  return { ...ended, results: [...state.results, result] };
}

/** Banks elapsed time and stops the clock. Used when the app backgrounds. */
export function pause(state: RoundState, now: number): RoundState {
  // Nobody can see the card from the lock screen, so the window just closes.
  if (state.phase === 'buzzer') return end(state);
  if (state.phase !== 'running') return state;
  return { ...state, phase: 'paused', bankedMs: elapsedMs(state, now), runningSince: null };
}

export function resume(state: RoundState, now: number): RoundState {
  if (state.phase !== 'paused') return state;
  if (state.bankedMs >= state.durationMs) return end(state);
  return { ...state, phase: 'running', runningSince: now };
}

/** Ends the round, whether the clock ran out or the player quit. */
export function end(state: RoundState, now?: number): RoundState {
  if (state.phase === 'ended') return state;
  const banked = now === undefined ? state.bankedMs : elapsedMs(state, now);
  return { ...state, phase: 'ended', card: null, bankedMs: banked, runningSince: null, buzzerUntil: null };
}

/**
 * Moves the clock on. When time runs out with a card on screen and a
 * buzzer-beater window set, the round goes to the window first; the window
 * closing, or no window, ends it.
 */
export function tick(state: RoundState, now: number): RoundState {
  if (state.phase === 'buzzer') return state.buzzerUntil !== null && now >= state.buzzerUntil ? end(state) : state;
  if (state.phase !== 'running' || !isTimeUp(state, now)) return state;
  if (state.buzzerMs > 0 && state.card) {
    return { ...state, phase: 'buzzer', bankedMs: state.durationMs, runningSince: null, buzzerUntil: now + state.buzzerMs };
  }
  return end(state, now);
}
