/**
 * Generates the bundled decks from the data files in spec/decks.
 *
 * Ids are derived deterministically from the deck slug and card text, so
 * rebuilding produces byte-identical output. A bundled deck's id is the key
 * re-seeding matches on, and a card id is what seen-card tracking depends on —
 * neither may drift between app versions. Changing a card's text gives it a
 * new id, which is correct: it is a different card.
 *
 * A deck's updatedAt must move forward whenever its content changes, or
 * existing installs keep the old copy. See src/storage/seed.ts.
 *
 * Card syntax in the data files:
 *
 *   'Text'                        a plain card
 *   'Text | taboo, words, here'   a card with Taboo words
 *   ['🦁👑', 'The Lion King']     a card with a note (for emoji: the answer)
 *
 * Every card gets a difficulty. A deck sets its usual level with
 * `level: 'easy' | 'medium' | 'hard'` (medium when left out), and
 * cards are spread across the three levels by their place in the list and
 * their length; see guessDifficulties. `difficulty: { 'Card text': 'hard' }`
 * overrides the guess for any card. A deck marked `audience: 'kids'` is easy
 * throughout.
 *
 * Run: node spec/generate-bundled-decks.js
 */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const OUT = path.join(__dirname, '../assets/decks');
const DATA = path.join(__dirname, 'decks');

const TEXT_SOFT_CAP = 60;
const MAX_TABOO = 5;
const MAX_TABOO_LENGTH = 32;
const NOTE_MAX = 140;

/** Words too common to count as giving the card away. */
const STOPWORDS = new Set(['the', 'and', 'with', 'for', 'you', 'your', 'are', 'that', 'this', 'not', 'off', 'out']);

/** Parts are joined with a NUL byte, which no slug or card text can contain. */
function id(prefix, ...parts) {
  const hash = crypto.createHash('sha256').update(parts.join('\0')).digest('hex');
  return prefix + hash.slice(0, 8);
}

function words(text) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w));
}

function singular(word) {
  return word.length > 3 && word.endsWith('s') ? word.slice(0, -1) : word;
}

function parseCard(entry, slug) {
  if (Array.isArray(entry)) {
    const [text, note] = entry;
    return { text, note: note ?? null, taboo: [] };
  }
  const [text, list] = entry.split(' | ');
  const taboo = list ? list.split(',').map((t) => t.trim()).filter(Boolean) : [];
  if (entry.split(' | ').length > 2) throw new Error(`${slug}: stray separator in "${entry}"`);
  return { text: text.trim(), note: null, taboo };
}

const LEVELS = ['easy', 'medium', 'hard'];

/** Share of a deck's cards at each level, by the deck's usual level. */
const SPLITS = { easy: [0.5, 0.35, 0.15], medium: [0.3, 0.45, 0.25], hard: [0.15, 0.35, 0.5] };

/**
 * A first guess at each card's difficulty, for cards with no override.
 *
 * Decks are written with the best-known cards first, and a longer card has
 * more to get across, so cards are ranked by both (place in the list counts
 * a little more) and split across the levels in the deck's proportions.
 */
function guessDifficulties(texts, level) {
  const size = (text) => {
    const plain = text.replace(/[^\p{L}\p{N}\s]/gu, '').trim();
    return plain.length + 6 * (plain ? plain.split(/\s+/).length : 0);
  };
  const bySize = texts.map((text, i) => ({ i, size: size(text) })).sort((a, b) => a.size - b.size || a.i - b.i);
  const sizeRank = new Array(texts.length);
  bySize.forEach((entry, rank) => (sizeRank[entry.i] = rank));
  const order = texts
    .map((_, i) => ({ i, score: 0.6 * i + 0.4 * sizeRank[i] }))
    .sort((a, b) => a.score - b.score || a.i - b.i);
  const [easyShare, mediumShare] = SPLITS[level];
  const easyUpTo = Math.round(texts.length * easyShare);
  const mediumUpTo = Math.round(texts.length * (easyShare + mediumShare));
  const out = new Array(texts.length);
  order.forEach((entry, rank) => {
    out[entry.i] = rank < easyUpTo ? 'easy' : rank < mediumUpTo ? 'medium' : 'hard';
  });
  return out;
}

