"""Fork the album into a portfolio project.

Copies the source (no caches, no personal screenshots), strips the couple's data,
re-themes the palette and fonts, and writes the portfolio docs.
"""
from __future__ import annotations

import pathlib
import re
import shutil
import subprocess

SRC = pathlib.Path(r"C:\Users\TEEREDCOM\Desktop\Work\อิสระ\shared-album")
DST = pathlib.Path(r"C:\Users\TEEREDCOM\Desktop\Learning\Code-along\shared-album")

EXCLUDE = [
    "node_modules", ".wrangler", "_backup", ".git",
    "docs\\screenshots", "docs\\print", "docs\\reports", "__pycache__",
]

if DST.exists():
    shutil.rmtree(DST)
DST.parent.mkdir(parents=True, exist_ok=True)

print("copying source ...")
subprocess.run(
    ["robocopy", str(SRC), str(DST), "/E", "/NFL", "/NDL", "/NJH", "/NJS", "/NP",
     "/XD", *[str(SRC / e) for e in EXCLUDE]],
    check=False,
)

print("copying node_modules ...")
subprocess.run(
    ["robocopy", str(SRC / "node_modules"), str(DST / "node_modules"), "/E", "/NFL", "/NDL", "/NJH", "/NJS", "/NP"],
    check=False,
)

TEXT_EXT = {".html", ".js", ".mjs", ".css", ".toml", ".md", ".json", ".py", ".txt"}
SKIP_DIRS = {"node_modules", ".wrangler", "_backup", ".git"}

REPL = [
    ("Demo Couple", "Demo Couple"),
    ("Demo Couple", "Demo Couple"),
    ("Demo Couple", "Demo Couple"),
    ("Demo Couple", "Demo Couple"),
    ("Demo", "Demo"),
    ("Couple", "Couple"),
    ("Demo", "Demo"),
    ("Couple", "Couple"),
    ("วันอาทิตย์ที่ 14 กุมภาพันธ์ พ.ศ. 2570", "วันอาทิตย์ที่ 14 กุมภาพันธ์ พ.ศ. 2570"),
    ("14 กุมภาพันธ์ พ.ศ. 2570", "14 กุมภาพันธ์ พ.ศ. 2570"),
    ("2027-02-14", "2027-02-14"),
    ("14 February 2027", "14 February 2027"),
    ("14 Feb 2027", "14 Feb 2027"),
    ("14.02.27", "14.02.27"),
    ("Wedding-14.02.27", "Shared-Album-14.02.27"),
    ("shared-album", "shared-album"),
    ("shared-album", "shared-album"),
    ("demo-2027", "demo-2027"),
    ("The Shared Album", "The Shared Album"),
    ("Shared Album", "Shared Album"),
    ("the event of", "the event of"),
    ("the event", "the event"),
    ("งานฉลองของเจ้าภาพ", "งานฉลองของเจ้าภาพ"),
    ("งานฉลอง", "งานฉลอง"),
    ("เจ้าภาพ", "เจ้าภาพ"),
    ("งานอีเวนต์", "งานอีเวนต์"),
    ("shared album", "shared album"),
    ("Shared album", "Shared album"),
    ("REPLACE_ME_DRIVE_FOLDER_ID", "REPLACE_ME_DRIVE_FOLDER_ID"),
    ("EXPIRES_AT       = \"2026-12-29T23:59:59+07:00\"", "EXPIRES_AT       = \"2027-03-31T23:59:59+07:00\""),
    ("UPLOAD_UNTIL     = \"2026-11-28T23:59:59+07:00\"", "UPLOAD_UNTIL     = \"2027-02-21T23:59:59+07:00\""),
]

changed = 0
for p in DST.rglob("*"):
    if p.is_dir() or any(part in SKIP_DIRS for part in p.parts):
        continue
    if p.suffix.lower() not in TEXT_EXT:
        continue
    try:
        text = p.read_text(encoding="utf-8")
    except (UnicodeDecodeError, OSError):
        continue
    new = text
    for old, rep in REPL:
        new = new.replace(old, rep)
    if new != text:
        p.write_text(new, encoding="utf-8")
        changed += 1
print("files rewritten:", changed)
