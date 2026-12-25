import * as Sharing from 'expo-sharing';
import { useRef, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { captureRef } from 'react-native-view-shot';
import type { WinnerCard } from '@/game/winner';
import { getLocale, t } from '@/i18n';
import { Button } from './Button';
import { Confetti } from './Confetti';
import { cardTextOn } from './contrast';
import { fitCardText } from './fitText';
import { useLayout } from './layout';
import { Float, PopIn } from './motion';
import { color, font, gutter, palette, radius, space } from './tokens';

/**
 * The end of a game, as one big picture worth a screenshot.
 *
 * It covers the final standings the moment the game ends: the winning team's
 * colour edge to edge, a trophy, the name as big as it fits, the score
 * against the runner-up and the night's MVP, with the date and the app's name
 * along the bottom so a screenshot says where it came from. Share sends just
 * the picture (not the buttons) to the share sheet, made on the phone; See
 * scores lifts it to the full table underneath.
 */
export function WinnerScreen({
  card,
  nameOf,
  onClose,
}: {
  card: WinnerCard;
  /** Team names as the table shows them (translated defaults, nicknames). */
  nameOf: (name: string) => string;
  onClose: () => void;
}) {
  const poster = useRef<View>(null);
  const insets = useSafeAreaInsets();
  const { width, height, short } = useLayout();
  const [sharing, setSharing] = useState(false);

  const background = card.kind === 'tie' ? palette.purple : card.team.teamColor;
  const ink = cardTextOn(background);
  const faint = ink === color.bone ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.08)';

  const overline =
    card.kind === 'win' ? t('round.winner.overline') : card.kind === 'tie' ? t('round.winner.tieOverline') : t('round.winner.soloOverline');
  const headline =
    card.kind === 'tie'
      ? card.teams.map((team) => nameOf(team.teamName)).join(t('round.standings.teamListJoiner'))
      : card.kind === 'solo'
        ? t('round.winner.soloPoints', { count: card.team.score })
        : nameOf(card.team.teamName);
  const scoreLine =
    card.kind === 'win'
      ? card.runnerUp
        ? t('round.winner.scoreLine', { score: card.team.score, other: card.runnerUp.score })
        : t('round.winner.points', { count: card.team.score })
      : card.kind === 'tie'
        ? t('round.winner.points', { count: card.teams[0]?.score ?? 0 })
        : t('round.winner.soloGot', { count: card.team.correct });

  const trophy = short ? 72 : Math.min(130, height * 0.15);
  // Sideways the trophy sits beside the words, so they get what is left.
  const room = width - insets.left - insets.right - gutter * 3 - (short ? trophy + space.xl : 0);
  const fit = fitCardText(headline, room, short ? height * 0.28 : height * 0.24, {
    maxSize: short ? 56 : 76,
    minSize: 26,
    maxLines: 3,
    lineHeight: 1.04,
  });

  const share = async () => {
    if (sharing) return;
    setSharing(true);
    try {
      const uri = await captureRef(poster, { format: 'png', quality: 1, result: 'tmpfile' });
      if (!(await Sharing.isAvailableAsync())) {
        Alert.alert(t('wrapped.unavailableTitle'), t('wrapped.screenshotHint'));
        return;
      }
      await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: t('round.winner.share') });
    } catch {
      Alert.alert(t('wrapped.failedTitle'), t('wrapped.screenshotHint'));
    } finally {
      setSharing(false);
    }
  };

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: background }]} accessibilityViewIsModal>
      <View ref={poster} collapsable={false} style={[styles.poster, { backgroundColor: background, paddingTop: insets.top + space.md }]}>
        <View style={[styles.blob, styles.blobOne, { backgroundColor: faint }]} pointerEvents="none" />
        <View style={[styles.blob, styles.blobTwo, { backgroundColor: faint }]} pointerEvents="none" />

        <View style={[styles.middle, short && styles.middleSideways]}>
          <Float>
            <PopIn>
              <Text style={{ fontSize: trophy, lineHeight: trophy * 1.2 }} allowFontScaling={false} accessible={false}>
                {card.kind === 'tie' ? '🤝' : '🏆'}
              </Text>
            </PopIn>
          </Float>
          <View style={[styles.copy, short && styles.copySideways]}>
            <PopIn delay={120} style={[styles.overlinePill, { backgroundColor: ink }]}>
              <Text style={[styles.overline, { color: background }]} allowFontScaling={false}>
                {overline}
              </Text>
            </PopIn>
            <PopIn delay={200}>
              <Text
                style={[styles.headline, { color: ink, fontSize: fit.fontSize, lineHeight: fit.lineHeight, letterSpacing: fit.fontSize * -0.03 }]}
                allowFontScaling={false}
                numberOfLines={fit.lines.length}
                adjustsFontSizeToFit
                accessibilityRole="header"
                accessibilityLabel={`${overline}. ${headline}`}
              >
                {fit.lines.join('\n')}
              </Text>
            </PopIn>
            <PopIn delay={300}>
              <Text style={[styles.score, { color: ink }]} allowFontScaling={false}>
                {scoreLine}
              </Text>
            </PopIn>
            {card.mvp ? (
              <PopIn delay={380} style={[styles.mvp, { backgroundColor: palette.yellow }]}>
                <Text style={styles.mvpText} allowFontScaling={false} numberOfLines={1}>
                  {t('round.winner.mvp', { name: card.mvp.playerName, count: card.mvp.score })}
                </Text>
              </PopIn>
            ) : null}
          </View>
        </View>

        <View style={styles.signature}>
          <Text style={[styles.signatureText, { color: ink }]} allowFontScaling={false}>
            {t('round.winner.signature', { date: new Date().toLocaleDateString(getLocale(), { day: 'numeric', month: 'short', year: 'numeric' }) })}
          </Text>
        </View>
      </View>

      <View style={[styles.actions, short && styles.actionsSideways, { paddingBottom: insets.bottom + space.sm }]}>
        <Button
          label={sharing ? t('round.winner.sharing') : t('round.winner.share')}
          variant="white"
          size="lg"
          icon="share"
          disabled={sharing}
          onPress={() => void share()}
          style={styles.grow}
        />
        <Button label={t('round.winner.seeScores')} size="lg" onPress={onClose} style={styles.grow} />
      </View>

      <Confetti count={90} />
    </View>
  );
}

