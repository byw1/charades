import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cardExitDirection, type AnswerSource, type ExitDirection } from '@/game/cardExit';
import type { PoolCard } from '@/game/cardDrawer';
import { clockBeat, TICK_FROM_SECONDS } from '@/game/clock';
import { remainingMs } from '@/game/round';
import { currentStreak, justEarnedStreakBonus, STREAK_BONUS_EVERY, STREAK_SHOWN_FROM } from '@/game/streak';
import { swipeOutcome, tapOutcome } from '@/game/swipe';
import { phaseInfo } from '@/game/threeRounds';
import { twistById } from '@/game/twists';
import type { Outcome } from '@/game/types';
import { useHaptics } from '@/hooks/useHaptics';
import { useRoundScreenMode } from '@/hooks/useRoundScreenMode';
import { useSessionStore } from '@/hooks/useSessionStore';
import { useSettings, useSettingsStore } from '@/hooks/useSettings';
import { useSounds } from '@/hooks/useSounds';
import { useTilt } from '@/hooks/useTilt';
import { t } from '@/i18n';
import { phaseTitle, twistTitle } from '@/i18n/gameText';
import { Button } from '@/ui/Button';
import { CardFace } from '@/ui/CardFace';
import { CircleButton } from '@/ui/CircleButton';
import { cardTextOn } from '@/ui/contrast';
import { fitCardText } from '@/ui/fitText';
import { FlashOverlay } from '@/ui/FlashOverlay';
import { Icon } from '@/ui/Icon';
import { useLayout } from '@/ui/layout';
import { Mascot } from '@/ui/Mascot';
import { CardEnter, CardExit, PopIn, Pulse } from '@/ui/motion';
import { TimerBar } from '@/ui/TimerBar';
import { color, flashMs, font, radius, space } from '@/ui/tokens';

const TIME_UP_MASCOT = 150;

/**
 * The round.
 *
 * Top half of the screen is correct, bottom half is pass. The holder cannot see
 * the screen, so the targets are half the display each and positionally
 * obvious — no small buttons anywhere.
 */
