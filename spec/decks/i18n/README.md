# Translated built-in decks

One folder per app language (`es`, `fr`, `de`, `pt-BR`, `it`, `ja`, `ko`, `zh-Hans`), one JSON file per deck, named by the English deck's slug (`spec/decks/<slug>.js`). `node spec/generate-deck-translations.js` turns them into `assets/decks/i18n/<locale>.json`, which the app applies when it installs the built-in decks. `--missing [locale]` lists what is still untranslated, plus any problems.

```json
{
  "name": "Cine",
  "description": "…",
  "cards": {
    "The Lion King": "El rey león | Simba, Mufasa, Disney, sabana",
    "Stepping on a Lego": "Pisar un Lego",
    "🦁👑": ["🦁👑", "El rey león"],
    "May the Force be with you": ["Que la Fuerza te acompañe", "Star Wars"]
  }
}
```

Keys are the English card text exactly as written in the English deck (the part before ` | `, or the first item of a `[text, note]` pair). Values use the English files' card syntax. A card left out stays in English.

## How to translate

The goal is a deck a group of native speakers can play tonight, not a literal rendering. Players must be able to guess the card.

- **Titles** (films, shows, books, games, songs): the official title in that market. Where the market just uses the English title, keep it.
- **People, brands, apps, characters**: unchanged, unless the market knows them by another name (e.g. Pokémon names in Japanese, Winnie the Pooh in Chinese).
- **Banned words** (after ` | `): rewrite them in the language, as the clues someone would naturally reach for. Same count as the English card (4, at most 5). Each at most 32 characters. None may repeat a word of the card itself, and none may repeat within the card.
- **Card text** at most 60 characters. Keep it short, it is read at arm's length.
- **Act It Out**: natural phrasing for the situation, adapted where a detail is purely American.
- **Slang and internet decks**: use the term young people in that language actually say. Many English terms (slay, cringe, POV) are used as-is; keep those. Swap in a local equivalent only where it is the same idea. Never leave a card nobody in that market would know.
- **Quotes**: the line as it is known in that market's dub or subtitles; the note is the film's local title.
- **Emoji Charades**: keep the emoji exactly; translate the answer (local title or saying).
- **Deck name** at most 40 characters, **description** at most 160, same tone: playful, short.
- No two cards in a deck may translate to the same text.

## Regional choices

- `es`: neutral Latin American Spanish, matching the app's interface (ustedes, never vosotros; "celular", "computadora"). Film titles as released in Latin America.
- `pt-BR`: Brazilian Portuguese, Brazilian release titles.
- `fr`: France French, French release titles.
- `zh-Hans`: Simplified Chinese, mainland release titles.
- `ja`, `ko`, `de`, `it`: standard titles in Japan, Korea, Germany, Italy.
