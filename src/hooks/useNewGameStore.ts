import { create } from 'zustand';
import { TOURNAMENT_WIN_CONDITION, tournamentSettings } from '@/game/tournament';
import { makeJustPlayTeam, makeTeams, normalisePlayerNames } from '@/game/teams';
import { defaultTeamName } from '@/i18n/gameText';
import { clampHatSize, defaultSettings, SPEED_RUN_SECONDS, type DifficultyChoice, type GameMode, type SessionSettings, type Team, type WinCondition } from '@/game/types';

/**
 * Draft state for the three-step new game flow.
 *
 * Held apart from the live session so backing out of setup leaves nothing
 * behind, and so a game in progress is never half-overwritten by someone
 * poking at the setup screens.
 */

export type TeamMode = 'teams' | 'justPlay';

export type NewGameStore = {
  deckIds: string[];
  mode: TeamMode;
  teams: Team[];
  /** Just-play players. Kept separate so switching modes does not lose either. */
  soloPlayers: string[];
  settings: SessionSettings;
  /** Three or more teams can play a knockout bracket instead of one game. */
  tournament: boolean;

  toggleDeck(deckId: string): void;
  setMode(mode: TeamMode): void;
  setTeamCount(count: number): void;
  renameTeam(teamId: string, name: string): void;
  setTeamPlayers(teamId: string, players: string[]): void;
  setSoloPlayers(players: string[]): void;
  setRoundSeconds(seconds: number): void;
  setPassPenalty(penalty: number): void;
  setWinCondition(condition: WinCondition): void;
  setShuffleAcrossDecks(shuffle: boolean): void;
  /** Taboo makes passes cost a point; three rounds ends when the hat clears. */
  setGameMode(mode: GameMode): void;
  setChaos(on: boolean): void;
  setForfeits(on: boolean): void;
  setStreakBonus(on: boolean): void;
  setAllPlay(on: boolean): void;
  setPowerUps(on: boolean): void;
  setHatSize(size: number): void;
  setDifficulty(difficulty: DifficultyChoice): void;
  setTournament(on: boolean): void;

  /** The teams a session would actually be created with. */
  resolvedTeams(): Team[];
  reset(): void;
};

/** Fresh teams with default names in the phone's language. Once created, a name is the players' to edit. */
function localisedTeams(count: number): Team[] {
  return makeTeams(count).map((team, i) => ({ ...team, name: defaultTeamName(i) }));
}

const initial = {
  deckIds: [] as string[],
  mode: 'justPlay' as TeamMode,
  teams: makeTeams(2),
  soloPlayers: [] as string[],
  settings: defaultSettings,
  tournament: false,
};

export const useNewGameStore = create<NewGameStore>((set, get) => ({
  ...initial,

  toggleDeck(deckId) {
    set((s) => ({
      deckIds: s.deckIds.includes(deckId)
        ? s.deckIds.filter((id) => id !== deckId)
        : [...s.deckIds, deckId],
    }));
  },

  setMode(mode) {
    set({ mode });
  },

  setTeamCount(count) {
    set((s) => {
      const next = localisedTeams(count);
      // Keep names and players already typed for teams that still exist.
      return {
        teams: next.map((team, i) => {
          const existing = s.teams[i];
          return existing ? { ...team, name: existing.name, playerNames: existing.playerNames } : team;
        }),
      };
    });
  },

  renameTeam(teamId, name) {
    set((s) => ({
      teams: s.teams.map((team) => (team.id === teamId ? { ...team, name } : team)),
    }));
  },

  setTeamPlayers(teamId, players) {
    set((s) => ({
      teams: s.teams.map((team) =>
        team.id === teamId ? { ...team, playerNames: normalisePlayerNames(players) } : team,
      ),
    }));
  },

  setSoloPlayers(players) {
    set({ soloPlayers: normalisePlayerNames(players) });
  },

  setRoundSeconds(roundSeconds) {
    set((s) => ({ settings: { ...s.settings, roundSeconds } }));
  },

  setPassPenalty(passPenalty) {
    set((s) => ({ settings: { ...s.settings, passPenalty } }));
  },

  setWinCondition(winCondition) {
    set((s) => ({ settings: { ...s.settings, winCondition } }));
  },

  setShuffleAcrossDecks(shuffleAcrossDecks) {
    set((s) => ({ settings: { ...s.settings, shuffleAcrossDecks } }));
  },

  setGameMode(mode) {
    set((s) => {
      const settings: SessionSettings = { ...s.settings, mode };
      if (mode === 'taboo') settings.passPenalty = 1;
      if (mode === 'threeRounds') settings.winCondition = { kind: 'allPhases' };
      // Ten cards takes longer than a minute; a normal round is shorter.
      if (mode === 'speedRun') settings.roundSeconds = SPEED_RUN_SECONDS;
      if (mode !== 'speedRun' && s.settings.mode === 'speedRun') settings.roundSeconds = defaultSettings.roundSeconds;
      // Leaving three rounds puts back a win condition that means something.
      if (mode !== 'threeRounds' && s.settings.winCondition.kind === 'allPhases') {
        settings.winCondition = defaultSettings.winCondition;
      }
      return { settings };
    });
  },

  setChaos(chaos) {
    set((s) => ({ settings: { ...s.settings, chaos } }));
  },

  setForfeits(forfeits) {
    set((s) => ({ settings: { ...s.settings, forfeits } }));
  },

  setStreakBonus(streakBonus) {
    set((s) => ({ settings: { ...s.settings, streakBonus } }));
  },

  setAllPlay(allPlay) {
    set((s) => ({ settings: { ...s.settings, allPlay } }));
  },

  setPowerUps(powerUps) {
    set((s) => ({ settings: { ...s.settings, powerUps } }));
  },

  setHatSize(size) {
    set((s) => ({ settings: { ...s.settings, hatSize: clampHatSize(size) } }));
  },

  setDifficulty(difficulty) {
    set((s) => ({ settings: { ...s.settings, difficulty } }));
  },

  setTournament(tournament) {
    set((s) => ({
      tournament,
      // A match has to end with a winner, and a short one keeps a whole
      // bracket to an evening: two rounds a team unless they choose otherwise.
      settings: tournament ? tournamentSettings({ ...s.settings, winCondition: TOURNAMENT_WIN_CONDITION }) : s.settings,
    }));
  },

  resolvedTeams() {
    const { mode, teams, soloPlayers } = get();
    return mode === 'justPlay' ? [makeJustPlayTeam(soloPlayers)] : teams;
  },

  reset() {
    set({ ...initial, teams: localisedTeams(2) });
  },
}));
