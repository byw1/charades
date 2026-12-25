import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { makeRoundId } from '@/game/ids';
import { whoseTurn } from '@/game/session';
import { SPEED_RUN_CARDS } from '@/game/speedRun';
import { phaseInfo } from '@/game/threeRounds';
import { twistById } from '@/game/twists';
import type { Session } from '@/game/types';
import { useHaptics } from '@/hooks/useHaptics';
import { useRoundScreenMode } from '@/hooks/useRoundScreenMode';
import { useSessionStore } from '@/hooks/useSessionStore';
import { useSettings } from '@/hooks/useSettings';
import { useSounds } from '@/hooks/useSounds';
import { t } from '@/i18n';
import { phaseRule, phaseTitle, teamName, twistRule, twistTitle } from '@/i18n/gameText';
import { cardTextOn } from '@/ui/contrast';
import { fitCardText, type Fit } from '@/ui/fitText';
import { useLayout } from '@/ui/layout';
import { Mascot } from '@/ui/Mascot';
import { PopIn } from '@/ui/motion';
import { color, font, palette, space } from '@/ui/tokens';

const COUNT_FROM = 3;
const TICK_MS = 800;

/**
 * Who is up, then 3-2-1.
 *
 * The countdown is the moment the phone goes to the forehead, so it is large
 * enough to read while it is moving and each beat is a haptic — the holder will
 * not be looking at the screen by the time it hits one. The screen takes the
 * team's colour so the room knows whose turn it is at a glance.
 */
