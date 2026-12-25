import { routeForIncoming } from '@/decks/share';
import { startRequestRoute } from '@/game/startRequest';

/**
 * Rewrites URLs that open the app from outside.
 *
 * A deck link or a .charades (or older .deckhead) file — from AirDrop, Files, Mail or Messages —
 * goes to the import preview, so a deck from someone else is always shown and
 * confirmed before it is added. Siri and the home screen widget open
 * charades://start/play or charades://start/daily, which go home with a
 * request to start that game. Everything else passes through untouched.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  try {
    return startRequestRoute(path) ?? routeForIncoming(path) ?? path;
  } catch {
    // A bad URL must never crash the launch; the home screen is a safe landing.
    return '/';
  }
}
