/**
 * Requests to start a game from outside the app: Siri ("Start Charades") and
 * the home screen widget open charades://start/play or charades://start/daily.
 * Both land on home, which starts the game once the decks are loaded.
 */
export type StartRequest = 'play' | 'daily';

/** The in-app route for a start link, or null if the URL is not one. */
export function startRequestRoute(url: string): string | null {
  const match = /^(?:(?:charades|deckhead):\/\/|\/)?start\/(play|daily)\/?(?:[?#].*)?$/i.exec(url.trim());
  if (!match) return null;
  return `/?start=${match[1]!.toLowerCase()}`;
}
