# hanzicards

Flashcards to learn Chinese characters, with stroke order. You keep your whole deck in **one JSON file**
(`data/cards.json`) and get three things out of it:

- **A web app** you can install on your phone or computer and use offline: flip cards, swipe right or left, search,
  hear the words, and practice writing the characters stroke by stroke.
- **A study deck (PDF)**: one card per page, with the character on the front and, on the back, pinyin + IPA, a
  translation, an example sentence and the stroke order step by step.
- **A4 sheets** to print double-sided and cut out (playing-card size), plus blank cards to fill in by hand.

Every card has a translation and an example in six languages (Spanish, English, French, Portuguese, German, Italian).

## Quick start

**Use the web app** (nothing to install, just a static site):

```
cd web && python3 -m http.server 8000      # then open http://localhost:8000
```

**Put it on your phone:** push the repository to GitHub, then *Settings → Pages → Source: GitHub Actions*. The workflow
`.github/workflows/pages.yml` publishes `web/` on every push that changes it. Open the address in Chrome on Android and
choose *Install app* (on iPhone/iPad: Share → *Add to Home Screen*). Installed apps update themselves when opened online.

**Make the PDFs** (needs [uv](https://docs.astral.sh/uv/)):

```
uv sync                                          # once
uv run hanzicards data/cards.json                # build/deck.pdf
uv run hanzicards data/cards.json --sheet        # build/sheet.pdf, A4, print at 100 % scale, double-sided
```

`cairosvg` needs the native cairo library (macOS: `brew install cairo`, and if it is not found
`export DYLD_FALLBACK_LIBRARY_PATH=/opt/homebrew/lib`). The first run downloads the stroke data of each character into
`.hanzi_cache/`.

## What the web app does

- **Four tabs.** *Study*, *Library* (every card, search, lists), *Write* and *Progress*. The back button of the phone closes
  whatever is on top (a window, a card, a tab) and only leaves the app from the study screen.
- **Study.** One card at a time. Tap to flip it, then swipe right if you knew it and left if not (or use ✓ / ✗, or the
  keys space, ← and →). *Undo* (or the key z) takes back the last answer for a few seconds. The flow never ends: there
  are no daily limits, counters or due dates. All the cards have the same size on a given screen.
- **What to study.** The button at the top left shows the labels and lists being studied, and changes them.
- **Smart order.** The next card is picked at random, more often for the cards you miss and the ones you have not seen
  for longer. *Progress* shows, for each card, how likely you are to remember it.
- **Write.** Its own tab: one word after another, from the ones being studied, to write with your finger, mouse or pen.
  Tapping the square with the character on any card opens the same screen for that card. Each stroke is checked, hints
  appear after mistakes, the guide can be hidden, and "Show strokes" plays the stroke order. It is only practice: it
  does not change your progress. With a pen (Apple Pencil, for instance), touches that are not the pen are ignored so
  your palm does not draw (Settings).
- **Sound.** Speaker buttons read the word and the example with the voices your device already has.
- **Library.** All the cards, narrowed by labels or lists and by the search box: character, pinyin (with or without
  tones) or translation in any language of the deck. `#` lists the labels and draws their cards in full; `#all` shows
  every card in random order.
- **Lists.** The bookmark on a card adds it to your own lists, which work like labels. The button next to the search box
  creates, renames, exports and deletes them.
- **Light and dark.** Follows the system, or choose it in Settings.
- **Languages.** Choose the language of translations and examples. The app itself speaks Spanish, English, French,
  Portuguese, German and Italian.
- **Your data stays on your device** (`localStorage`). Settings → *Data* exports a backup file (progress, history, lists,
  settings) and imports it on another device; lists can also be exported on their own. Settings shows when the app was
  last updated.

## The deck (`data/cards.json`)

```json
{
  "default_lang": "es",
  "cards": [
    {
      "chars": "妈妈", "pinyin": "māma", "ipa": "ma˥ ma",
      "labels": ["nouns", "family"],
      "lang": {
        "es": {"translation": "madre; mamá",
               "example": {"zh": "我{妈妈}是医生。", "pinyin": "Wǒ {māma} shì yīshēng.", "text": "Mi {madre} es médica."}},
        "en": {"translation": "mother; mom",
               "example": {"zh": "我{妈妈}是医生。", "pinyin": "Wǒ {māma} shì yīshēng.", "text": "My {mother} is a doctor."}}
      }
    },
    {"blank": 2}
  ]
}
```

- `chars`: one to three characters. Characters, pinyin, IPA and strokes are shared by all languages; `lang` holds the
  translation and the example for each language (ISO code). The app only shows the cards that have the chosen language.
- `{braces}` mark the word being studied in the example (shown in red).
- `labels` are free tags, with or without `#`. Their names in the app are in `web/js/i18n/<lang>.js` (`tags`), and
  `web/js/labels.js` says which are grammar and which are topics; a new label works without either, shown as written.
- `tts` (optional): text read aloud instead of the characters, for words the speech engine gets wrong (polyphonic
  characters such as 和 or 都; a character that sounds the same works, e.g. `"tts": "河"` for 和).
- `{"blank": n}`: an empty card of `n` characters for the printed sheets.
- Cards may have different sets of languages. Fixed texts of the cards ("Translation", "Stroke order"…) exist for es, en,
  fr, pt, de and it; for another language add a top-level `"texts"` object (see `src/hanzicards/config.py`).

**Adding cards.** Add them to `data/cards.json` (the examples should reuse words that are already in the deck), then:

```
uv run --with dragonmapper python scripts/ipa.py "nǐ hǎo"    # IPA from pinyin (check neutral tones and 不 / 一 by hand)
uv run hanzicards data/cards.json --check                    # errors, and example characters not yet in the deck
uv run hanzicards data/cards.json --web                      # regenerate web/deck.json
```

Then commit and push `data/cards.json` and `web/deck.json`; the site is republished. `--vocab` lists the cards and the
characters you already know.

## Command line

Put the JSON file first: `uv run hanzicards cards.json [options]`. With no output option, `--deck` is used.

| Option | What it does |
| --- | --- |
| `--deck [FILE]` | study deck PDF; `--fronts` puts each front before its back |
| `--sheet [FILE]` | A4 sheets, 8 cards per page: a page of fronts, then a page with their backs, crop marks included |
| `--web [DIR]` | write `DIR/deck.json` (all languages, labels, strokes, theme) for the web app |
| `--lang ISO` | language of the translation and example (default: `default_lang`) |
| `--labels A B` / `--labels-all A B` / `--exclude-labels A B` | keep the cards with any / all / none of these labels |
| `--random [--seed N]` | shuffle (front and back stay together) |
| `--blanks I J K`, `--only-blanks` | add I blank cards of 1 character, J of 2 and K of 3 (sheets only); only the blanks |
| `--list-labels`, `--vocab`, `--check` | inspect or validate the file, then exit |
| `--font NAME` | font with Chinese, pinyin tone marks and IPA (default Arial Unicode MS) |

## Repository layout

```
data/cards.json     the deck
src/hanzicards/     the Python package: cli.py, model.py (cards and JSON), strokes.py (stroke data),
                    front.py / back.py / svg.py (card drawing), pdf.py, web.py (deck.json), check.py, config.py
web/                the web app: static files, no build step (index.html, style.css, sw.js, manifest, icons,
                    deck.json, js/)
scripts/            ipa.py (pinyin → IPA), make_icons.py (app icons), simulate_scheduling.py (design aid)
.github/workflows/  publishes web/ to GitHub Pages
```

The card layout exists twice (`back.py` / `front.py` for the PDFs and `web/js/card-svg.js` for screens); colors, sizes
and fixed texts live in `config.py` and reach the app through `deck.json`.

### Web app code

ES modules without a bundler. They share one `state` object (`state.js`) and never import each other in circles: when
one has to react to another it uses the small event bus in `events.js`.

| File | Role |
|---|---|
| `app.js` | entry point: loads the deck and the saved data, starts the study screen |
| `state.js` | the shared state, the `localStorage` keys, load / save |
| `study.js` | the study card: flip, drag, answers |
| `scheduler.js` | chooses the next card |
| `card-svg.js`, `cards.js` | card drawing and card access helpers |
| `practice.js`, `vendor/` | the writing screen, using [hanzi-writer](https://github.com/chanind/hanzi-writer) (MIT) |
| `search.js`, `search-ui.js` | search logic and the library / card viewer |
| `nav.js`, `panels.js` | the tabs; every window, the back button and the closing gesture |
| `filter.js`, `labels.js` | what to study; names and groups of the labels |
| `lists.js`, `rank.js`, `settings.js`, `backup.js` | lists, Progress, Settings, export / import / reset |
| `dialog.js`, `intro.js`, `theme.js` | questions and messages, the first-time help, light / dark |
| `sound.js`, `audio.js` | speech |
| `dom.js`, `files.js`, `events.js` | small shared helpers |
| `i18n.js`, `i18n/<lang>.js` | the app's own texts, one file per language (all with the same keys) |
| `../sw.js` | service worker: makes the app work offline and always asks the server for newer files |

When you add a `.js` file, add it to the `FILES` list in `sw.js` too, or it will not work offline.

## Credits

Stroke data comes from [hanzi-writer-data](https://github.com/chanind/hanzi-writer-data), which is based on
[Make Me a Hanzi](https://github.com/skishore/makemeahanzi) and Arphic fonts (Arphic Public License). The writing
practice uses [hanzi-writer](https://github.com/chanind/hanzi-writer) (MIT licence, included in `web/js/vendor/`).
