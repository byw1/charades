import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import type { Locale } from '@/i18n/locale';
import type { DeckTranslationLoader } from './translations';

/**
 * The translated built-in decks, as files shipped with the app rather than
 * code in its bundle. Read from the app package, so they work offline; only
 * the phone's language is ever opened, and only while decks are installed.
 */
function moduleFor(locale: Locale): number | null {
  switch (locale) {
    case 'en':
      return null;
    case 'es':
      return require('../../assets/decks/i18n/es.txt');
    case 'fr':
      return require('../../assets/decks/i18n/fr.txt');
    case 'de':
      return require('../../assets/decks/i18n/de.txt');
    case 'pt-BR':
      return require('../../assets/decks/i18n/pt-BR.txt');
    case 'it':
      return require('../../assets/decks/i18n/it.txt');
    case 'ja':
      return require('../../assets/decks/i18n/ja.txt');
    case 'ko':
      return require('../../assets/decks/i18n/ko.txt');
    case 'zh-Hans':
      return require('../../assets/decks/i18n/zh-Hans.txt');
  }
}

export const loadDeckTranslationFile: DeckTranslationLoader = async (locale) => {
  const module = moduleFor(locale);
  if (module === null) return null;
  try {
    // Not a download: the file is embedded in the app (assetBundlePatterns),
    // so this resolves to the copy inside the app package. Allowed for this
    // file only by src/noNetwork.test.ts.
    // eslint-disable-next-line no-restricted-syntax
    const asset = await Asset.fromModule(module).downloadAsync();
    return asset.localUri ? await new File(asset.localUri).text() : null;
  } catch {
    // The decks then install in English, which still plays. Seeding tries
    // again on the next launch because the language will not match.
    return null;
  }
};
