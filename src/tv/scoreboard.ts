import { remainingMs, type RoundState } from '@/game/round';
import { countOutcomes, playerStandings, roundScore, standings } from '@/game/scoring';
import { sessionWinState, whoseTurn } from '@/game/session';
import { isJustPlay, teamPalette } from '@/game/teams';
import { launchPrefs } from '@/ui/launchPrefs';
import {
  champion,
  matchForSession,
  matchTeams,
  nextMatch,
  playableMatches,
  roundStage,
  type Match,
  type Tournament,
} from '@/game/tournament';
import type { Session } from '@/game/types';
import { t } from '@/i18n';
import { teamName } from '@/i18n/gameText';

/**
 * What the TV shows, worked out from the game.
 *
 * Pure, so it can be tested without a TV: the native side only draws what it
 * is given. The card being played is never part of it. The person holding the
 * phone can see the TV too, and the whole game is that they cannot see the
 * word.
 */

export type TvRow = {
  name: string;
  color: string;
  score: number | null;
  active?: boolean;
  winner?: boolean;
};

export type TvPayload = {
  title: string;
  headline: string;
  detail: string | null;
  clock: string | null;
  rows: TvRow[];
  celebrate: boolean;
};

export type TvInput = {
  session: Session | null;
  roundState: RoundState;
  poolExhausted: boolean;
  tournament: Tournament | null;
  /** The bracket screen is open, so the TV shows the bracket's next match. */
  onBracket: boolean;
  now: number;
};

/** A room can read about eight rows from the sofa. */
const MAX_ROWS = 8;

/** One colour per player when there are no teams, from the colour-blind set when that is on. */
const PLAYER_COLORS = teamPalette(launchPrefs.colorBlind);

export function formatClock(ms: number): string {
  const seconds = Math.ceil(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function stageTitle(tournament: Tournament, match: Match): string {
  const all = playableMatches(tournament);
  const number = all.findIndex((m) => m.id === match.id) + 1;
  return `${t(`tournament.bracket.stage.${roundStage(tournament, match.round)}`)} · ${t('tournament.bracket.progress', {
    number,
    total: all.length,
  })}`;
}

export function buildTvPayload(input: TvInput): TvPayload {
  const { session, tournament } = input;
  if (tournament && (input.onBracket || !session)) return bracketPayload(tournament);
  if (session) return gamePayload(input, session, tournament);
  return idle();
}

function idle(): TvPayload {
  return { title: '', headline: t('common.appName'), detail: null, clock: null, rows: [], celebrate: false };
}

function bracketPayload(tournament: Tournament): TvPayload {
  const winner = champion(tournament);
  if (winner) {
    return {
      title: t('tournament.bracket.title'),
      headline: t('tournament.bracket.championHeadline', { team: winner.name }),
      detail: null,
      clock: null,
      rows: [{ name: winner.name, color: winner.color, score: null, winner: true }],
      celebrate: true,
    };
  }

  const match = nextMatch(tournament);
  const pair = match ? matchTeams(tournament, match) : null;
  if (!match || !pair) return { ...idle(), title: t('tournament.bracket.title') };

  return {
    title: stageTitle(tournament, match),
    headline: t('tournament.tv.nextMatch', { a: pair[0].name, b: pair[1].name }),
    detail: null,
    clock: null,
    rows: pair.map((team) => ({ name: team.name, color: team.color, score: null })),
    celebrate: false,
  };
}

function gamePayload(input: TvInput, session: Session, tournament: Tournament | null): TvPayload {
  const match = tournament ? matchForSession(tournament, session.id) : null;
  const title = tournament && match ? stageTitle(tournament, match) : t('common.appName');
  const solo = isJustPlay(session.teams);

  const open = session.rounds.find((round) => round.endedAt === null) ?? null;
  const playing = open && input.roundState.phase !== 'ended' ? open : null;
  // The round in progress is not in the session until it is committed, so
  // its points are added on top: the TV ticks up with every card.
  // Scored the same way the round will be once it is in, streak bonus and
  // all, so the TV does not jump when the recap is saved.
  const livePoints = playing
    ? roundScore({ results: input.roundState.results, twist: playing.twist }, session.settings.passPenalty, session.settings.streakBonus)
    : 0;

  const win = sessionWinState(session, input.poolExhausted);
  const winners = new Set(win.over ? win.winners.map((w) => w.teamId) : []);

  // One team with no names has no players to list: show its total, as the
  // phone does, rather than an empty board.
  const players = solo ? playerStandings(session) : [];
  const rows: TvRow[] = solo && players.length > 0
    ? players.map((player, index) => ({
        name: player.playerName,
        color: PLAYER_COLORS[index % PLAYER_COLORS.length]!,
        score: player.score + (playing && playing.playerName === player.playerName ? livePoints : 0),
        active: playing?.playerName === player.playerName,
      }))
    : standings(session).map((standing) => ({
        name: teamName({ name: standing.teamName }, session.teams),
        color: standing.teamColor,
        score: standing.score + (playing?.teamId === standing.teamId ? livePoints : 0),
        active: playing?.teamId === standing.teamId,
        winner: winners.has(standing.teamId) && winners.size === 1,
      }));

  const base = { title, rows: rows.slice(0, MAX_ROWS), clock: null, celebrate: false };

  if (playing) {
    const team = session.teams.find((x) => x.id === playing.teamId);
    const got = countOutcomes(input.roundState.results).correct;
    const holding = playing.playerName ? t('tournament.tv.holding', { name: playing.playerName }) : null;
    return {
      ...base,
      headline: team && !solo ? t('tournament.tv.playing', { team: team.name }) : (holding ?? t('common.appName')),
      detail: [team && !solo ? holding : null, t('tournament.tv.got', { count: got })].filter(Boolean).join(' · '),
      clock: input.roundState.phase === 'intro' ? null : formatClock(remainingMs(input.roundState, input.now)),
    };
  }

  if (win.over) {
    const top = win.winners[0];
    const headline =
      win.winners.length !== 1 || !top
        ? t('tournament.tv.tie')
        : match && tournament
          ? match.round === Math.max(...tournament.matches.map((m) => m.round))
            ? t('tournament.standings.champions', { team: top.teamName })
            : t('tournament.standings.through', { team: top.teamName })
          : solo
            ? t('tournament.tv.finalScores')
            : t('tournament.tv.winner', { team: teamName({ name: top.teamName }, session.teams) });
    return {
      ...base,
      headline,
      detail: match && win.winners.length !== 1 ? t('tournament.standings.tiedBubble') : null,
      celebrate: win.winners.length === 1,
    };
  }

  const turn = whoseTurn(session);
  return {
    ...base,
    headline: turn && !solo ? t('tournament.tv.upNext', { team: turn.team.name }) : (turn?.playerName ? t('tournament.tv.holding', { name: turn.playerName }) : t('common.appName')),
    detail: turn && !solo && turn.playerName ? t('tournament.tv.holding', { name: turn.playerName }) : null,
  };
}
