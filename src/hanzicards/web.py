"""Export for the web app: web/deck.json with every card (all languages), the stroke data of every
character, and the design constants (so the app never duplicates colors or texts)."""
import hashlib
import json
from pathlib import Path

from .config import COLORS, DEFAULT_LANG, MOUNTAINS, field_texts
from .model import Card
from .strokes import load_strokes


def write_deck_json(cards: list[Card], folder: Path, default_lang: str, texts: dict | None = None) -> Path:
    languages = sorted({code for c in cards for code in c.lang})
    data = {
        "default_lang": default_lang if default_lang in languages else (languages or [DEFAULT_LANG])[0],
        "languages": languages,
        "labels": sorted({label for c in cards for label in c.labels}),
        "theme": {"colors": COLORS, "mountains": MOUNTAINS, "labels": {code: field_texts(code, texts) for code in languages}},
        "cards": [c.to_json() for c in cards],
        "glyphs": {ch: load_strokes(ch) for c in cards for ch in c.chars},
    }
    data["version"] = hashlib.md5(json.dumps(data, sort_keys=True).encode()).hexdigest()[:8]
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / "deck.json"
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return path
