import json

import pytest

from hanzicards import strokes


@pytest.fixture(autouse=True)
def offline_strokes(tmp_path, monkeypatch):
    """Never touch the network: fake stroke data, with 1 + (code point % 14) strokes per character."""
    monkeypatch.setenv("HANZICARDS_CACHE", str(tmp_path / "cache"))

    def fake_download(url, dest):
        char = strokes.urllib.parse.unquote(url.rsplit("/", 1)[1][:-5])
        paths = [f"M{i} 0 L{i} 10 L{i + 5} 10 Z" for i in range(1 + ord(char) % 14)]
        open(dest, "w", encoding="utf-8").write(json.dumps({"strokes": paths}))

    monkeypatch.setattr(strokes.urllib.request, "urlretrieve", fake_download)


@pytest.fixture
def cards_file(tmp_path):
    data = {"default_lang": "es", "cards": [
        {"chars": "大", "pinyin": "dà", "ipa": "ta˥˩", "labels": ["#adjectives", "HSK1"],
         "lang": {"es": {"translation": "grande", "example": {"zh": "很{大}", "pinyin": "hěn {dà}", "text": "muy {grande}"}},
                  "en": {"translation": "big", "example": {"zh": "很{大}", "pinyin": "hěn {dà}", "text": "very {big}"}}}},
        {"chars": "妈妈", "pinyin": "māma", "labels": ["family", "hsk1"],
         "lang": {"es": {"translation": "mamá", "example": {"zh": "我{妈妈}", "pinyin": "wǒ {māma}", "text": "mi {mamá}"}}}},
        {"chars": "图书馆", "pinyin": "túshūguǎn", "labels": ["places"],
         "lang": {"es": {"translation": "biblioteca"}, "en": {"translation": "library"}}},
        {"chars": "学习", "pinyin": "xuéxí", "translation": "estudiar", "example": {"zh": "{学习}", "pinyin": "{xuéxí}", "es": "{estudiar}"}},
        {"blank": 2},
    ]}
    path = tmp_path / "cards.json"
    path.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    return path
