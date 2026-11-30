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
uv run hanzicards data/cards.json --check               # validate the file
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
- Languages are never hard-coded: they are the ISO keys found under `lang`. In the web app only the cards that have the
  chosen language are shown, and the PDF skips the ones without it.
- Fixed card texts ("Translation", "Stroke order"...) are built in for `es`, `en`, `fr` and `de`. For any other
  language add a top-level `"texts"` object to the JSON (missing keys fall back to English; `--check` warns):
  `"texts": {"it": {"pinyin": "Pinyin", "pinyin_ipa": "Pinyin · IPA", "translation": "Traduzione", "example": "Esempio", "strokes": "Ordine dei tratti", "char": "carattere", "ordinals": ["1º", "2º", "3º"]}}`

## Web app

`web/` is a static site (no build step). `uv run hanzicards data/cards.json --web` regenerates `web/deck.json`.

```
cd web && python3 -m http.server 8000       # try it at http://localhost:8000
```

Tap the card to flip it, then swipe right (right) or left (wrong), or use the buttons (keyboard: space, ←, →).
The card layout adapts to the screen: landscape gets the 7:5 card, portrait a taller one. *Settings* picks the
language and filters by label; *Card info* (inside Settings) lists the cards by how likely you are to have forgotten them. Progress is stored on the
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
  check.py      --vocab and --check
  config.py     colors, sizes, fixed texts (also exported to the web app)
data/cards.json the deck (lessons 1, 6, 7, 8 and section 3; es, en, fr, pt, de, it)
web/            the web app (index.html, style.css, sw.js, manifest, icons, deck.json, js/ — see "Web app code")
scripts/        make_icons.py, ipa.py
.claude/        card-designer agent and /card command
tests/          pytest (offline: stroke data is faked)
```

Design values live in `config.py` and reach the web app through `deck.json`. Only the card *layout* exists twice
(`back.py`/`front.py` for print, `web/js/card-svg.js` for screens).

## Tests

```
uv run pytest
```

## Card-design agent (Claude Code)

`.claude/agents/card-designer.md` defines a Claude Code subagent that writes cards for you: give it a word and it
adds a complete card to `data/cards.json` (characters, pinyin, IPA, labels, and a translation plus example in Spanish, English, French, Portuguese, German and Italian (and any other
language the deck uses)). Its examples reuse the characters and words the deck already has and adapt to each language
(for instance "yo hablo español" / "I speak English"). Use it from the repository:

```
claude                       # then: "add the word 'to buy'", or
/card 买, 苹果, 水果          # the slash command from .claude/commands/card.md
```

It relies on three helpers you can also run yourself:

```
uv run hanzicards data/cards.json --vocab     # known cards and characters
uv run hanzicards data/cards.json --check     # errors, and example characters that are not in the deck yet
uv run --with dragonmapper python scripts/ipa.py "nǐ hǎo"   # IPA with third-tone sandhi
```

Languages are never hard-coded: they are the keys under `lang` in the JSON. Fixed card texts exist for es, en, fr,
pt, de and it; any other language adds a top-level `"texts"` object to the file (missing keys fall back to English).
The app's own texts (buttons, settings) are in es, en, fr, pt, de and it (one file per language in `web/js/i18n/`, all with the same keys — a test checks it; any other language falls back to the browser language, then English). The app lists the languages found in the deck and only shows the cards that have the selected language.
Cards may have different sets of languages; `--check` only warns about the missing ones.

## Sound buttons (web app)

Each card back has two speaker buttons, one next to the pinyin (reads the word) and one in the example box (reads the
sentence). They use the Chinese voices the device already has (Web Speech API), so there are no audio files and the PDFs
are unchanged. Settings has: buttons on/off, speed, read the word when the card flips, button on the front too, and the
voice. If the speech engine misreads a single character (a polyphonic one, such as 教), give the card an optional
`"tts"` text that is read instead of the characters, e.g. `"tts": "教书"`. The button colors (`sound`, `sound_on`) are in
`config.py`. Voices depend on the device: Chrome on Android needs a Chinese voice installed in the system text-to-speech
settings, and some in-app browsers (such as the Claude app's) do not offer speech synthesis at all.

## Character search (web app)

The magnifier button in the header opens a search screen. It looks only inside `deck.json` (so inside your own deck) and matches:

- **Hanzi**: `你好` finds the card for 你好 and the cards for its characters.
- **Pinyin**, with or without tones, with or without spaces: `ta` finds 他 and 她 first, then 他们 and 她们; `tā`, `ta1`, `ni3 hao`, `zhongguo` also work (`v` stands for `ü`).
- **Translations in every language of the deck**: `este`, `esta` and `esto` all find 这, `papa` finds 爸爸 (accents are ignored). When a hit comes from a language other than the one you study in, the row says so.

Results appear as you type, so they double as suggestions (prefixes work: `zho` → 中国). Tap a result to see the back of its card; the sound buttons work there. The first time, only the input shows; afterwards the cards of the last 5 results you opened are stacked below it (stored in `localStorage`, with a "Clear" link). The search logic lives in `web/js/search.js` and is tested with node (`tests/test_search.py`).

**Labels:** typing `#` lists every label with its card count (typing more filters them, e.g. `#les`). Tap one or several labels to stack all the cards that have *any* of them, like the history; tap a card to open it. The selection is cleared each time the search is opened.

