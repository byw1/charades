/**
 * Builds the translated built-in decks from the files in spec/decks/i18n.
 *
 * Each language has a folder named by its app locale (es, fr, de, pt-BR, it,
 * ja, ko, zh-Hans) holding one JSON file per deck, named by the deck's slug:
 *
 *   {
 *     "name": "Cine",
 *     "description": "…",
 *     "cards": {
 *       "The Lion King": "El rey león | Simba, Mufasa, Disney, sabana",
 *       "Stepping on a Lego": "Pisar un Lego",
 *       "🦁👑": ["🦁👑", "El rey león"],
 *       "May the Force be with you": ["Que la Fuerza te acompañe", "Star Wars"]
 *     }
 *   }
 *
 * Keys are the English card text exactly as in spec/decks/<slug>.js; values
 * use the same card syntax as those files. An emoji card keeps its emoji and
 * translates only the answer. A card left out stays in English, so a new
 * English card never breaks a build: it shows in English until translated.
 *
 * Output is one file per language, assets/decks/i18n/<locale>.json, keyed by
 * bundled deck id and then card id. Card ids are the English ones, so a
 * translated card keeps its seen-card history, and a hidden card stays
 * hidden when the phone's language changes.
 *
 * Run: node spec/generate-deck-translations.js
 * List what is untranslated: node spec/generate-deck-translations.js --missing [locale]
 */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const DATA = path.join(__dirname, 'decks');
const I18N = path.join(DATA, 'i18n');
const OUT = path.join(__dirname, '../assets/decks/i18n');

const LOCALES = ['es', 'fr', 'de', 'pt-BR', 'it', 'ja', 'ko', 'zh-Hans'];

const TEXT_SOFT_CAP = 60;
const MAX_TABOO = 5;
const MAX_TABOO_LENGTH = 32;
const NOTE_MAX = 140;
const NAME_MAX = 40;
const DESCRIPTION_MAX = 160;

function id(prefix, ...parts) {
  const hash = crypto.createHash('sha256').update(parts.join('\0')).digest('hex');
  return prefix + hash.slice(0, 8);
}

/** Same syntax as spec/generate-bundled-decks.js. */
function parseCard(entry) {
  if (Array.isArray(entry)) {
    const [text, note] = entry;
    return { text: String(text).trim(), note: note ?? null, taboo: [] };
  }
  const parts = String(entry).split(' | ');
  if (parts.length > 2) throw new Error(`stray separator in "${entry}"`);
  const taboo = parts[1] ? parts[1].split(',').map((t) => t.trim()).filter(Boolean) : [];
  return { text: parts[0].trim(), note: null, taboo };
}

function isEmoji(text) {
  const t = text.replace(/\s+/g, '');
  return t.length > 0 && /^(?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|\u200D|\uFE0F|\p{Regional_Indicator})+$/u.test(t);
}

function loadEnglishDecks() {
  return fs
    .readdirSync(DATA)
    .filter((f) => f.endsWith('.js'))
    .sort()
    .map((file) => {
      const source = require(path.join(DATA, file));
      const cards = source.cards.map((entry) => parseCard(entry));
      return { slug: source.slug, deckId: id('dck_', source.slug), source, cards };
    });
}

