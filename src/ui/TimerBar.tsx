import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { color } from './tokens';

export type TimerBarProps = {
  /** Total round length. */
  durationMs: number;
  /** Running time already banked before the current stretch. */
  bankedMs: number;
  /** When the current running stretch began, or null while the clock is stopped. */
  runningSince: number | null;
  /** Turns the bar yellow and makes it throb in the closing seconds. */
  warning?: boolean;
  /** Distance from the top edge. Upright it has to clear the Dynamic Island. */
  top?: number;
};

/**
 * A thin bar along the top edge, like a story's progress — not a number.
 *
 * It must not compete with the word. A bar reads as "how much is left" from
 * across the room without anyone parsing digits, and the holder cannot see it
 * anyway.
 *
 * The bar runs itself on the native side: it is told when the clock started
 * and how much was left, and slides to empty on its own. The round screen
 * never has to redraw to move it, which keeps the card perfectly still and the
 * JavaScript thread free for the tilt sensor.
 */
export function TimerBar({ durationMs, bankedMs, runningSince, warning = false, top }: TimerBarProps) {
  const reduced = useReducedMotion();
  const [fill] = useState(() => new Animated.Value(1));
  const [throb] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (durationMs <= 0) {
      fill.setValue(0);
      return;
    }
    const spent = bankedMs + (runningSince === null ? 0 : Math.max(0, Date.now() - runningSince));
    const left = Math.max(0, durationMs - spent);
    fill.setValue(left / durationMs);
    if (runningSince === null || left === 0) return;

    const run = Animated.timing(fill, { toValue: 0, duration: left, easing: Easing.linear, useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [bankedMs, durationMs, fill, runningSince]);

  useEffect(() => {
    if (!warning || reduced || runningSince === null) {
      throb.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(throb, { toValue: 1, duration: 250, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(throb, { toValue: 0, duration: 750, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reduced, runningSince, throb, warning]);

  return (
    <View style={[styles.wrap, top !== undefined && { top }]} pointerEvents="none">
      <Animated.View
        style={[styles.track, { transform: [{ scaleY: throb.interpolate({ inputRange: [0, 1], outputRange: [1, 1.8] }) }] }]}
      >
        <Animated.View
          style={[
            styles.fill,
            { backgroundColor: warning ? color.brand : color.bone, transform: [{ scaleX: fill }] },
          ]}
        />
      </Animated.View>
    </View>
  );
}

export const TIMER_BAR_HEIGHT = 6;

const styles = StyleSheet.create({
  wrap: { position: 'absolute', top: 14, left: 52, right: 52, zIndex: 5 },
  track: { height: TIMER_BAR_HEIGHT, borderRadius: 3, backgroundColor: 'rgba(0,0,0,0.25)', overflow: 'hidden' },
  // Scaled from its left edge, so it empties toward the start like a fuse.
  fill: { height: '100%', width: '100%', borderRadius: 3, transformOrigin: 'left' },
});
