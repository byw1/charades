import * as Sharing from 'expo-sharing';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, StyleSheet, Text as RNText, useWindowDimensions, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { encodeStoryVideo, storyVideoAvailable, type StoryFrame } from '../modules/story-video';
import { buildMissesDeck } from '@/decks/misses';
import type { Card } from '@/decks/types';
import { wrapNight, type Wrapped } from '@/game/wrapped';
import { useDatabase } from '@/hooks/useDatabase';
import { useHaptics } from '@/hooks/useHaptics';
import { t } from '@/i18n';
import { getDeck, upsertDeck } from '@/storage/deckRepo';
import { listSessions } from '@/storage/sessionRepo';
import { Button } from '@/ui/Button';
import { EmptyState } from '@/ui/EmptyState';
import { Mascot } from '@/ui/Mascot';
import { PopIn } from '@/ui/motion';
import { Footer, Screen } from '@/ui/Screen';
import { rowEntrance, storyBeats, type StoryPose } from '@/ui/storyBeats';
import { TopBar } from '@/ui/TopBar';
import { color, font, gutter, palette, space } from '@/ui/tokens';

type Loaded = { wrapped: Wrapped; cardText: Map<string, string>; deckNames: string[]; missed: Card[] };

type StoryRow = { emoji: string; label: string; value: string; tint: string };

/** The story's background, behind the blobs. Also fills the video's edges. */
const STORY_BG = 0x14141a;

/** Waits until React has drawn the latest state, so a capture sees it. */
const nextPaint = () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));

/**
 * Tonight, wrapped.
 *
 * One story-shaped image of the night — the MVP, the best round, the fastest
 * guess and the card nobody could get — made on the phone and handed to the
 * share sheet. Nothing is uploaded: the image is drawn here, saved to a
 * temporary file, and goes wherever the person sends it.
 *
 * On iPhone it can also be a short video for Stories: the same story, posed
 * beat by beat as its rows land, captured, and stitched into an MP4 on the
 * phone. And the cards nobody got can become a deck of their own, for the
 * rematch.
 */