const styles = StyleSheet.create({
  poster: { flex: 1, overflow: 'hidden', paddingHorizontal: gutter },
  blob: { position: 'absolute', borderRadius: 999 },
  blobOne: { width: 420, height: 420, top: -160, right: -160 },
  blobTwo: { width: 340, height: 340, bottom: -120, left: -140 },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md },
  middleSideways: { flexDirection: 'row', gap: space.xl },
  copy: { alignItems: 'center', gap: space.sm },
  copySideways: { flexShrink: 1 },
  overlinePill: { borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 5 },
  overline: { fontFamily: font.heavy, fontSize: 15, lineHeight: 20, letterSpacing: 1.5 },
  headline: { fontFamily: font.display, textAlign: 'center' },
  score: { fontFamily: font.display, fontSize: 34, lineHeight: 40, textAlign: 'center' },
  mvp: { borderRadius: radius.pill, paddingHorizontal: 16, paddingVertical: 8, transform: [{ rotate: '-3deg' }], marginTop: space.xs },
  mvpText: { fontFamily: font.heavy, fontSize: 16, lineHeight: 20, color: color.ink },
  signature: { alignItems: 'center', paddingVertical: space.md },
  signatureText: { fontFamily: font.heavy, fontSize: 14, lineHeight: 18, opacity: 0.8 },
  actions: { gap: space.sm, paddingHorizontal: gutter, paddingTop: space.sm },
  actionsSideways: { flexDirection: 'row' },
  grow: { flexGrow: 1 },
});
