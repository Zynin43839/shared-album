"""Rebuild the contact sheet (8 shots, phone-sized cells)."""
import pathlib

from PIL import Image, ImageDraw, ImageFont

SRC = pathlib.Path("docs/screenshots/errors")
DST = SRC / "2026-11-19"
files = sorted(DST.glob("*.png"))

CELL_W, CELL_H, PAD, LABEL = 280, 560, 18, 24
COLS = 4
ROWS = (len(files) + COLS - 1) // COLS
sheet = Image.new("RGB", (COLS * (CELL_W + PAD) + PAD, ROWS * (CELL_H + LABEL + PAD) + PAD), (250, 248, 244))
draw = ImageDraw.Draw(sheet)
font = ImageFont.truetype(r"C:\Windows\Fonts\tahoma.ttf", 15)

for i, p in enumerate(files):
    im = Image.open(p).convert("RGB")
    im.thumbnail((CELL_W, CELL_H), Image.LANCZOS)
    x = PAD + (i % COLS) * (CELL_W + PAD)
    y = PAD + (i // COLS) * (CELL_H + LABEL + PAD)
    sheet.paste(im, (x + (CELL_W - im.width) // 2, y + (CELL_H - im.height) // 2))
    draw.rectangle([x, y, x + CELL_W, y + CELL_H], outline=(226, 216, 198))
    draw.text((x + 2, y + CELL_H + 4), p.stem, fill=(63, 82, 51), font=font)

out = SRC / "sheet-2026-11-19.png"
sheet.save(out)
print("sheet:", out, sheet.size, "| shots:", len(files))
