import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Animated, ScrollView, StyleSheet, View } from 'react-native';
import { countOutcomes, roundScore } from '@/game/scoring';
import { stolenCounts } from '@/game/allPlay';
import { holder } from '@/game/hotPotato';
import { speedRunBonus, speedRunCardsLeft, speedRunClearedAtMs } from '@/game/speedRun';
import { streakBonusPoints } from '@/game/streak';
import { whoseTurn } from '@/game/session';
import { twistById } from '@/game/twists';
import { POWER_UP_EMOJI } from '@/game/powerUps';
import type { Outcome, PowerUp, RoundResult, Team } from '@/game/types';
import { useDatabase } from '@/hooks/useDatabase';
import { useHaptics } from '@/hooks/useHaptics';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useRoundScreenMode } from '@/hooks/useRoundScreenMode';
import { findPoolCard, useSessionStore } from '@/hooks/useSessionStore';
import { t } from '@/i18n';
import { teamName, twistTitle } from '@/i18n/gameText';
import { Button } from '@/ui/Button';
import { Confetti } from '@/ui/Confetti';
import { Mascot, type MascotMood } from '@/ui/Mascot';
import { PopIn } from '@/ui/motion';
import { useLayout } from '@/ui/layout';
import { Footer, Screen } from '@/ui/Screen';
import { StatTile } from '@/ui/StatTile';
import { Tap } from '@/ui/Tap';
import { Text } from '@/ui/Text';
import { color, font, space } from '@/ui/tokens';

/** The whole reveal lands within about this long, however many cards. */
const REVEAL_MS = 2400;
const FIRST_DROP_MS = 300;

/**
 * Every card from the round, tappable to fix a mis-tap.
 *
 * The cards drop one at a time, in the order they came up, onto two piles:
 * Got it and Passed. It's a little reveal for the room before the phone
 * moves on. Tap a card to move it to the other pile.
 * Overrides matter because the holder is guessing blind and the group is
 * shouting; arguing about a mis-tap is worse than fixing it. Score is derived
 * from these results, so flipping one is the whole edit — and nothing is
 * written until Continue, so the edits land in one go.
 */
