import json
from pathlib import Path

from pypdf import PdfReader

from hanzicards import cli


def pages(path: Path) -> int:
    return len(PdfReader(path).pages)


def test_default_output_is_the_deck(cards_file, tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    cli.main([str(cards_file)])
    assert pages(tmp_path / "build/deck.pdf") == 4        # all four cards have Spanish (the default language)


def test_lang_skips_cards_without_it(cards_file, tmp_path):
    deck = tmp_path / "en.pdf"
    cli.main([str(cards_file), "--lang", "en", "--deck", str(deck)])
    assert pages(deck) == 2                                 # only 大 and 图书馆 have English


def test_fronts_double_the_pages(cards_file, tmp_path):
    deck = tmp_path / "d.pdf"
    cli.main([str(cards_file), "--deck", str(deck), "--fronts"])
    assert pages(deck) == 8


def test_labels_filter_and_sheets(cards_file, tmp_path):
    sheet = tmp_path / "s.pdf"
    cli.main([str(cards_file), "--labels", "hsk1", "--sheet", str(sheet), "--blanks", "1", "0", "1"])
    assert pages(sheet) == 2        # 2 cards with #hsk1 + 3 blank cards fit on one sheet: fronts page + backs page


def test_only_blanks(tmp_path):
    sheet = tmp_path / "blank.pdf"
    cli.main(["x", "--only-blanks", "--blanks", "3", "2", "1", "--sheet", str(sheet)])
    assert pages(sheet) == 2        # 6 blank cards fit on one sheet: front page + back page


def test_web_export_has_all_languages(cards_file, tmp_path):
    cli.main([str(cards_file), "--lang", "en", "--web", str(tmp_path / "web")])
    data = json.loads((tmp_path / "web/deck.json").read_text(encoding="utf-8"))
    assert data["languages"] == ["en", "es"] and data["default_lang"] == "en"
    assert data["labels"] == ["adjectives", "family", "hsk1", "places"]
    assert {c["id"] for c in data["cards"]} == {"大", "妈妈", "图书馆", "学习"}
    assert set(data["glyphs"]) == set("大妈图书馆学习")
    assert {"colors", "mountains", "labels"} <= set(data["theme"]) and data["version"]


def test_random_is_reproducible_and_keeps_pairs(cards_file, tmp_path, monkeypatch):
    seen = []
    monkeypatch.setattr(cli, "write_deck", lambda pairs, *a, **k: seen.append(pairs))
    for args in (["--random", "--seed", "3"], ["--random", "--seed", "3"], []):
        cli.main([str(cards_file), "--deck", str(tmp_path / "x.pdf"), *args])
    shuffled, again, plain = seen
    assert shuffled == again and sorted(shuffled) == sorted(plain)          # same pairs, whole


def test_vocab_and_check(cards_file, capsys):
    cli.main([str(cards_file), "--vocab"])
    out = capsys.readouterr().out
    assert "妈妈 | māma | mamá | family, hsk1" in out and "characters (" in out
    try:
        cli.main([str(cards_file), "--check"])
    except SystemExit as exit:
        assert exit.code == 1                                   # the sample deck has incomplete cards
    out = capsys.readouterr().out
    assert "妈妈: no en version" in out and "[es]: missing example zh" in out
    assert "example uses characters not in the deck" in out    # 很 is not a card


def test_languages_come_from_the_file(cards_file, tmp_path, capsys):
    data = json.loads(cards_file.read_text(encoding="utf-8"))
    data["texts"] = {"sv": {"translation": "Översättning"}}
    data["cards"][0]["lang"]["sv"] = {"translation": "stor"}
    data["cards"][0]["lang"]["nl"] = {"translation": "groot"}      # no fixed texts anywhere
    path = tmp_path / "multi.json"
    path.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")

    cli.main([str(path), "--web", str(tmp_path / "web")])
    out = json.loads((tmp_path / "web/deck.json").read_text(encoding="utf-8"))
    assert out["languages"] == ["en", "es", "nl", "sv"]
    labels = out["theme"]["labels"]
    assert labels["sv"]["translation"] == "Översättning" and labels["sv"]["example"] == "Example"   # partial entry + English
    assert labels["nl"] == labels["en"] and labels["es"]["translation"] == "Traducción"

    try:
        cli.main([str(path), "--check"])
    except SystemExit:
        pass
    out = capsys.readouterr().out
    assert "language nl: no fixed texts" in out and "language sv" not in out
