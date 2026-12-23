import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Locale } from '@/i18n/locale';

/**
 * For tests: a language's translated-deck file, read from the repo the way
 * src/decks/translationAssets.ts reads it from the app package on a phone.
 */
export function loadTranslationFile(locale: Locale): string {
  return readFileSync(join(__dirname, '../../assets/decks/i18n', `${locale}.txt`), 'utf8');
}