export default function RoundRecapScreen() {
  const router = useRouter();
  const database = useDatabase();

  const session = useSessionStore((s) => s.session);
  const results = useSessionStore((s) => s.roundState.results);
  const reshuffled = useSessionStore((s) => s.roundState.reshuffled && !s.roundState.retireCorrect);
  const cleared = useSessionStore((s) => s.roundState.cleared);
  const timedOut = useSessionStore((s) => s.roundState.timedOut);
  const usedPowerUps = useSessionStore((s) => s.roundState.usedPowerUps);
  const overrideResult = useSessionStore((s) => s.overrideResult);
  const commitRound = useSessionStore((s) => s.commitRound);

  const [saving, setSaving] = useState(false);
  const haptics = useHaptics();
  const reduced = useReducedMotion();

  // On first show each card waits its turn. Once the reveal is over, a card
  // that remounts (because it moved pile) drops straight away.
  const [initialCount] = useState(results.length);
  const [revealed, setRevealed] = useState(false);
  const stagger = initialCount > 0 ? Math.min(220, REVEAL_MS / initialCount) : 0;
  const dropDelay = (index: number) => (reduced || revealed ? 0 : FIRST_DROP_MS + index * stagger);

  // A light tick as each card lands, so the reveal can be felt as well as seen.
  useEffect(() => {
    const end = FIRST_DROP_MS + initialCount * stagger;
    const timers = [setTimeout(() => setRevealed(true), end)];
    if (!reduced) {
      for (let index = 0; index < initialCount; index += 1) {
        timers.push(setTimeout(() => haptics.select(), FIRST_DROP_MS + index * stagger + 160));
      }
    }
    return () => timers.forEach(clearTimeout);
    // Once, for the first reveal only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced]);

  useRoundScreenMode();
  // Sideways: summary left, cards right. Upright: summary on top, cards
  // below, and the button pinned at the bottom where a thumb is.
  const { landscape } = useLayout();
  const upright = !landscape;

  // Cards another team stole count for them, not here.
  const { correct, passed } = useMemo(() => countOutcomes(results.filter((result) => !result.stolenBy)), [results]);
  const penalty = session?.settings.passPenalty ?? 0;
  const openRound = session?.rounds.find((round) => round.endedAt === null);
  const twist = twistById(openRound?.twist);
  const streakRule = session?.settings.streakBonus ?? false;
  const mode = session?.settings.mode;
  const speedRunMs = openRound?.speedRunMs;
  // Hot potato scores the round, not the cards: see the line below the tiles.
  const score = roundScore({ results, twist: twist?.id, speedRunMs, hotPotato: mode === 'hotPotato' ? true : undefined }, penalty, streakRule);
  const extraLines = gameLines({
    results,
    speedRunMs,
    hotPotato: mode === 'hotPotato' && timedOut,
    teams: session?.teams ?? [],
    startTeamId: openRound?.teamId,
    usedPowerUps,
  });
  const bonus = streakRule ? streakBonusPoints(results) : 0;
  const buzzerBeater = results.some((result) => result.buzzerBeater && result.outcome === 'correct');

  // The round is still open, so whoseTurn names whoever just played it.
  const turn = session ? whoseTurn(session) : null;
  const showTeam = (session?.teams.length ?? 0) > 1;
  const who = [showTeam && turn && session ? teamName(turn.team, session.teams) : null, turn?.playerName].filter(Boolean).join(' · ');

  const { headline, mood } = verdict(correct);

  const done = async () => {
    if (database.status !== 'ready' || saving) return;
    setSaving(true);

    try {
      await commitRound(database.db, new Date().toISOString());
      router.replace('/round/standings');
    } finally {
      setSaving(false);
    }
  };

  const continueButton = (
    <Button label={saving ? t('round.recap.saving') : t('round.recap.continue')} variant="primary" size="lg" disabled={saving} onPress={() => void done()} />
  );

  return (
    <Screen edges={['top', 'bottom', 'left', 'right']}>
      <View style={[styles.panes, upright && styles.panesUpright]}>
        <View style={[styles.summary, upright && styles.summaryUpright]}>
          <View style={styles.hero}>
            <PopIn style={styles.sticker}>
              <Mascot size={84} mood={mood} poke />
            </PopIn>
            <View style={styles.heroCopy}>
              {who ? (
                <Text variant="overline" style={{ color: showTeam && turn ? turn.team.color : color.textMuted }}>
                  {who.toUpperCase()}
                </Text>
              ) : null}
              <Text variant="display">{headline}</Text>
            </View>
          </View>

          <PopIn from="rise" delay={100} style={styles.stats}>
            <StatTile label={t('round.shared.gotIt')} value={correct} tint={color.correct} />
            <StatTile label={t('round.recap.passesLabel', { count: passed })} value={passed} tint={color.pass} />
            <StatTile label={t('round.shared.points')} value={score} tint={color.brand} />
          </PopIn>

          {twist ? (
            <Text variant="caption" tone="muted">
              {t(twist.effect === 'double' ? 'round.recap.twistDouble' : 'round.recap.twistPlain', {
                emoji: twist.emoji,
                title: twistTitle(twist.id),
              })}
            </Text>
          ) : null}

          {buzzerBeater ? (
            <Text variant="caption" tone="muted">
              {t('round.recap.buzzerBeater')}
            </Text>
          ) : null}

          {bonus > 0 ? (
            <Text variant="caption" tone="muted">
              {t('round.recap.streakBonus', { count: bonus })}
            </Text>
          ) : null}

          {extraLines.map((line) => (
            <Text key={line} variant="caption" tone="muted">
              {line}
            </Text>
          ))}

          {cleared && mode !== 'speedRun' ? (
            <Text variant="caption" tone="muted">
              {openRound?.phase === 3 ? t('round.recap.clearedGameOver') : t('round.recap.clearedPhase')}
            </Text>
          ) : null}

          {reshuffled ? (
            <Text variant="caption" tone="muted">
              {t('round.shared.reshuffled')}
            </Text>
          ) : null}

          {upright ? null : (
            <>
              <View style={styles.spacer} />
              {continueButton}
            </>
          )}
        </View>

        <View style={[styles.listPane, upright && styles.listPaneUpright]}>
          <Text variant="overline" tone="faint" style={styles.listLabel}>
            {results.length > 0 ? t('round.recap.listLabelFix') : t('round.recap.listLabelEmpty')}
          </Text>
          {results.length === 0 ? (
            <View style={styles.empty}>
              <Text variant="heading" align="center">
                {t('round.recap.emptyTitle')}
              </Text>
              <Text variant="caption" tone="muted" align="center">
                {t('round.recap.emptyBody')}
              </Text>
            </View>
          ) : (
            <ScrollView contentContainerStyle={styles.piles}>
              {(['correct', 'pass'] as const).map((pile) => {
                const cards = results.flatMap((result, index) => (result.outcome === pile ? [{ result, index }] : []));
                const tint = pile === 'correct' ? color.correct : color.pass;
                return (
                  <View key={pile} style={styles.pile}>
                    <Text variant="overline" style={{ color: tint }}>
                      {pile === 'correct' ? t('round.recap.pileGot') : t('round.recap.pilePassed')} · {cards.length}
                    </Text>
                    {cards.map(({ result, index }) => (
                      // Keyed by place, not card: a card passed and then got in the same
                      // round is two answers, and both need their own spot.
                      <DropIn key={`${index}/${result.cardId}`} delay={dropDelay(index)} tilt={TILTS[index % TILTS.length]!} still={reduced}>
                        <RecapCard result={result} onFlip={(next) => overrideResult(index, next)} />
                      </DropIn>
                    ))}
                  </View>
                );
              })}
            </ScrollView>
          )}
        </View>
      </View>
      {upright ? <Footer>{continueButton}</Footer> : null}
      {/* A great round gets a little party of its own. */}
      {correct >= 5 ? <Confetti count={40} /> : null}
    </Screen>
  );
}

/** A slight, uneven lean, so the cards look tossed onto a pile. */
const TILTS = [-2.5, 1.5, -1, 2.5, -0.5, 1.5, -2];

/**
 * Drops its child onto the pile: it falls in from above, spins a little and
 * settles at its lean. With reduced motion it is simply there.
 */
function DropIn({ children, delay, tilt, still }: { children: ReactNode; delay: number; tilt: number; still: boolean }) {
  const [progress] = useState(() => new Animated.Value(still ? 1 : 0));

  useEffect(() => {
    if (still) {
      progress.setValue(1);
      return;
    }
    const drop = Animated.spring(progress, { toValue: 1, delay, friction: 7, tension: 90, useNativeDriver: true });
    drop.start();
    return () => drop.stop();
    // Only on mount: a card that moves pile mounts again and drops again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Animated.View
      style={{
        opacity: progress.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 1, 1] }),
        transform: [
          { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [-70, 0] }) },
          { rotate: progress.interpolate({ inputRange: [0, 1], outputRange: [`${tilt * 4}deg`, `${tilt}deg`] }) },
          { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [1.12, 1] }) },
        ],
      }}
    >
      {children}
    </Animated.View>
  );
}

