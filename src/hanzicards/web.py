"""Export for the web app: web/deck.json with every card (all languages), the stroke data of every
character, and the design constants (so the app never duplicates colors or texts)."""
import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path

from .config import COLORS, COLORS_DARK, DEFAULT_LANG, MOUNTAINS, MOUNTAINS_DARK, field_texts
from .model import Card
from .strokes import load_medians, load_strokes


def write_deck_json(cards: list[Card], folder: Path, default_lang: str, texts: dict | None = None) -> Path:
    languages = sorted({code for c in cards for code in c.lang})
    data = {
        "default_lang": default_lang if default_lang in languages else (languages or [DEFAULT_LANG])[0],
        "languages": languages,
        "labels": sorted({label for c in cards for label in c.labels}),
        "theme": {"colors": COLORS, "mountains": MOUNTAINS, "dark": {"colors": COLORS_DARK, "mountains": MOUNTAINS_DARK},
                  "labels": {code: field_texts(code, texts) for code in languages}},
        "cards": [c.to_json() for c in cards],
        "glyphs": {ch: load_strokes(ch) for c in cards for ch in c.chars},
        "medians": {ch: load_medians(ch) for c in cards for ch in c.chars},
    }
    data["version"] = hashlib.md5(json.dumps(data, sort_keys=True).encode()).hexdigest()[:8]
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / "deck.json"
    data["updated"] = _updated(path, data["version"])
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return path


def _updated(path: Path, version: str) -> str:
    """UTC time (ISO 8601) of the last change of the deck: kept while the content (its version) is the same."""
    try:
        old = json.loads(path.read_text(encoding="utf-8"))
        if old.get("version") == version and old.get("updated"):
            return old["updated"]
    except (OSError, ValueError):
        pass
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
