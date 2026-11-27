# hanzicards

Chinese flashcards with stroke order. From one JSON file you get:

- **a study deck** (PDF): the front shows only the character, the back has the characters, pinyin + IPA,
  translation, an example sentence and the stroke order, step by step;
- **A4 sheets** to print double-sided and cut out (playing-card size, 88.9 × 63.5 mm), plus blank cards to fill in by hand;
- **a web app** (installable, works offline): flip the card, swipe right/left if you got it right/wrong,
  and the cards you miss most come up more often.

Stroke data comes from [hanzi-writer-data](https://github.com/chanind/hanzi-writer-data).

## Install

```
uv sync            # or: pip install -e ".[dev]"
```

`cairosvg` needs the native cairo library. On macOS: `brew install cairo` and, if it is not found,
`export DYLD_FALLBACK_LIBRARY_PATH=/opt/homebrew/lib`.

The first run downloads the stroke data of each character (cached in `.hanzi_cache/`, or in the folder of
`$HANZICARDS_CACHE`).

## Use

```
uv run hanzicards data/cards.json                       # build/deck.pdf, one back per page
uv run hanzicards data/cards.json --deck --fronts       # front, then back, of every card
uv run hanzicards data/cards.json --sheet               # build/sheet.pdf, A4, double-sided printing
uv run hanzicards data/cards.json --web                 # web/deck.json for the web app
uv run hanzicards data/cards.json --lang en --labels verbs hsk3 --random --seed 1
uv run hanzicards x --only-blanks --blanks 4 4 4 --sheet blank.pdf
uv run hanzicards data/cards.json --list-labels
```

| Option | What it does |
| --- | --- |
| `--deck [FILE]` | study deck PDF (the default output); `--fronts` puts each front before its back |
| `--sheet [FILE]` | A4 sheets: 8 cards per page, a page of fronts followed by a page of their backs (mirrored for long-edge duplex), crop marks. Print at 100 % scale |
| `--web [DIR]` | write `DIR/deck.json` (all languages, labels, strokes, theme) for the web app |
| `--lang ISO` | language of translation and example (default: `default_lang` of the JSON) |
| `--labels A B` / `--labels-all A B` / `--exclude-labels A B` | keep cards with any / all / none of these labels |
| `--random [--seed N]` | shuffle; front and back of a card always stay together |
| `--blanks I J K` | add I blank cards of 1 character, J of 2 and K of 3 (sheets only); `--only-blanks` ignores the JSON |
| `--font NAME` | font for all text (default Arial Unicode MS): it must contain Chinese, pinyin tone marks and IPA |

Put the JSON file first: `hanzicards cards.json --sheet`.

## JSON format

```json
{
  "default_lang": "en",
  "cards": [
    {
      "chars": "妈妈", "pinyin": "māma", "ipa": "ma˥ ma",
      "labels": ["family", "nouns", "hsk1"],
      "lang": {
        "es": {"translation": "mamá",
               "example": {"zh": "我{妈妈}很忙。", "pinyin": "Wǒ {māma} hěn máng.", "text": "Mi {mamá} está muy ocupada."}},
        "en": {"translation": "mom",
               "example": {"zh": "我{妈妈}很忙。", "pinyin": "Wǒ {māma} hěn máng.", "text": "My {mom} is very busy."}}
      }
    },
    {"blank": 2}
  ]
}
```

- `chars` has 1 to 3 characters. Characters, pinyin, IPA and strokes are the same in every language; `lang` holds the
  translation and an example per ISO language code (the example may differ between languages).
- `{braces}` highlight the word being studied in red.
- `labels` are free tags, with or without `#`, case-insensitive.
- Repeated characters (妈妈) get a single stroke row and bigger squares. A character with fewer than 12 strokes
  gets only as many stroke boxes as it has strokes (never empty ones).
- `{"blank": n}` is an empty card for `n` characters, printed with `--sheet`.
- The old format (`translation` and `example.es` directly on the card) still loads, as Spanish.
- Fixed card texts ("Translation", "Stroke order"...) exist for `es`, `en` and `fr`; add a language in `config.LABELS`.

## Web app

`web/` is a static site (no build step). `uv run hanzicards data/cards.json --web` regenerates `web/deck.json`.

```
cd web && python3 -m http.server 8000       # try it at http://localhost:8000
```

Tap the card to flip it, then swipe right (right) or left (wrong), or use the buttons (keyboard: space, ←, →).
The card layout adapts to the screen: landscape gets the 7:5 card, portrait a taller one. *Settings* picks the
language and filters by label; *Ranking* lists the cards by how often you miss them. Progress is stored on the
device (`localStorage`), per card, regardless of language.

**Publish with GitHub Pages**: push to GitHub, then Settings → Pages → Source: *GitHub Actions*. The workflow in
`.github/workflows/pages.yml` publishes `web/` on every push that changes it. Open the URL on Android in Chrome and
choose *Install app*; the same link works for friends. To get an APK, paste the URL into [pwabuilder.com](https://www.pwabuilder.com).
After changing the deck: regenerate `web/deck.json`, commit and push; installed apps update when opened online.

## Repository layout

```
src/hanzicards/
  cli.py        command line and pipeline
  model.py      Card, JSON loading, label selection
  strokes.py    stroke data download/cache, grouping into steps
  svg.py        SVG primitives (text, frame, glyph, boxes)
  back.py       back side          front.py   front side
  pdf.py        deck and A4 sheets web.py     deck.json export
  config.py     colors, sizes, fixed texts (also exported to the web app)
data/cards.json example deck (Spanish + English)
web/            the web app (index.html, js/app.js, js/card-svg.js, sw.js, manifest, icons, deck.json)
scripts/        make_icons.py
tests/          pytest (offline: stroke data is faked)
```

Design values live in `config.py` and reach the web app through `deck.json`. Only the card *layout* exists twice
(`back.py`/`front.py` for print, `web/js/card-svg.js` for screens).

## Tests

```
uv run pytest
```
