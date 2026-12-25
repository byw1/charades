/**
 * Session and round types, following the spec's data model.
 *
 * Score is always derived from rounds, never stored. A recap edit changes a
 * RoundResult and the standings recompute — there is no score field that could
 * drift out of sync.
 */

export type WinCondition =
  | { kind: 'rounds'; count: number }
  | { kind: 'score'; target: number }
  | { kind: 'deckExhausted' }
  /** Three-round mode: over when the last phase clears the hat. */
  | { kind: 'allPhases' }
  /** Never over: keep playing as long as the line is long. */
  | { kind: 'endless' };

/**
 * How the game is played.
 *
 * - classic: the room describes the card any way it likes.
 * - taboo: the card lists words the room may not say. Shown to players as
 *   "Banned" — Taboo is Hasbro's trademark, so it never appears in the app.
 * - threeRounds: one hat of cards played three times — say anything, then
 *   one word, then act it out — so every phase gets easier to remember and
 *   funnier to watch.
 * - speedRun: each turn races to clear ten cards. See speedRun.ts.
 * - hotPotato: a hidden fuse, and the phone changes hands on every card got.
 *   See hotPotato.ts.
 */
export type GameMode =
  | 'classic'
  | 'taboo'
  | 'threeRounds'
  /** Clear ten cards as fast as you can: time left over is bonus points. */
  | 'speedRun'
  /** Pass the phone on every card got; whoever holds it when it blows loses. */
  | 'hotPotato';

/** A phase of three-round mode. */
export type Phase = 1 | 2 | 3;

export type Team = {
  id: string;
  name: string;
  color: string;
  playerNames: string[];
  /** Rotates who holds the phone. */
  nextPlayerIndex: number;
};

export type Outcome = 'correct' | 'pass';

export type RoundResult = {
  cardId: string;
  outcome: Outcome;
  /** Milliseconds elapsed into the round. */
  atMs: number;
  /**
   * Taboo mode: the forbidden word someone said. A busted card scores as a
   * pass; this is only here so the recap can say what gave it away.
   */
  busted?: string;
  /** Got in the grace window after the buzzer: the room's loudest moment. */
  buzzerBeater?: true;
  /** An all-play card: any team could shout the answer. See allPlay.ts. */
  allPlay?: true;
  /** An all-play card another team got: the point goes to them. */
  stolenBy?: string;
  /** A power-up spent on this card: a free skip, or double points. */
  powerUp?: 'skip' | 'double';
};

/** Once-a-game boosts each team can spend. See powerUps.ts. */
export type PowerUp = 'skip' | 'freeze' | 'double';

export type Round = {
  id: string;
  teamId: string;
  playerName: string | null;
  startedAt: string;
  endedAt: string | null;
  results: RoundResult[];
  /** Chaos mode: the twist this round was played with. See twists.ts. */
  twist?: string;
  /** Three-round mode: which phase this round belonged to. */
  phase?: Phase;
  /** A new player's short first round. See WARM_UP_SECONDS. */
  warmUp?: true;
  /** Power-ups the team spent this round. */
  powerUps?: PowerUp[];
  /** Speed run: the round's time limit, which the time bonus counts down from. */
  speedRunMs?: number;
  /** Hot potato: the round ended when the hidden fuse blew. */
  hotPotato?: true;
};

/**
 * Which cards a game draws, by how hard they are. Cards nobody rated, like
 * the ones in your own decks, play at every level.
 */
export type DifficultyChoice = 'any' | 'easy' | 'medium' | 'hard';
export const DIFFICULTY_CHOICES: readonly DifficultyChoice[] = ['any', 'easy', 'medium', 'hard'];

