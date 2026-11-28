import re
import xml.etree.ElementTree as ET

import pytest

from hanzicards.back import render_back
from hanzicards.config import W, H
from hanzicards.front import render_front
from hanzicards.model import Card
from hanzicards.pdf import sheet_layout, sheet_page
from hanzicards.strokes import group_steps, load_strokes
from hanzicards.svg import fit_size, root, text


def strokes_of(card):
    return {c: load_strokes(c) for c in card.unique if not card.blank}


def parse(body):
    return ET.fromstring(root(body, "Test Font"))


@pytest.mark.parametrize("count,expected", [(1, 1), (3, 3), (12, 12), (13, 12), (30, 12)])
def test_group_steps_never_exceeds_12(count, expected):
    steps = group_steps(count)
    assert len(steps) == expected
    assert steps[0][0] == 0 and steps[-1][1] == count
    assert all(a[1] == b[0] for a, b in zip(steps, steps[1:]))               # contiguous, nothing lost


def test_text_highlights_braces_and_escapes():
    out = text(0, 0, "a {b} <c>", 10)
    assert '<tspan fill="#b3392f" font-weight="700">b</tspan>' in out and "&lt;c&gt;" in out
    assert text(0, 0, "", 10) == ""
    assert fit_size("中" * 10, 30, 100) == 10 and fit_size("a", 30, 100) == 30


@pytest.mark.parametrize("chars", ["大", "妈妈", "图书馆", "一点点"])
def test_back_and_front_are_valid_svg(cards_file, chars):
    card = Card(chars=list(chars), pinyin="x", ipa="y", lang={"es": {"translation": "t", "example": {"zh": "z", "pinyin": "p", "text": "e"}}})
    strokes = strokes_of(card)
    for body in (render_back(card, "es", strokes), render_front(card, strokes)):
        assert parse(body).tag.endswith("svg")


def step_boxes(body):
    return len(re.findall(r'rx="8" fill="#fffdf8"', body))


def test_only_needed_step_boxes():
    card = Card(chars=list("大"))
    paths = strokes_of(card)
    expected = min(len(paths["大"]), 12)
    assert step_boxes(render_back(card, "es", paths)) == expected


def test_repeated_characters_get_one_stroke_row():
    same, different = Card(chars=list("妈妈")), Card(chars=list("妈女"))
    s_same, s_diff = strokes_of(same), strokes_of(different)
    assert step_boxes(render_back(same, "es", s_same)) == min(len(s_same["妈"]), 12)
    assert step_boxes(render_back(different, "es", s_diff)) == sum(min(len(s_diff[c]), 12) for c in "妈女")


def test_blank_card_keeps_12_empty_boxes():
    assert step_boxes(render_back(Card.empty(1), "es", {})) == 12
    assert step_boxes(render_back(Card.empty(3), "es", {})) == 36


def test_labels_follow_language():
    card = Card(chars=list("大"), lang={"en": {"translation": "big"}})
    body = render_back(card, "en", strokes_of(card))
    assert "Stroke order" in body and "Translation" in body


def test_sheet_mirrors_columns_for_double_sided_printing():
    xs, ys = sheet_layout()
    assert len(xs) == 2 and len(ys) == 4
    page = sheet_page(["<g id='first'/>"], "Test Font", mirror=False)
    mirrored = sheet_page(["<g id='first'/>"], "Test Font", mirror=True)
    first_x = lambda svg: float(re.search(r"translate\(([\d.]+),", svg).group(1))
    assert abs(first_x(page) - xs[0]) < 1e-3 and abs(first_x(mirrored) - xs[1]) < 1e-3
    parse(page)


def test_clip_ids_are_unique_in_a_page():
    card = Card(chars=list("大"))
    front = render_front(card, strokes_of(card))
    page = sheet_page([front, front], "Test Font", mirror=False)
    assert "card-clip0" in page and "card-clip1" in page and page.count('id="card-clip0"') == 1
