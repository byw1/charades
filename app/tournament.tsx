import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { makeSessionId } from '@/game/ids';
import {
  champion,
  findTeam,
  matchTeams,
  nextMatch,
  playableMatches,
  roundCount,
  roundStage,
  type Match,
  type Tournament,
} from '@/game/tournament';
import { useStartGame } from '@/hooks/useStartGame';
import { useTournamentStore } from '@/hooks/useTournamentStore';
import { t } from '@/i18n';
import { useTvConnected } from '@/tv/useTvScoreboard';
import { Button } from '@/ui/Button';
import { Confetti } from '@/ui/Confetti';
import { EmptyState } from '@/ui/EmptyState';
import { Mascot } from '@/ui/Mascot';
import { PopIn } from '@/ui/motion';
import { Footer, Screen } from '@/ui/Screen';
import { SectionLabel } from '@/ui/Section';
import { ChatLine } from '@/ui/Social';
import { Text } from '@/ui/Text';
import { color, font, gutter, radius, space } from '@/ui/tokens';

/**
 * The bracket, between matches.
 *
 * Every match starts here and comes back here, so the room always sees who
 * went through and who plays next. The next match is lit up; a match not yet
 * decided shows who it is waiting for.
 */
export default function TournamentScreen() {
  const router = useRouter();
  const tournament = useTournamentStore((s) => s.tournament);
  const beginMatch = useTournamentStore((s) => s.beginMatch);
  const end = useTournamentStore((s) => s.end);
  const { start, starting } = useStartGame();
  const tv = useTvConnected();
  const [busy, setBusy] = useState(false);

  const goHome = () => {
    if (router.canDismiss()) router.dismissAll();
    router.replace('/');
  };

  if (!tournament) {
    return (
      <Screen>
        <EmptyState title={t('round.standings.noGameTitle')} body={t('round.standings.noGameBody')} />
        <Footer>
          <Button label={t('tournament.bracket.home')} variant="primary" icon="home" onPress={goHome} />
        </Footer>
      </Screen>
    );
  }

  const next = nextMatch(tournament);
  const winner = champion(tournament);
  const pair = next ? matchTeams(tournament, next) : null;
  const all = playableMatches(tournament);
  const number = next ? all.findIndex((m) => m.id === next.id) + 1 : all.length;

  const play = async () => {
    if (!next || !pair || busy || starting) return;
    setBusy(true);
    try {
      const id = makeSessionId();
      beginMatch(next.id, id);
      await start({ deckIds: tournament.deckIds, teams: pair, settings: tournament.settings, id });
    } finally {
      setBusy(false);
    }
  };

  const confirmEnd = () =>
    Alert.alert(t('tournament.bracket.endTitle'), t('tournament.bracket.endMessage'), [
      { text: t('tournament.bracket.keepGoing'), style: 'cancel' },
      {
        text: t('tournament.bracket.endConfirm'),
        style: 'destructive',
        onPress: () => {
          end();
          goHome();
        },
      },
    ]);

  const finish = () => {
    end();
    goHome();
  };

  const rounds = Array.from({ length: roundCount(tournament) }, (_, round) => round);

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.header}>
          <PopIn style={styles.sticker}>
            <Mascot size={winner ? 110 : 84} mood={winner ? 'excited' : 'happy'} glyph={winner ? '★' : '?'} poke />
          </PopIn>
          <PopIn delay={80} style={styles.headerCopy}>
            <Text variant="hero" accessibilityRole="header" numberOfLines={3} adjustsFontSizeToFit>
              {winner
                ? t('tournament.bracket.championHeadline', { team: winner.name })
                : t('tournament.bracket.title')}
            </Text>
            <ChatLine>
              {winner
                ? t('tournament.bracket.championBubble')
                : t('tournament.bracket.progress', { number, total: all.length })}
            </ChatLine>
          </PopIn>
        </View>

        {winner ? null : (
          <Text variant="caption" tone="muted" style={styles.pad}>
            {tv ? `📺 ${t('tournament.tv.connected')}` : t('tournament.bracket.tvHint')}
          </Text>
        )}

        {rounds.map((round) => {
          const matches = tournament.matches
            .filter((m) => m.round === round)
            .sort((a, b) => a.index - b.index);
          return (
            <View key={round} style={styles.section}>
              <SectionLabel>{t(`tournament.bracket.stage.${roundStage(tournament, round)}`)}</SectionLabel>
              {matches.map((match, i) => (
                <PopIn key={match.id} from="rise" delay={120 + i * 60}>
                  <MatchCard tournament={tournament} match={match} isNext={match.id === next?.id} />
                </PopIn>
              ))}
            </View>
          );
        })}
      </ScrollView>

      <Footer>
        {winner ? (
          <Button label={t('tournament.bracket.home')} variant="primary" size="lg" icon="home" onPress={finish} />
        ) : (
          <>
            <Button
              label={pair ? t('tournament.bracket.play', { a: pair[0].name, b: pair[1].name }) : t('common.next')}
              variant="primary"
              size="lg"
              icon="play"
              disabled={!pair || busy || starting}
              onPress={() => void play()}
            />
            <View style={styles.footerRow}>
              <Button label={t('tournament.bracket.home')} icon="home" size="sm" onPress={goHome} style={styles.grow} />
              <Button label={t('tournament.bracket.end')} icon="close" size="sm" onPress={confirmEnd} style={styles.grow} />
            </View>
          </>
        )}
      </Footer>

      {winner ? <Confetti /> : null}
    </Screen>
  );
}

