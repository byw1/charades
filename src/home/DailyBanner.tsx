import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { dailyClock, dailyNumber, dailyStreak } from '@/game/daily';
import { todaysBundledDeck, useDailyStore, useTodaysDaily } from '@/hooks/useDaily';
import { t } from '@/i18n';
import { Tap } from '@/ui/Tap';
import { Text } from '@/ui/Text';
import { color, font, radius, space } from '@/ui/tokens';

/**
 * The daily challenge's pill on Play: an invitation until today's ten cards
 * are played, then today's score, a tap away from sharing it.
 *
 * `deckName` is today's deck in the phone's language when the caller has it;
 * the built-in English name otherwise.
 */
export function DailyBanner({ deckName, onPlay, onResult }: { deckName?: string; onPlay: () => void; onResult: () => void }) {
  const [now] = useState(() => new Date());
  const today = useTodaysDaily(now);
  const history = useDailyStore((s) => s.history);
  const streak = useMemo(() => dailyStreak(history, now), [history, now]);
  const deck = useMemo(() => todaysBundledDeck(now), [now]);
  if (!deck) return null;

  const name = deckName ?? deck.name;
  const number = dailyNumber(now);
  const streakLabel = streak > 1 ? ` · ${t('daily.banner.streak', { count: streak })}` : '';

  if (today) {
    const time = dailyClock(today.ms);
    return (
      <Tap
        onPress={onResult}
        squish={0.97}
        accessibilityLabel={t('daily.banner.doneA11y', { correct: today.correct, time })}
        contentStyle={styles.banner}
      >
        <Text style={styles.emoji} allowFontScaling={false}>
          ✅
        </Text>
        <View style={styles.copy}>
          <Text style={styles.title} numberOfLines={1}>
            {t('daily.banner.doneTitle', { correct: today.correct, time })}
            {streakLabel}
          </Text>
          <Text variant="caption" style={styles.sub} numberOfLines={1}>
            {t('daily.banner.doneBody')}
          </Text>
        </View>
      </Tap>
    );
  }

  return (
    <Tap onPress={onPlay} squish={0.97} accessibilityLabel={t('daily.banner.a11y', { number, deck: name })} contentStyle={styles.banner}>
      <Text style={styles.emoji} allowFontScaling={false}>
        {deck.emoji ?? '📅'}
      </Text>
      <View style={styles.copy}>
        <Text style={styles.title} numberOfLines={1}>
          {t('daily.banner.overline', { number })}
          {streakLabel}
        </Text>
        <Text variant="caption" style={styles.sub} numberOfLines={1}>
          {t('daily.banner.title', { deck: name })}
        </Text>
      </View>
      <View style={styles.button}>
        <Text style={styles.buttonText}>{t('daily.banner.play')}</Text>
      </View>
    </Tap>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm + 2,
    backgroundColor: color.scrim,
    borderRadius: radius.pill,
    paddingLeft: space.md,
    paddingRight: 6,
    paddingVertical: 6,
    minHeight: 50,
  },
  emoji: { fontSize: 22 },
  copy: { flex: 1 },
  title: { fontFamily: font.heavy, fontSize: 14, lineHeight: 18, color: color.bone },
  sub: { color: 'rgba(255,255,255,0.8)' },
  button: { backgroundColor: color.bone, borderRadius: radius.pill, paddingHorizontal: 16, paddingVertical: 9 },
  buttonText: { fontFamily: font.heavy, fontSize: 14, lineHeight: 18, color: color.ink },
});