export default function WrappedScreen() {
  const router = useRouter();
  const database = useDatabase();
  const { width, height } = useWindowDimensions();
  const story = useRef<View>(null);
  const haptics = useHaptics();

  const [loaded, setLoaded] = useState<Loaded | null | 'empty'>(null);
  const [busy, setBusy] = useState<'image' | 'video' | 'deck' | null>(null);
  // Set only while recording the video: the story holds this pose instead of
  // animating on its own.
  const [pose, setPose] = useState<StoryPose | undefined>(undefined);
  const sharing = busy !== null;

  useEffect(() => {
    if (database.status !== 'ready') return;
    let cancelled = false;
    const { db } = database;

    void (async () => {
      const wrapped = wrapNight(await listSessions(db), new Date());
      if (!wrapped) {
        if (!cancelled) setLoaded('empty');
        return;
      }
      const decks = (await Promise.all(wrapped.deckIds.map((id) => getDeck(db, id)))).flatMap((d) => (d ? [d] : []));
      const cardText = new Map<string, string>();
      const cards = new Map<string, Card>();
      for (const deck of decks) {
        for (const card of deck.cards) {
          cardText.set(`${deck.id}/${card.id}`, card.text);
          cards.set(`${deck.id}/${card.id}`, card);
        }
      }
      const missed = wrapped.missedCardIds.flatMap((id) => {
        const card = cards.get(id);
        return card ? [card] : [];
      });
      if (!cancelled) setLoaded({ wrapped, cardText, deckNames: decks.map((d) => d.name), missed });
    })();

    return () => {
      cancelled = true;
    };
  }, [database]);

  const rows = useMemo(() => (loaded && loaded !== 'empty' ? storyRows(loaded) : []), [loaded]);

  const share = async () => {
    if (!story.current || sharing) return;
    setBusy('image');
    try {
      const uri = await captureRef(story, { format: 'png', quality: 1, result: 'tmpfile' });
      if (!(await Sharing.isAvailableAsync())) {
        Alert.alert(t('wrapped.unavailableTitle'), t('wrapped.screenshotHint'));
        return;
      }
      await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: t('wrapped.shareDialogTitle') });
    } catch {
      Alert.alert(t('wrapped.failedTitle'), t('wrapped.screenshotHint'));
    } finally {
      setBusy(null);
    }
  };

  const shareVideo = async () => {
    if (!story.current || sharing) return;
    setBusy('video');
    try {
      const frames: StoryFrame[] = [];
      for (const beat of storyBeats(rows.length)) {
        setPose(beat.pose);
        await nextPaint();
        const uri = await captureRef(story, { format: 'jpg', quality: 0.92, result: 'tmpfile' });
        frames.push({ uri, durationMs: beat.durationMs, fadeMs: beat.fadeMs });
      }
      setPose(undefined);

      const video = await encodeStoryVideo(frames, { width: 1080, height: 1920, fps: 30, background: STORY_BG });
      if (!(await Sharing.isAvailableAsync())) {
        Alert.alert(t('wrapped.unavailableTitle'), t('wrapped.screenshotHint'));
        return;
      }
      await Sharing.shareAsync(video, { mimeType: 'video/mp4', UTI: 'public.mpeg-4', dialogTitle: t('wrapped.shareDialogTitle') });
    } catch {
      Alert.alert(t('wrapped.videoFailedTitle'), t('wrapped.videoFailedBody'));
    } finally {
      setPose(undefined);
      setBusy(null);
    }
  };

  const makeMissesDeck = async () => {
    if (database.status !== 'ready' || sharing || !loaded || loaded === 'empty' || loaded.missed.length === 0) return;
    setBusy('deck');
    try {
      const deck = buildMissesDeck({
        cards: loaded.missed,
        name: loaded.wrapped.isToday ? undefined : t('wrapped.misses.deckNameOn', { when: storyDay(loaded.wrapped, false) }),
        now: new Date().toISOString(),
      });
      await upsertDeck(database.db, deck, 'custom');
      haptics.correct();
      router.push(`/decks/${deck.id}`);
    } catch {
      Alert.alert(t('wrapped.misses.failedTitle'));
    } finally {
      setBusy(null);
    }
  };

  const ready = loaded !== null && loaded !== 'empty';
  // A 9:16 story that fits between the top bar and the buttons.
  const reserved = 230 + (storyVideoAvailable ? 64 : 0) + (ready && loaded.missed.length > 0 ? 52 : 0);
  const cardW = Math.min(width - gutter * 2, (height - reserved) * (9 / 16));
  const k = cardW / 360;

  return (
    <Screen>
      <TopBar leading="close" onLeading={router.back} leadingLabel={t('common.close')} title={t('wrapped.title')} />

      {loaded === null ? (
        <View style={styles.center}>
          <Mascot size={100} mood="thinking" />
        </View>
      ) : loaded === 'empty' ? (
        <EmptyState title={t('wrapped.emptyTitle')} body={t('wrapped.emptyBody')} />
      ) : (
        <View style={styles.center}>
          {/* Square corners while recording: a video has no rounded edges. */}
          <View ref={story} collapsable={false} style={[styles.story, pose && styles.storyRecording, { width: cardW, height: cardW * (16 / 9) }]}>
            <Story {...loaded} rows={rows} k={k} pose={pose} />
          </View>
        </View>
      )}

      <Footer>
        {storyVideoAvailable ? (
          <Button
            label={busy === 'video' ? t('wrapped.makingVideo') : t('wrapped.shareVideo')}
            variant="primary"
            size="lg"
            icon="play"
            disabled={sharing || !ready}
            onPress={() => void shareVideo()}
          />
        ) : null}
        <Button
          label={busy === 'image' ? t('wrapped.making') : storyVideoAvailable ? t('wrapped.shareImage') : t('common.share')}
          variant={storyVideoAvailable ? 'secondary' : 'primary'}
          size={storyVideoAvailable ? 'md' : 'lg'}
          icon="share"
          disabled={sharing || !ready}
          onPress={() => void share()}
        />
        {ready && loaded.missed.length > 0 ? (
          <Button
            label={t('wrapped.misses.button', { count: loaded.missed.length })}
            variant="ghost"
            icon="decks"
            disabled={sharing}
            onPress={() => void makeMissesDeck()}
          />
        ) : null}
      </Footer>
    </Screen>
  );
}

