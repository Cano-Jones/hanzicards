"""Checks the browser search (web/js/search.js) against the real deck with plain node."""
import json
import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
pytestmark = pytest.mark.skipif(shutil.which("node") is None, reason="node not installed")

SCRIPT = """
import fs from 'fs';
import { buildIndex, search } from '%s';
const deck = JSON.parse(fs.readFileSync('%s'));
const index = buildIndex(deck.cards);
const out = {};
for (const q of %s) out[q] = search(index, q, 'es').map((r) => r.card.chars.join(''));
console.log(JSON.stringify(out));
"""


def run(queries):
    deck = ROOT / "web" / "deck.json"
    if not deck.exists():
        pytest.skip("web/deck.json not generated")
    code = SCRIPT % (ROOT / "web/js/search.js", deck, json.dumps(queries))
    res = subprocess.run(["node", "--input-type=module", "-e", code], capture_output=True, text=True, check=True)
    return json.loads(res.stdout)


def test_pinyin_and_translations():
    r = run(["ta", "tā", "este", "esta", "esto", "ni3 hao", "zhongguo", "papa", "zzzz"])
    assert r["ta"][:4] == ["她", "他", "他们", "她们"] or r["ta"][:4] == ["他", "她", "他们", "她们"]
    assert r["tā"][:2] and set(r["tā"][:2]) == {"他", "她"}
    for q in ("este", "esta", "esto"):
        assert r[q][0] == "这"
    assert r["ni3 hao"][0] == "你好"
    assert r["zhongguo"][0] == "中国"
    assert r["papa"][0] == "爸爸"
    assert r["zzzz"] == []
