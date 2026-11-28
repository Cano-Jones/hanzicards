"""Pinyin (with tone marks) -> IPA, with third-tone sandhi (3+3 -> 2+3), in the style of data/cards.json.

    uv run --with dragonmapper python scripts/ipa.py "nǐ hǎo" "wǒmen" "bú kèqi"

Other sandhi (不, 一, neutral-tone half-third...) is not applied: check those by hand.
"""
import re
import sys

from dragonmapper import transcriptions as tr

SYLLABLE = re.compile(r"([A-Za-zü]+)([1-5])")


def sandhi(numbered: str) -> str:
    """Change every third tone followed by another third tone into a second tone."""
    syllables = SYLLABLE.findall(numbered)
    tones = [int(t) for _, t in syllables]
    for i in range(len(tones) - 1):
        if tones[i] == 3 and tones[i + 1] == 3:
            tones[i] = 2
    it = iter(tones)
    return SYLLABLE.sub(lambda m: f"{m.group(1)}{next(it)}", numbered)


def pinyin_to_ipa(pinyin: str) -> str:
    return tr.pinyin_to_ipa(sandhi(tr.accented_to_numbered(pinyin)))


if __name__ == "__main__":
    for item in sys.argv[1:]:
        print(f"{item}\t{pinyin_to_ipa(item)}")
