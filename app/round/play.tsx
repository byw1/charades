import { useRouter } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Animated, AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cardExitDirection, type AnswerSource, type ExitDirection } from '@/game/cardExit';
import type { PoolCard } from '@/game/cardDrawer';
import { clockBeat, TICK_FROM_SECONDS } from '@/game/clock';
import { remainingMs } from '@/game/round';
import { currentStreak, justEarnedStreakBonus, STREAK_BONUS_EVERY, STREAK_SHOWN_FROM } from '@/game/streak';
import { tapOutcome, THROW_DISTANCE, throwOutcome, type ThrowDirection } from '@/game/swipe';
import { isAllPlayCard } from '@/game/allPlay';
import { holder } from '@/game/hotPotato';
import { powerUpsLeft, powerUpsOn } from '@/game/powerUps';
import { speedRunCardsLeft } from '@/game/speedRun';
import { phaseInfo } from '@/game/threeRounds';
import { twistById } from '@/game/twists';
import type { Outcome, PowerUp } from '@/game/types';
import { useHaptics } from '@/hooks/useHaptics';
import { useRoundScreenMode } from '@/hooks/useRoundScreenMode';
import { useSessionStore } from '@/hooks/useSessionStore';
import { useSettings, useSettingsStore } from '@/hooks/useSettings';
import { useSounds } from '@/hooks/useSounds';
import { useTilt } from '@/hooks/useTilt';
import { t } from '@/i18n';
import { phaseTitle, teamName, twistTitle } from '@/i18n/gameText';
import { Button } from '@/ui/Button';
import { CardFace } from '@/ui/CardFace';
import { CircleButton } from '@/ui/CircleButton';
import { cardTextOn } from '@/ui/contrast';
import { fitCardText } from '@/ui/fitText';
import { FlashOverlay } from '@/ui/FlashOverlay';
import { Icon } from '@/ui/Icon';
import { useLayout } from '@/ui/layout';
import { Mascot } from '@/ui/Mascot';
import { AllPlayBar, PowerUpBar, RoomPill, Shout, useFrozen } from '@/ui/RoundExtras';
import { CardEnter, CardExit, dragTurn, PopIn, Pulse } from '@/ui/motion';
import { TimerBar } from '@/ui/TimerBar';
import { color, flashMs, font, palette, radius, space } from '@/ui/tokens';

