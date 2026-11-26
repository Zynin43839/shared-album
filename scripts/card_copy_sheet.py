"""One sheet: the single card message in Thai and English."""
import pathlib

from PIL import Image, ImageDraw, ImageFont

SRC = pathlib.Path("docs/screenshots/card-copy")
files = [SRC / "card-th.png", SRC / "card-en.png"]
files = [p for p in files if p.exists()]
print("cards:", [p.name for p in files])
if not files:
    raise SystemExit("no card screenshots found")

CELL_W, CELL_H, PAD, LABEL = 300, 420, 16, 22
COLS = 2
ROWS = (len(files) + COLS - 1) // COLS
sheet = Image.new("RGB", (COLS * (CELL_W + PAD) + PAD, ROWS * (CELL_H + LABEL + PAD) + PAD), (250, 248, 244))
draw = ImageDraw.Draw(sheet)
font = ImageFont.truetype(r"C:\Windows\Fonts\tahoma.ttf", 14)
labels = {"card-th.png": "ไทย", "card-en.png": "English"}

for i, p in enumerate(files):
    im = Image.open(p).convert("RGB")
    im.thumbnail((CELL_W, CELL_H), Image.LANCZOS)
    x = PAD + (i % COLS) * (CELL_W + PAD)
    y = PAD + (i // COLS) * (CELL_H + LABEL + PAD)
    sheet.paste(im, (x + (CELL_W - im.width) // 2, y + (CELL_H - im.height) // 2))
    draw.text((x + 2, y + CELL_H + 4), labels.get(p.name, p.stem), fill=(63, 82, 51), font=font)

out = SRC / "sheet.png"
sheet.save(out)
print("sheet:", out, sheet.size)