function buildLocale(locale, decks, problems, missing) {
  const out = {};
  const dir = path.join(I18N, locale);
  const files = fs.existsSync(dir) ? new Set(fs.readdirSync(dir).filter((f) => f.endsWith('.json'))) : new Set();

  for (const deck of decks) {
    const file = `${deck.slug}.json`;
    const where = `${locale}/${file}`;
    if (!files.has(file)) {
      missing.push({ locale, slug: deck.slug, cards: deck.cards.map((c) => c.text), deck: true });
      continue;
    }
    files.delete(file);

    let data;
    try {
      data = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
    } catch (error) {
      problems.push(`${where}: not valid JSON (${error.message})`);
      continue;
    }

    const entry = { name: deck.source.name, description: deck.source.description, cards: {} };
    if (typeof data.name === 'string' && data.name.trim()) {
      if ([...data.name].length > NAME_MAX) problems.push(`${where}: name over ${NAME_MAX} characters`);
      entry.name = data.name.trim();
    } else {
      missing.push({ locale, slug: deck.slug, field: 'name' });
    }
    if (typeof data.description === 'string' && data.description.trim()) {
      if ([...data.description].length > DESCRIPTION_MAX) problems.push(`${where}: description over ${DESCRIPTION_MAX} characters`);
      entry.description = data.description.trim();
    } else {
      missing.push({ locale, slug: deck.slug, field: 'description' });
    }

    const byText = new Map(deck.cards.map((c) => [c.text, c]));
    const translated = data.cards ?? {};
    for (const key of Object.keys(translated)) {
      if (!byText.has(key)) problems.push(`${where}: "${key}" is not a card in the English deck`);
    }

    const untranslated = [];
    const seenText = new Map();
    for (const english of deck.cards) {
      const value = translated[english.text];
      if (value === undefined || value === null || value === '') {
        untranslated.push(english.text);
        continue;
      }
      let card;
      try {
        card = parseCard(value);
      } catch (error) {
        problems.push(`${where}: ${error.message}`);
        continue;
      }
      const label = `${where}: "${english.text}"`;
      if (!card.text) problems.push(`${label} has empty text`);
      if ([...card.text].length > TEXT_SOFT_CAP) problems.push(`${label} translation over ${TEXT_SOFT_CAP} characters: ${card.text}`);

      // An emoji card's emoji is the card; only its answer is translated.
      if (isEmoji(english.text) && card.text !== english.text) problems.push(`${label} must keep its emoji unchanged`);
      // Cards with a note in English need one in translation, and vice versa.
      if ((english.note === null) !== (card.note === null)) problems.push(`${label} note does not match the English card's shape`);
      if (card.note && card.note.length > NOTE_MAX) problems.push(`${label} note over ${NOTE_MAX} characters`);
      if (english.taboo.length > 0 && card.taboo.length === 0) problems.push(`${label} lost its banned words`);
      if (english.taboo.length === 0 && card.taboo.length > 0) problems.push(`${label} gained banned words the English card has none of`);
      if (card.taboo.length > MAX_TABOO) problems.push(`${label} has more than ${MAX_TABOO} banned words`);
      const lower = new Set();
      for (const word of card.taboo) {
        if ([...word].length > MAX_TABOO_LENGTH) problems.push(`${label} banned word too long: ${word}`);
        const k = word.toLocaleLowerCase(locale);
        if (lower.has(k)) problems.push(`${label} repeats banned word ${word}`);
        lower.add(k);
        if (k === card.text.toLocaleLowerCase(locale)) problems.push(`${label} bans its own answer: ${word}`);
      }

      const textKey = card.text.toLocaleLowerCase(locale);
      if (!isEmoji(card.text) && seenText.has(textKey)) {
        problems.push(`${where}: "${english.text}" and "${seenText.get(textKey)}" translate to the same card "${card.text}"`);
      }
      seenText.set(textKey, english.text);

      const cardId = id('crd_', deck.slug, english.text);
      const outCard = { text: card.text };
      if (card.note !== null) outCard.note = card.note;
      if (card.taboo.length > 0) outCard.taboo = card.taboo;
      entry.cards[cardId] = outCard;
    }
    if (untranslated.length > 0) missing.push({ locale, slug: deck.slug, cards: untranslated });
    out[deck.deckId] = entry;
  }

  for (const stale of files) problems.push(`${locale}/${stale}: no English deck has the slug ${stale.replace(/\.json$/, '')}`);
  return out;
}

function main() {
  const args = process.argv.slice(2);
  const listMissing = args[0] === '--missing';
  const only = listMissing && args[1] ? [args[1]] : LOCALES;
  for (const locale of only) {
    if (!LOCALES.includes(locale)) throw new Error(`unknown locale ${locale}; expected one of ${LOCALES.join(', ')}`);
  }

  const decks = loadEnglishDecks();
  const problems = [];
  const missing = [];
  const built = {};
  for (const locale of only) built[locale] = buildLocale(locale, decks, problems, missing);

  if (listMissing) {
    for (const m of missing) {
      if (m.field) console.log(`${m.locale}/${m.slug}: no ${m.field}`);
      else console.log(`${m.locale}/${m.slug}: ${m.deck ? 'no file, ' : ''}${m.cards.length} untranslated\n  ${m.cards.join('\n  ')}`);
    }
    if (problems.length > 0) console.error(`\n${problems.join('\n')}`);
    process.exit(problems.length > 0 ? 1 : 0);
  }

  if (problems.length > 0) {
    console.error(problems.join('\n'));
    process.exit(1);
  }

  fs.mkdirSync(OUT, { recursive: true });
  for (const locale of LOCALES) {
    const file = path.join(OUT, `${locale}.json`);
    fs.writeFileSync(file, JSON.stringify(built[locale]) + '\n');
    const count = Object.values(built[locale]).reduce((n, d) => n + Object.keys(d.cards).length, 0);
    const total = decks.reduce((n, d) => n + d.cards.length, 0);
    const kb = (fs.statSync(file).size / 1024).toFixed(0);
    console.log(`${locale.padEnd(8)} ${String(count).padStart(5)} of ${total} cards translated  ${kb} KB`);
  }
}

main();
