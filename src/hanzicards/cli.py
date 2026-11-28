"""Command line interface: `hanzicards cards.json [options]` (see README)."""
import argparse
import random
import sys
from pathlib import Path

from .back import render_back
from .check import check, vocab_lines
from .config import DEFAULT_FONT, DEFAULT_LANG, has_texts
from .front import render_front
from .model import Card, load_cards, load_texts, select
from .pdf import write_deck, write_sheets
from .strokes import load_strokes
from .web import write_deck_json

DECK, SHEET, WEB = Path("build/deck.pdf"), Path("build/sheet.pdf"), Path("web")


def parse_args(argv=None) -> argparse.Namespace:
    p = argparse.ArgumentParser(prog="hanzicards", description="Chinese flashcards with stroke order.")
    p.add_argument("input", nargs="?", type=Path, default=Path("data/cards.json"), help="cards JSON file")

    out = p.add_argument_group("outputs (with none given, --deck is used)")
    out.add_argument("--deck", nargs="?", const=DECK, type=Path, metavar="FILE",
                     help=f"study deck PDF, one card per page (default {DECK})")
    out.add_argument("--fronts", action="store_true", help="in the deck, put each front before its back")
    out.add_argument("--sheet", nargs="?", const=SHEET, type=Path, metavar="FILE",
                     help=f"A4 sheets to print double-sided and cut out (default {SHEET})")
    out.add_argument("--web", nargs="?", const=WEB, type=Path, metavar="DIR",
                     help=f"write DIR/deck.json for the web app (default {WEB}/)")

    sel = p.add_argument_group("selection")
    sel.add_argument("--lang", metavar="ISO", help="language of translation and example (es, en, fr...)")
    sel.add_argument("--labels", nargs="+", metavar="LABEL", default=(), help="cards with ANY of these labels")
    sel.add_argument("--labels-all", nargs="+", metavar="LABEL", default=(), help="cards with ALL of these labels")
    sel.add_argument("--exclude-labels", nargs="+", metavar="LABEL", default=(), help="drop cards with any of these")
    sel.add_argument("--list-labels", action="store_true", help="show the labels and languages in the file, then exit")
    sel.add_argument("--vocab", action="store_true", help="list the cards (word | pinyin | translation | labels) and the known characters, then exit")
    sel.add_argument("--check", action="store_true", help="validate the file (and warn about example sentences with characters not in the deck), then exit")
    sel.add_argument("--random", action="store_true", help="shuffle the cards (front/back pairs stay together)")
    sel.add_argument("--seed", type=int, help="seed for --random, to repeat an order")

    blank = p.add_argument_group("blank cards (printed on the sheets only)")
    blank.add_argument("--blanks", nargs=3, type=int, metavar=("I", "J", "K"),
                       help="add I blank cards of 1 character, J of 2 and K of 3, to fill in by hand")
    blank.add_argument("--only-blanks", action="store_true", help="ignore the JSON; only the --blanks cards")

    p.add_argument("--font", default=DEFAULT_FONT, help="font with Chinese, pinyin tone marks and IPA "
                   f"(default: {DEFAULT_FONT})")
    args = p.parse_args(argv)
    if args.only_blanks and not args.blanks:
        p.error("--only-blanks needs --blanks I J K")
    if not (args.deck or args.sheet or args.web):
        args.deck = DECK
    return args


def list_labels(cards: list[Card]) -> None:
    counts = {}
    for card in cards:
        for label in card.labels:
            counts[label] = counts.get(label, 0) + 1
    langs = sorted({code for c in cards for code in c.lang})
    counts_by_lang = ", ".join(f"{code} ({sum(code in c.lang for c in cards)})" for code in langs)
    print(f"{len(cards)} cards; languages: {counts_by_lang}")
    print("labels: " + (", ".join(f"#{k} ({v})" for k, v in sorted(counts.items())) or "(none)"))


def main(argv=None) -> None:
    args = parse_args(argv)
    cards, default_lang = ([], DEFAULT_LANG) if args.only_blanks else load_cards(args.input)
    texts = {} if args.only_blanks else load_texts(args.input)
    if args.list_labels:
        return list_labels(cards)
    if args.vocab:
        return print("\n".join(vocab_lines(cards, args.lang or default_lang)))
    if args.check:
        errors, warnings = check(cards, texts=texts)
        print("\n".join([f"error: {m}" for m in errors] + [f"warning: {m}" for m in warnings]) or "all good")
        raise SystemExit(1 if errors else 0)

    cards = select(cards, args.labels, args.labels_all, args.exclude_labels)
    lang = args.lang or default_lang
    filled = [c for c in cards if not c.blank]
    blanks = [c for c in cards if c.blank]
    blanks += [Card.empty(n) for n, count in zip((1, 2, 3), args.blanks or ()) for _ in range(count)]

    if args.web:    # every language goes to the web app, whichever --lang is chosen
        print(f"web: {write_deck_json(filled, args.web, lang, texts)}")

    for card in [c for c in filled if lang not in c.lang]:
        print(f"[!] {card.id}: no '{lang}' translation, skipped", file=sys.stderr)
    filled = [c for c in filled if lang in c.lang]
    if not has_texts(lang, texts):
        print(f"[!] no fixed texts for '{lang}': add a \"texts\" entry to the JSON file, using English", file=sys.stderr)
    if args.random:
        random.Random(args.seed).shuffle(filled)

    def pair(card: Card):
        strokes = {} if card.blank else {c: load_strokes(c) for c in card.unique}
        return render_front(card, strokes), render_back(card, lang, strokes, texts)

    pairs = [pair(c) for c in filled]
    if args.deck and pairs:
        write_deck(pairs, args.deck, args.font, args.fronts)
        print(f"deck: {args.deck} ({len(pairs)} cards)")
    if args.sheet and (pairs or blanks):
        write_sheets(pairs + [pair(c) for c in blanks], args.sheet, args.font)
        print(f"sheet: {args.sheet} ({len(pairs)} cards + {len(blanks)} blank)")
    elif blanks:
        print("[!] blank cards are only printed with --sheet", file=sys.stderr)
