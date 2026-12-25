import { useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { useEffect, useRef, useState } from 'react';
import { Alert, Linking, Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MAX_VOICE_SECONDS } from '@/decks/types';
import { useHaptics } from '@/hooks/useHaptics';
import { t } from '@/i18n';
import { ensureMicrophone, playVoice, recordingToClip, setRecording, stopVoice, VOICE_RECORDING } from '@/media/voice';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { Text } from '@/ui/Text';
import { TopBar } from '@/ui/TopBar';
import { color, font, gutter, space } from '@/ui/tokens';

type Props = {
  /** The card being recorded for, shown so you know what to say. */
  cardText: string;
  /** The card's clip so far, if it has one. */
  existing: string | null;
  onSave: (clip: string | null) => void;
  onClose: () => void;
};

type Phase = 'idle' | 'recording' | 'saving';

/**
 * Records a voice clip for one card.
 *
 * Tap the big button to start, tap again to stop; it stops by itself at
 * MAX_VOICE_SECONDS. Mounted only while open, keyed by card, so each opening
 * starts from that card's own clip. Then play it back, record it again, or keep it. The
 * microphone is only asked for when you first tap record, never before.
 */
export function VoiceRecorder({ cardText, existing, onSave, onClose }: Props) {
  const recorder = useAudioRecorder(VOICE_RECORDING);
  const state = useAudioRecorderState(recorder, 100);
  const haptics = useHaptics();
  const [phase, setPhase] = useState<Phase>('idle');
  const [clip, setClip] = useState<string | null>(existing);
  const stopping = useRef(false);
  const limit = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearLimit = () => {
    if (limit.current) clearTimeout(limit.current);
    limit.current = null;
  };
  useEffect(() => clearLimit, []);

  const finish = async () => {
    clearLimit();
    if (stopping.current) return;
    stopping.current = true;
    setPhase('saving');
    try {
      await recorder.stop();
      const next = await recordingToClip(recorder.uri);
      if (next) {
        setClip(next);
        haptics.correct();
      } else {
        Alert.alert(t('voice.recorder.failedTitle'), t('voice.recorder.failedBody'));
      }
    } catch {
      Alert.alert(t('voice.recorder.failedTitle'), t('voice.recorder.failedBody'));
    } finally {
      await setRecording(false);
      stopping.current = false;
      setPhase('idle');
    }
  };

  const start = async () => {
    stopVoice();
    if (!(await ensureMicrophone())) {
      Alert.alert(t('voice.recorder.micOffTitle'), t('voice.recorder.micOffBody'), [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('voice.recorder.openSettings'), onPress: () => void Linking.openSettings() },
      ]);
      return;
    }
    try {
      await setRecording(true);
      await recorder.prepareToRecordAsync();
      recorder.record();
      haptics.select();
      setPhase('recording');
      // Stops by itself at the limit, so a clip can never outgrow a card.
      limit.current = setTimeout(() => void finish(), MAX_VOICE_SECONDS * 1000);
    } catch {
      await setRecording(false);
      Alert.alert(t('voice.recorder.failedTitle'), t('voice.recorder.failedBody'));
    }
  };

  const close = () => {
    clearLimit();
    stopVoice();
    if (phase === 'recording') {
      void recorder
        .stop()
        .catch(() => undefined)
        .finally(() => void setRecording(false));
      setPhase('idle');
    }
    onClose();
  };

  const recording = phase === 'recording';
  const seconds = recording ? Math.min(MAX_VOICE_SECONDS, state.durationMillis / 1000) : 0;
  const left = Math.max(0, Math.ceil(MAX_VOICE_SECONDS - seconds));

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={close} supportedOrientations={['portrait', 'landscape']}>
      <SafeAreaView style={styles.sheet} edges={['top', 'bottom', 'left', 'right']}>
        <View style={styles.column}>
          <TopBar leading="close" onLeading={close} leadingLabel={t('common.close')} title={t('voice.recorder.title')} />

          <View style={styles.body}>
            <Text variant="caption" tone="muted" align="center">
              {t('voice.recorder.sayIt')}
            </Text>
            <Text variant="display" align="center" numberOfLines={3}>
              {cardText.trim() || t('voice.recorder.untitledCard')}
            </Text>
            <Text variant="body" tone="muted" align="center">
              {t('voice.recorder.explainer', { seconds: MAX_VOICE_SECONDS })}
            </Text>

            <Pressable
              onPress={() => void (recording ? finish() : start())}
              disabled={phase === 'saving'}
              accessibilityRole="button"
              accessibilityLabel={recording ? t('voice.recorder.stopA11y') : t('voice.recorder.recordA11y')}
              style={({ pressed }) => [styles.shutter, recording && styles.shutterOn, pressed && styles.pressed]}
            >
              {recording ? <View style={styles.stopSquare} /> : <Icon name="mic" size={44} color={color.bone} weight={2.6} />}
            </Pressable>
            <Text style={styles.timer} accessibilityLiveRegion="polite">
              {recording ? t('voice.recorder.secondsLeft', { count: left }) : clip ? t('voice.recorder.ready') : t('voice.recorder.tapToRecord')}
            </Text>
          </View>

          <View style={styles.actions}>
            {clip && !recording ? (
              <View style={styles.row}>
                <Button label={t('voice.recorder.play')} icon="sound" onPress={() => playVoice(clip)} style={styles.grow} />
                <Button
                  label={t('voice.recorder.remove')}
                  icon="trash"
                  variant="ghost"
                  onPress={() => {
                    stopVoice();
                    setClip(null);
                  }}
                  style={styles.grow}
                />
              </View>
            ) : null}
            <Button
              label={t('voice.recorder.save')}
              variant="primary"
              size="lg"
              icon="check"
              disabled={recording || phase === 'saving' || clip === existing}
              onPress={() => {
                stopVoice();
                onSave(clip);
              }}
            />
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const SHUTTER = 108;

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: color.background },
  column: { flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center' },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md, paddingHorizontal: gutter },
  shutter: {
    width: SHUTTER,
    height: SHUTTER,
    borderRadius: SHUTTER / 2,
    marginTop: space.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.danger,
    borderWidth: 6,
    borderColor: color.surfaceRaised,
  },
  shutterOn: { borderColor: color.danger, backgroundColor: color.surface },
  stopSquare: { width: 34, height: 34, borderRadius: 8, backgroundColor: color.danger },
  pressed: { transform: [{ scale: 0.95 }] },
  timer: { fontFamily: font.heavy, fontSize: 17, lineHeight: 22, color: color.text, minHeight: 22 },
  actions: { gap: space.sm, paddingHorizontal: gutter, paddingBottom: space.md },
  row: { flexDirection: 'row', gap: space.sm },
  grow: { flex: 1 },
});
