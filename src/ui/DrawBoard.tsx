import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import type { PoolCard } from '@/game/cardDrawer';
import { strokePath, type Stroke } from '@/game/draw';
import type { Outcome } from '@/game/types';
import { t } from '@/i18n';
import { CardFace } from '@/ui/CardFace';
import { Icon } from '@/ui/Icon';
import { Tap } from '@/ui/Tap';
import { color, font, palette, radius, space } from '@/ui/tokens';

const INK = color.ink;
const STROKE_WIDTH = 7;
/** Points closer than this to the last one add nothing a finger can see. */
const MIN_STEP = 2;

/**
 * Draw mode's round screen: a sheet of paper for the clue-giver to sketch
 * the card on, with the word itself hidden until they hold the eye down.
 *
 * The phone faces the team the whole round, so the word is never left on
 * screen. Every new card starts on a clean sheet: keyed per card by its
 * parent, so the strokes go with it.
 *
 * Got it and Pass are ordinary buttons here. The drawer can see the screen,
 * and a finger on the paper is drawing, not answering.
 */
export function DrawBoard({
  card,
  accentColor,
  onAnswer,
  enabled,
  topInset,
}: {
  card: PoolCard;
  accentColor: string;
  onAnswer: (outcome: Outcome) => void;
  /** Off once the round ends, so a last stroke can't answer anything. */
  enabled: boolean;
  /** Room left at the top for the timer and the room's pills. */
  topInset: number;
}) {
  const insets = useSafeAreaInsets();
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [current, setCurrent] = useState<Stroke | null>(null);
  const drawing = useRef<Stroke | null>(null);
  // Touches are placed by where they are on the screen, less where the paper
  // is. A touch's own location is relative to whatever is under the finger,
  // which is a line already drawn as often as it is the paper.
  const paper = useRef<View>(null);
  const origin = useRef({ x: 0, y: 0 });
  const measure = () =>
    paper.current?.measureInWindow((x, y) => {
      origin.current = { x, y };
    });
  const [peeking, setPeeking] = useState(false);

  const addPoint = (pageX: number, pageY: number) => {
    const stroke = drawing.current;
    if (!stroke) return;
    const x = pageX - origin.current.x;
    const y = pageY - origin.current.y;
    const last = stroke[stroke.length - 1];
    if (last && Math.hypot(last.x - x, last.y - y) < MIN_STEP) return;
    stroke.push({ x, y });
    setCurrent([...stroke]);
  };

  const finish = () => {
    const stroke = drawing.current;
    drawing.current = null;
    setCurrent(null);
    if (stroke && stroke.length > 0) setStrokes((done) => [...done, stroke]);
  };

  return (
    <View style={[styles.board, { paddingTop: topInset }]}>
      <View
        ref={paper}
        onLayout={measure}
        style={styles.paper}
        onStartShouldSetResponder={() => enabled}
        onMoveShouldSetResponder={() => enabled}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(event) => {
          const { pageX, pageY } = event.nativeEvent;
          drawing.current = [];
          addPoint(pageX, pageY);
        }}
        onResponderMove={(event) => addPoint(event.nativeEvent.pageX, event.nativeEvent.pageY)}
        onResponderRelease={finish}
        onResponderTerminate={finish}
        accessible
        accessibilityLabel={t('round.play.canvasA11y')}
      >
        <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" pointerEvents="none">
          {strokes.map((stroke, index) => (
            <Path key={index} d={strokePath(stroke)} stroke={INK} strokeWidth={STROKE_WIDTH} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          ))}
          {current ? (
            <Path d={strokePath(current)} stroke={INK} strokeWidth={STROKE_WIDTH} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          ) : null}
        </Svg>

        {/* The word, only while the eye is held. */}
        {peeking ? (
          <View style={styles.peek} pointerEvents="none">
            <CardFace text={card.text} accentColor={accentColor} note={card.note} image={card.image} />
          </View>
        ) : null}

        <View style={styles.tools}>
          <Tap
            onPress={() => setStrokes((done) => done.slice(0, -1))}
            disabled={strokes.length === 0}
            contentStyle={[styles.tool, styles.plain]}
            accessibilityLabel={t('round.play.undo')}
          >
            <Icon name="back" size={20} color={color.ink} weight={3} />
          </Tap>
          <Tap
            onPress={() => setStrokes([])}
            disabled={strokes.length === 0}
            contentStyle={[styles.tool, styles.plain]}
            accessibilityLabel={t('round.play.clear')}
          >
            <Icon name="trash" size={20} color={color.ink} weight={3} />
          </Tap>
        </View>
      </View>

      <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, space.sm) }]}>
        <Pressable
          onPressIn={() => setPeeking(true)}
          onPressOut={() => setPeeking(false)}
          style={({ pressed }) => [styles.tool, styles.eye, pressed && styles.eyePressed]}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('round.play.peek')}
          accessibilityHint={t('round.play.peekA11y')}
        >
          <Icon name={peeking ? 'eyeOff' : 'eye'} size={22} color={color.ink} weight={3} />
          <Text style={styles.toolText} allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit>
            {t('round.play.peek')}
          </Text>
        </Pressable>
        <Tap
          onPress={() => onAnswer('pass')}
          disabled={!enabled}
          contentStyle={[styles.answer, { backgroundColor: palette.orange }]}
          accessibilityLabel={t('round.play.pass')}
        >
          <Icon name="pass" size={20} color={color.ink} weight={3} />
          <Text style={styles.answerText} allowFontScaling={false} numberOfLines={1}>
            {t('round.play.pass')}
          </Text>
        </Tap>
        <Tap
          onPress={() => onAnswer('correct')}
          disabled={!enabled}
          contentStyle={[styles.answer, { backgroundColor: palette.green }]}
          accessibilityLabel={t('round.play.gotIt')}
        >
          <Icon name="check" size={20} color={color.ink} weight={3.5} />
          <Text style={styles.answerText} allowFontScaling={false} numberOfLines={1}>
            {t('round.play.gotIt')}
          </Text>
        </Tap>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  board: { flex: 1, backgroundColor: color.ink },
  paper: {
    flex: 1,
    marginHorizontal: space.sm,
    marginTop: space.sm,
    borderRadius: radius.lg,
    backgroundColor: color.bone,
    overflow: 'hidden',
  },
  peek: { ...StyleSheet.absoluteFill },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.sm,
    paddingTop: space.sm,
  },
  tools: { position: 'absolute', top: space.sm, right: space.sm, flexDirection: 'row', gap: space.xs },
  tool: {
    height: 48,
    minWidth: 48,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  plain: { backgroundColor: 'rgba(0,0,0,0.08)' },
  eye: { flex: 1, backgroundColor: palette.yellow, paddingHorizontal: space.md },
  eyePressed: { opacity: 0.8 },
  toolText: { fontFamily: font.heavy, fontSize: 15, lineHeight: 20, color: color.ink, flexShrink: 1 },
  answer: {
    height: 48,
    borderRadius: radius.pill,
    paddingHorizontal: space.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  answerText: { fontFamily: font.heavy, fontSize: 16, lineHeight: 20, color: color.ink },
});
