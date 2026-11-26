"""A4 at 300 dpi from the approved 150 dpi file.

The approved PNG is the design of record and must not be edited, so this makes a
new file beside it: 2480 x 3508 (A4 at 300 dpi), Lanczos, a light unsharp pass for
the text, plus a print-ready PDF.

    python scripts/poster_300dpi.py
"""
import pathlib

from PIL import Image, ImageFilter

SRC = pathlib.Path("docs/print/poster-a4-v7.png")
OUT_PNG = pathlib.Path("docs/print/poster-a4-v7-300dpi.png")
OUT_PDF = pathlib.Path("docs/print/poster-a4-v7-300dpi.pdf")
TARGET = (2480, 3508)  # A4 at 300 dpi

im = Image.open(SRC).convert("RGB")
print("source:", im.size)

big = im.resize(TARGET, Image.LANCZOS)
# a 2x upscale softens letterforms; a mild unsharp brings the edges back without
# haloing (radius 1.2, 60%, threshold 2 keeps flat paper clean)
big = big.filter(ImageFilter.UnsharpMask(radius=1.2, percent=60, threshold=2))

big.save(OUT_PNG, "PNG", dpi=(300, 300), optimize=True)
big.save(OUT_PDF, "PDF", resolution=300.0, quality=95)
print("wrote", OUT_PNG, big.size, f"{OUT_PNG.stat().st_size / 1048576:.1f} MB")
print("wrote", OUT_PDF, f"{OUT_PDF.stat().st_size / 1048576:.1f} MB")

# a 1:1 crop of the title, to judge sharpness by eye
crop = big.crop((300, 60, 2180, 460))
crop.save("docs/print/_work/300dpi-title-crop.png")
print("crop: docs/print/_work/300dpi-title-crop.png", crop.size)
