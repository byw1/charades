import Constants from 'expo-constants';
import Storage from 'expo-sqlite/kv-store';
import { Platform, Share } from 'react-native';
import { getLocale } from '@/i18n';
import { clearLog, formatLog, readLog, recordError, type ErrorEntry, type LogStore } from './errorLog';

const store: LogStore = Storage;

type GlobalHandler = (error: unknown, isFatal?: boolean) => void;
type ErrorUtilsShape = { getGlobalHandler(): GlobalHandler; setGlobalHandler(handler: GlobalHandler): void };

let installed = false;

/**
 * Records every uncaught JavaScript error, then hands it on to React Native's
 * own handler, so behaviour is otherwise unchanged. Called once at launch.
 */
export function installErrorLog(): void {
  if (installed) return;
  installed = true;
  const errorUtils = (globalThis as { ErrorUtils?: ErrorUtilsShape }).ErrorUtils;
  if (!errorUtils) return;
  const previous = errorUtils.getGlobalHandler();
  errorUtils.setGlobalHandler((error, isFatal) => {
    recordError(store, error, Boolean(isFatal));
    previous(error, isFatal);
  });
}

/** For errors the app catches but that still mean something went wrong. */
export function logError(error: unknown): void {
  recordError(store, error, false);
}

export function errorLogEntries(): ErrorEntry[] {
  return readLog(store);
}

export function clearErrorLog(): void {
  clearLog(store);
}

/** Opens the share sheet with the log as plain text. */
export async function shareErrorLog(): Promise<void> {
  const text = formatLog(readLog(store), {
    appVersion: Constants.expoConfig?.version ?? 'unknown',
    build: Constants.expoConfig?.ios?.buildNumber,
    os: `${Platform.OS} ${String(Platform.Version)}`,
    language: getLocale(),
  });
  await Share.share({ message: text });
}
