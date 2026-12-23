import { en, type Messages } from './en';
import { resolveLocale, type DeviceLocale, type Locale } from './locale';
import { translate } from './translate';
import type { KeyOf, Params } from './types';

export type { Locale } from './locale';
export { SUPPORTED_LOCALES } from './locale';

export type MessageKey = KeyOf<typeof en>;

/**
 * The catalog for one language, loaded on first use.
 *
 * Each translation is 30 to 40 KB of strings. Importing all eight at the top
 * would make the phone parse every one of them at launch, so each is
 * required inside its own branch instead: Metro still bundles them all (the
 * app stays fully offline), but only the language in use is ever evaluated.
 * English is imported normally because it is the fallback for every key.
 *
 * Other per-language data (such as translated deck cards) follows the same
 * shape: a switch with one literal require() per language, so Metro can see
 * every path at build time.
 */
/* eslint-disable @typescript-eslint/no-require-imports */
function load(locale: Locale): Messages {
  switch (locale) {
    case 'en':
      return en;
    case 'es':
      return (require('./locales/es') as typeof import('./locales/es')).es;
    case 'fr':
      return (require('./locales/fr') as typeof import('./locales/fr')).fr;
    case 'de':
      return (require('./locales/de') as typeof import('./locales/de')).de;
    case 'pt-BR':
      return (require('./locales/pt-BR') as typeof import('./locales/pt-BR')).ptBR;
    case 'it':
      return (require('./locales/it') as typeof import('./locales/it')).it;
    case 'ja':
      return (require('./locales/ja') as typeof import('./locales/ja')).ja;
    case 'ko':
      return (require('./locales/ko') as typeof import('./locales/ko')).ko;
    case 'zh-Hans':
      return (require('./locales/zh-Hans') as typeof import('./locales/zh-Hans')).zhHans;
  }
}
/* eslint-enable @typescript-eslint/no-require-imports */

let current: Locale = 'en';
let catalog: Messages = en;

/**
 * Picks the language from the phone's preferences. Called once, before the
 * first screen renders (app/_layout.tsx). iOS relaunches an app when its
 * language changes, so there is nothing to re-render live.
 *
 * Kept free of native imports so the pure logic tests can use `t` too.
 */
export function initLocale(preferred: readonly DeviceLocale[]): Locale {
  setLocale(resolveLocale(preferred));
  return current;
}

/** For tests, and for anything that needs to force a language. */
export function setLocale(locale: Locale): void {
  current = locale;
  catalog = load(locale);
}

export function getLocale(): Locale {
  return current;
}

/**
 * The UI string for `key` in the phone's language.
 *
 * Call it while rendering, never at module scope: a module-level constant is
 * built before the language is known and would stay English.
 */
export function t(key: MessageKey, params?: Params): string {
  return translate(current, catalog, en, key, params);
}

/** `t` for a key built at runtime, such as `twists.${id}.title`. */
export function tDynamic(key: string, params?: Params): string {
  return translate(current, catalog, en, key, params);
}
