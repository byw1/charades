import * as Clipboard from 'expo-clipboard';
import { File, Paths } from 'expo-file-system';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { deckFileName, deckLink, measure, QR_ERROR_CORRECTION, type ShareSize } from '@/decks/share';
import type { StoredDeck } from '@/decks/types';
import { useDatabase } from '@/hooks/useDatabase';
import { useHaptics } from '@/hooks/useHaptics';
import { t } from '@/i18n';
import { getDeck } from '@/storage/deckRepo';
import { Loader } from '@/ui/Loader';
import { Button } from '@/ui/Button';
import { EmptyState } from '@/ui/EmptyState';
import { Mascot } from '@/ui/Mascot';
import { PopIn } from '@/ui/motion';
import { QrCode } from '@/ui/QrCode';
import { Screen } from '@/ui/Screen';
import { ChatLine } from '@/ui/Social';
import { Text } from '@/ui/Text';
import { TopBar } from '@/ui/TopBar';
import { color, gutter, radius, space } from '@/ui/tokens';

/**
 * Share a deck.
 *
 * Target: someone builds a deck of inside jokes and seven people have it in
 * under thirty seconds. A QR on screen is the fastest path for people in the
 * same room, which is where this game is played, so it leads.
 */
export default function ShareDeckScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const database = useDatabase();
  const haptics = useHaptics();
  const { width } = useWindowDimensions();

  const [deck, setDeck] = useState<StoredDeck | null>(null);
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (database.status !== 'ready' || !id) return;

    let cancelled = false;
    void (async () => {
      const loaded = await getDeck(database.db, id);
      if (cancelled) return;
      if (loaded) setDeck(loaded);
      else setMissing(true);
    })();

    return () => {
      cancelled = true;
    };
  }, [database, id]);

  const size: ShareSize | null = useMemo(() => (deck ? measure(deck) : null), [deck]);

  const top = <TopBar leading="close" onLeading={router.back} title={t('decks.share.title')} />;

  if (missing) {
    return (
      <Screen>
        {top}
        <EmptyState title={t('decks.gone.title')} body={t('decks.gone.body')} mood="sad" />
      </Screen>
    );
  }

  if (!deck || !size) {
    return (
      <Screen>
        {top}
        <Loader />
      </Screen>
    );
  }

  const shareFile = async () => {
    if (busy) return;
    setBusy(true);

    try {
      // Written to cache rather than documents: it is a transient artefact of
      // sharing, not something the user owns a copy of.
      const file = new File(Paths.cache, deckFileName(deck));
      if (file.exists) file.delete();
      file.create();
      // The file carries photos and voice clips; codes and links cannot.
      file.write(size.filePayload);

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(file.uri, {
          mimeType: 'application/x-charades',
          dialogTitle: t('decks.share.dialogTitle', { name: deck.name }),
          UTI: 'com.charades.deck',
        });
      }
    } finally {
      setBusy(false);
    }
  };

  const copyLink = async () => {
    await Clipboard.setStringAsync(deckLink(deck));
    haptics.correct();
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Full width less padding, capped so it does not dominate a large screen.
  const qrSize = Math.min(width - gutter * 2 - space.md * 2 - 20, 300);

  return (
    <Screen>
      {top}

      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.hello}>
          <Mascot size={72} mood={size.fitsQr ? 'wink' : 'thinking'} />
          <ChatLine style={styles.grow}>
            <Text variant="heading">
              {size.fitsQr
                ? t('decks.share.headlineQr')
                : size.qrParts
                  ? t('decks.share.headlineParts')
                  : t('decks.share.headlineTooBig')}
            </Text>
            <Text variant="caption" tone="muted">
              {t('decks.share.subtitle', { name: deck.name, count: deck.cards.length })}
            </Text>
          </ChatLine>
        </View>

        {size.fitsQr ? (
          <PopIn>
            {/* Always dark modules on white, whatever the app's theme: a code
                that is not dark-on-light scans badly or not at all. */}
            <View style={styles.qrFrame}>
              <QrCode
                value={size.payload}
                size={qrSize}
                ecl={QR_ERROR_CORRECTION}
                backgroundColor={color.bone}
                color={color.ink}
              />
            </View>
          </PopIn>
        ) : size.qrParts ? (
          <PopIn>
            <QrFlipbook parts={size.qrParts} size={qrSize} />
          </PopIn>
        ) : (
          <Text variant="body" tone="muted" style={styles.pad}>
            {t('decks.share.tooBigBody', { count: deck.cards.length })}
          </Text>
        )}

        {size.photos > 0 ? (
          <Text variant="caption" tone="muted" align="center" style={styles.pad}>
            {t('decks.share.photosNote', { count: size.photos })}
          </Text>
        ) : null}
        {size.voices > 0 ? (
          <Text variant="caption" tone="muted" align="center" style={styles.pad}>
            {t('voice.shareNote', { count: size.voices })}
          </Text>
        ) : null}

        <View style={styles.actions}>
          <Button
            label={busy ? t('decks.share.preparing') : t('decks.share.sendFile')}
            variant={size.fitsQr ? 'blue' : 'primary'}
            icon="share"
            disabled={busy}
            onPress={() => void shareFile()}
            accessibilityHint={t('decks.share.sendFileHint')}
          />
          <Button
            label={copied ? t('decks.share.copied') : t('decks.share.copyLink')}
            icon={copied ? 'check' : 'link'}
            onPress={() => void copyLink()}
            accessibilityHint={t('decks.share.copyLinkHint')}
          />
        </View>

        <Text variant="caption" tone="faint" align="center" style={styles.pad}>
          {t('decks.share.footer')}
        </Text>
      </ScrollView>
    </Screen>
  );
}