const TIME_UP_MASCOT = 150;
/** How long "Pass to…" or a steal stays up. */
const SHOUT_MS = 1_300;
const NO_TEAMS: never[] = [];
const NO_ROUNDS: never[] = [];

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
  const freezeClock = useSessionStore((s) => s.freeze);
  const armDouble = useSessionStore((s) => s.armDouble);
  const teams = useSessionStore((s) => s.session?.teams) ?? NO_TEAMS;
  const allPlayRule = useSessionStore((s) => s.session?.settings.allPlay ?? false);
  const pastRounds = useSessionStore((s) => s.session?.rounds) ?? NO_ROUNDS;
  const boosts = useSessionStore((s) => (s.session ? powerUpsOn(s.session) : false));
  const speedRun = mode === 'speedRun';
  // Hot potato hides the clock: nobody knows when the fuse blows.
  const hotPotato = mode === 'hotPotato';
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
  /** A moment's shout for the room: pass the phone, or a stolen card. */
  const [shout, setShout] = useState<{ text: string; tint: string; id: number } | null>(null);
  const shoutTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // It follows the got-it flash rather than hiding under it.
  const showShout = useCallback((text: string, tint: string) => {
    clearTimeout(shoutTimer.current);
    shoutTimer.current = setTimeout(() => {
      setShout((current) => ({ text, tint, id: (current?.id ?? 0) + 1 }));
      shoutTimer.current = setTimeout(() => setShout(null), SHOUT_MS);
    }, flashMs);
  }, []);
  useEffect(() => () => clearTimeout(shoutTimer.current), []);
  // An all-play card is open to every team: any of them can shout it out.
  const allPlayNow =
    allPlayRule && teams.length > 1 && !hotPotato && mode !== 'threeRounds' && !!openRound && !!state.card && isAllPlayCard(openRound.id, state.results.length);
  const frozen = useFrozen(state.phase === 'running' ? state.runningSince : null, state.usedPowerUps.includes('freeze'));
  /** Answered cards on their way off the screen, newest last. */
  const [leaving, setLeaving] = useState<
    { id: number; card: PoolCard; direction: ExitDirection; from?: { x: number; y: number } }[]
  >([]);
  const leavingId = useRef(0);
  /** Where the holder's finger has dragged the card, in points from the middle. */
  const [drag] = useState<Drag>(() => ({ xy: new Animated.ValueXY({ x: 0, y: 0 }), got: new Animated.Value(0), pass: new Animated.Value(0) }));
  // A new card, or the round ending, puts the card back in the middle before
  // anything is drawn, so the next card never appears where the last was let go.
  useLayoutEffect(() => {
    resetDrag(drag);
  }, [drag, state.results.length, state.phase]);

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
      // A hidden fuse gives nothing away: no warning, no ticking.
      if (!hotPotato) setClosingSecond(beat.closingSecond);
      // A few ms late is fine; early would wake to nothing and loop.
      id = setTimeout(step, beat.nextInMs + 5);
    };
    step();
    return () => clearTimeout(id);
  }, [hotPotato, readRound, state.buzzerUntil, state.phase, state.runningSince, tick]);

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
    (
      outcome: Outcome,
      busted?: string,
      by: AnswerSource = 'finger',
      thrown?: { direction: ThrowDirection; x: number; y: number },
      boost: { skip?: boolean; stolenBy?: string } = {},
    ) => {
      if (state.phase !== 'running' && state.phase !== 'buzzer') return;
      const atTheBuzzer = state.phase === 'buzzer';
      // A pass in the buzzer-beater window just lets the round end.
      if (atTheBuzzer && outcome !== 'correct') {
        resolve(outcome, Date.now());
        return;
      }

      const card = state.card;
      resolve(outcome, Date.now(), {
        ...(busted ? { busted } : {}),
        ...(allPlayNow ? { allPlay: true } : {}),
        ...boost,
      });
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
        // A thrown card carries on from where the finger let go of it.
        const direction = thrown?.direction ?? cardExitDirection(by, outcome);
        const from = thrown ? { x: thrown.x, y: thrown.y } : undefined;
        setLeaving((current) => [...current.slice(-2), { id: leavingId.current, card, direction, from }]);
      }

      // Hot potato: the phone changes hands. A steal: the room hears who.
      const stealer = boost.stolenBy ? teams.find((team) => team.id === boost.stolenBy) : undefined;
      const nextHolder = hotPotato && outcome === 'correct' && openRound ? holder(teams, openRound.teamId, results) : undefined;
      if (stealer) showShout(t('games.play.stolen', { team: teamName(stealer, teams) }), stealer.color);
      else if (hotPotato && outcome === 'correct' && readRound().roundState.phase === 'running') {
        showShout(
          teams.length > 1 && nextHolder ? t('games.play.passTo', { team: teamName(nextHolder, teams) }) : t('games.play.passOn'),
          teams.length > 1 && nextHolder ? nextHolder.color : palette.orange,
        );
      }

      flashId.current += 1;
      const id = flashId.current;
      setFlash(busted ? { outcome, id, busted } : { outcome, id });
      // A bust stays up a little longer: the room needs to see who said what.
      const timer = setTimeout(() => setFlash((current) => (current?.id === id ? null : current)), busted ? flashMs * 2 : flashMs);
      flashTimers.current = [...flashTimers.current.slice(-4), timer];
    },
    [haptics, readRound, resolve, sound, state.card, state.phase, streakRule, allPlayNow, hotPotato, teams, openRound, showShout],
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
  // Hot potato is played in the hand, so tilt gives way to the finger.
  const tiltChosen = settings.inputMode === 'tilt' && !hotPotato;
  const { available: tiltAvailable } = useTilt({
    enabled: tiltChosen && (state.phase === 'running' || state.phase === 'buzzer'),
    onGesture: onTilt,
  });
  const tilting = tiltChosen && tiltAvailable;
  const swiping = settings.inputMode === 'swipe' || (hotPotato && settings.inputMode === 'tilt');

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
  const timeUpLabel = hotPotato && state.timedOut
    ? t('games.play.boom')
    : speedRun && state.cleared
      ? t('games.play.speedRunCleared')
      : beatTheBuzzer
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
  // A card another team stole is not on this team's tally.
  const got = state.results.filter((result) => result.outcome === 'correct' && !result.stolenBy).length;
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
  // For the room, along the bottom: cards to go, who holds the potato, a boost waiting.
  const potatoHolder = hotPotato && teams.length > 1 && openRound ? holder(teams, openRound.teamId, state.results) : undefined;
  const roomNote = frozen
    ? t('games.play.frozen')
    : state.doubleArmed
      ? t('games.play.doubleArmed')
      : speedRun
        ? t('games.play.speedRunLeft', { count: speedRunCardsLeft(state.results) })
        : potatoHolder
          ? t('games.play.holding', { team: teamName(potatoHolder, teams) })
          : null;
  const powerLeft = boosts && openRound ? powerUpsLeft(pastRounds, openRound.teamId, state.usedPowerUps) : null;
  const usePowerUp = (powerUp: PowerUp) => {
    haptics.select();
    if (powerUp === 'skip') onResolve('pass', undefined, 'finger', undefined, { skip: true });
    else if (powerUp === 'freeze') freezeClock(Date.now());
    else armDouble();
  };
  const thieves = allPlayNow && openRound ? teams.filter((team) => team.id !== openRound.teamId) : [];
  const lowerEdge = upright ? insets.bottom + 16 : 16;

  return (
    <View style={styles.screen}>
      <View style={[styles.card, { backgroundColor: accent }]}>
        {hotPotato ? null : (
          <TimerBar
            durationMs={state.durationMs}
            bankedMs={state.bankedMs}
            runningSince={state.phase === 'running' && !frozen ? state.runningSince : null}
            warning={warning}
            top={upright ? insets.top + 2 : undefined}
          />
        )}
        {card ? (
          // Follows the holder's finger, leaning as it goes, like a card on a
          // dating app. Keyed per deal inside, so each new card drops in.
          <Animated.View
            style={[
              styles.blank,
              {
                transform: [
                  { translateX: drag.xy.x },
                  { translateY: drag.xy.y },
                  {
                    rotate: drag.xy.x.interpolate({
                      inputRange: [-width, width],
                      outputRange: [`${dragTurn(-width, width)}deg`, `${dragTurn(width, width)}deg`],
                      extrapolate: 'clamp',
                    }),
                  },
                ],
              },
            ]}
          >
            <CardEnter key={state.results.length} style={styles.blank}>
              <CardFace
                text={card.text}
                accentColor={accent}
                note={card.note}
                image={card.image}
                taboo={mode === 'taboo' ? card.taboo : undefined}
              />
            </CardEnter>
            <DragStamps drag={drag} />
          </Animated.View>
        ) : (
          <View style={styles.blank} />
        )}
        {leaving.map((gone) => (
          <CardExit
            key={gone.id}
            direction={gone.direction}
            from={gone.from}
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

      {/* For the room, not the holder: how the round is going, and the rule in
          force (a chaos twist or the hat's phase). One row, so a long rule and
          a streak pill can't land on top of each other: if they don't both
          fit, the rule drops to a second line. */}
      <View style={[styles.pills, pillTop]} pointerEvents="none" accessible={false}>
        <View style={styles.tally}>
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
        {badge ? (
          <View style={styles.badge}>
            <Text style={[styles.badgeText, { color: onAccent }]} allowFontScaling={false} numberOfLines={1}>
              {badge}
            </Text>
          </View>
        ) : null}
      </View>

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
          resting on the screen does nothing. It stays up through the
          buzzer-beater window, so a last-second swipe or tap still counts. */}
      {state.phase === 'running' || atTheBuzzer ? <TouchLayer drag={drag} onAnswer={(outcome, thrown) => onResolve(outcome, undefined, 'finger', thrown)} taps={!tilting && !swiping} /> : null}

      {state.phase === 'running' && roomNote ? <RoomPill text={roomNote} bottom={lowerEdge + (powerLeft ? 48 : 0)} /> : null}
      {state.phase === 'running' && powerLeft ? <PowerUpBar left={powerLeft} onUse={usePowerUp} bottom={lowerEdge} /> : null}
      {(state.phase === 'running' || atTheBuzzer) && thieves.length > 0 ? (
        <AllPlayBar
          thieves={thieves.map((team) => ({ ...team, name: teamName(team, teams) }))}
          top={(upright ? insets.top : 0) + 64}
          onSteal={(teamId) => onResolve('correct', undefined, 'finger', undefined, { stolenBy: teamId })}
        />
      ) : null}

      {flash ? <FlashOverlay key={flash.id} outcome={flash.outcome} busted={flash.busted} /> : null}
      {shout ? <Shout key={shout.id} text={shout.text} tint={shout.tint} /> : null}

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

/** The card under the holder's finger: where it is, and how near each answer. */
type Drag = { xy: Animated.ValueXY; got: Animated.Value; pass: Animated.Value };

function resetDrag(drag: Drag) {
  drag.xy.setValue({ x: 0, y: 0 });
  drag.got.setValue(0);
  drag.pass.setValue(0);
}

/**
 * Shows how near letting go is to an answer: only the answer the drag is
 * heading for, by whichever way it has gone further, fully shown once
 * letting go would throw it.
 */
function updateStamps(drag: Drag, dx: number, dy: number) {
  const across = Math.abs(dx) > Math.abs(dy);
  const along = across ? dx : -dy;
  const shown = Math.min(1, Math.max(0, (Math.abs(along) - 12) / (THROW_DISTANCE - 12)));
  drag.got.setValue(along > 0 ? shown : 0);
  drag.pass.setValue(along < 0 ? shown : 0);
}

/**
 * GOT IT and PASS stamps that fade in on the card as it is dragged toward
 * either answer, so the holder's friends see what letting go will do.
 */
function DragStamps({ drag }: { drag: Drag }) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" accessible={false}>
      <Animated.View style={[styles.stamp, styles.stampGot, { opacity: drag.got }]}>
        <Text style={[styles.stampText, { color: palette.greenDeep }]} allowFontScaling={false} numberOfLines={1}>
          {t('round.play.gotIt')}
        </Text>
      </Animated.View>
      <Animated.View style={[styles.stamp, styles.stampPass, { opacity: drag.pass }]}>
        <Text style={[styles.stampText, { color: palette.orangeDeep }]} allowFontScaling={false} numberOfLines={1}>
          {t('round.play.pass')}
        </Text>
      </Animated.View>
    </View>
  );
}


/**
 * A full-screen layer that turns a finger into an answer. The rules for what
 * counts live in /src/game/swipe, where they are tested.
 *
 * The card follows the finger. Let go after dragging it far enough, or flick
 * it, and it is thrown: right or up for got it, left or down to pass.
 * Anything less and it springs back. In tap mode a quick tap on the top or
 * bottom half answers too.
 */
function TouchLayer({
  drag,
  onAnswer,
  taps,
}: {
  drag: Drag;
  onAnswer: (outcome: Outcome, thrown?: { direction: ThrowDirection; x: number; y: number }) => void;
  taps: boolean;
}) {
  const start = useRef<{ x: number; y: number; t: number } | null>(null);
  /** The last two finger positions, for how fast it was moving on release. */
  const recent = useRef<{ x: number; y: number; t: number }[]>([]);
  const height = useRef(0);

  const track = (x: number, y: number, t: number) => {
    recent.current = [...recent.current.slice(-4), { x, y, t }];
  };

  const velocity = () => {
    const samples = recent.current;
    const last = samples[samples.length - 1];
    // Measured over the last ~80ms: one event is too jumpy, a whole drag too slow.
    const first = samples.find((sample) => last && last.t - sample.t <= 80) ?? samples[0];
    if (!first || !last || last.t <= first.t) return { vx: 0, vy: 0 };
    return { vx: (last.x - first.x) / (last.t - first.t), vy: (last.y - first.y) / (last.t - first.t) };
  };

  const springBack = () => {
    Animated.spring(drag.xy, { toValue: { x: 0, y: 0 }, friction: 6, tension: 120, useNativeDriver: false }).start();
    Animated.timing(drag.got, { toValue: 0, duration: 120, useNativeDriver: false }).start();
    Animated.timing(drag.pass, { toValue: 0, duration: 120, useNativeDriver: false }).start();
  };

  return (
    <View
      style={styles.hitAreas}
      onLayout={(event) => {
        height.current = event.nativeEvent.layout.height;
      }}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      // Nothing else on the round screen should take a drag away mid-gesture.
      onResponderTerminationRequest={() => false}
      onResponderGrant={(event) => {
        const { pageX, pageY, timestamp } = event.nativeEvent;
        drag.xy.stopAnimation();
        start.current = { x: pageX, y: pageY, t: timestamp };
        recent.current = [{ x: pageX, y: pageY, t: timestamp }];
      }}
      onResponderMove={(event) => {
        const from = start.current;
        if (!from) return;
        const { pageX, pageY, timestamp } = event.nativeEvent;
        track(pageX, pageY, timestamp);
        drag.xy.setValue({ x: pageX - from.x, y: pageY - from.y });
        updateStamps(drag, pageX - from.x, pageY - from.y);
      }}
      onResponderRelease={(event) => {
        const from = start.current;
        start.current = null;
        if (!from) return;
        const { pageX, pageY, locationY, timestamp } = event.nativeEvent;
        track(pageX, pageY, timestamp);
        const dx = pageX - from.x;
        const dy = pageY - from.y;
        const { vx, vy } = velocity();

        const thrown = throwOutcome(dx, dy, vx, vy);
        if (thrown) {
          onAnswer(thrown.outcome, { direction: thrown.direction, x: dx, y: dy });
          return;
        }
        const tapped = taps ? tapOutcome(dx, dy, timestamp - from.t, locationY, height.current) : null;
        if (tapped) onAnswer(tapped);
        springBack();
      }}
      onResponderTerminate={() => {
        start.current = null;
        springBack();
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
  pills: {
    position: 'absolute',
    top: 30,
    left: 52,
    right: 52,
    // Tally first, from the right; the rule wraps under it when both don't fit.
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    gap: 6,
  },
  tally: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: space.sm + 4,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(0,0,0,0.22)',
  },
  badge: {
    flexShrink: 1,
    // Pushed to the left edge, on the tally's line or the one under it.
    marginRight: 'auto',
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
  stamp: {
    position: 'absolute',
    top: '30%',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderWidth: 5,
    borderRadius: radius.md,
    backgroundColor: 'rgba(255,255,255,0.92)',
  },
  stampGot: { left: 24, borderColor: palette.greenDeep, transform: [{ rotate: '-14deg' }] },
  stampPass: { right: 24, borderColor: palette.orangeDeep, transform: [{ rotate: '14deg' }] },
  stampText: {
    fontFamily: font.display,
    fontSize: 34,
    lineHeight: 40,
    letterSpacing: 1,
    textTransform: 'uppercase',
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
