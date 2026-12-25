import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';
import { bundledDeckDocuments } from '@/decks/bundled';
import { dayKey } from '@/decks/deckOfTheDay';
import { dailyClock, dailyGrid, dailyStreak, type DailyResult } from '@/game/daily';
import { useDailyStore } from '@/hooks/useDaily';
import { useDatabase } from '@/hooks/useDatabase';
import { useHaptics } from '@/hooks/useHaptics';
import { useSessionStore } from '@/hooks/useSessionStore';
import { t } from '@/i18n';
import { SITE_URL } from '@/links';
import { getDeckSummary } from '@/storage/deckRepo';
import { Button } from '@/ui/Button';
import { Confetti } from '@/ui/Confetti';
import { Mascot, type MascotMood } from '@/ui/Mascot';
import { PopIn } from '@/ui/motion';
import { Footer, Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { color, font, space } from '@/ui/tokens';

type DeckLabel = { name: string; emoji: string };

/**
 * Today's daily challenge score, and the button that sends it.
 *
 * The share is plain text, like a word-puzzle grid: it pastes into any chat,
 * gives nothing away about the cards, and lines up the same for everyone.
 */
export default function DailyResultScreen() {
  const router = useRouter();
  const database = useDatabase();
  const haptics = useHaptics();
  const { replay } = useLocalSearchParams<{ replay?: string }>();
  const resetSession = useSessionStore((s) => s.reset);
  const history = useDailyStore((s) => s.history);
  const [now] = useState(() => new Date());
  const today = dayKey(now);
  const result = history.find((r) => r.day === today) ?? history.at(-1) ?? null;
  const streak = useMemo(() => dailyStreak(history, now), [history, now]);
  const deck = useDeckLabel(result?.deckId ?? null, database);

  useEffect(() => {
    if (result && result.correct >= 8) haptics.correct();
    // Once, as the score lands.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const home = () => {
    resetSession();
    if (router.canDismiss()) router.dismissAll();
    router.replace('/');
  };

  if (!result) {
    return (
      <Screen>
        <View style={styles.body}>
          <Mascot size={120} mood="thinking" />
        </View>
        <Footer>
          <Button label={t('daily.result.home')} variant="primary" size="lg" icon="home" onPress={home} />
        </Footer>
      </Screen>
    );
  }

  const time = dailyClock(result.ms);
  const passed = [...result.grid].filter((letter) => letter === 'p').length;
  const { headline, mood } = verdict(result);

  const share = async () => {
    haptics.select();
    await Share.share({ message: shareText(result, deck) }).catch(() => undefined);
  };

  return (
    <Screen>
      <View style={styles.body}>
        <PopIn style={styles.sticker}>
          <Mascot size={110} mood={mood} poke />
        </PopIn>
        <Text variant="overline" tone="muted" align="center">
          {t('daily.result.overline', { number: result.number })}
          {deck ? ` · ${deck.emoji} ${deck.name}` : ''}
        </Text>
        <Text variant="display" align="center">
          {headline}
        </Text>
        <PopIn from="rise" delay={120} style={styles.scoreRow}>
          <Text style={styles.score} allowFontScaling={false}>
            {t('daily.result.score', { correct: result.correct })}
          </Text>
          <Text variant="heading" tone="muted">
            {t('daily.result.time', { time })}
          </Text>
        </PopIn>
        <Text
          style={styles.grid}
          allowFontScaling={false}
          accessibilityLabel={t('daily.result.gridA11y', { correct: result.correct, passed })}
        >
          {dailyGrid(result)}
        </Text>
        {streak > 1 ? (
          <Text variant="heading" align="center" style={{ color: color.brand }}>
            {t('daily.result.streak', { count: streak })}
          </Text>
        ) : null}
        <Text variant="body" tone="muted" align="center">
          {replay ? t('daily.result.replayNote') : t('daily.result.body')}
        </Text>
        <Text variant="caption" tone="faint" align="center">
          {t('daily.result.tomorrow')}
        </Text>
      </View>
      <Footer>
        <Button label={t('daily.result.share')} variant="primary" size="lg" icon="share" onPress={() => void share()} />
        <Button label={t('daily.result.home')} icon="home" onPress={home} />
      </Footer>
      {result.correct >= 8 ? <Confetti count={result.correct === result.total ? 80 : 40} /> : null}
    </Screen>
  );
}

/** The deck's name in the phone's language where the phone has it. */
function useDeckLabel(deckId: string | null, database: ReturnType<typeof useDatabase>): DeckLabel | null {
  const bundled = useMemo(() => {
    const doc = (bundledDeckDocuments as { id: string; name: string; emoji?: string }[]).find((d) => d.id === deckId);
    return doc ? { name: doc.name, emoji: doc.emoji ?? '🃏' } : null;
  }, [deckId]);
  const [label, setLabel] = useState<DeckLabel | null>(bundled);

  useEffect(() => {
    if (!deckId || database.status !== 'ready') return;
    let cancelled = false;
    void getDeckSummary(database.db, deckId).then((summary) => {
      if (!cancelled && summary) setLabel({ name: summary.name, emoji: summary.emoji ?? bundled?.emoji ?? '🃏' });
    });
    return () => {
      cancelled = true;
    };
  }, [bundled, database, deckId]);

  return label;
}

function shareText(result: DailyResult, deck: DeckLabel | null): string {
  const title = t('daily.result.shareTitle', { number: result.number });
  return [
    deck ? `${title} ${deck.emoji}` : title,
    t('daily.result.shareScore', { correct: result.correct, total: result.total, time: dailyClock(result.ms) }),
    dailyGrid(result),
    SITE_URL,
  ].join('\n');
}

function verdict(result: DailyResult): { headline: string; mood: MascotMood } {
  if (result.correct >= result.total) return { headline: t('daily.result.headline.perfect'), mood: 'wow' };
  if (result.correct >= 7) return { headline: t('daily.result.headline.great'), mood: 'excited' };
  if (result.correct >= 4) return { headline: t('daily.result.headline.good'), mood: 'happy' };
  return { headline: t('daily.result.headline.tough'), mood: 'wink' };
}

const styles = StyleSheet.create({
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.sm, paddingHorizontal: space.lg },
  sticker: { transform: [{ rotate: '-6deg' }], marginBottom: space.sm },
  scoreRow: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  score: { fontFamily: font.heavy, fontSize: 64, lineHeight: 72, color: color.text },
  grid: { fontSize: 26, letterSpacing: 2, marginVertical: space.xs },
});