/** How long each code in a sequence stays up. Long enough for one clean scan. */
const FLIP_MS = 900;

/**
 * A big deck as a flipbook of codes. Each one shows for under a second and the
 * scanning phone collects them in any order, so the person sharing just holds
 * still. Tapping pauses on the current code, for a stubborn camera.
 */
function QrFlipbook({ parts, size }: { parts: string[]; size: number }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => setIndex((i) => (i + 1) % parts.length), FLIP_MS);
    return () => clearInterval(id);
  }, [parts.length, paused]);

  return (
    <View style={styles.flipbook}>
      <Pressable
        onPress={() => setPaused((p) => !p)}
        accessibilityRole="button"
        accessibilityLabel={t(paused ? 'decks.share.flipbook.a11yPaused' : 'decks.share.flipbook.a11yPlaying', {
          index: index + 1,
          total: parts.length,
        })}
        style={styles.qrFrame}
      >
        <QrCode value={parts[index]!} size={size} ecl={QR_ERROR_CORRECTION} backgroundColor={color.bone} color={color.ink} />
      </Pressable>
      <View style={styles.dots}>
        {parts.map((part, i) => (
          <View key={part.slice(0, 24)} style={[styles.dot, i === index && styles.dotOn]} />
        ))}
      </View>
      <Text variant="caption" tone="muted" align="center">
        {t(paused ? 'decks.share.flipbook.captionPaused' : 'decks.share.flipbook.caption', {
          index: index + 1,
          total: parts.length,
        })}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { paddingBottom: space.xl, gap: space.lg },
  hello: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: gutter },
  grow: { flex: 1 },
  qrFrame: {
    alignSelf: 'center',
    padding: space.md,
    borderRadius: radius.xl,
    borderWidth: 10,
    borderColor: color.brand,
    backgroundColor: color.bone,
  },
  actions: { gap: space.sm + 4, paddingHorizontal: gutter },
  flipbook: { alignItems: 'center', gap: space.sm },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: color.line },
  dotOn: { backgroundColor: color.brand, width: 20 },
  pad: { paddingHorizontal: gutter },
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
