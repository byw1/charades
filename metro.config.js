// Learn more: https://docs.expo.dev/guides/customizing-metro/
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// The translated built-in decks (assets/decks/i18n/*.txt) ship as files read
// at install time, not as code: kept out of the JavaScript bundle so launch
// stays fast. See src/decks/translationAssets.ts.
config.resolver.assetExts.push('txt');

module.exports = config;
