#!/usr/bin/env node
/**
 * Writes targets/widget/decks.json: what the home screen widget needs to work
 * out the deck of the day on its own, with no app running and nothing sent
 * anywhere.
 *
 * For each built-in deck: its id, emoji, colour, whether it is a teen deck,
 * its card count and its name in every language. Plus the seasonal windows
 * from src/decks/audience.ts. The widget repeats deckOfTheDay() from
 * src/decks/deckOfTheDay.ts in Swift over this list.
 *
 * Run after adding, renaming or translating a built-in deck:
 *   node spec/generate-widget-decks.js
 * src/decks/widgetDecks.test.ts fails if the file is out of date.
 */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const decksDir = path.join(root, 'assets', 'decks');
const i18nDir = path.join(__dirname, 'decks', 'i18n');
const out = path.join(root, 'targets', 'widget', 'decks.json');

function seasons() {
  const source = fs.readFileSync(path.join(root, 'src', 'decks', 'audience.ts'), 'utf8');
  const found = [];
  const pattern = /\{\s*deckId:\s*'([^']+)',\s*from:\s*\[(\d+),\s*(\d+)\],\s*to:\s*\[(\d+),\s*(\d+)\]\s*\}/g;
  let match;
  while ((match = pattern.exec(source))) {
    found.push({ deckId: match[1], from: [Number(match[2]), Number(match[3])], to: [Number(match[4]), Number(match[5])] });
  }
  return found;
}

function build() {
  const locales = fs.readdirSync(i18nDir).filter((name) => fs.statSync(path.join(i18nDir, name)).isDirectory()).sort();
  const decks = fs
    .readdirSync(decksDir)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map((file) => {
      const slug = file.replace(/\.json$/, '');
      const deck = JSON.parse(fs.readFileSync(path.join(decksDir, file), 'utf8'));
      const names = { en: deck.name };
      for (const locale of locales) {
        const translated = path.join(i18nDir, locale, `${slug}.json`);
        if (fs.existsSync(translated)) {
          const name = JSON.parse(fs.readFileSync(translated, 'utf8')).name;
          if (typeof name === 'string' && name) names[locale] = name;
        }
      }
      return {
        id: deck.id,
        emoji: deck.emoji || '🃏',
        accentColor: deck.accentColor,
        teen: (deck.tags || []).some((tag) => String(tag).toLowerCase() === 'teen'),
        cardCount: deck.cards.length,
        names,
      };
    })
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return { decks, seasons: seasons() };
}

module.exports = { build };

if (require.main === module) {
  fs.writeFileSync(out, `${JSON.stringify(build(), null, 2)}\n`);
  console.log(`Wrote ${path.relative(root, out)}`);
}
