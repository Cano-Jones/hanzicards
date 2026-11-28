"""Deck inspection: the vocabulary overview and the consistency check (used by the card-design agent)."""
import re

from .config import has_texts
from .model import Card
from .strokes import load_strokes

MAX_CHARS = 3


def is_cjk(ch: str) -> bool:
    return "一" <= ch <= "鿿"


def known_chars(cards: list[Card]) -> set[str]:
    return {ch for c in cards if not c.blank for ch in c.chars}


def vocab_lines(cards: list[Card], lang: str) -> list[str]:
    """One line per card ("妈妈 | māma | mom | family, nouns") plus the set of known characters."""
    cards = [c for c in cards if not c.blank]
    lines = [f"{c.id} | {c.pinyin} | {c.lang.get(lang, {}).get('translation', '')} | {', '.join(sorted(c.labels))}"
             for c in cards]
    return lines + ["", f"characters ({len(known_chars(cards))}): {''.join(sorted(known_chars(cards)))}"]


def highlighted(value: str) -> list[str]:
    return re.findall(r"\{([^}]*)\}", value)


def check(cards: list[Card], strokes: bool = True, texts: dict | None = None) -> tuple[list[str], list[str]]:
    """(errors, warnings). Errors make a card unusable; warnings are things worth a look,
    like example sentences that use characters not yet in the deck."""
    errors, warnings = [], []
    cards = [c for c in cards if not c.blank]
    languages = {code for c in cards for code in c.lang}
    known = known_chars(cards)
    seen, unknown = set(), {}
    warnings += [f"language {code}: no fixed texts (add a \"texts\" entry to the JSON), English is used"
                 for code in sorted(languages) if not has_texts(code, texts)]
    for card in cards:
        where = card.id
        if not 1 <= len(card.chars) <= MAX_CHARS:
            errors.append(f"{where}: needs 1 to {MAX_CHARS} characters")
        if card.id in seen:
            errors.append(f"{where}: duplicated card")
        seen.add(card.id)
        if not card.pinyin:
            errors.append(f"{where}: missing pinyin")
        if not card.ipa:
            warnings.append(f"{where}: missing ipa")
        if not card.labels:
            warnings.append(f"{where}: no labels")
        if not card.lang:
            errors.append(f"{where}: no language at all")
        if missing := sorted(languages - set(card.lang)):
            warnings.append(f"{where}: no {', '.join(missing)} version (hidden when studying that language)")
        for code, data in sorted(card.lang.items()):
            if not data["translation"]:
                errors.append(f"{where} [{code}]: missing translation")
            ex = data["example"]
            for key in ("zh", "pinyin", "text"):
                if not ex[key]:
                    errors.append(f"{where} [{code}]: missing example {key}")
                elif "{" not in ex[key] or ex[key].count("{") != ex[key].count("}"):
                    errors.append(f"{where} [{code}]: example {key} needs the studied word in {{braces}}")
            if ex["zh"] and card.id not in "".join(highlighted(ex["zh"])).replace(" ", ""):
                warnings.append(f"{where} [{code}]: the braces in example zh do not cover {card.id}")
            new = "".join(sorted({ch for ch in re.sub(r"[{}]", "", ex["zh"]) if is_cjk(ch)} - known))
            if new:
                unknown.setdefault((where, new), []).append(code)    # same sentence in several languages: one warning
        if strokes:
            for ch in card.unique:
                try:
                    load_strokes(ch)
                except SystemExit as error:
                    errors.append(f"{where}: no stroke data for {ch} ({error})")
    warnings += [f"{where} [{', '.join(codes)}]: example uses characters not in the deck: {new}"
                 for (where, new), codes in unknown.items()]
    return errors, warnings