export type SessionSettings = {
  /** 30 | 60 | 90, or custom 15-180. */
  roundSeconds: number;
  /** 0 or 1. Default 0. */
  passPenalty: number;
  inputMode: 'tap' | 'tilt' | 'swipe';
  winCondition: WinCondition;
  shuffleAcrossDecks: boolean;
  mode: GameMode;
  /** A random twist on some rounds: accents only, double points, and so on. */
  chaos: boolean;
  /** A dare for whoever comes last. */
  forfeits: boolean;
  /** Three-round mode: how many cards go in the hat. */
  hatSize: number;
  /** House rule: five in a row earns a bonus point. */
  streakBonus: boolean;
  difficulty: DifficultyChoice;
  /** Now and then a card any team can shout out and steal. */
  allPlay: boolean;
  /** Each team gets one skip, one freeze and one double points a game. */
  powerUps: boolean;
};

export type Session = {
  id: string;
  deckIds: string[];
  settings: SessionSettings;
  teams: Team[];
  rounds: Round[];
  /** Composite deckId/cardId keys. Grows across the whole session. */
  seenCardIds: string[];
  /**
   * Three-round mode: the cards in the hat, as composite keys. Fixed when the
   * game starts so all three phases replay the same cards.
   */
  hat?: string[];
  createdAt: string;
  completedAt: string | null;
};

export const ROUND_SECONDS_PRESETS = [30, 60, 90] as const;

/** The next preset round length, for a one-tap timer button that cycles. */
export function nextRoundSeconds(current: number): number {
  const next = ROUND_SECONDS_PRESETS.find((preset) => preset > current);
  return next ?? ROUND_SECONDS_PRESETS[0];
}
export const MIN_ROUND_SECONDS = 15;

/**
 * A brand-new player's very first round is a short one: a quick win to learn
 * the game on before a full minute.
 */
export const WARM_UP_SECONDS = 30;

/** The warm-up round's length: thirty seconds, or less if the game is shorter. */
export function warmUpSeconds(roundSeconds: number): number {
  return Math.min(WARM_UP_SECONDS, roundSeconds);
}
export const MAX_ROUND_SECONDS = 180;

/** When the "time is running out" haptic fires. */
export const WARNING_SECONDS = 10;

export const defaultSettings: SessionSettings = {
  roundSeconds: 60,
  passPenalty: 0,
  inputMode: 'tilt',
  winCondition: { kind: 'rounds', count: 4 },
  shuffleAcrossDecks: true,
  mode: 'classic',
  chaos: false,
  forfeits: false,
  hatSize: 30,
  streakBonus: false,
  difficulty: 'any',
  allPlay: false,
  powerUps: false,
};

/** Speed run: the default time limit for clearing the cards. */
export const SPEED_RUN_SECONDS = 120;

export const HAT_SIZES = [20, 30, 40] as const;
export const MIN_HAT_SIZE = 10;
export const MAX_HAT_SIZE = 60;

export function clampHatSize(size: number): number {
  if (!Number.isFinite(size)) return defaultSettings.hatSize;
  return Math.min(MAX_HAT_SIZE, Math.max(MIN_HAT_SIZE, Math.round(size)));
}

export function clampRoundSeconds(seconds: number): number {
  if (!Number.isFinite(seconds)) return defaultSettings.roundSeconds;
  return Math.min(MAX_ROUND_SECONDS, Math.max(MIN_ROUND_SECONDS, Math.round(seconds)));
}

/** The defaults, with a mode's own rules: the one-tap way into each mode. */
export function settingsForMode(mode: GameMode): SessionSettings {
  switch (mode) {
    case 'taboo':
      // Saying a forbidden word costs the card, as in the board game.
      return { ...defaultSettings, mode, passPenalty: 1 };
    case 'threeRounds':
      return { ...defaultSettings, mode, winCondition: { kind: 'allPhases' } };
    case 'speedRun':
      // Ten cards takes a while: two minutes before the run is called off.
      return { ...defaultSettings, mode, roundSeconds: SPEED_RUN_SECONDS };
    case 'hotPotato':
      return { ...defaultSettings, mode };
    case 'classic':
      return defaultSettings;
  }
}
