import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Image, Pressable, StyleSheet, View } from 'react-native';
import { appIconSupported, currentAppIcon, setAppIcon } from '../../modules/app-icon';
import { playStats, type PlayStats } from '@/game/stats';
import { useDatabase } from '@/hooks/useDatabase';
import { useHaptics } from '@/hooks/useHaptics';
import { useSettings, useSettingsStore } from '@/hooks/useSettings';
import { t, tDynamic } from '@/i18n';
import { listSessions } from '@/storage/sessionRepo';
import { ACCENTS } from '@/ui/accents';
import { SectionLabel } from '@/ui/Section';
import { Text } from '@/ui/Text';
import { color, gutter, radius, space } from '@/ui/tokens';
import { LOOKS, type Look, type LookId } from './looks';
import { readUnlocked, recordUnlocks } from './unlocked';

/**
 * Color themes and app icons, in Settings.
 *
 * Every look is shown, locked or not, so there is something to play for: a
 * locked one says what earns it and how close you are. Picking a color
 * reloads the app, like switching dark and light; picking an icon is instant,
 * and iOS confirms it with its own alert. The icon row only appears where the
 * build can change the icon.
 */
export function LooksPicker() {
  const database = useDatabase();
  const haptics = useHaptics();
  const settings = useSettings();
  const setAccent = useSettingsStore((s) => s.setAccent);
  const [stats, setStats] = useState<PlayStats | null>(null);
  const [unlocked, setUnlocked] = useState<ReadonlySet<string>>(() => readUnlocked());
  const [iconsOn, setIconsOn] = useState(false);
  const [icon, setIcon] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      void (async () => {
        const [supported, current] = await Promise.all([appIconSupported(), currentAppIcon()]);
        if (cancelled) return;
        setIconsOn(supported);
        setIcon(current);
        if (database.status !== 'ready') return;
        const next = playStats(await listSessions(database.db), new Date());
        if (cancelled) return;
        recordUnlocks(next);
        setStats(next);
        setUnlocked(readUnlocked());
      })();
      return () => {
        cancelled = true;
      };
    }, [database]),
  );

  const isOpen = (look: Look) => look.iconName === null || unlocked.has(look.id);

  const explainLocked = (look: Look) => {
    const [done, needed] = look.progress(stats ?? NO_GAMES);
    Alert.alert(
      t('looks.locked.title', { name: tDynamic(`looks.names.${look.id}`) }),
      `${tDynamic(`looks.unlock.${look.id}`)}\n\n${t('looks.locked.progress', { done, needed })}`,
    );
  };

  const pickAccent = (look: Look) => {
    if (!isOpen(look)) return explainLocked(look);
    if (look.id === settings.accent) return;
    haptics.select();
    Alert.alert(t('looks.switch.title', { name: tDynamic(`looks.names.${look.id}`) }), t('looks.switch.message'), [
      { text: t('looks.switch.cancel'), style: 'cancel' },
      { text: t('looks.switch.confirm'), onPress: () => setAccent(look.id) },
    ]);
  };

  const pickIcon = (look: Look) => {
    if (!isOpen(look)) return explainLocked(look);
    if (look.iconName === icon) return;
    haptics.select();
    void setAppIcon(look.iconName).then((ok) => {
      if (ok) setIcon(look.iconName);
      else Alert.alert(t('looks.iconFailed.title'), t('looks.iconFailed.message'));
    });
  };

  const earned = LOOKS.filter(isOpen).length;

  return (
    <>
      <View>
        <SectionLabel>{t('looks.colorHeading')}</SectionLabel>
        <View style={styles.row}>
          {LOOKS.map((look) => {
            const open = isOpen(look);
            const selected = settings.accent === look.id;
            const name = tDynamic(`looks.names.${look.id}`);
            return (
              <Pressable
                key={look.id}
                onPress={() => pickAccent(look)}
                accessibilityRole="button"
                accessibilityState={{ selected, disabled: !open }}
                accessibilityLabel={open ? name : t('looks.lockedA11y', { name })}
                hitSlop={4}
                style={({ pressed }) => [styles.swatchRing, selected && styles.selectedRing, pressed && styles.pressed]}
              >
                <View style={[styles.swatch, { backgroundColor: ACCENTS[look.id].brand }, !open && styles.locked]}>
                  <Text style={styles.swatchEmoji} allowFontScaling={false}>
                    {open ? look.emoji : '🔒'}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
        <Text variant="caption" tone="muted" style={styles.note}>
          {t('looks.note', { count: earned, total: LOOKS.length })}
        </Text>
      </View>

      {iconsOn ? (
        <View>
          <SectionLabel>{t('looks.iconHeading')}</SectionLabel>
          <View style={styles.row}>
            {LOOKS.map((look) => {
              const open = isOpen(look);
              const selected = icon === look.iconName;
              const name = tDynamic(`looks.names.${look.id}`);
              return (
                <Pressable
                  key={look.id}
                  onPress={() => pickIcon(look)}
                  accessibilityRole="button"
                  accessibilityState={{ selected, disabled: !open }}
                  accessibilityLabel={open ? t('looks.iconA11y', { name }) : t('looks.lockedA11y', { name })}
                  hitSlop={4}
                  style={({ pressed }) => [styles.iconRing, selected && styles.selectedRing, pressed && styles.pressed]}
                >
                  <Image source={THUMBS[look.id]} style={[styles.icon, !open && styles.locked]} accessibilityIgnoresInvertColors />
                  {open ? null : (
                    <Text style={styles.lockBadge} allowFontScaling={false}>
                      🔒
                    </Text>
                  )}
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}
    </>
  );
}

/** Small pictures of each icon for the picker; the full icons are in the build. */
const THUMBS: Record<LookId, number> = {
  sunshine: require('../../assets/app-icons/thumbs/sunshine.png') as number,
  bubblegum: require('../../assets/app-icons/thumbs/bubblegum.png') as number,
  electric: require('../../assets/app-icons/thumbs/electric.png') as number,
  lagoon: require('../../assets/app-icons/thumbs/lagoon.png') as number,
  grape: require('../../assets/app-icons/thumbs/grape.png') as number,
  gold: require('../../assets/app-icons/thumbs/gold.png') as number,
};

const NO_GAMES: PlayStats = { games: 0, rounds: 0, cardsGuessed: 0, bestRound: 0, streak: 0, playedToday: false };

const SWATCH = 42;
const ICON = 46;

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: gutter },
  note: { paddingHorizontal: gutter, paddingTop: space.sm },
  swatchRing: { padding: 3, borderRadius: radius.pill, borderWidth: 2, borderColor: 'transparent' },
  iconRing: { padding: 3, borderRadius: 16, borderWidth: 2, borderColor: 'transparent' },
  selectedRing: { borderColor: color.text },
  pressed: { opacity: 0.7 },
  swatch: { width: SWATCH, height: SWATCH, borderRadius: SWATCH / 2, alignItems: 'center', justifyContent: 'center' },
  swatchEmoji: { fontSize: 20, lineHeight: 24 },
  icon: { width: ICON, height: ICON, borderRadius: 11 },
  locked: { opacity: 0.35 },
  lockBadge: { position: 'absolute', right: 0, bottom: 0, fontSize: 16, lineHeight: 20 },
});
