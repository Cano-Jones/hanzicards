"""Regenerate the app icons (web/icons) from the stroke data of one character.

    HANZICARDS_CACHE=... python scripts/make_icons.py [character]
"""
import sys
from pathlib import Path

import cairosvg

from hanzicards.config import BG, RED
from hanzicards.strokes import load_strokes

char = sys.argv[1] if len(sys.argv) > 1 else "学"
paths = load_strokes(char)
out = Path(__file__).resolve().parent.parent / "web" / "icons"
out.mkdir(parents=True, exist_ok=True)


def icon(size: int, scale: float, radius: float) -> bytes:
    """Red square with the character; `scale` is the glyph size relative to the icon."""
    k = size * scale / 1024
    glyph = "".join(f'<path d="{d}" fill="{BG}"/>' for d in paths)
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}">'
           f'<rect width="{size}" height="{size}" rx="{radius}" fill="{RED}"/>'
           f'<g transform="translate({size / 2},{size / 2}) scale({k},{-k}) translate(-512,-388)">{glyph}</g></svg>')
    return cairosvg.svg2png(bytestring=svg.encode())


for name, size, scale, radius in [("icon-192.png", 192, .8, 38), ("icon-512.png", 512, .8, 102),
                                  ("icon-maskable-512.png", 512, .58, 0)]:   # maskable: full bleed, safe zone
    (out / name).write_bytes(icon(size, scale, radius))
    print(out / name)
