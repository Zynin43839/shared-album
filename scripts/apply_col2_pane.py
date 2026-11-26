"""Drop the rebuilt album pane into column 2 of the poster.

Only the .shot rectangle is replaced (x 442..797, y 186..1425). Everything else
stays pixel-identical: the card, its title, columns 1 and 3, and the QR card.

The capture is shorter than the .shot box, so the last row of the capture is
repeated down to the border. A flat fill would leave a visible seam because the
app's cream and the poster's cream differ by one level.
"""
import json
import pathlib
import sys

from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[1]
SRC = ROOT / "docs" / "print" / "poster-a4-v6.png"
PANE = ROOT / "docs" / "print" / "_work" / "col2-pane.png"
META = pathlib.Path.home() / "AppData" / "Local" / "Temp" / "opencode" / "album_demo" / "meta.json"
OUT = ROOT / "docs" / "print" / "poster-a4-v7.png"

RECT = (442, 186, 797, 1425)  # inclusive

im = Image.open(SRC).convert("RGB")
pane = Image.open(PANE).convert("RGB")

w = RECT[2] - RECT[0] + 1
h = RECT[3] - RECT[1] + 1
if pane.size != (w, h):
    print(f"pane is {pane.size}, expected {(w, h)}")
    sys.exit(1)

im.paste(pane, (RECT[0], RECT[1]))
# The renderer scales the capture to the exact pane height, so no padding band
# is needed here any more.
im.save(OUT)
im.save(OUT.with_suffix(".pdf"), "PDF", resolution=150.0)

px = im.load()
print("pasted pane into", OUT.name)
print("  left border  x=441:", px[441, 800])
print("  right border x=798:", px[798, 800])
print("  inside  y=190:", px[600, 190], "| y=1420:", px[600, 1420])
print("  file:", OUT.stat().st_size // 1024, "KB")
