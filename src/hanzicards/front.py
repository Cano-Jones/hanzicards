"""Front side of a card: only the character(s), over a mountain landscape."""
from .config import BG, CLOUD, FRONT_CY, FRONT_GAP, FRONT_SIZE, H, MOUNTAINS, RADIUS, W
from .model import Card
from .svg import frame, glyph


def _cloud(x, y, scale=1.0) -> str:
    return (f'<g transform="translate({x},{y}) scale({scale})" fill="{CLOUD}">'
            '<rect x="0" y="26" width="150" height="12" rx="6"/>'
            '<rect x="26" y="8" width="86" height="12" rx="6"/></g>')


def render_front(card: Card, strokes: dict[str, list[str]]) -> str:
    count = len(card.chars)
    size, pitch = FRONT_SIZE[count], FRONT_SIZE[count] + FRONT_GAP[count]
    out = [f'<defs><clipPath id="card-clip"><rect width="{W}" height="{H}" rx="{RADIUS}"/></clipPath></defs>',
           f'<rect width="{W}" height="{H}" rx="{RADIUS}" fill="{BG}"/>',
           '<g clip-path="url(#card-clip)">', _cloud(78, 78), _cloud(660, 58, 1.13), _cloud(560, 128, .7)]
    out += [f'<path d="{d}" fill="{color}"/>' for color, d in MOUNTAINS]
    out += ["</g>", frame(background=False)]
    out += [glyph(strokes.get(c, []), W / 2 + (i - (count - 1) / 2) * pitch, FRONT_CY, size)
            for i, c in enumerate(card.chars)]
    return "".join(out)