/** "TONIGHT", or the day of the night being wrapped. */
function storyDay(wrapped: Wrapped, caps = true): string {
  if (wrapped.isToday) return t('wrapped.story.tonight');
  const day = new Date(`${wrapped.day}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' });
  return caps ? day.toUpperCase() : day;
}

function storyRows({ wrapped, cardText }: Loaded): StoryRow[] {
  const text = (cardId: string) => cardText.get(cardId) ?? t('wrapped.story.aCard');
  const rows: StoryRow[] = [];

  if (wrapped.mvp) rows.push({
      emoji: '👑',
      label: t('wrapped.story.mvp'),
      value: t('wrapped.story.mvpValue', { name: wrapped.mvp.name, count: wrapped.mvp.cards }),
      tint: palette.yellow,
    });
  if (wrapped.bestRound) {
    rows.push({
      emoji: '🔥',
      label: t('wrapped.story.bestRound'),
      value: wrapped.bestRound.name
        ? t('wrapped.story.bestRoundValueNamed', {
            name: wrapped.bestRound.name,
            cards: wrapped.bestRound.cards,
            seconds: wrapped.bestRound.seconds,
          })
        : t('wrapped.story.bestRoundValue', { cards: wrapped.bestRound.cards, seconds: wrapped.bestRound.seconds }),
      tint: palette.pink,
    });
  }
  if (wrapped.fastest) {
    rows.push({
      emoji: '⚡',
      label: t('wrapped.story.fastest'),
      value: t('wrapped.story.fastestValue', { card: text(wrapped.fastest.cardId), seconds: wrapped.fastest.seconds.toFixed(1) }),
      tint: palette.blue,
    });
  }
  if (wrapped.mostPassed) {
    rows.push({
      emoji: '😵',
      label: t('wrapped.story.mostPassed'),
      value:
        wrapped.mostPassed.times > 1
          ? t('wrapped.story.mostPassedValueTimes', { card: text(wrapped.mostPassed.cardId), times: wrapped.mostPassed.times })
          : t('wrapped.story.mostPassedValue', { card: text(wrapped.mostPassed.cardId) }),
      tint: palette.purple,
    });
  }
  if (wrapped.busted > 0) {
    rows.push({
      emoji: '🚨',
      label: t('wrapped.story.busted'),
      value: t('wrapped.story.bustedValue', { count: wrapped.busted }),
      tint: palette.red,
    });
  }

  return rows;
}

function Story({ wrapped, deckNames, rows, k, pose }: Loaded & { rows: StoryRow[]; k: number; pose?: StoryPose }) {
  const when = storyDay(wrapped);
  const shown = pose ? Math.round(wrapped.cardsGuessed * pose.count) : wrapped.cardsGuessed;

  return (
    <View style={styles.storyInner}>
      <View style={[styles.blob, { width: 300 * k, height: 300 * k, top: -110 * k, right: -90 * k, backgroundColor: palette.yellow }]} />
      <View style={[styles.blob, { width: 220 * k, height: 220 * k, bottom: -70 * k, left: -80 * k, backgroundColor: palette.pink }]} />

      <View style={{ padding: 22 * k, gap: 14 * k, flex: 1 }}>
        <View style={styles.storyHeader}>
          <View style={{ gap: 2 * k, flex: 1 }}>
            <RNText style={[styles.overline, { fontSize: 13 * k, lineHeight: 16 * k }]} allowFontScaling={false}>
              {t('wrapped.story.overline', { when })}
            </RNText>
            <RNText style={[styles.big, { fontSize: 64 * k, lineHeight: 64 * k }]} allowFontScaling={false}>
              {shown}
            </RNText>
            <RNText style={[styles.bigLabel, { fontSize: 18 * k, lineHeight: 22 * k }]} allowFontScaling={false}>
              {t('wrapped.story.cardsGuessed', { count: wrapped.cardsGuessed })}
            </RNText>
          </View>
          <View style={{ transform: [{ rotate: '8deg' }] }}>
            <Mascot size={86 * k} mood="excited" glyph="★" animated={false} />
          </View>
        </View>

        <RNText style={[styles.sub, { fontSize: 14 * k, lineHeight: 19 * k }]} allowFontScaling={false}>
          {wrapped.streak > 1
            ? t('wrapped.story.summaryWithStreak', {
                games: t('wrapped.story.games', { count: wrapped.games }),
                rounds: t('wrapped.story.rounds', { count: wrapped.rounds }),
                streak: t('wrapped.story.streak', { count: wrapped.streak }),
              })
            : t('wrapped.story.summary', {
                games: t('wrapped.story.games', { count: wrapped.games }),
                rounds: t('wrapped.story.rounds', { count: wrapped.rounds }),
              })}
        </RNText>

        <View style={{ gap: 9 * k }}>
          {rows.map((row, index) => {
            const body = (
              <View style={[styles.row, { borderRadius: 18 * k, padding: 12 * k, gap: 12 * k }]}>
                <View style={[styles.rowIcon, { width: 40 * k, height: 40 * k, borderRadius: 20 * k, backgroundColor: row.tint }]}>
                  <RNText style={{ fontSize: 20 * k, lineHeight: 26 * k }} allowFontScaling={false}>
                    {row.emoji}
                  </RNText>
                </View>
                <View style={{ flex: 1 }}>
                  <RNText style={[styles.rowLabel, { fontSize: 11 * k, lineHeight: 14 * k }]} allowFontScaling={false}>
                    {row.label.toUpperCase()}
                  </RNText>
                  <RNText style={[styles.rowValue, { fontSize: 17 * k, lineHeight: 21 * k }]} allowFontScaling={false} numberOfLines={2}>
                    {row.value}
                  </RNText>
                </View>
              </View>
            );
            // Recording: hold exactly the pose asked for. Otherwise the rows
            // land one after another, like they will in the video.
            if (pose) {
              const enter = rowEntrance(pose.rows[index] ?? 1);
              return (
                <View
                  key={row.label}
                  style={{ opacity: enter.opacity, transform: [{ translateY: enter.translateY * k }, { scale: enter.scale }] }}
                >
                  {body}
                </View>
              );
            }
            return (
              <PopIn key={row.label} from="rise" delay={350 + index * 140}>
                {body}
              </PopIn>
            );
          })}
        </View>

        <View style={{ flex: 1 }} />

        {deckNames.length > 0 ? (
          <RNText style={[styles.sub, { fontSize: 12 * k, lineHeight: 16 * k }]} allowFontScaling={false} numberOfLines={2}>
            {t('wrapped.story.decks', { names: deckNames.join(' · ') })}
          </RNText>
        ) : null}
        <RNText style={[styles.footer, { fontSize: 13 * k, lineHeight: 16 * k }]} allowFontScaling={false}>
          {t('wrapped.story.footer')}
        </RNText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: gutter },
  story: { borderRadius: 26, overflow: 'hidden', backgroundColor: '#14141A' },
  storyRecording: { borderRadius: 0 },
  storyInner: { flex: 1, overflow: 'hidden' },
  blob: { position: 'absolute', borderRadius: 999, opacity: 0.9 },
  storyHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  overline: { fontFamily: font.heavy, color: color.bone, letterSpacing: 1.5 },
  big: { fontFamily: font.display, color: color.bone, letterSpacing: -2 },
  bigLabel: { fontFamily: font.heavy, color: color.bone },
  sub: { fontFamily: font.bold, color: 'rgba(255,255,255,0.8)' },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(10,10,13,0.78)' },
  rowIcon: { alignItems: 'center', justifyContent: 'center' },
  rowLabel: { fontFamily: font.heavy, color: 'rgba(255,255,255,0.65)', letterSpacing: 1 },
  rowValue: { fontFamily: font.heavy, color: color.bone },
  footer: { fontFamily: font.display, color: palette.yellow, letterSpacing: 0.5 },
});
