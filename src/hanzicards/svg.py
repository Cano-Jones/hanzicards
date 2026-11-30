"""SVG building blocks shared by the front, the back and the sheets. Everything returns strings."""
import math
import re
from xml.sax.saxutils import escape

from .config import (
    BG,
    BOX_FILL,
    BOX_LINE,
    CARD_MM,
    INK,
    LABEL,
    PAPER,
    RADIUS,
    RED,
    WRITE_LINE,
    H,
    W,
)


def num(v: float) -> str:
    return f"{v:.2f}".rstrip("0").rstrip(".")


def root(body: str, font: str, view=(W, H), size_mm=CARD_MM) -> str:
    """<svg> element. All text uses `font` (set once here, so the drawing code never repeats it)."""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{size_mm[0]}mm" height="{size_mm[1]}mm" '
            f'viewBox="0 0 {view[0]} {view[1]}"><style>text{{font-family:"{font}"}}</style>{body}</svg>')


def fit_size(value: str, size: float, max_width: float) -> float:
    """Shrink `size` so that `value` fits in `max_width` (CJK ≈ 1 em per character, others ≈ 0.55)."""
    em = sum(1 if ord(ch) > 0x2E80 else 0.55 for ch in re.sub(r"[{}]", "", value)) or 1
    return min(size, max_width / em)


def text(x, y, value, size, fill=INK, anchor="start") -> str:
    """Text where {a word} between braces is highlighted in red bold."""
    if not value:
        return ""
    parts = "".join(
        f'<tspan fill="{RED}" font-weight="700">{escape(p[1:-1])}</tspan>' if p[:1] == "{" and p[-1:] == "}"
        else escape(p)
        for p in re.split(r"(\{[^}]*\})", value))
    return (f'<text x="{num(x)}" y="{num(y)}" font-size="{num(size)}" fill="{fill}" '
            f'text-anchor="{anchor}" xml:space="preserve">{parts}</text>')


def line(x1, y1, x2, y2, stroke, width=1, dash="", opacity=1) -> str:
    dash = f' stroke-dasharray="{dash}"' if dash else ""
    return (f'<line x1="{num(x1)}" y1="{num(y1)}" x2="{num(x2)}" y2="{num(y2)}" stroke="{stroke}" '
            f'stroke-width="{width}" stroke-opacity="{opacity}"{dash}/>')


def diamond(cx, cy, r, fill, stroke="", stroke_width=0) -> str:
    pts = f"{num(cx)},{num(cy - r)} {num(cx + r)},{num(cy)} {num(cx)},{num(cy + r)} {num(cx - r)},{num(cy)}"
    stroke = f' stroke="{stroke}" stroke-width="{stroke_width}"' if stroke else ""
    return f'<polygon points="{pts}" fill="{fill}"{stroke}/>'


def frame(background: bool = True) -> str:
    """Double red border with diamond ornaments (and the cream background if `background`)."""
    r = 12 / math.sqrt(2)
    parts = [f'<rect width="{W}" height="{H}" rx="{RADIUS}" fill="{BG}"/>' if background else "",
             f'<rect x="11" y="11" width="{W - 22}" height="{H - 22}" rx="21" fill="none" stroke="{RED}" stroke-width="2"/>',
             f'<rect x="17.5" y="17.5" width="{W - 35}" height="{H - 35}" rx="14.5" fill="none" '
             f'stroke="{RED}" stroke-opacity=".4"/>']
    parts += [diamond(x, y, r, RED) for x in (16.5, W - 16.5) for y in (16.5, H - 16.5)]
    parts += [diamond(W / 2, y, 6.5, BG, RED, 2) for y in (10, H - 10)]
    return "".join(parts)


def glyph(paths, cx, cy, size, start=None, end=None) -> str:
    """Character drawn from its stroke paths. With start/end, strokes in [start, end) are red,
    earlier ones black and later ones omitted (a stroke-order step)."""
    k = size / 1024
    out = [f'<g transform="translate({num(cx)},{num(cy)}) scale({k:.5f},{-k:.5f}) translate(-512,-388)">']
    for i, d in enumerate(paths):
        if end is None or i < start:
            out.append(f'<path d="{d}" fill="{INK}"/>')
        elif i < end:
            out.append(f'<path d="{d}" fill="{RED}"/>')
    return "".join(out) + "</g>"


def box(x, y, w, h) -> str:
    return (f'<rect x="{num(x)}" y="{num(y)}" width="{num(w)}" height="{num(h)}" rx="12" '
            f'fill="{BOX_FILL}" stroke="{BOX_LINE}"/>')


def char_square(x, y, size, paths) -> str:
    """Large practice square (田字格) with the character inside."""
    cx, cy = x + size / 2, y + size / 2
    return (f'<rect x="{x + 1}" y="{y + 1}" width="{size - 2}" height="{size - 2}" fill="{PAPER}" '
            f'stroke="{RED}" stroke-width="2"/>'
            + line(x, cy, x + size, cy, RED, 1, "6,6", .5) + line(cx, y, cx, y + size, RED, 1, "6,6", .5)
            + line(x, y, x + size, y + size, RED, 1, "", .28) + line(x + size, y, x, y + size, RED, 1, "", .28)
            + glyph(paths, cx, cy, size * .9))


def field(label_text, value, x, y, w, h, size, ipa="", ipa_size=0) -> str:
    """Box with a small label, a centered value (plus optional IPA below) and a writing line."""
    cx, top, bottom = x + w / 2, y + 26, y + h - 10
    size = fit_size(value, size, w - 28)
    out = (box(x, y, w, h) + text(cx, y + 21, label_text, 12, LABEL, "middle")
           + line(x + 14, bottom, x + w - 14, bottom, WRITE_LINE))
    if ipa:
        ipa = f"[{ipa}]"
        ipa_size = fit_size(ipa, ipa_size, w - 28)
        base = top + (bottom - top - (size * .75 + 5 + ipa_size * .8)) / 2 + size * .75
        return (out + text(cx, base, value, size, INK, "middle")
                + text(cx, base + 5 + ipa_size * .8, ipa, ipa_size, LABEL, "middle"))
    return out + text(cx, (top + bottom) / 2 + size * .35, value, size, INK, "middle")
