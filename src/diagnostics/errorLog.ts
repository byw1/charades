/**
 * A small error log kept on the phone, so a tester can send what went wrong
 * from Settings without any crash reporting service.
 *
 * Nothing here touches the network. Entries live in the app's own key-value
 * store and leave the phone only when the person shares them with the share
 * sheet. Kept free of native imports so it can be unit tested; the wiring to
 * React Native is in ./install.ts.
 */

export type ErrorEntry = {
  /** ISO time the error happened. */
  at: string;
  /** Whether it closed the app. */
  fatal: boolean;
  message: string;
  stack?: string;
};

/** Synchronous storage, so a fatal error is saved before the app closes. */
export type LogStore = {
  getItemSync(key: string): string | null;
  setItemSync(key: string, value: string): void;
};

export const STORAGE_KEY = 'errorLog.v1';
/** Enough to see a pattern; old entries drop off first. */
export const MAX_ENTRIES = 30;
const MAX_MESSAGE = 500;
const MAX_STACK = 2000;

function clip(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

export function readLog(store: LogStore): ErrorEntry[] {
  try {
    const raw = store.getItemSync(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as ErrorEntry[]) : [];
  } catch {
    return [];
  }
}

/** Turns anything thrown into a log entry. */
export function toEntry(error: unknown, fatal: boolean, now: Date = new Date()): ErrorEntry {
  const message =
    error instanceof Error ? `${error.name}: ${error.message}` : typeof error === 'string' ? error : safeString(error);
  const stack = error instanceof Error && error.stack ? clip(error.stack, MAX_STACK) : undefined;
  return { at: now.toISOString(), fatal, message: clip(message, MAX_MESSAGE), ...(stack ? { stack } : {}) };
}

function safeString(value: unknown): string {
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return String(value);
  }
}

/** Saves one entry. Never throws: logging must not cause a second error. */
export function recordError(store: LogStore, error: unknown, fatal = false, now?: Date): void {
  try {
    const entries = [...readLog(store), toEntry(error, fatal, now)].slice(-MAX_ENTRIES);
    store.setItemSync(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Storage unavailable: drop it rather than crash while reporting a crash.
  }
}

export function clearLog(store: LogStore): void {
  try {
    store.setItemSync(STORAGE_KEY, '[]');
  } catch {
    // Nothing to clear.
  }
}

export type DeviceInfo = { appVersion: string; build?: string; os: string; language: string };

/** Plain text for the share sheet, newest first. English on purpose: it is read by the developer. */
export function formatLog(entries: readonly ErrorEntry[], device: DeviceInfo): string {
  const header = [
    'Charades error log',
    `App ${device.appVersion}${device.build ? ` (${device.build})` : ''}`,
    `System ${device.os}`,
    `Language ${device.language}`,
    `${entries.length} error${entries.length === 1 ? '' : 's'}`,
  ].join('\n');
  const body = [...entries]
    .reverse()
    .map((e) => [`${e.at}${e.fatal ? ' (closed the app)' : ''}`, e.message, e.stack].filter(Boolean).join('\n'))
    .join('\n\n');
  return body ? `${header}\n\n${body}\n` : `${header}\n`;
}
