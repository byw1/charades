import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import { useReducedMotion } from '@/hooks/useReducedMotion';

export type PopInProps = {
  children: ReactNode;
  /** Stagger siblings by giving each a slightly later delay. */
  delay?: number;
  /** Where it springs from: a small scale for a pop, a drop for lists. */
  from?: 'pop' | 'rise';
  style?: StyleProp<ViewStyle>;
};

/**
 * Springs its children in on mount.
 *
 * The app's entrance. A slight overshoot gives things a bit of bounce without
 * slowing anyone down — everything lands within about a third of a second.
 * With reduced motion on, children simply appear.
 */
export function PopIn({ children, delay = 0, from = 'pop', style }: PopInProps) {
  const reduced = useReducedMotion();
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduced) {
      progress.setValue(1);
      return;
    }

    const animation = Animated.spring(progress, {
      toValue: 1,
      delay,
      friction: 6,
      tension: 120,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [delay, progress, reduced]);

  const transform =
    from === 'pop'
      ? [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) }]
      : [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }];

  return (
    <Animated.View
      style={[
        style,
        {
          opacity: progress.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }),
          transform,
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/**
 * A gentle, endless pulse, for the one thing on a screen that wants a tap.
 */
export function Pulse({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  const [value] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduced) return;

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(value, {
          toValue: 1,
          duration: 700,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(value, {
          toValue: 0,
          duration: 700,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reduced, value]);

  return (
    <Animated.View
      style={[
        style,
        { transform: [{ scale: value.interpolate({ inputRange: [0, 1], outputRange: [1, 1.04] }) }] },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/**
 * Drifts its children gently up and down forever, like a sticker in water.
 * Give neighbours different `delay`s so they don't bob in step.
 */
export function Float({
  children,
  delay = 0,
  distance = 6,
  style,
}: {
  children: ReactNode;
  delay?: number;
  distance?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const reduced = useReducedMotion();
  const [value] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduced) return;

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(value, { toValue: 1, duration: 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(value, { toValue: 0, duration: 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    const start = setTimeout(() => loop.start(), delay);
    return () => {
      clearTimeout(start);
      loop.stop();
    };
  }, [delay, reduced, value]);

  return (
    <Animated.View
      style={[
        style,
        {
          transform: [
            { translateY: value.interpolate({ inputRange: [0, 1], outputRange: [0, -distance] }) },
            { rotate: value.interpolate({ inputRange: [0, 1], outputRange: ['-3deg', '3deg'] }) },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/**
 * Deals a card onto the screen: it drops in from slightly above, a touch
 * small, and snaps to size. Give it a new `key` per card so each one deals.
 *
 * Quick on purpose. The word is readable from the first frame and settled in
 * about 200ms, so a fast room never waits on the animation.
 */
export function CardEnter({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  const [value] = useState(() => new Animated.Value(reduced ? 1 : 0));

  useEffect(() => {
    if (reduced) return;
    const animation = Animated.spring(value, { toValue: 1, friction: 7, tension: 260, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [reduced, value]);

  return (
    <Animated.View
      style={[
        style,
        {
          opacity: value.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0.4, 1, 1] }),
          transform: [
            { translateY: value.interpolate({ inputRange: [0, 1], outputRange: [-36, 0] }) },
            { scale: value.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/**
 * Throws an answered card off the screen with a little spin, so every answer
 * feels physical. A card the holder dragged leaves from where the finger let
 * go and keeps going the way it was thrown; otherwise it goes up or down from
 * the middle. Sits over the next card as it deals in, and tells the caller
 * when it has gone so it can be unmounted.
 *
 * With reduced motion on, the card simply goes.
 */
export function CardExit({
  children,
  direction,
  from,
  onDone,
}: {
  children: ReactNode;
  direction: 'up' | 'down' | 'left' | 'right';
  /** Where a dragged card was let go, in points from its resting place. */
  from?: { x: number; y: number };
  onDone: () => void;
}) {
  const reduced = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const [value] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduced) {
      onDone();
      return;
    }
    const animation = Animated.timing(value, {
      toValue: 1,
      duration: from ? 240 : 300,
      easing: from ? Easing.out(Easing.quad) : Easing.in(Easing.quad),
      useNativeDriver: true,
    });
    animation.start(({ finished }) => {
      if (finished) onDone();
    });
    return () => animation.stop();
    // Runs once per card: a new onDone each render must not restart the throw.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced, value]);

  if (reduced) return null;
  const start = from ?? { x: 0, y: 0 };
  const across = direction === 'left' || direction === 'right';
  const sign = direction === 'up' || direction === 'left' ? -1 : 1;
  // Off the far edge, carrying on along the line the finger drew.
  const endX = across ? sign * width * 1.4 : start.x * 1.5;
  const endY = across ? start.y * 1.5 : sign * height * 1.2;
  const startTurn = dragTurn(start.x, width);
  const endTurn = across ? sign * 24 : sign * 9;

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        {
          transform: [
            { translateX: value.interpolate({ inputRange: [0, 1], outputRange: [start.x, endX] }) },
            { translateY: value.interpolate({ inputRange: [0, 1], outputRange: [start.y, endY] }) },
            { rotate: value.interpolate({ inputRange: [0, 1], outputRange: [`${startTurn}deg`, `${endTurn}deg`] }) },
            { scale: value.interpolate({ inputRange: [0, 1], outputRange: [1, 0.9] }) },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/** How far a card leans while dragged sideways, in degrees: up to 15 either way. */
export function dragTurn(dx: number, width: number): number {
  if (width <= 0) return 0;
  return Math.max(-15, Math.min(15, (dx / width) * 30));
}
