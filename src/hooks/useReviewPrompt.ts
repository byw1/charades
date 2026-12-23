import * as StoreReview from 'expo-store-review';
import Storage from 'expo-sqlite/kv-store';
import { useEffect, useRef } from 'react';
import { parseReviewMemory, shouldAskForReview } from '@/game/reviewPrompt';

const KEY = 'reviewPrompt.v1';
/** Let the win fanfare and the standings land before anything pops up. */
const DELAY_MS = 2_500;

/**
 * Counts a finished game and, now and then, asks for a rating.
 *
 * Apple's own sheet, so nothing is sent from the app: iOS decides whether to
 * show it and handles the rest. Any failure is silent; a rating is never
 * worth interrupting a game night over.
 */
export function useReviewPrompt(gameOver: boolean): void {
  const counted = useRef(false);

  useEffect(() => {
    if (!gameOver || counted.current) return;
    counted.current = true;

    let memory;
    try {
      memory = parseReviewMemory(Storage.getItemSync(KEY));
      memory = { ...memory, gamesFinished: memory.gamesFinished + 1 };
      Storage.setItemSync(KEY, JSON.stringify(memory));
    } catch {
      return;
    }
    if (!shouldAskForReview(memory, Date.now())) return;

    const asked = { ...memory, lastAskedAt: Date.now() };
    const id = setTimeout(() => {
      void StoreReview.isAvailableAsync()
        .then((ok) => {
          if (!ok) return;
          Storage.setItemSync(KEY, JSON.stringify(asked));
          return StoreReview.requestReview();
        })
        .catch(() => undefined);
    }, DELAY_MS);
    return () => clearTimeout(id);
  }, [gameOver]);
}