export default function RoundPlayScreen() {
  const router = useRouter();
  const settings = useSettings();
  const haptics = useHaptics();
  const sound = useSounds();

  const state = useSessionStore((s) => s.roundState);
  const mode = useSessionStore((s) => s.session?.settings.mode ?? 'classic');
  const streakRule = useSessionStore((s) => s.session?.settings.streakBonus ?? false);
  const setSetting = useSettingsStore((s) => s.set);
  const openRound = useSessionStore((s) => s.session?.rounds.find((round) => round.endedAt === null));
  const hatLeft = useSessionStore((s) => s.roundPool.length);
  const begin = useSessionStore((s) => s.start);
  const resolve = useSessionStore((s) => s.resolve);
  const pauseRound = useSessionStore((s) => s.pauseRound);
  const resumeRound = useSessionStore((s) => s.resumeRound);
  const tick = useSessionStore((s) => s.tick);
  const readRound = useSessionStore.getState;
  const endRound = useSessionStore((s) => s.endRound);
  const resetSession = useSessionStore((s) => s.reset);
  // The round plays whichever way the phone is held; only the full-screen
  // moments (paused, time's up) need to know which way that is.
  const { landscape, width } = useLayout();
  const upright = !landscape;
  // Upright, the room's pills drop below the Dynamic Island.
  const insets = useSafeAreaInsets();
  const pillTop = upright ? { top: insets.top + 16 } : null;

  /** Whole seconds left once the closing seconds start; null before then. */
  const [closingSecond, setClosingSecond] = useState<number | null>(null);
  // Each flash gets its own id, so a quick second answer is not cut short by
  // the first flash's timer clearing it.
  const [flash, setFlash] = useState<{ outcome: Outcome; id: number; busted?: string } | null>(null);
  const flashId = useRef(0);
  const warned = useRef(false);
  /** Flash timers, cleared if the screen goes before they fire. */
  const flashTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const endSignalled = useRef(false);
  /** Paused with the pause button, rather than by the app going away. */
  const pausedByHand = useRef(false);
  /** Ended from the pause screen: straight to the recap, no buzzer. */
  const endedByHand = useRef(false);
  /** The buzzer has already sounded, at the start of the buzzer-beater window. */
  const buzzed = useRef(false);
  /** The last card was got in the buzzer-beater window. */
  const [beatTheBuzzer, setBeatTheBuzzer] = useState(false);
  /** Answered cards on their way off the screen, newest last. */
  const [leaving, setLeaving] = useState<{ id: number; card: PoolCard; direction: ExitDirection }[]>([]);
  const leavingId = useRef(0);

  useRoundScreenMode({ boostBrightness: settings.boostBrightness });

  // Start on mount. The intro screen owns the countdown, so by the time this
  // renders the phone is already on a forehead.
  useEffect(() => {
    if (state.phase === 'intro') begin(Date.now());
  }, [begin, state.phase]);

  /**
   * The clock. Rather than redrawing the screen ten times a second, it sleeps
   * until the next moment that matters (the warning, each closing second,
   * time up) and wakes only then. The timer bar animates on its own.
   */
  useEffect(() => {
    // The buzzer-beater window only needs waking once, when it closes.
    if (state.phase === 'buzzer') {
      const id = setTimeout(() => tick(Date.now()), Math.max(0, (state.buzzerUntil ?? 0) - Date.now()) + 5);
      return () => clearTimeout(id);
    }
    if (state.phase !== 'running') return;
    let id: ReturnType<typeof setTimeout> | undefined;
    const step = () => {
      const at = Date.now();
      const beat = clockBeat(remainingMs(readRound().roundState, at));
      if (beat.nextInMs <= 0) {
        tick(at);
        return;
      }
      setClosingSecond(beat.closingSecond);
      // A few ms late is fine; early would wake to nothing and loop.
      id = setTimeout(step, beat.nextInMs + 5);
    };
    step();
    return () => clearTimeout(id);
  }, [readRound, state.buzzerUntil, state.phase, state.runningSince, tick]);

  useEffect(() => () => flashTimers.current.forEach(clearTimeout), []);

  /**
   * An incoming call backgrounds the app. The timer pauses rather than running
   * down while nobody can see the screen, and the round resumes on return.
   */
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') {
        // A pause someone chose stays paused; only the app's own pause lifts.
        if (!pausedByHand.current) resumeRound(Date.now());
      } else pauseRound(Date.now());
    });
    return () => subscription.remove();
  }, [pauseRound, resumeRound]);

  /**
   * Android's back button or back swipe. A phone on a forehead gets bumped, and
   * leaving the round by accident would drop it, so back pauses a running round
   * and is otherwise ignored here: the paused screen has its own buttons.
   */
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (state.phase === 'running') {
        pausedByHand.current = true;
        pauseRound(Date.now());
      }
      return true;
    });
    return () => subscription.remove();
  }, [pauseRound, state.phase]);

  // Time banked so far. Only the paused screen shows it, and paused the clock
  // is not running, so no reading of the current time is needed.
  const left = remainingMs(state, state.runningSince ?? 0);

  // Ten seconds out the phone buzzes; the last five tick out loud, and beat
  // like a heart against the holder's forehead.
  useEffect(() => {
    if (closingSecond === null || closingSecond <= 0 || state.phase !== 'running') return;
    if (!warned.current) {
      warned.current = true;
      haptics.warning();
    }
    if (closingSecond <= TICK_FROM_SECONDS) {
      sound('tick');
      haptics.heartbeat();
    }
    // Only a new second should sound, not a pause and resume on the same one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [closingSecond]);

  // Time runs out with a card up: the buzzer goes now, and for a moment the
  // card can still be got.
  useEffect(() => {
    if (state.phase !== 'buzzer' || buzzed.current) return;
    buzzed.current = true;
    haptics.timeUp();
    sound('timeup');
  }, [haptics, sound, state.phase]);

  useEffect(() => {
    if (state.phase !== 'ended' || endSignalled.current) return;
    endSignalled.current = true;
    // A round played through: this phone is past its warm-up.
    if (!settings.warmedUp) setSetting('warmedUp', true);
    if (endedByHand.current) {
      router.replace('/round/recap');
      return;
    }
    if (!buzzed.current) {
      haptics.timeUp();
      sound('timeup');
    }

    // Long enough to read "Time's up" before the recap replaces the screen.
    const id = setTimeout(() => router.replace('/round/recap'), 1_400);
    return () => clearTimeout(id);
    // The setting is read once, at the end; it changing is not a new end.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [haptics, router, sound, state.phase]);

  const onResolve = useCallback(
    (outcome: Outcome, busted?: string, by: AnswerSource = 'finger') => {
      if (state.phase !== 'running' && state.phase !== 'buzzer') return;
      const atTheBuzzer = state.phase === 'buzzer';
      // A pass in the buzzer-beater window just lets the round end.
      if (atTheBuzzer && outcome !== 'correct') {
        resolve(outcome, Date.now());
        return;
      }

      const card = state.card;
      resolve(outcome, Date.now(), busted ? { busted } : undefined);
      const results = readRound().roundState.results;
      const bonus = streakRule && outcome === 'correct' && justEarnedStreakBonus(results);

      if (outcome === 'correct') haptics.correct();
      else if (busted) haptics.timeUp();
      else haptics.pass();
      if (atTheBuzzer) setBeatTheBuzzer(true);
      // The room goes wild for a buzzer beater or a five-in-a-row bonus.
      sound(atTheBuzzer || bonus ? 'cheer' : outcome === 'correct' ? 'correct' : busted ? 'busted' : 'pass');

      // The answered card flies off the way the holder moved.
      if (card) {
        leavingId.current += 1;
        const direction = cardExitDirection(by, outcome);
        setLeaving((current) => [...current.slice(-2), { id: leavingId.current, card, direction }]);
      }

      flashId.current += 1;
      const id = flashId.current;
      setFlash(busted ? { outcome, id, busted } : { outcome, id });
      // A bust stays up a little longer: the room needs to see who said what.
      const timer = setTimeout(() => setFlash((current) => (current?.id === id ? null : current)), busted ? flashMs * 2 : flashMs);
      flashTimers.current = [...flashTimers.current.slice(-4), timer];
    },
    [haptics, readRound, resolve, sound, state.card, state.phase, streakRule],
  );

  /**
   * Tilt replaces tap rather than joining it. The phone is pressed against skin
   * for the whole round, so leaving full-screen tap targets live underneath a
   * tilt game is a stray palm away from resolving a card nobody guessed.
   *
   * A device with no accelerometer, or one whose sensor stays silent, keeps
   * tap, so tilt being the default can never leave a round with no way to
   * answer.
   */
  const onTilt = useCallback((outcome: Outcome) => onResolve(outcome, undefined, 'tilt'), [onResolve]);
  const tiltChosen = settings.inputMode === 'tilt';
  const { available: tiltAvailable } = useTilt({
    enabled: tiltChosen && (state.phase === 'running' || state.phase === 'buzzer'),
    onGesture: onTilt,
  });
  const tilting = tiltChosen && tiltAvailable;
  const swiping = settings.inputMode === 'swipe';

  const pause = () => {
    pausedByHand.current = true;
    haptics.select();
    pauseRound(Date.now());
  };

  const carryOn = () => {
    pausedByHand.current = false;
    resumeRound(Date.now());
  };

  const endNow = () => {
    endedByHand.current = true;
    endRound(Date.now());
  };

  const quit = () => {
    // The game is saved after every round; this one is dropped and taken
    // again from the top on resume.
    resetSession();
    router.dismissAll();
    router.replace('/');
  };

  // The two full-screen shouts, fitted to the width they get so neither breaks
  // mid-word or runs off the edge. Upright they sit under the mascot and can
  // take two lines; sideways they share the row with it.
  const timeUpLabel = beatTheBuzzer
    ? t('round.play.buzzerBeater')
    : state.cleared
      ? t('round.play.hatEmpty')
      : t('round.play.timesUp');
  const timeUpFit = upright
    ? fitCardText(timeUpLabel, width - space.xl * 2, 240, { maxSize: 96, minSize: 40, maxLines: 2 })
    : fitCardText(timeUpLabel, width - TIME_UP_MASCOT - space.lg - space.xl * 2, 200, { maxSize: 104, minSize: 40, maxLines: 1 });
  const pausedFit = upright ? fitCardText(t('round.play.pausedTitle'), width - space.xl * 2, 120, { maxSize: 72, minSize: 40, maxLines: 1 }) : null;

  if (state.phase === 'paused') {
    return (
      <Pressable
        style={[styles.paused, upright && styles.stacked]}
        onPress={carryOn}
        accessibilityRole="button"
        accessibilityLabel={t('round.play.pausedA11y', { count: Math.ceil(left / 1000) })}
      >
        <Mascot size={upright ? 130 : 110} mood="sleepy" />
        <View style={[styles.pausedCopy, upright && styles.centred]}>
          <Text
            style={[
              styles.pausedTitle,
              pausedFit && { fontSize: pausedFit.fontSize, lineHeight: pausedFit.lineHeight, textAlign: 'center' },
            ]}
            allowFontScaling={false}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {t('round.play.pausedTitle')}
          </Text>
          <Text style={[styles.pausedBody, upright && styles.textCentred]}>
            {t('round.play.pausedBody', { count: Math.ceil(left / 1000) })}
          </Text>
          <View style={[styles.pausedActions, upright && styles.pausedActionsUpright]}>
            <Button label={t('round.play.endRound')} icon="flag" size="sm" onPress={endNow} />
            <Button label={t('round.play.quitGame')} icon="home" size="sm" onPress={quit} accessibilityHint={t('round.play.quitGameHint')} />
          </View>
        </View>
      </Pressable>
    );
  }

  const card = state.card;
  const accent = card?.accentColor ?? color.brand;
  const atTheBuzzer = state.phase === 'buzzer';
  const warning = (closingSecond !== null && state.phase === 'running') || atTheBuzzer;
  const got = state.results.filter((result) => result.outcome === 'correct').length;
  const streak = currentStreak(state.results);
  // Under the streak-bonus rule, every fifth in a row says what it earned.
  const bonusNow = streakRule && streak >= STREAK_BONUS_EVERY && streak % STREAK_BONUS_EVERY === 0;
  const onAccent = cardTextOn(accent);
  const twist = twistById(openRound?.twist);
  const phase = openRound?.phase ? phaseInfo(openRound.phase) : null;
  const rule = phase
    ? t('round.play.phaseBadge', { emoji: phase.emoji, title: phaseTitle(phase.phase), count: Math.max(0, hatLeft - got) })
    : twist
      ? `${twist.emoji} ${twistTitle(twist.id)}`
      : null;
  // A microphone in use should never be a secret.
  const badge = rule;

  return (
    <View style={styles.screen}>
      <View style={[styles.card, { backgroundColor: accent }]}>
        <TimerBar
          durationMs={state.durationMs}
          bankedMs={state.bankedMs}
          runningSince={state.phase === 'running' ? state.runningSince : null}
          warning={warning}
          top={upright ? insets.top + 2 : undefined}
        />
        {card ? (
          // Keyed per deal, so each new card drops in, even a repeat.
          <CardEnter key={state.results.length} style={styles.blank}>
            <CardFace
              text={card.text}
              accentColor={accent}
              note={card.note}
              image={card.image}
              taboo={mode === 'taboo' ? card.taboo : undefined}
            />
          </CardEnter>
        ) : (
          <View style={styles.blank} />
        )}
        {leaving.map((gone) => (
          <CardExit
            key={gone.id}
            direction={gone.direction}
            onDone={() => setLeaving((current) => current.filter((item) => item.id !== gone.id))}
          >
            <CardFace
              text={gone.card.text}
              accentColor={gone.card.accentColor ?? color.brand}
              note={gone.card.note}
              image={gone.card.image}
              taboo={mode === 'taboo' ? gone.card.taboo : undefined}
            />
          </CardExit>
        ))}
      </View>

      {/* For the room: a way to stop the clock. Small and in the corner, so a
          hand holding the phone doesn't hit it. */}
      {state.phase === 'running' ? (
        <View style={[styles.pauseSpot, upright ? { top: insets.top + 8 } : null]}>
          <CircleButton icon="pause" label={t('round.play.pause')} tone="scrim" size={40} onPress={pause} />
        </View>
      ) : null}

      {/* For the room, not the holder: how the round is going. */}
      <View style={[styles.tally, pillTop]} pointerEvents="none" accessible={false}>
        <Icon name="check" size={18} color={onAccent} weight={3.5} />
        <Text style={[styles.tallyText, { color: onAccent }]} allowFontScaling={false}>
          {got}
        </Text>
        {/* On a roll: a fire pill that pops again with every card added. */}
        {streak >= STREAK_SHOWN_FROM ? (
          <PopIn key={streak} style={styles.streak}>
            <Text style={styles.streakText} allowFontScaling={false}>
              🔥{streak}
              {bonusNow ? ` · ${t('round.play.streakBonusPill')}` : ''}
            </Text>
          </PopIn>
        ) : null}
      </View>

      {/* The rule in force, for the room: a chaos twist or the hat's phase. */}
      {badge ? (
        <View style={[styles.badge, pillTop]} pointerEvents="none" accessible={false}>
          <Text style={[styles.badgeText, { color: onAccent }]} allowFontScaling={false} numberOfLines={1}>
            {badge}
          </Text>
        </View>
      ) : null}

      {/* Time's run out but the card is still up: for the room, a last chance. */}
      {atTheBuzzer ? (
        <View style={styles.buzzerSpot} pointerEvents="none" accessible={false}>
          <Pulse>
            <View style={styles.buzzerPill}>
              <Text style={styles.buzzerText} allowFontScaling={false} numberOfLines={1}>
                {t('round.play.buzzerBadge')}
              </Text>
            </View>
          </Pulse>
        </View>
      ) : null}

      {/* A finger always works, in every mode and either way up: swipe up
          anywhere for got it, down to pass. In tap mode a tap on the top or
          bottom half answers too. Tilt games leave taps off, so a palm
          resting on the screen does nothing. */}
      {state.phase === 'running' ? <TouchLayer onAnswer={(outcome) => onResolve(outcome)} taps={!tilting && !swiping} /> : null}

      {flash ? <FlashOverlay key={flash.id} outcome={flash.outcome} busted={flash.busted} /> : null}

      {state.phase === 'ended' ? (
        <View style={[styles.timeUp, upright && styles.stacked]} pointerEvents="none">
          <PopIn>
            <Mascot size={TIME_UP_MASCOT} mood="wow" />
          </PopIn>
          <PopIn delay={80}>
            <Text
              style={[
                styles.timeUpText,
                {
                  fontSize: timeUpFit.fontSize,
                  lineHeight: timeUpFit.lineHeight,
                  letterSpacing: timeUpFit.fontSize * -0.03,
                },
                upright && styles.textCentred,
              ]}
              allowFontScaling={false}
              numberOfLines={timeUpFit.lines.length}
              adjustsFontSizeToFit
            >
              {timeUpFit.lines.join('\n')}
            </Text>
          </PopIn>
        </View>
      ) : null}
    </View>
  );
}

/**
 * A full-screen layer that turns a finger into an answer. The rules for what
 * counts live in /src/game/swipe, where they are tested.
 *
 * A swipe answers the moment it has gone far enough, while the finger is
 * still moving, so it feels instant. One touch answers one card at most.
 */
function TouchLayer({ onAnswer, taps }: { onAnswer: (outcome: Outcome) => void; taps: boolean }) {
  const start = useRef<{ x: number; y: number; t: number; done: boolean } | null>(null);
  const height = useRef(0);

  const swipeSoFar = (pageX: number, pageY: number, timestamp: number) => {
    const from = start.current;
    if (!from || from.done) return;
    const dy = pageY - from.y;
    const outcome = swipeOutcome(pageX - from.x, dy, dy / Math.max(1, timestamp - from.t));
    if (!outcome) return;
    from.done = true;
    onAnswer(outcome);
  };

  return (
    <View
      style={styles.hitAreas}
      onLayout={(event) => {
        height.current = event.nativeEvent.layout.height;
      }}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      // Nothing else on the round screen should take a swipe away mid-gesture.
      onResponderTerminationRequest={() => false}
      onResponderGrant={(event) => {
        const { pageX, pageY, timestamp } = event.nativeEvent;
        start.current = { x: pageX, y: pageY, t: timestamp, done: false };
      }}
      onResponderMove={(event) => {
        const { pageX, pageY, timestamp } = event.nativeEvent;
        swipeSoFar(pageX, pageY, timestamp);
      }}
      onResponderRelease={(event) => {
        const { pageX, pageY, locationY, timestamp } = event.nativeEvent;
        // A quick flick can lift before a move event shows how far it went.
        swipeSoFar(pageX, pageY, timestamp);
        const from = start.current;
        start.current = null;
        if (!from || from.done || !taps) return;
        const outcome = tapOutcome(pageX - from.x, pageY - from.y, timestamp - from.t, locationY, height.current);
        if (outcome) onAnswer(outcome);
      }}
      onResponderTerminate={() => {
        start.current = null;
      }}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={t('round.play.swipeA11y')}
      accessibilityActions={[
        { name: 'increment', label: t('round.play.gotIt') },
        { name: 'decrement', label: t('round.play.pass') },
        ...(taps ? [{ name: 'activate', label: t('round.play.gotIt') }] : []),
      ]}
      onAccessibilityAction={(event) => onAnswer(event.nativeEvent.actionName === 'decrement' ? 'pass' : 'correct')}
    />
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: color.ink,
  },
  card: {
    ...StyleSheet.absoluteFill,
  },
  blank: {
    flex: 1,
  },
  tally: {
    position: 'absolute',
    top: 30,
    right: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: space.sm + 4,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(0,0,0,0.22)',
  },
  badge: {
    position: 'absolute',
    top: 30,
    left: 52,
    maxWidth: '55%',
    paddingHorizontal: space.sm + 4,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(0,0,0,0.22)',
  },
  badgeText: {
    fontFamily: font.heavy,
    fontSize: 15,
    lineHeight: 22,
  },
  streak: {
    marginLeft: 4,
    paddingHorizontal: 8,
    borderRadius: radius.pill,
    backgroundColor: color.ink,
  },
  streakText: {
    fontFamily: font.display,
    fontSize: 16,
    lineHeight: 22,
    color: color.bone,
  },
  buzzerSpot: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 28,
    alignItems: 'center',
    zIndex: 5,
  },
  buzzerPill: {
    paddingHorizontal: space.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: color.ink,
  },
  buzzerText: {
    fontFamily: font.display,
    fontSize: 22,
    lineHeight: 28,
    color: color.bone,
  },
  tallyText: {
    fontFamily: font.display,
    fontSize: 18,
    lineHeight: 22,
  },
  hitAreas: {
    ...StyleSheet.absoluteFill,
  },
  paused: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.background,
    gap: space.xl,
    paddingHorizontal: space.xl,
  },
  pausedCopy: { gap: space.xs, flexShrink: 1 },
  pausedActions: { flexDirection: 'row', gap: space.sm, paddingTop: space.md },
  pausedActionsUpright: { justifyContent: 'center', flexWrap: 'wrap' },
  pauseSpot: { position: 'absolute', top: 6, left: 6, zIndex: 10 },
  stacked: { flexDirection: 'column' },
  centred: { alignItems: 'center' },
  textCentred: { textAlign: 'center' },
  pausedTitle: {
    fontFamily: font.display,
    fontSize: 64,
    lineHeight: 68,
    letterSpacing: -2,
    color: color.bone,
  },
  pausedBody: {
    fontFamily: font.bold,
    fontSize: 19,
    lineHeight: 26,
    color: color.bone,
    opacity: 0.9,
  },
  timeUp: {
    ...StyleSheet.absoluteFill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.lg,
    paddingHorizontal: space.xl,
    backgroundColor: color.brand,
    zIndex: 20,
  },
  timeUpText: {
    fontFamily: font.display,
    fontSize: 104,
    lineHeight: 108,
    letterSpacing: -3,
    color: color.ink,
  },
});
