"""Card data model and JSON loading.

JSON format (see data/cards.json):
    {"default_lang": "es",
     "cards": [{"chars": "妈妈", "pinyin": "māma", "ipa": "ma˥ ma",
                "labels": ["#family", "hsk1"],
                "lang": {"es": {"translation": "mamá",
                                "example": {"zh": "我{妈妈}很忙。", "pinyin": "Wǒ {māma} hěn máng.",
                                            "text": "Mi {mamá} está muy ocupada."}},
                         "en": {...}}},
               {"blank": 2}]}
Characters, pinyin, IPA and strokes are shared by all languages; translation and example are per
language. {braces} mark the word to highlight in an example. {"blank": n} is an empty card for
n characters, to fill in by hand. An optional "tts" string on a card is the text the web app reads
aloud for the word (e.g. "教书" when the speech engine misreads 教 alone).
"""
import json
from dataclasses import dataclass, field
from pathlib import Path

from .config import DEFAULT_LANG


def norm_label(label: str) -> str:
    return str(label).strip().lstrip("#").lower()


@dataclass
class Card:
    chars: list[str]
    pinyin: str = ""
    ipa: str = ""
    labels: frozenset[str] = frozenset()
    lang: dict[str, dict] = field(default_factory=dict)   # ISO code -> {"translation", "example"}
    tts: str = ""   # optional text the web app reads aloud instead of the characters (for polyphonic ones)
    blank: bool = False

    @property
    def id(self) -> str:
        return "".join(self.chars)

    @property
    def unique(self) -> list[str]:
        """Distinct characters in order of appearance (one stroke row each)."""
        return list(dict.fromkeys(self.chars))

    @classmethod
    def empty(cls, n: int) -> "Card":
        return cls(chars=[str(i) for i in range(n)], blank=True)   # distinct placeholders

    @classmethod
    def from_json(cls, raw: dict) -> "Card":
        if raw.get("blank"):
            return cls.empty(int(raw["blank"]))
        lang = raw.get("lang") or {DEFAULT_LANG: {"translation": raw.get("translation", ""),
                                                  "example": raw.get("example", {})}}   # legacy format
        return cls(
            chars=[c for c in raw["chars"] if not c.isspace()],
            pinyin=raw.get("pinyin", ""),
            ipa=raw.get("ipa", ""),
            tts=raw.get("tts", ""),
            labels=frozenset(filter(None, map(norm_label, raw.get("labels", [])))),
            lang={code: _lang_entry(code, entry) for code, entry in lang.items()},
        )

    def to_json(self) -> dict:
        return {"id": self.id, "chars": self.chars, "pinyin": self.pinyin, "ipa": self.ipa,
                "labels": sorted(self.labels), "lang": self.lang, **({"tts": self.tts} if self.tts else {})}


def _lang_entry(code: str, entry: dict) -> dict:
    ex = entry.get("example") or {}
    return {"translation": entry.get("translation", ""),
            "example": {"zh": ex.get("zh", ""), "pinyin": ex.get("pinyin", ""),
                        "text": ex.get("text") or ex.get(code, "")}}


def load_cards(path: Path) -> tuple[list[Card], str]:
    """Cards and the default language of a JSON file."""
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    raws, default = (data["cards"], data.get("default_lang", DEFAULT_LANG)) if isinstance(data, dict) \
        else (data, DEFAULT_LANG)
    return [Card.from_json(r) for r in raws], default


def load_texts(path: Path) -> dict:
    """Optional fixed card texts per language declared in the JSON file ("texts")."""
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    return data.get("texts", {}) if isinstance(data, dict) else {}


def select(cards, any_of=(), all_of=(), none_of=()) -> list[Card]:
    """Filter by label: at least one of `any_of`, every one of `all_of`, none of `none_of`.
    Blank cards always pass."""
    any_of, all_of, none_of = ({norm_label(x) for x in s} for s in (any_of, all_of, none_of))
    return [c for c in cards if c.blank or (
        (not any_of or c.labels & any_of) and all_of <= c.labels and not c.labels & none_of)]
