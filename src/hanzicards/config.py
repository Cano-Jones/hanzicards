"""Design constants. Single source of truth: they are also exported to the web app (see export_web)."""

# Card geometry, in design units (7:5, like a playing card: 88.9 x 63.5 mm)
W, H = 896, 640
CARD_MM = (88.9, 63.5)
RADIUS = 30
PAD = 36
MAX_STEPS = 12      # stroke-order boxes per character (fewer if the character has fewer strokes)
STEP_GAP = 8

# A4 sheet for printing
A4_MM = (210, 297)
SHEET_COLS, SHEET_ROWS = 2, 4
SHEET_GAP_MM = 4

# Palette
BG = "#f8f1e4"
RED = "#b3392f"
INK = "#2b2b2b"
LABEL = "#58524a"
BOX_FILL = "#efdfc6"
BOX_LINE = "#cdb48d"
WRITE_LINE = "#b8996a"
PAPER = "#fffdf8"
CLOUD = "#ece2cd"
SOUND, SOUND_ON = "#8a6a55", "#a6473f"   # sound button: resting / playing (web app only)
COLORS = {"bg": BG, "red": RED, "ink": INK, "label": LABEL, "box_fill": BOX_FILL,
          "box_line": BOX_LINE, "write_line": WRITE_LINE, "paper": PAPER, "cloud": CLOUD,
          "sound": SOUND, "sound_on": SOUND_ON}

# Landscape background of the front side
MOUNTAINS = [
    ("#e7e1d6", "M0 470 C80 430 140 400 220 430 C300 460 360 380 450 400 C540 420 620 360 720 420 C790 460 850 430 896 450 L896 640 L0 640 Z"),
    ("#d4ccbd", "M0 525 C90 495 170 475 260 505 C350 535 430 475 520 495 C610 515 700 475 790 505 C830 518 870 510 896 505 L896 640 L0 640 Z"),
    ("#b9ae9a", "M0 580 C120 550 220 565 330 580 C450 595 560 555 680 573 C780 585 850 570 896 575 L896 640 L0 640 Z"),
]

# Night colors of the cards (web app only; same keys and shapes as above)
COLORS_DARK = {"bg": "#2b261f", "red": "#df7a6c", "ink": "#efe6d5", "label": "#b8ab94", "box_fill": "#383027",
               "box_line": "#5b4d3b", "write_line": "#6e5d47", "paper": "#211d18", "cloud": "#3a332a",
               "sound": "#c9ab90", "sound_on": "#f0907f"}
MOUNTAINS_DARK = [(color, path) for color, (_, path) in zip(("#352f27", "#40392f", "#4c4437"), MOUNTAINS)]

# Layout tables, keyed by number of characters
FRONT_SIZE = {1: 340, 2: 260, 3: 200}       # glyph size on the front
FRONT_GAP = {1: 0, 2: 24, 3: 10}
FRONT_CY = 300
# Square size on the back, keyed by (characters, distinct characters): a repeated character
# (e.g. 妈妈) needs a single stroke row, so its squares can be bigger.
SQUARE = {(1, 1): 250, (2, 2): 170, (2, 1): 225, (3, 3): 144, (3, 2): 160, (3, 1): 178}
ROW_GAP = {1: 8, 2: 8, 3: 6}
FIELD_FONT = {1: (30, 24), 2: (28, 24), 3: (24, 22)}   # (pinyin, translation)
IPA_FONT = {1: 20, 2: 18, 3: 15}

# Fixed card texts per language (ISO code). These are only defaults: any other language is added in
# the JSON file itself (top-level "texts" object, same keys), and a missing language falls back to English.
DEFAULT_LANG = "es"
LABELS = {
    "es": {"pinyin": "Pinyin", "pinyin_ipa": "Pinyin · IPA", "translation": "Traducción",
           "example": "Ejemplo de uso", "strokes": "Orden de los trazos",
           "char": "carácter", "ordinals": ["1.er", "2.º", "3.er"]},
    "en": {"pinyin": "Pinyin", "pinyin_ipa": "Pinyin · IPA", "translation": "Translation",
           "example": "Example", "strokes": "Stroke order",
           "char": "character", "ordinals": ["1st", "2nd", "3rd"]},
    "fr": {"pinyin": "Pinyin", "pinyin_ipa": "Pinyin · API", "translation": "Traduction",
           "example": "Exemple d'usage", "strokes": "Ordre des traits",
           "char": "caractère", "ordinals": ["1er", "2e", "3e"]},
    "pt": {"pinyin": "Pinyin", "pinyin_ipa": "Pinyin · AFI", "translation": "Tradução",
           "example": "Exemplo de uso", "strokes": "Ordem dos traços",
           "char": "caractere", "ordinals": ["1.º", "2.º", "3.º"]},
    "it": {"pinyin": "Pinyin", "pinyin_ipa": "Pinyin · IPA", "translation": "Traduzione",
           "example": "Esempio d'uso", "strokes": "Ordine dei tratti",
           "char": "carattere", "ordinals": ["1º", "2º", "3º"]},
    "de": {"pinyin": "Pinyin", "pinyin_ipa": "Pinyin · IPA", "translation": "Übersetzung",
           "example": "Beispiel", "strokes": "Strichfolge",
           "char": "Zeichen", "ordinals": ["1.", "2.", "3."]},
}


def field_texts(lang: str, extra: dict | None = None) -> dict:
    """Fixed texts for `lang`: the file's own "texts" first, then the built-in ones, then English
    (so a partial entry in the file still works)."""
    return {**LABELS["en"], **LABELS.get(lang, {}), **(extra or {}).get(lang, {})}


def has_texts(lang: str, extra: dict | None = None) -> bool:
    return lang in LABELS or lang in (extra or {})

# The renderer draws all text with a single font (cairosvg ignores font fallbacks), so it must
# contain Chinese characters, pinyin tone marks and IPA symbols. Override with --font.
DEFAULT_FONT = "Arial Unicode MS"