function checkTaboo(card, slug) {
  if (card.taboo.length === 0) return;
  if (card.taboo.length > MAX_TABOO) throw new Error(`${slug}: too many taboo words on "${card.text}"`);

  const own = new Set(words(card.text).map(singular));
  const seen = new Set();
  for (const word of card.taboo) {
    if (word.length > MAX_TABOO_LENGTH) throw new Error(`${slug}: taboo word too long on "${card.text}": ${word}`);
    const key = word.toLowerCase();
    if (seen.has(key)) throw new Error(`${slug}: repeated taboo word on "${card.text}": ${word}`);
    seen.add(key);
    // The card's own words are always off limits, so listing one wastes a slot.
    for (const w of words(word).map(singular)) {
      if (own.has(w)) problems.push(`${slug}: taboo "${word}" repeats a word of "${card.text}"`);
    }
  }
}

function deck(source) {
  const { slug, name, description, accentColor, emoji, tags, createdAt, updatedAt, cards } = source;
  const level = source.level ?? 'medium';
  const overrides = source.difficulty ?? {};
  const seen = new Set();
  if (!emoji) throw new Error(`${slug}: every bundled deck needs a cover emoji`);
  if (!LEVELS.includes(level)) throw new Error(`${slug}: unknown level ${level}`);
  for (const [text, value] of Object.entries(overrides)) {
    if (!LEVELS.includes(value)) throw new Error(`${slug}: unknown difficulty ${value} for "${text}"`);
  }
  const kids = source.audience === 'kids';
  const guesses = guessDifficulties(cards.map((entry) => parseCard(entry, slug).text), level);

  const result = {
    schemaVersion: 1,
    id: id('dck_', slug),
    name,
    description,
    author: 'Deckhead',
    language: 'en',
    accentColor,
    emoji,
    tags,
    createdAt,
    updatedAt,
    cards: cards.map((entry, index) => {
      const card = parseCard(entry, slug);
      const cardId = id('crd_', slug, card.text);
      if (seen.has(cardId)) throw new Error(`duplicate card in ${slug}: ${card.text}`);
      seen.add(cardId);
      if ([...card.text].length > TEXT_SOFT_CAP) throw new Error(`over soft cap in ${slug}: ${card.text}`);
      if (card.note && card.note.length > NOTE_MAX) throw new Error(`note too long in ${slug}: ${card.text}`);
      checkTaboo(card, slug);

      const out = { id: cardId, text: card.text, note: card.note };
      if (card.taboo.length > 0) out.taboo = card.taboo;
      out.difficulty = kids ? 'easy' : overrides[card.text] ?? guesses[index];
      return out;
    }),
  };
  const unused = Object.keys(overrides).filter((text) => !result.cards.some((c) => c.text === text));
  if (unused.length > 0) problems.push(`${slug}: difficulty set for cards it doesn't have: ${unused.join(', ')}`);
  return result;
}

/** Collected rather than thrown, so one run lists every clash to fix. */
const problems = [];

const files = fs.readdirSync(DATA).filter((f) => f.endsWith('.js')).sort();

const decks = files.map((file) => deck(require(path.join(DATA, file))));

if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exit(1);
}

// Files are named by slug, which never changes, rather than by deck name,
// which can. Anything else in the folder is a stale deck and is removed.
const written = new Set();
decks.forEach((d, i) => {
  const slug = require(path.join(DATA, files[i])).slug;
  const file = `${slug}.json`;
  written.add(file);
  fs.writeFileSync(path.join(OUT, file), JSON.stringify(d, null, 2) + '\n');
  const taboo = d.cards.filter((c) => c.taboo).length;
  const levels = LEVELS.map((l) => d.cards.filter((c) => c.difficulty === l).length).join('/');
  console.log(`${file.padEnd(28)} ${String(d.cards.length).padStart(3)} cards  ${String(taboo).padStart(3)} with banned words  ${levels.padStart(8)} e/m/h  ${d.emoji}  ${d.name}  ${d.id}`);
});
for (const file of fs.readdirSync(OUT)) {
  if (file.endsWith('.json') && !written.has(file)) {
    fs.unlinkSync(path.join(OUT, file));
    console.log(`removed stale ${file}`);
  }
}
