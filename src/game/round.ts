import { drawNext, poolCardKey, type DrawerState, type PoolCard } from './cardDrawer';
import type { Outcome, PowerUp, RoundResult } from './types';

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
  /** Length of the buzzer-beater window; zero for none. */
  buzzerMs: number;
  /** In the buzzer-beater window: when it closes. Null otherwise. */
  buzzerUntil: number | null;
  /** Speed run: got this many and the round is cleared. Null for no target. */
  targetCorrect: number | null;
  /** Set when the clock, not a hand, ended the round. */
  timedOut: boolean;
  /** Power-ups spent this round. */
  usedPowerUps: PowerUp[];
  /** Double points is armed: the next card got is worth two. */
  doubleArmed: boolean;
};

export function createRound(
  durationMs: number,
  drawer: DrawerState,
  options: { retireCorrect?: boolean; buzzerMs?: number; targetCorrect?: number } = {},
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
    buzzerMs: Math.max(0, options.buzzerMs ?? 0),
    buzzerUntil: null,
    targetCorrect: options.targetCorrect && options.targetCorrect > 0 ? options.targetCorrect : null,
    timedOut: false,
    usedPowerUps: [],
    doubleArmed: false,
  };
}

/** Cards the playing team got itself, leaving out any another team stole. */
function ownCorrect(results: readonly RoundResult[]): number {
  return results.filter((r) => r.outcome === 'correct' && !r.stolenBy).length;
}

/** Cards that may not be drawn again this round. */
function retiredKeys(state: Pick<RoundState, 'retireCorrect'>, results: readonly RoundResult[]): string[] {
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
  extra: { busted?: string; allPlay?: boolean; stolenBy?: string; skip?: boolean } = {},
): RoundState {
  if (state.phase === 'buzzer') return beatTheBuzzer(state, outcome, extra);
  if (state.phase !== 'running' || !state.card) return state;

  const at = elapsedMs(state, now);
  const result: RoundResult = { cardId: poolCardKey(state.card), outcome, atMs: at };
  // A busted card is a pass with a reason, so it can only ever be a pass.
  if (extra.busted && outcome === 'pass') result.busted = extra.busted;
  const boosted = withBoosts(state, result, extra);
  state = boosted.state;
  const results = [...state.results, boosted.result];

  // Speed run: the last card cleared ends the run there and then.
  if (state.targetCorrect !== null && ownCorrect(results) >= state.targetCorrect) {
    return { ...state, phase: 'ended', results, card: null, bankedMs: at, runningSince: null, cleared: true };
  }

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
      cleared: state.retireCorrect,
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
function beatTheBuzzer(state: RoundState, outcome: Outcome, extra: { allPlay?: boolean; stolenBy?: string } = {}): RoundState {
  const ended = { ...end(state), timedOut: true };
  if (outcome !== 'correct' || !state.card) return ended;
  const result: RoundResult = { cardId: poolCardKey(state.card), outcome, atMs: state.durationMs, buzzerBeater: true };
  const boosted = withBoosts(ended, result, extra);
  return { ...boosted.state, results: [...state.results, boosted.result] };
}

/**
 * The extras a result can carry: all-play, a steal, a free skip, and the
 * double points power-up, which is spent on the first card the playing
 * team itself gets.
 */
function withBoosts(
  state: RoundState,
  base: RoundResult,
  extra: { allPlay?: boolean; stolenBy?: string; skip?: boolean },
): { state: RoundState; result: RoundResult } {
  const result = { ...base };
  if (extra.allPlay) result.allPlay = true;
  if (extra.allPlay && extra.stolenBy && result.outcome === 'correct') result.stolenBy = extra.stolenBy;
  if (extra.skip && result.outcome === 'pass' && !result.busted && !state.usedPowerUps.includes('skip')) {
    result.powerUp = 'skip';
    return { state: { ...state, usedPowerUps: [...state.usedPowerUps, 'skip'] }, result };
  }
  if (state.doubleArmed && result.outcome === 'correct' && !result.stolenBy) {
    result.powerUp = 'double';
    return { state: { ...state, doubleArmed: false }, result };
  }
  return { state, result };
}

/**
 * The freeze power-up: the clock stops for a while with the card still up.
 * The running stretch is banked and the next one starts in the future, so
 * elapsed time simply does not move until then.
 */
export function freeze(state: RoundState, now: number, ms: number): RoundState {
  if (state.phase !== 'running' || state.usedPowerUps.includes('freeze')) return state;
  return {
    ...state,
    bankedMs: elapsedMs(state, now),
    runningSince: now + ms,
    usedPowerUps: [...state.usedPowerUps, 'freeze'],
  };
}

/** Whether a freeze is holding the clock still right now. */
export function isFrozen(state: RoundState, now: number): boolean {
  return state.phase === 'running' && state.runningSince !== null && state.runningSince > now;
}

/** The double points power-up: the next card the team gets counts twice. */
export function armDouble(state: RoundState): RoundState {
  if (state.phase !== 'running' || state.usedPowerUps.includes('double')) return state;
  return { ...state, doubleArmed: true, usedPowerUps: [...state.usedPowerUps, 'double'] };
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
  // A freeze that was still holding when the round paused is used up.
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
  if (state.phase === 'buzzer') {
    return state.buzzerUntil !== null && now >= state.buzzerUntil ? { ...end(state), timedOut: true } : state;
  }
  if (state.phase !== 'running' || !isTimeUp(state, now)) return state;
  if (state.buzzerMs > 0 && state.card) {
    return { ...state, phase: 'buzzer', bankedMs: state.durationMs, runningSince: null, buzzerUntil: now + state.buzzerMs };
  }
  return { ...end(state, now), timedOut: true };
}
