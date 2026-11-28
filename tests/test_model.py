from hanzicards.model import Card, load_cards, select


def test_load_cards(cards_file):
    cards, default = load_cards(cards_file)
    assert default == "es" and len(cards) == 5
    big = cards[0]
    assert big.id == "大" and big.labels == {"adjectives", "hsk1"}          # '#' and case are normalized
    assert big.lang["en"]["example"]["text"] == "very {big}"
    assert cards[1].unique == ["妈"]                                         # repeated character
    assert cards[2].lang["es"]["example"] == {"zh": "", "pinyin": "", "text": ""}


def test_legacy_format_is_spanish(cards_file):
    legacy = load_cards(cards_file)[0][3]
    assert list(legacy.lang) == ["es"]
    assert legacy.lang["es"]["translation"] == "estudiar" and legacy.lang["es"]["example"]["text"] == "{estudiar}"


def test_blank_cards(cards_file):
    blank = load_cards(cards_file)[0][4]
    assert blank.blank and len(blank.chars) == 2 and len(blank.unique) == 2
    assert Card.empty(3).chars == ["0", "1", "2"]


def test_select_by_label(cards_file):
    cards = load_cards(cards_file)[0]
    ids = lambda cs: [c.id for c in cs if not c.blank]
    assert ids(select(cards, any_of=["#family", "places"])) == ["妈妈", "图书馆"]
    assert ids(select(cards, all_of=["adjectives", "hsk1"])) == ["大"]
    assert ids(select(cards, any_of=["hsk1"], none_of=["family"])) == ["大"]
    assert any(c.blank for c in select(cards, any_of=["family"]))           # blank cards always pass


def test_tts_is_optional_and_exported():
    plain = Card.from_json({"chars": "你", "lang": {"es": {"translation": "tú", "example": {}}}})
    assert plain.tts == "" and "tts" not in plain.to_json()
    custom = Card.from_json({"chars": "教", "tts": "教书", "lang": {"es": {"translation": "enseñar", "example": {}}}})
    assert custom.tts == "教书" and custom.to_json()["tts"] == "教书"
