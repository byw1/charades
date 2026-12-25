import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { POWER_UP_EMOJI, POWER_UPS, type PowerUpsLeft } from '@/game/powerUps';
import type { PowerUp, Team } from '@/game/types';
import { t, type MessageKey } from '@/i18n';
import { cardTextOn } from './contrast';
import { PopIn, Pulse } from './motion';
import { color, font, radius, space } from './tokens';

/**
 * The round screen's extras for speed run, hot potato, all-play cards and
 * power-ups. Kept out of the round screen itself, which already does a lot.
 *
 * Everything here is for the room, not the holder: in a forehead game the
 * holder cannot see the screen, so the buttons are for their friends.
 */

/**
 * Whether a freeze is holding the clock right now: the running stretch is
 * set to start in the future. Re-renders the moment it lets go, so the timer
 * bar starts moving again on time.
 */
export function useFrozen(runningSince: number | null, freezeUsed: boolean): boolean {
  /** The latest running stretch known to have started. */
  const [thawed, setThawed] = useState<number | null>(null);
  useEffect(() => {
    if (runningSince === null) return;
    const id = setTimeout(() => setThawed(runningSince), Math.max(0, runningSince - Date.now()) + 5);
    return () => clearTimeout(id);
  }, [runningSince]);
  return freezeUsed && runningSince !== null && thawed !== runningSince;
}

const POWER_UP_LABEL: Record<PowerUp, MessageKey> = {
  skip: 'games.play.skip',
  freeze: 'games.play.freeze',
  double: 'games.play.double',
};

/** One button per power-up, greyed out once it has been spent. */
export function PowerUpBar({
  left,
  onUse,
  bottom,
}: {
  left: PowerUpsLeft;
  onUse: (powerUp: PowerUp) => void;
  bottom: number;
}) {
  if (POWER_UPS.every((powerUp) => left[powerUp] <= 0)) return null;
  return (
    <View style={[styles.powerUps, { bottom }]} pointerEvents="box-none">
      {POWER_UPS.map((powerUp) => {
        const spent = left[powerUp] <= 0;
        const name = t(POWER_UP_LABEL[powerUp]);
        return (
          <Pressable
            key={powerUp}
            disabled={spent}
            onPress={() => onUse(powerUp)}
            style={({ pressed }) => [styles.powerUp, spent && styles.spent, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityState={{ disabled: spent }}
            accessibilityLabel={t('games.play.powerUpA11y', { name })}
            hitSlop={6}
          >
            <Text style={styles.powerUpText} allowFontScaling={false} numberOfLines={1}>
              {POWER_UP_EMOJI[powerUp]} {name}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * An all-play card: a banner across the top so the whole room knows it can
 * shout, and a button for each other team to claim it.
 */
export function AllPlayBar({ thieves, top, onSteal }: { thieves: readonly Team[]; top: number; onSteal: (teamId: string) => void }) {
  return (
    <>
      <View style={[styles.allPlay, { top }]} pointerEvents="none" accessibilityLiveRegion="polite">
        <Pulse>
          <View style={styles.allPlayPill}>
            <Text style={styles.allPlayText} allowFontScaling={false} numberOfLines={1}>
              {t('games.play.allPlay')}
            </Text>
          </View>
        </Pulse>
        <Text style={styles.allPlayHint} allowFontScaling={false} numberOfLines={1}>
          {t('games.play.allPlayHint')}
        </Text>
      </View>
      <View style={styles.steals} pointerEvents="box-none">
        {thieves.map((team) => (
          <Pressable
            key={team.id}
            onPress={() => onSteal(team.id)}
            style={({ pressed }) => [styles.steal, { backgroundColor: team.color }, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={t('games.play.stolenBy', { team: team.name })}
            hitSlop={6}
          >
            <Text style={[styles.stealText, { color: cardTextOn(team.color) }]} allowFontScaling={false} numberOfLines={1}>
              {t('games.play.stolenBy', { team: team.name })}
            </Text>
          </Pressable>
        ))}
      </View>
    </>
  );
}

/** A big banner that drops in for a moment: pass the phone, or a steal. */
export function Shout({ text, tint }: { text: string; tint: string }) {
  return (
    <View style={styles.shoutSpot} pointerEvents="none" accessibilityLiveRegion="assertive">
      <PopIn>
        <View style={[styles.shout, { backgroundColor: tint }]}>
          <Text style={[styles.shoutText, { color: cardTextOn(tint) }]} allowFontScaling={false} numberOfLines={2} adjustsFontSizeToFit>
            {text}
          </Text>
        </View>
      </PopIn>
    </View>
  );
}

/** A small pill for the room: cards to go, who holds the potato, a power-up waiting. */
export function RoomPill({ text, bottom }: { text: string; bottom: number }) {
  return (
    <View style={[styles.pillSpot, { bottom }]} pointerEvents="none" accessible={false}>
      <View style={styles.pill}>
        <Text style={styles.pillText} allowFontScaling={false} numberOfLines={1}>
          {text}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  powerUps: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: space.sm,
    zIndex: 6,
  },
  powerUp: {
    paddingHorizontal: space.sm + 4,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  spent: { opacity: 0.3 },
  pressed: { opacity: 0.7, transform: [{ scale: 0.96 }] },
  powerUpText: { fontFamily: font.heavy, fontSize: 15, lineHeight: 20, color: color.bone },
  allPlay: { position: 'absolute', left: 0, right: 0, alignItems: 'center', gap: 4, zIndex: 5 },
  allPlayPill: {
    paddingHorizontal: space.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: color.ink,
  },
  allPlayText: { fontFamily: font.display, fontSize: 22, lineHeight: 28, color: '#FFE500' },
  allPlayHint: { fontFamily: font.heavy, fontSize: 14, lineHeight: 18, color: color.bone, textShadowColor: 'rgba(0,0,0,0.5)', textShadowRadius: 4 },
  steals: {
    position: 'absolute',
    left: space.md,
    right: space.md,
    top: '62%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: space.sm,
    zIndex: 6,
  },
  steal: {
    paddingHorizontal: space.md,
    paddingVertical: 10,
    borderRadius: radius.pill,
    borderWidth: 3,
    borderColor: color.ink,
  },
  stealText: { fontFamily: font.heavy, fontSize: 16, lineHeight: 20 },
  shoutSpot: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', zIndex: 8 },
  shout: {
    maxWidth: '86%',
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    borderRadius: radius.lg,
    borderWidth: 4,
    borderColor: color.ink,
    transform: [{ rotate: '-4deg' }],
  },
  shoutText: { fontFamily: font.display, fontSize: 44, lineHeight: 50, textAlign: 'center' },
  pillSpot: { position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: 4 },
  pill: {
    paddingHorizontal: space.sm + 4,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  pillText: { fontFamily: font.heavy, fontSize: 16, lineHeight: 22, color: color.bone },
});