`#all` shows every card of the deck in random order (a new order each time it is typed).

## Personal lists (web app)

Every card shows a bookmark in the corner of its translation box (filled when the card is in some list); result rows in the search have one too, and a long press on a row, a stacked card or the viewer opens the same sheet. The sheet has a check box per list, so a card can be in several lists, and a field to create a new list (the card is added to it). Lists can be renamed (✎) or deleted (🗑) there.

Lists appear with a ★ next to the deck labels: in the search (`#`, several can be combined with labels, showing the cards that are in any of them) and in Settings, where picking them restricts the study to those cards. Lists are stored in `localStorage` (`hanzicards-lists-v1`) on each device.

## Scheduling simulation

`scripts/simulate_scheduling.py` compares ways of choosing the next card with a virtual student (power-law forgetting, per-card difficulty): `python scripts/simulate_scheduling.py [seeds] [cards] [days] [answers_per_day]`. It is a design aid; the real constants should be re-tuned with the answer history of the app.

## Choosing the next card, history and backup (web app)

`web/js/scheduler.js` picks the next card at random with a probability proportional to how likely it is that you have forgotten it: each card has a stability `S` (days), the chance of remembering is `R = 2^(-t/S)` (`t` = days since you saw it) and the weight is `(1 − R)²`. A failure multiplies `S` by 0.3; a hit multiplies it by `1.2 + 1.0·(1 − R)` (more when the card was almost forgotten). New cards have a fixed weight, so they mix in. There are no daily limits, due dates or counters and the flow never ends; Settings → Card info shows the estimated chance (≈ %) of remembering each card.

Every answer is also stored with its time in `hanzicards-history-v1`, so the model can be recomputed or re-tuned later. Settings → Data exports everything on the device (progress, history, lists, settings) to a JSON file and imports it back (replacing what is on the device), to keep a backup or move to another device.

**Lists only:** Settings → Data also has *Export lists* / *Import lists*. The file (`hanzicards-lists-….json`) holds each list's name and card ids. Importing merges: a list with the same name (any case) gets the new cards added, other lists are created, and cards that are not in your deck are skipped (the message says how many). A full backup file is accepted too; only its lists are used.

*Export lists* opens a window to choose which lists go into the file (all are checked by default; with a single list it is exported directly). Each row of the Lists sheet (bookmark) also has a ⤓ button that exports just that list, to a file named after it.

**Card info** (Settings): a summary line, a sort selector (coming up next, most missed, least remembered now, last seen), quick filters (missed, not seen, low < 50 %; they add up), and one row per card with the estimated chance of remembering it (green ≥ 80 %, amber, red < 50 %), the ✓/✗ totals and when it was last seen. Tapping a row opens the card (without adding it to the search history).

The search box says so in its placeholder (`#label`), Settings → Labels mentions it, and typing `#` shows a short hint about labels, lists and `#all`.


## Web app code

ES modules without a bundler; every module has one job and they share a single `state` object (`state.js`).
Modules never import each other in circles: when one must react to another (e.g. a list was deleted) it uses `events.js`.

| File | Role |
|---|---|
| `app.js` | entry point: loads the deck and the saved data, starts the study screen |
| `state.js` | the shared `state`, the `localStorage` keys, load / save / reset |
| `i18n.js`, `i18n/<lang>.js` | interface texts (`t(key)`) |
| `panels.js` | every overlay: close button `X-close`, backdrop click and Escape handled in one place |
| `cards.js`, `sound.js`, `files.js`, `dom.js`, `events.js` | small helpers |
| `study.js` | the study card: flip, drag, answers, scheduler call |
| `lists.js` | personal lists sheet, bookmarks, long press |
| `search-ui.js` | search screen, `#labels`, `#all`, recent searches, card viewer |
| `rank.js` | Card info panel |
| `settings.js`, `backup.js` | Settings panel; backup and list import / export |
| `card-svg.js`, `audio.js`, `search.js`, `scheduler.js` | card drawing, speech, search scoring, scheduling |

A new `.js` file must also be added to `FILES` in `sw.js` (a test fails otherwise).