function MatchCard({ tournament, match, isNext }: { tournament: Tournament; match: Match; isNext: boolean }) {
  if (match.bye) {
    const through = findTeam(tournament, match.teamA ?? match.teamB);
    return through ? (
      <Text variant="caption" tone="muted" style={styles.bye}>
        {t('tournament.bracket.bye', { team: through.name })}
      </Text>
    ) : null;
  }

  const sides = [match.teamA, match.teamB].map((id) => findTeam(tournament, id));
  const label = sides.every(Boolean)
    ? t('tournament.bracket.matchA11y', {
        a: sides[0]!.name,
        scoreA: match.scores?.[sides[0]!.id] ?? '',
        b: sides[1]!.name,
        scoreB: match.scores?.[sides[1]!.id] ?? '',
      })
    : undefined;

  return (
    <View style={[styles.match, isNext && styles.nextMatch]} accessible accessibilityLabel={label}>
      {sides.map((team, i) => {
        const won = team !== null && match.winnerId === team.id;
        const lost = team !== null && match.winnerId !== null && !won;
        return (
          <View key={i} style={[styles.side, i === 0 && styles.divider]}>
            <View style={[styles.swatch, { backgroundColor: team?.color ?? color.surfaceRaised }]} />
            <Text
              variant="heading"
              numberOfLines={1}
              tone={team ? 'default' : 'muted'}
              style={[styles.name, lost && styles.lost]}
            >
              {team ? team.name : t('tournament.bracket.toBeDecided')}
              {won ? ' 👑' : ''}
            </Text>
            {team && match.scores ? (
              <Text style={[styles.score, won && { color: color.brand }, lost && styles.lost]}>
                {match.scores[team.id] ?? 0}
              </Text>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { paddingBottom: space.lg, gap: space.lg },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingTop: space.lg, paddingHorizontal: gutter },
  sticker: { transform: [{ rotate: '-8deg' }] },
  headerCopy: { flex: 1, gap: space.md },
  pad: { paddingHorizontal: gutter },
  section: { gap: space.sm },
  match: {
    marginHorizontal: gutter,
    borderRadius: radius.lg,
    backgroundColor: color.surface,
    borderWidth: 2,
    borderColor: 'transparent',
    overflow: 'hidden',
  },
  nextMatch: { borderColor: color.brand },
  side: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: space.md - 4, paddingVertical: 10 },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.surfaceRaised },
  swatch: { width: 14, height: 14, borderRadius: 7 },
  name: { flex: 1 },
  lost: { opacity: 0.45 },
  score: { fontFamily: font.display, fontSize: 26, lineHeight: 30, color: color.text },
  bye: { paddingHorizontal: gutter + space.xs },
  footerRow: { flexDirection: 'row', gap: 10 },
  grow: { flex: 1 },
});
