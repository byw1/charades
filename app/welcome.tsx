import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text as RNText, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { t, type MessageKey } from '@/i18n';
import { useLayout } from '@/ui/layout';
import type { TiltGesture } from '@/game/tilt';
import type { Outcome } from '@/game/types';
import { useHaptics } from '@/hooks/useHaptics';
import { type InputMode, useSettingsStore } from '@/hooks/useSettings';
import { useTilt } from '@/hooks/useTilt';
import { Button } from '@/ui/Button';
import { CircleButton } from '@/ui/CircleButton';
import { Mascot, type MascotMood } from '@/ui/Mascot';
import { PopIn } from '@/ui/motion';
import { PracticeCard } from '@/ui/PracticeCard';
import { StoryBar } from '@/ui/ProgressBar';
import { Caption, Sticker } from '@/ui/Social';
import { Text } from '@/ui/Text';
import { color, font, gutter, palette, space } from '@/ui/tokens';

/** Copy is held as message keys and translated on render. */
type Story = {
  background: string;
  caption: MessageKey;
  detail: MessageKey;
  mood: MascotMood;
  /** What Dex's forehead card shows. A question mark unless something better fits. */
  glyph?: string;
  stickers?: { text: MessageKey; tint: string; tilt: number; top: string; left?: string; right?: string }[];
};

const STORIES: Story[] = [
  {
    background: palette.purple,
    caption: 'welcome.stories.forehead.caption',
    detail: 'welcome.stories.forehead.detail',
    mood: 'happy',
  },
  {
    background: palette.pink,
    caption: 'welcome.stories.clues.caption',
    detail: 'welcome.stories.clues.detail',
    mood: 'wow',
    stickers: [
      { text: 'welcome.stories.clues.stickerBarks', tint: palette.yellow, tilt: -10, top: '22%', left: '6%' },
      { text: 'welcome.stories.clues.stickerFetch', tint: palette.blue, tilt: 8, top: '30%', right: '6%' },
      { text: 'welcome.stories.clues.stickerGoodBoy', tint: '#FFFFFF', tilt: -4, top: '62%', left: '10%' },
    ],
  },
];

/** The intro stories, then one on controls. */
const STORY_COUNT = STORIES.length + 1;

/** The last story teaches whichever controls the phone is set to. */
const CONTROLS: Record<InputMode, Story> = {
  tilt: {
    background: palette.blue,
    caption: 'welcome.controls.tilt.caption',
    detail: 'welcome.controls.tilt.detail',
    mood: 'excited',
    glyph: '👇',
  },
  swipe: {
    background: palette.blue,
    caption: 'welcome.controls.swipe.caption',
    detail: 'welcome.controls.swipe.detail',
    mood: 'excited',
    glyph: '☝️',
  },
  tap: {
    background: palette.blue,
    caption: 'welcome.controls.tap.caption',
    detail: 'welcome.controls.tap.detail',
    mood: 'excited',
    glyph: '👆',
  },
};

const STORY_MS = 4500;

/**
 * How to play, as stories.
 *
 * Tap the right side for next, the left side for back, and each one moves on
 * by itself — the format everyone this is for already knows how to work.
 * Shown once on first launch, and any time from the You page. Under reduced
 * motion the stories wait for a tap instead of moving on by themselves.
 */
