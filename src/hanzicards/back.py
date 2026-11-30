"""Back side of a card: characters, pinyin/IPA, translation, example and stroke order."""
from .config import (
    BOX_LINE,
    FIELD_FONT,
    INK,
    IPA_FONT,
    LABEL,
    MAX_STEPS,
    PAD,
    PAPER,
    RED,
    ROW_GAP,
    SQUARE,
    STEP_GAP,
    WRITE_LINE,
    H,
    W,
    field_texts,
)
from .model import Card
from .strokes import group_steps
from .svg import box, char_square, field, fit_size, frame, glyph, line, text


def step_row(x, y, size, paths) -> str:
    """One box per stroke-order step (at most MAX_STEPS). An empty `paths` (blank card) keeps
    all MAX_STEPS empty boxes to write in by hand."""
    steps = group_steps(len(paths))
    out = []
    for i in range(len(steps) if paths else MAX_STEPS):
        left = x + i * (size + STEP_GAP)
        mx, my = left + size / 2, y + size / 2
        out.append(f'<rect x="{left:.2f}" y="{y:.2f}" width="{size:.2f}" height="{size:.2f}" rx="8" '
                   f'fill="{PAPER}" stroke="{BOX_LINE}"/>'
                   + line(left, my, left + size, my, RED, 1, "", .22) + line(mx, y, mx, y + size, RED, 1, "", .22))
        if paths:
            out.append(glyph(paths, mx, my, size * .88, *steps[i]))
    return "".join(out)


def example_box(x, y, w, h, example, label_text) -> str:
    k = min(1.3, max(1.0, h / 200))          # bigger text when the box is tall
    out = box(x, y, w, h) + text(x + 16, y + 21, label_text, 12, LABEL)
    row_h = (h - 50) / 3
    rows = [(example.get("zh", ""), 24 * k, INK), (example.get("pinyin", ""), 15 * k, LABEL),
            (example.get("text", ""), 15 * k, INK)]
    for i, (value, size, color) in enumerate(rows):
        ly = y + 38 + row_h * (i + 1)
        out += (line(x + 16, ly, x + w - 16, ly, WRITE_LINE)
                + text(x + 16, ly - 6, value, fit_size(value, size, w - 32), color))
    return out


def render_back(card: Card, lang: str, strokes: dict[str, list[str]], texts: dict | None = None) -> str:
    """Back side as SVG markup (design units W x H)."""
    labels = field_texts(lang, texts)
    data = card.lang.get(lang, {})
    count, unique = len(card.chars), card.unique
    rows, gap = len(unique), ROW_GAP[len(card.chars)]
    square = SQUARE[(count, rows)]

    inner_w = W - 2 * PAD
    cell = (inner_w - (MAX_STEPS - 1) * STEP_GAP) / MAX_STEPS
    row_h = 16 + gap + cell
    rows_y = H - PAD - (rows * row_h + (rows - 1) * gap)

    out = [frame()]
    out += [char_square(PAD + i * (square + 10), PAD, square, strokes.get(c, [])) for i, c in enumerate(card.chars)]

    # pinyin (+ IPA) and translation, stacked to the right of the squares
    right_x = PAD + count * square + (count - 1) * 10 + 16
    right_w = W - PAD - right_x
    field_gap = 8 if count == 3 else 12
    avail = square - field_gap
    pinyin_h = avail * .58 if card.ipa and count > 1 else avail / 2
    pinyin_size, translation_size = FIELD_FONT[count]
    out.append(field(labels["pinyin_ipa" if card.ipa else "pinyin"], card.pinyin, right_x, PAD, right_w,
                     pinyin_h, pinyin_size, card.ipa, IPA_FONT[count]))
    out.append(field(labels["translation"], data.get("translation", ""), right_x, PAD + pinyin_h + field_gap,
                     right_w, avail - pinyin_h, translation_size))

    example_y = PAD + square + 16
    out.append(example_box(PAD, example_y, inner_w, rows_y - 16 - example_y, data.get("example", {}),
                           labels["example"]))

    for i, c in enumerate(unique):
        y = rows_y + i * (row_h + gap)
        suffix = f" · {labels['ordinals'][i]} {labels['char']}" if rows > 1 else ""
        out.append(text(PAD, y + 12, labels["strokes"] + suffix, 12, LABEL))
        out.append(step_row(PAD, y + 16 + gap, cell, strokes.get(c, [])))
    return "".join(out)
