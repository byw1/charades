import { Alert } from 'react-native';
import { t, tDynamic } from '@/i18n';
import { lookById, type LookId } from './looks';

/** Tells the room a new look just unlocked, with a way to go and try it. */
export function celebrateLooks(fresh: readonly LookId[], openSettings: () => void): void {
  if (fresh.length === 0) return;
  const names = fresh.map((id) => `${lookById(id)?.emoji ?? ''} ${tDynamic(`looks.names.${id}`)}`.trim());
  Alert.alert(t('looks.unlocked.title', { count: fresh.length }), t('looks.unlocked.message', { names: names.join(', '), count: fresh.length }), [
    { text: t('looks.unlocked.later'), style: 'cancel' },
    { text: t('looks.unlocked.open'), onPress: openSettings },
  ]);
}
