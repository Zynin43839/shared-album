"""Put a card behind the QR block of the approved A4 poster.

Why this exists
---------------
The approved render already carried leftovers in the band under columns 1-2:
two card borders (x = 413 / 432), the right edge of column 2 (x = 805), a gold
divider at y = 1504 and a clipped rule at y = 1753. The QR also sits on its own
180 px white square. Pasting a crop back preserved all of that, which is what
made the earlier attempts look messy.

So the band is wiped to the page colour, one card is drawn, and only real
content is composited back. "Real content" means: not the page background and
not a beige rule; near-white patches (the QR ground and the sprig grounds) are
recoloured to the card fill so no lighter square shows.

Usage
-----
    python scripts/make_qr_card.py [--base FILE] [--out FILE]

The base defaults to the approved render, so the result is reproducible.
"""
from __future__ import annotations

import argparse
import pathlib
import shutil
import sys
from datetime import datetime

from PIL import Image, ImageDraw

ROOT = pathlib.Path(__file__).resolve().parents[1]
PRINT = ROOT / "docs" / "print"

BG = (251, 248, 243)        # page cream
FILL = (255, 253, 248)      # card cream, same as the column cards
LINE = (227, 211, 180)      # column-card hairline

WIPE = (30, 1489, 816, 1753)
CARD = (40, 1500, 806, 1753)
CONTENT_DY = 8        # nudge the block down so it sits centred in the card
RADIUS = 14


def near(p, c, tol):
    return max(abs(p[i] - c[i]) for i in range(3)) <= tol


def is_rule(p):
    """beige hairline, including its anti-aliased edges.

    Beige keeps green above blue (g - b >= 12); the pale pink of the sprigs sits
    at g - b ~ 5, so the roses survive this filter. Getting that wrong erased
    the flowers once.
    """
    r, g, b = p
    return r >= 205 and g >= 190 and (r - b) >= 24 and (g - b) >= 12


def is_paper(p):
    """near-white ground of the QR and the sprigs"""
    return min(p) >= 240 and max(p) - min(p) <= 10


def build(base: pathlib.Path, out: pathlib.Path) -> None:
    im = Image.open(base).convert("RGB")
    px = im.load()

    content = im.crop((CARD[0], CARD[1], CARD[2] + 1, CARD[3] + 1)).copy()
    cp = content.load()

    draw = ImageDraw.Draw(im)
    draw.rectangle(WIPE, fill=BG)
    draw.rounded_rectangle(CARD, radius=RADIUS, fill=FILL, outline=LINE, width=2)

    kept = dropped = 0
    for j in range(content.height):
        sy = CARD[1] + j + CONTENT_DY
        # rows above the card top, or pushed past its bottom, carry no content
        if sy > CARD[3] or sy <= CARD[1] + 20:
            dropped += content.width
            continue
        for i in range(content.width):
            p = cp[i, j]
            if near(p, BG, 8) or is_rule(p):
                dropped += 1
                continue
            px[CARD[0] + i, sy] = FILL if is_paper(p) else p
            kept += 1

    # outline last: nothing may overlap it
    draw.rounded_rectangle(CARD, radius=RADIUS, outline=LINE, width=2)

    out.parent.mkdir(parents=True, exist_ok=True)
    try:
        im.save(out)
    except OSError as exc:  # file open in a viewer
        alt = out.with_name(out.stem + "-new.png")
        print(f"! {out.name} is locked ({exc.__class__.__name__}); writing {alt.name}")
        im.save(alt)
        out = alt
    im.save(out.with_suffix(".pdf"), "PDF", resolution=150.0)

    stamp = datetime.now().strftime("%Y-%m-%dT%H-%M")
    keep = out.with_name(f"{out.stem}-{stamp}{out.suffix}")
    shutil.copyfile(out, keep)

    print(f"base   : {base.name}")
    print(f"card   : x {CARD[0]}..{CARD[2]}, y {CARD[1]}..{CARD[3]}"
          f"  ({CARD[2] - CARD[0] + 1} x {CARD[3] - CARD[1] + 1})")
    print(f"pixels : kept {kept:,} / dropped {dropped:,}")
    print(f"out    : {out}")
    print(f"copy   : {keep.name}")

    # ---- self check: no long straight rules may survive inside the card ----
    check = Image.open(out).convert("RGB").load()

    def beige(p):
        r, g, b = p
        return r >= 205 and g >= 190 and (r - b) >= 24 and (g - b) >= 12

    h = [y for y in range(CARD[1] + 8, CARD[3] - 6)
         if sum(1 for x in range(CARD[0] + 6, CARD[2] - 4) if beige(check[x, y])) > 380]
    v = [x for x in range(CARD[0] + 6, CARD[2] - 4)
         if sum(1 for y in range(CARD[1] + 8, CARD[3] - 6) if beige(check[x, y])) > 120]

    print(f"check  : horizontal rules {h or 'none'} | vertical rules {v or 'none'}")
    print("RESULT :", "PASS" if not h and not v else "FAIL")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default=str(PRINT / "poster-a4-2026-11-19T06-49.png"))
    ap.add_argument("--out", default=str(PRINT / "poster-a4.png"))
    a = ap.parse_args()
    build(pathlib.Path(a.base), pathlib.Path(a.out))
    return 0


if __name__ == "__main__":
    sys.exit(main())
