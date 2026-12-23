/**
 * When to ask for an App Store rating.
 *
 * Only after a finished game, only once someone has played a few, and never
 * more than once a season. iOS adds its own cap on top (three a year) and may
 * show nothing at all, so this only decides when asking is worth a try.
 */

/** Finished games before the first ask: enough to know they like it. */
export const GAMES_BEFORE_ASKING = 3;
/** Quiet time between asks. */
export const DAYS_BETWEEN_ASKS = 120;

const DAY_MS = 24 * 60 * 60 * 1_000;

export type ReviewMemory = {
  /** Games played to the end on this phone. */
  gamesFinished: number;
  /** When we last asked, in ms since the epoch, or null if never. */
  lastAskedAt: number | null;
};

export function shouldAskForReview(memory: ReviewMemory, now: number): boolean {
  if (memory.gamesFinished < GAMES_BEFORE_ASKING) return false;
  if (memory.lastAskedAt === null) return true;
  return now - memory.lastAskedAt >= DAYS_BETWEEN_ASKS * DAY_MS;
}

/** Reads stored memory defensively: anything unreadable counts as a fresh start. */
export function parseReviewMemory(raw: string | null): ReviewMemory {
  try {
    const value = raw ? (JSON.parse(raw) as Partial<ReviewMemory>) : {};
    return {
      gamesFinished: typeof value.gamesFinished === 'number' && value.gamesFinished >= 0 ? Math.floor(value.gamesFinished) : 0,
      lastAskedAt: typeof value.lastAskedAt === 'number' ? value.lastAskedAt : null,
    };
  } catch {
    return { gamesFinished: 0, lastAskedAt: null };
  }
}
