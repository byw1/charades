import { useRef, useState } from 'react';
import { Animated, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { throwOutcome } from '@/game/swipe';
import type { Outcome } from '@/game/types';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { t } from '@/i18n';
import { dragTurn } from './motion';
import { color, font, palette } from './tokens';

const CARD_WIDTH = 220;
const CARD_HEIGHT = 150;

/**
 * A card to throw on the how-to-play story, so the first throw anyone makes
 * is a safe one: they learn which way scores before a real round.
 *
 * It uses the same throw rules as the round (src/game/swipe): drag it far
 * enough or flick it, right or up for got it, left or down to pass. Anything
 * less and it springs back. After a throw it flies off and a fresh card
 * pops back, so it can be tried as often as anyone likes.
 */
export function PracticeCard({ onThrow }: { onThrow: (outcome: Outcome) => void }) {
  const { width, height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const [xy] = useState(() => new Animated.ValueXY({ x: 0, y: 0 }));
  const [scale] = useState(() => new Animated.Value(1));
  const [dx, setDx] = useState(0);
  const start = useRef<{ x: number; y: number } | null>(null);
  const recent = useRef<{ x: number; y: number; t: number }[]>([]);

  const velocity = () => {
    const samples = recent.current;
    const last = samples[samples.length - 1];
    const first = samples.find((sample) => last && last.t - sample.t <= 80) ?? samples[0];
    if (!first || !last || last.t <= first.t) return { vx: 0, vy: 0 };
    return { vx: (last.x - first.x) / (last.t - first.t), vy: (last.y - first.y) / (last.t - first.t) };
  };

  const springBack = () => {
    setDx(0);
    Animated.spring(xy, { toValue: { x: 0, y: 0 }, friction: 6, tension: 120, useNativeDriver: false }).start();
  };

  const comeBack = () => {
    xy.setValue({ x: 0, y: 0 });
    setDx(0);
    if (reduced) return;
    scale.setValue(0.6);
    Animated.spring(scale, { toValue: 1, friction: 6, tension: 120, useNativeDriver: false }).start();
  };

  const flyOff = (direction: 'up' | 'down' | 'left' | 'right') => {
    if (reduced) {
      comeBack();
      return;
    }
    const to = {
      up: { x: 0, y: -height },
      down: { x: 0, y: height },
      left: { x: -width, y: 0 },
      right: { x: width, y: 0 },
    }[direction];
    Animated.timing(xy, { toValue: to, duration: 220, useNativeDriver: false }).start(() => comeBack());
  };

  const rotate = `${dragTurn(dx, width)}deg`;

  return (
    <Animated.View
      style={[styles.card, { transform: [...xy.getTranslateTransform(), { rotate }, { scale }] }]}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(event) => {
        const { pageX, pageY, timestamp } = event.nativeEvent;
        xy.stopAnimation();
        start.current = { x: pageX, y: pageY };
        recent.current = [{ x: pageX, y: pageY, t: timestamp }];
      }}
      onResponderMove={(event) => {
        const from = start.current;
        if (!from) return;
        const { pageX, pageY, timestamp } = event.nativeEvent;
        recent.current = [...recent.current.slice(-4), { x: pageX, y: pageY, t: timestamp }];
        xy.setValue({ x: pageX - from.x, y: pageY - from.y });
        setDx(pageX - from.x);
      }}
      onResponderRelease={(event) => {
        const from = start.current;
        start.current = null;
        if (!from) return;
        const { pageX, pageY, timestamp } = event.nativeEvent;
        recent.current = [...recent.current.slice(-4), { x: pageX, y: pageY, t: timestamp }];
        const { vx, vy } = velocity();
        const thrown = throwOutcome(pageX - from.x, pageY - from.y, vx, vy);
        if (!thrown) {
          springBack();
          return;
        }
        flyOff(thrown.direction);
        onThrow(thrown.outcome);
      }}
      onResponderTerminate={() => {
        start.current = null;
        springBack();
      }}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={t('welcome.controls.swipe.cardA11y')}
      accessibilityActions={[
        { name: 'increment', label: t('round.play.gotIt') },
        { name: 'decrement', label: t('round.play.pass') },
      ]}
      onAccessibilityAction={(event) => onThrow(event.nativeEvent.actionName === 'increment' ? 'correct' : 'pass')}
    >
      <View style={styles.arrows} pointerEvents="none">
        <Text style={[styles.arrow, { color: palette.orangeDeep }]} allowFontScaling={false}>
          ←
        </Text>
        <Text style={styles.word} allowFontScaling={false} numberOfLines={2} adjustsFontSizeToFit>
          {t('welcome.controls.swipe.card')}
        </Text>
        <Text style={[styles.arrow, { color: palette.greenDeep }]} allowFontScaling={false}>
          →
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    borderRadius: 24,
    backgroundColor: color.bone,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  arrows: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14 },
  arrow: { fontFamily: font.display, fontSize: 34, lineHeight: 40 },
  word: { flex: 1, fontFamily: font.display, fontSize: 26, lineHeight: 30, color: color.ink, textAlign: 'center' },
});