/** One card on a pile. Tap it to move it to the other one. */
function RecapCard({ result, onFlip }: { result: RoundResult; onFlip: (next: Outcome) => void }) {
  const pool = useSessionStore((s) => s.pool);
  const card = findPoolCard(pool, result.cardId);
  const got = result.outcome === 'correct';
  const next: Outcome = got ? 'pass' : 'correct';
  const tint = got ? color.correct : result.busted ? color.danger : color.pass;
  const cardText = card?.text ?? t('round.recap.cardFallback');

  return (
    <Tap
      onPress={() => onFlip(next)}
      squish={0.96}
      accessibilityLabel={
        got
          ? t('round.recap.rowA11yGot', { card: cardText })
          : result.busted
            ? t('round.recap.rowA11yBusted', { card: cardText, word: result.busted })
            : t('round.recap.rowA11yPassed', { card: cardText })
      }
      contentStyle={[styles.card, { borderColor: tint }]}
    >
      <Text variant="heading" numberOfLines={2}>
        {cardText}
      </Text>
      <Text style={[styles.status, { color: tint }]} numberOfLines={2}>
        {result.busted ? t('round.recap.statusBusted', { word: result.busted }) : clock(result.atMs)}
        {/* The clue-giver hint. Shown here, never on the card. */}
        {card?.note ? <Text style={styles.time}> · {card.note}</Text> : null}
      </Text>
    </Tap>
  );
}