export default function RoundIntroScreen() {
  const router = useRouter();
  const haptics = useHaptics();

  const session = useSessionStore((s) => s.session);
  const beginRound = useSessionStore((s) => s.beginRound);
  const settings = useSettings();
  const sound = useSounds();

  const [count, setCount] = useState(COUNT_FROM);
  // Upright, everything stacks; sideways it reads left to right.
  const { landscape, width } = useLayout();
  const upright = !landscape;
  // Upright the headline gets the full width under the mascot, which is
  // narrower than its fixed size assumed: a long name broke mid-word. It is
  // fitted to that width instead. Sideways it shares a row and shrinks to fit.
  const fitWho = (text: string) =>
    upright ? fitCardText(text, width - space.xl * 2, 120, { maxSize: 46, minSize: 26, maxLines: 2, lineHeight: 1.04 }) : null;
  const [ready, setReady] = useState(false);

  useRoundScreenMode();

  // Opens the round for whoever is up. Not persisted until the round
  // completes, so quitting here leaves the session where it was.
  // A brand-new player's first round is a short warm-up. Read once, here: the
  // round is opened once and its length fixed with it.
  const [warmUp] = useState(() => !settings.warmedUp);
  useEffect(() => {
    beginRound(makeRoundId(), new Date().toISOString(), undefined, { warmUp });
  }, [beginRound, warmUp]);

  const opened = session?.rounds.some((round) => round.endedAt === null) ?? false;
  const warmUpSeconds = useSessionStore((s) =>
    s.session?.rounds.some((round) => round.endedAt === null && round.warmUp) ? Math.round(s.roundState.durationMs / 1_000) : null,
  );
  const notice = session ? announcement(session) : null;
  // A twist or a new phase is read out before the phone goes up, so the
  // countdown waits for a tap rather than racing the room through the rule.
  const counting = opened && (!notice || ready);

  useEffect(() => {
    if (!counting) return;
    haptics.countdownTick();
    sound('tick');

    const id = setInterval(() => {
      setCount((current) => {
        if (current <= 1) {
          clearInterval(id);
          sound('go');
          router.replace('/round/play');
          return 0;
        }
        haptics.countdownTick();
        sound('tick');
        return current - 1;
      });
    }, TICK_MS);

    return () => clearInterval(id);
  }, [counting, haptics, router, sound]);

  const turn = session ? whoseTurn(session) : null;
  const teams = session?.teams.length ?? 0;
  const background = teams > 1 && turn ? turn.team.color : palette.purple;
  const ink = cardTextOn(background);
  const teamLabel = teams > 1 && turn && session ? teamName(turn.team, session.teams) : null;
  // Hot potato is played with the phone in hand, where the clue-giver can see it.
  const hotPotato = session?.settings.mode === 'hotPotato';
  const who = turn?.playerName
    ? t('round.intro.youreUp', { name: turn.playerName })
    : hotPotato
      ? t('games.intro.hotPotatoWho')
      : t('round.intro.phoneOnForehead');

  if (notice && !ready) {
    return (
      <Pressable
        style={[styles.screen, { backgroundColor: color.ink }]}
        onPress={() => {
          haptics.select();
          setReady(true);
        }}
        accessibilityRole="button"
        accessibilityLabel={t('round.intro.noticeA11y', { overline: notice.overline, title: notice.title, rule: notice.rule })}
      >
        <SafeAreaView style={[styles.safe, upright && styles.safeUpright]}>
          <PopIn style={styles.noticeSticker}>
            <Text style={styles.noticeEmoji} allowFontScaling={false}>
              {notice.emoji}
            </Text>
          </PopIn>
          <View style={[styles.copy, upright && styles.copyUpright]}>
            <View style={[styles.teamPill, { backgroundColor: notice.tint }]}>
              <Text style={[styles.team, { color: color.ink }]} allowFontScaling={false}>
                {notice.overline}
              </Text>
            </View>
            <Headline fit={fitWho(notice.title)} color={color.bone} upright={upright}>
              {notice.title}
            </Headline>
            <Text style={[styles.rule, { color: color.bone }, upright && styles.centred]}>{notice.rule}</Text>
            <Text style={[styles.hint, { color: notice.tint }, upright && styles.centred]}>{t('round.intro.tapWhenReady')}</Text>
          </View>
        </SafeAreaView>
      </Pressable>
    );
  }

  return (
    <Pressable
      style={[styles.screen, { backgroundColor: background }]}
      // Skipping is deliberate rather than accidental: some groups are ready
      // before the app is, and waiting out three seconds every round grates.
      onPress={() => router.replace('/round/play')}
      accessibilityRole="button"
      accessibilityLabel={t('round.intro.countdownA11y', { who, count })}
    >
      <View style={[styles.blob, { backgroundColor: ink === color.bone ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)' }]} />
      <SafeAreaView style={[styles.safe, upright && styles.safeUpright]}>
        <PopIn style={styles.sticker}>
          <Mascot size={150} mood="excited" />
        </PopIn>

        <View style={[styles.copy, upright && styles.copyUpright]}>
          {teamLabel ? (
            <View style={[styles.teamPill, { backgroundColor: ink }]}>
              <Text style={[styles.team, { color: background }]} allowFontScaling={false}>
                {teamLabel}
              </Text>
            </View>
          ) : null}
          <Headline fit={fitWho(who)} color={ink} upright={upright}>
            {who}
          </Headline>
          {warmUpSeconds !== null ? (
            <View style={[styles.teamPill, { backgroundColor: palette.yellow }]}>
              <Text style={[styles.team, { color: color.ink }]} allowFontScaling={false}>
                {t('round.intro.warmUp', { seconds: warmUpSeconds })}
              </Text>
            </View>
          ) : null}
          <Text style={[styles.hint, { color: ink }, upright && styles.centred]}>
            {hotPotato
              ? t('games.intro.hotPotatoHint')
              : settings.inputMode === 'tilt'
              ? t('round.intro.hintTilt')
              : settings.inputMode === 'swipe'
                ? t('round.intro.hintSwipe')
                : t('round.intro.hintTap')}
          </Text>
        </View>

        <View style={[styles.ring, { borderColor: ink }]}>
          {count > 0 ? (
            <PopIn key={count}>
              <Text style={[styles.count, { color: ink }]} allowFontScaling={false}>
                {count}
              </Text>
            </PopIn>
          ) : null}
        </View>
      </SafeAreaView>
    </Pressable>
  );
}

/** Whose turn it is, or the rule coming up: the biggest words before the round. */
function Headline({ children, fit, color: tint, upright }: { children: string; fit: Fit | null; color: string; upright: boolean }) {
  return (
    <Text
      style={[
        styles.who,
        { color: tint },
        fit && { fontSize: fit.fontSize, lineHeight: fit.lineHeight, letterSpacing: fit.fontSize * -0.032 },
        upright && styles.centred,
      ]}
      allowFontScaling={false}
      numberOfLines={fit ? fit.lines.length : 2}
      adjustsFontSizeToFit
      minimumFontScale={0.6}
      accessibilityLabel={children}
    >
      {fit ? fit.lines.join('\n') : children}
    </Text>
  );
}

type Notice = { emoji: string; overline: string; title: string; rule: string; tint: string };

/**
 * What the room needs to hear before this round, if anything: a new phase in
 * three-round mode, a chaos twist, or the banned-words rule on the first round.
 */
function announcement(session: Session): Notice | null {
  const open = session.rounds.find((round) => round.endedAt === null);
  if (!open) return null;

  if (open.phase) {
    const firstOfPhase = !session.rounds.some((round) => round.endedAt !== null && round.phase === open.phase);
    if (!firstOfPhase) return null;
    const info = phaseInfo(open.phase);
    return { emoji: info.emoji, overline: t('round.intro.phaseOverline', { phase: info.phase }), title: phaseTitle(info.phase), rule: phaseRule(info.phase), tint: palette.yellow };
  }

  const twist = twistById(open.twist);
  if (twist) {
    return { emoji: twist.emoji, overline: t('round.intro.chaosOverline'), title: twistTitle(twist.id), rule: twistRule(twist.id), tint: palette.pink };
  }

  const first = session.rounds.length === 1;
  if (first && session.settings.mode === 'taboo') {
    return {
      emoji: '🚫',
      overline: t('round.intro.bannedOverline'),
      title: t('round.intro.bannedTitle'),
      rule: t('round.intro.bannedRule'),
      tint: palette.red,
    };
  }

  if (first) return firstRoundNotice(session);
  return null;
}

/** The new game types and house rules, explained once, before the first round. */
function firstRoundNotice(session: Session): Notice | null {
  const { mode, allPlay, powerUps } = session.settings;
  if (mode === 'speedRun') {
    return {
      emoji: '🏁',
      overline: t('games.intro.speedRunOverline'),
      title: t('games.intro.speedRunTitle', { count: SPEED_RUN_CARDS }),
      rule: t('games.intro.speedRunRule', { count: SPEED_RUN_CARDS }),
      tint: palette.yellow,
    };
  }
  if (mode === 'hotPotato') {
    return {
      emoji: '🥔',
      overline: t('games.intro.hotPotatoOverline'),
      title: t('games.intro.hotPotatoTitle'),
      rule: t(session.teams.length > 1 ? 'games.intro.hotPotatoRule' : 'games.intro.hotPotatoRuleSolo'),
      tint: palette.orange,
    };
  }
  if (allPlay && session.teams.length > 1) {
    return {
      emoji: '⚡',
      overline: t('games.intro.allPlayOverline'),
      title: t('games.intro.allPlayTitle'),
      rule: t('games.intro.allPlayRule'),
      tint: palette.yellow,
    };
  }
  if (powerUps) {
    return {
      emoji: '🎒',
      overline: t('games.intro.powerUpsOverline'),
      title: t('games.intro.powerUpsTitle'),
      rule: t('games.intro.powerUpsRule'),
      tint: palette.green,
    };
  }
  return null;
}

const styles = StyleSheet.create({
  screen: { flex: 1, overflow: 'hidden' },
  blob: { position: 'absolute', width: 520, height: 520, borderRadius: 260, top: -260, right: -120 },
  safe: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.lg,
    paddingHorizontal: space.xl,
  },
  safeUpright: { flexDirection: 'column', gap: space.xl },
  copyUpright: { flexGrow: 0, flexShrink: 0, flexBasis: 'auto', alignItems: 'center' },
  centred: { textAlign: 'center' },
  sticker: { transform: [{ rotate: '-8deg' }] },
  copy: { flex: 1, gap: space.sm, alignItems: 'flex-start' },
  teamPill: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 },
  team: { fontFamily: font.heavy, fontSize: 15, lineHeight: 20 },
  who: { fontFamily: font.display, fontSize: 46, lineHeight: 48, letterSpacing: -1.5 },
  hint: { fontFamily: font.bold, fontSize: 16, lineHeight: 22, opacity: 0.85 },
  ring: {
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: { fontFamily: font.display, fontSize: 84, lineHeight: 96 },
  noticeSticker: { transform: [{ rotate: '-8deg' }], width: 150, alignItems: 'center' },
  noticeEmoji: { fontSize: 110, lineHeight: 130 },
  rule: { fontFamily: font.bold, fontSize: 19, lineHeight: 26, opacity: 0.92 },
});
