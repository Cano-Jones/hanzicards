"""PDF output: the study deck (one card per page) and printable A4 sheets."""
import io
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from pypdf import PdfReader, PdfWriter

from .config import A4_MM, CARD_MM, H, SHEET_COLS, SHEET_GAP_MM, SHEET_ROWS, W
from .svg import root

Pair = tuple[str, str]          # (front body, back body) of one card


def _to_pdf(svg: str) -> bytes:
    import cairosvg
    return cairosvg.svg2pdf(bytestring=svg.encode("utf-8"))


def _check_cairo() -> None:
    """Fail with a readable message when the native cairo library is missing (imported lazily, so
    --list-labels and --web work without it)."""
    try:
        import cairosvg  # noqa: F401
    except OSError:
        raise SystemExit("The cairo library is not installed, so PDFs cannot be built.\n"
                         "macOS: brew install cairo && export DYLD_FALLBACK_LIBRARY_PATH=/opt/homebrew/lib\n"
                         "Linux (Debian/Ubuntu): sudo apt install libcairo2") from None


def _write(svgs: list[str], path: Path) -> None:
    _check_cairo()
    writer = PdfWriter()
    with ProcessPoolExecutor() as pool:
        for pdf in pool.map(_to_pdf, svgs):
            writer.append(PdfReader(io.BytesIO(pdf)))
    path.parent.mkdir(parents=True, exist_ok=True)
    writer.write(path)


def write_deck(pairs: list[Pair], path: Path, font: str, fronts: bool = False) -> None:
    """One page per card (back only), or front then back with `fronts`."""
    svgs = [root(body, font) for front, back in pairs for body in ((front, back) if fronts else (back,))]
    _write(svgs, path)


def sheet_layout() -> tuple[list[float], list[float]]:
    """x of each column and y of each row (mm), centering the grid on the A4 page."""
    (cw, ch), (aw, ah) = CARD_MM, A4_MM
    xs0 = (aw - (SHEET_COLS * cw + (SHEET_COLS - 1) * SHEET_GAP_MM)) / 2
    ys0 = (ah - (SHEET_ROWS * ch + (SHEET_ROWS - 1) * SHEET_GAP_MM)) / 2
    return ([xs0 + c * (cw + SHEET_GAP_MM) for c in range(SHEET_COLS)],
            [ys0 + r * (ch + SHEET_GAP_MM) for r in range(SHEET_ROWS)])


def sheet_page(bodies: list[str], font: str, mirror: bool) -> str:
    """One A4 page with up to SHEET_COLS x SHEET_ROWS cards and crop marks. `mirror` flips the
    columns, so that the backs line up with the fronts when printing on both sides (long edge)."""
    xs, ys = sheet_layout()
    (cw, ch), (aw, ah) = CARD_MM, A4_MM
    out = [f'<rect width="{aw}" height="{ah}" fill="#fff"/>']
    for i, body in enumerate(bodies):
        row, col = divmod(i, SHEET_COLS)
        col = SHEET_COLS - 1 - col if mirror else col
        # one clip id per card: ids are global in a page
        body = body.replace("card-clip", f"card-clip{i}")
        out.append(f'<g transform="translate({xs[col]:.3f},{ys[row]:.3f}) scale({cw / W:.6f})">{body}</g>')
    x0, x1, y0, y1 = xs[0], xs[-1] + cw, ys[0], ys[-1] + ch
    for x in xs + [x + cw for x in xs]:
        out += [f'<path d="M{x:.2f} {y0 - 6:.2f}V{y0 - 2:.2f}M{x:.2f} {y1 + 2:.2f}V{y1 + 6:.2f}" '
                'stroke="#888" stroke-width=".15"/>']
    for y in ys + [y + ch for y in ys]:
        out += [f'<path d="M{x0 - 6:.2f} {y:.2f}H{x0 - 2:.2f}M{x1 + 2:.2f} {y:.2f}H{x1 + 6:.2f}" '
                'stroke="#888" stroke-width=".15"/>']
    return root("".join(out), font, view=A4_MM, size_mm=A4_MM)


def write_sheets(pairs: list[Pair], path: Path, font: str) -> None:
    """A4 sheets for double-sided printing: a page of fronts, then the page of their backs."""
    per_page = SHEET_COLS * SHEET_ROWS
    svgs = []
    for i in range(0, len(pairs), per_page):
        chunk = pairs[i:i + per_page]
        svgs.append(sheet_page([f for f, _ in chunk], font, mirror=False))
        svgs.append(sheet_page([b for _, b in chunk], font, mirror=True))
    _write(svgs, path)
