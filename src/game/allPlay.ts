import type { RoundResult } from './types';

/**
 * All-play cards: now and then a card is open to the whole room. Any team
 * can shout the answer, and if another team gets there first, they steal the
 * point.
 *
 * Whether a card is all-play is worked out from the round and the card's
 * place in it, not rolled and stored, so every screen agrees on it without
 * anything to keep in step, and the first card of a round never is one.
 */

/** About one card in this many is an all-play card. */
export const ALL_PLAY_ONE_IN = 6;

/** A small, stable hash: the same round and card always give the same answer. */
function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Whether the card dealt at `index` (counting from 0) in this round is all-play. */
export function isAllPlayCard(roundId: string, index: number): boolean {
  if (index < 1) return false;
  return hash(`${roundId}#${index}`) % ALL_PLAY_ONE_IN === 0;
}

/** All-play cards each other team stole this round, by team id. */
export function stolenCounts(results: readonly RoundResult[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const result of results) {
    if (result.outcome !== 'correct' || !result.stolenBy) continue;
    counts.set(result.stolenBy, (counts.get(result.stolenBy) ?? 0) + 1);
  }
  return counts;
}