export default function WelcomeScreen() {
  const router = useRouter();
  const { replay } = useLocalSearchParams<{ replay?: string }>();
  const setSetting = useSettingsStore((s) => s.set);
  const reduced = useReducedMotion();
  const { short } = useLayout();
  const [index, setIndex] = useState(0);
  const [progress] = useState(() => new Animated.Value(0));
  const inputMode = useSettingsStore((s) => s.inputMode);
  const stories = [...STORIES, CONTROLS[inputMode]];

  const story = stories[index] ?? stories[0]!;
  const last = index === stories.length - 1;

  /**
   * Practice. On the controls story the first answer someone ever makes is a
   * safe one: they see which way scores before a real round. With swipe (the
   * default) there is a card to throw; with tilt the sensor is live, so a
   * phone that reads it the wrong way shows up here, not in front of the room.
   */
  const haptics = useHaptics();
  const practiceMode = last && (inputMode === 'tilt' || inputMode === 'swipe') ? inputMode : null;
  const practising = practiceMode !== null;
  const [tried, setTried] = useState<{ gesture: TiltGesture | Outcome; id: number } | null>(null);
  const answer = (gesture: TiltGesture | Outcome) => {
    if (gesture === 'correct') haptics.correct();
    else haptics.pass();
    setTried((current) => ({ gesture, id: (current?.id ?? 0) + 1 }));
  };
  useTilt({ enabled: practiceMode === 'tilt', onGesture: answer });
  const glyph = practising && tried ? (tried.gesture === 'correct' ? '✅' : '💨') : story.glyph;
  const practiceCopy = practiceMode === 'swipe' ? 'welcome.controls.swipe' : 'welcome.controls.tilt';

  const finish = () => {
    setSetting('onboarded', true);
    if (replay) router.back();
    else router.replace('/');
  };

  useEffect(() => {
    progress.setValue(0);
    if (reduced || last) {
      if (last) progress.setValue(1);
      return;
    }
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: STORY_MS,
      easing: Easing.linear,
      useNativeDriver: false,
    });
    animation.start(({ finished }) => {
      if (finished) setIndex((current) => Math.min(current + 1, STORY_COUNT - 1));
    });
    return () => animation.stop();
  }, [index, last, progress, reduced]);

  return (
    <View style={[styles.screen, { backgroundColor: story.background }]}>
      {/* Tap zones: left third goes back, the rest goes forward. */}
      <View style={StyleSheet.absoluteFill}>
        <View style={styles.zones}>
          <Pressable
            style={styles.back}
            onPress={() => setIndex(Math.max(0, index - 1))}
            accessibilityRole="button"
            accessibilityLabel={t('welcome.previous')}
          />
          <Pressable
            style={styles.next}
            onPress={() => (last ? undefined : setIndex(index + 1))}
            accessibilityRole="button"
            accessibilityLabel={t('common.next')}
          />
        </View>
      </View>

      <SafeAreaView style={styles.safe} pointerEvents="box-none">
        <View style={styles.top} pointerEvents="box-none">
          <StoryBar count={stories.length} index={index} progress={progress} tone="onColour" />
          <View style={styles.topRow} pointerEvents="box-none">
            <View style={styles.from}>
              <Mascot size={32} animated={false} />
              <Text style={styles.fromName}>{t('welcome.mascotName')}</Text>
              <Text style={styles.fromTime}>{t('welcome.subtitle')}</Text>
            </View>
            <CircleButton icon="close" label={t('welcome.skip')} tone="scrim" size={36} onPress={finish} />
          </View>
        </View>

        <View style={[styles.body, short && styles.bodySideways]} pointerEvents="box-none">
          {/* Only the practice card takes touches here; the rest lets taps reach the story zones. */}
          <View style={styles.middle} pointerEvents={practiceMode === 'swipe' ? 'box-none' : 'none'} key={index}>
            {story.stickers?.map((sticker) => (
              <Sticker
                key={sticker.text}
                tint={sticker.tint}
                tilt={sticker.tilt}
                style={{
                  position: 'absolute',
                  top: sticker.top as `${number}%`,
                  left: sticker.left as `${number}%` | undefined,
                  right: sticker.right as `${number}%` | undefined,
                }}
              >
                {t(sticker.text)}
              </Sticker>
            ))}
            {practiceMode === 'swipe' ? (
              <PracticeCard onThrow={answer} />
            ) : (
              <Mascot size={short ? 170 : 230} mood={story.mood} glyph={glyph} />
            )}
          </View>

          <View style={[styles.bottom, short && styles.bottomSideways]} pointerEvents="box-none">
            <Caption size="lg">{t(story.caption)}</Caption>
            <RNText style={styles.detail}>{t(story.detail)}</RNText>
            {practising ? (
              <PopIn key={tried?.id ?? 0} style={[styles.practice, tried?.gesture === 'correct' && styles.practiceGot]}>
                <RNText style={[styles.practiceText, tried?.gesture === 'correct' && styles.practiceGotText]} allowFontScaling={false}>
                  {tried
                    ? tried.gesture === 'correct'
                      ? t(`${practiceCopy}.triedGot`)
                      : t(`${practiceCopy}.triedPass`)
                    : t(`${practiceCopy}.tryIt`)}
                </RNText>
              </PopIn>
            ) : null}
            {last ? (
              <View style={styles.cta}>
                <Button label={t('welcome.letsPlay')} variant="white" size="lg" onPress={finish} />
              </View>
            ) : (
              <Text style={styles.tapHint}>{t('welcome.tapToContinue')}</Text>
            )}
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  zones: { flex: 1, flexDirection: 'row' },
  back: { flex: 1 },
  next: { flex: 2 },
  safe: { flex: 1 },
  top: { paddingHorizontal: space.sm, paddingTop: space.sm, gap: space.sm },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 },
  from: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  fromName: { fontFamily: font.heavy, fontSize: 15, lineHeight: 20, color: color.bone },
  fromTime: { fontFamily: font.medium, fontSize: 13, lineHeight: 18, color: 'rgba(255,255,255,0.75)' },
  body: { flex: 1 },
  bodySideways: { flexDirection: 'row', alignItems: 'center' },
  bottomSideways: { flex: 1.2, justifyContent: 'center', paddingBottom: 0 },
  middle: { flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  bottom: { gap: space.md, paddingBottom: space.md, alignItems: 'center' },
  detail: {
    fontFamily: font.bold,
    fontSize: 17,
    lineHeight: 23,
    color: color.bone,
    textAlign: 'center',
    paddingHorizontal: gutter * 2,
  },
  practice: {
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.28)',
  },
  practiceGot: { backgroundColor: color.correct },
  practiceText: { fontFamily: font.heavy, fontSize: 16, lineHeight: 21, color: color.bone, textAlign: 'center' },
  practiceGotText: { color: color.ink },
  cta: { alignSelf: 'stretch', paddingHorizontal: gutter },
  tapHint: { fontFamily: font.bold, fontSize: 13, lineHeight: 18, color: 'rgba(255,255,255,0.7)', paddingBottom: space.sm },
});