/** Milliseconds into the round as m:ss. */
function clock(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function verdict(correct: number): { headline: string; mood: MascotMood } {
  if (correct >= 8) return { headline: t('round.recap.verdict.unreal'), mood: 'excited' };
  if (correct >= 5) return { headline: t('round.recap.verdict.great'), mood: 'excited' };
  if (correct >= 2) return { headline: t('round.recap.verdict.nice'), mood: 'happy' };
  if (correct === 1) return { headline: t('round.recap.verdict.onTheBoard'), mood: 'wink' };
  return { headline: t('round.recap.verdict.rough'), mood: 'sad' };
}

const styles = StyleSheet.create({
  panes: { flex: 1, flexDirection: 'row' },
  summary: { width: '42%', paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.sm, gap: space.md },
  hero: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  sticker: { transform: [{ rotate: '-6deg' }] },
  heroCopy: { flex: 1, gap: 2 },
  stats: { flexDirection: 'row', gap: space.sm },
  spacer: { flex: 1 },
  listPane: { flex: 1, backgroundColor: color.surface, borderTopLeftRadius: 24, borderBottomLeftRadius: 24 },
  panesUpright: { flexDirection: 'column' },
  summaryUpright: { width: '100%' },
  listPaneUpright: { marginHorizontal: space.sm, borderRadius: 24 },
  listLabel: { paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.sm },
  piles: { flexDirection: 'row', gap: space.sm, paddingHorizontal: space.md, paddingBottom: space.lg },
  pile: { flex: 1, gap: space.sm, paddingTop: 2 },
  card: {
    gap: 2,
    paddingHorizontal: space.sm + 2,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 2,
    borderLeftWidth: 6,
    backgroundColor: color.surfaceRaised,
  },
  status: { fontFamily: font.heavy, fontSize: 13, lineHeight: 18 },
  time: { fontFamily: font.medium, color: color.textMuted },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.xs, padding: space.lg },
});

/**
 * The recap's lines for speed run, hot potato, steals and power-ups: how
 * fast the run was, who got caught holding the potato, and what was spent.
 */
function gameLines(input: {
  results: readonly RoundResult[];
  speedRunMs: number | undefined;
  hotPotato: boolean;
  teams: readonly Team[];
  startTeamId: string | undefined;
  usedPowerUps: readonly PowerUp[];
}): string[] {
  const lines: string[] = [];
  if (input.speedRunMs) {
    const at = speedRunClearedAtMs(input.results);
    lines.push(
      at === null
        ? t('games.recap.speedRunShort', { count: speedRunCardsLeft(input.results) })
        : t('games.recap.speedRunCleared', {
            seconds: Math.max(1, Math.ceil(at / 1000)),
            bonus: speedRunBonus({ results: [...input.results], speedRunMs: input.speedRunMs }),
          }),
    );
  }
  if (input.hotPotato) {
    const caught = input.teams.length > 1 && input.startTeamId ? holder(input.teams, input.startTeamId, input.results) : undefined;
    lines.push(caught ? t('games.recap.boomTeam', { team: teamName(caught, input.teams) }) : t('games.recap.boomSolo'));
  }
  const stolen = [...stolenCounts(input.results).values()].reduce((sum, count) => sum + count, 0);
  if (stolen > 0) lines.push(t('games.recap.stolen', { count: stolen }));
  if (input.usedPowerUps.length > 0) {
    lines.push(t('games.recap.powerUps', { list: input.usedPowerUps.map((powerUp) => POWER_UP_EMOJI[powerUp]).join(' ') }));
  }
  return lines;
}
