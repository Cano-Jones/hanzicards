"""Stroke data from hanzi-writer-data (https://github.com/chanind/hanzi-writer-data), cached on disk."""
import json
import os
import urllib.parse
import urllib.request
from pathlib import Path

from .config import MAX_STEPS

DATA_URL = "https://cdn.jsdelivr.net/npm/hanzi-writer-data@2.0.1/{}.json"

# Letters used in Chinese words (T恤衫) that hanzi-writer-data does not have, in the same format and coordinates.
LETTERS = {
    "T": {"strokes": ["M 212 724 L 812 724 L 812 650 L 212 650 Z", "M 474 690 L 550 690 L 550 40 L 474 40 Z"],
          "medians": [[[220, 687], [512, 687], [804, 687]], [[512, 682], [512, 365], [512, 48]]]},
}


def cache_dir() -> Path:
    return Path(os.environ.get("HANZICARDS_CACHE", ".hanzi_cache"))


def load_char(char: str) -> dict:
    """The hanzi-writer-data entry of `char` ("strokes", "medians", …), downloaded once and then cached."""
    if char in LETTERS:
        return LETTERS[char]
    path = cache_dir() / f"{char}.json"
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        tmp = path.with_suffix(f".{os.getpid()}.tmp")
        try:
            urllib.request.urlretrieve(DATA_URL.format(urllib.parse.quote(char)), tmp)
        except OSError as error:
            raise SystemExit(f"Could not download the stroke data of '{char}' ({error}). "
                             "Check your connection, or copy the file to the cache folder.") from None
        tmp.replace(path)
    return json.loads(path.read_text(encoding="utf-8"))


def load_strokes(char: str) -> list[str]:
    """SVG path of every stroke of `char`, in writing order."""
    return load_char(char)["strokes"]


def load_medians(char: str) -> list[list[list[float]]]:
    """Centre line of every stroke of `char` (the writing practice of the web app compares the drawing to it)."""
    return load_char(char)["medians"]


def group_steps(count: int, cells: int = MAX_STEPS) -> list[tuple[int, int]]:
    """Split `count` strokes into at most `cells` consecutive (start, end) steps.

    With `cells` strokes or fewer, every stroke gets its own step (so no empty boxes)."""
    if count <= cells:
        return [(i, i + 1) for i in range(count)]
    bounds = [i * count // cells for i in range(cells + 1)]
    return list(zip(bounds, bounds[1:]))
