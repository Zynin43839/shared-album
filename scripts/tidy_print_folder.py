"""Move superseded poster artefacts out of docs/print into _backup, with a log.

Nothing is deleted. The file of record (poster-a4-v7), the stage-1 file the
column-2 script reads (poster-a4-v6), the approved base (06-49) and the QR asset
stay where they are.
"""
import pathlib
import shutil
from datetime import datetime

ROOT = pathlib.Path(__file__).resolve().parents[1]
PRINT = ROOT / "docs" / "print"
BACK = ROOT / "_backup" / "print_20261119"

A4 = [
    "poster-a4.png", "poster-a4.pdf", "poster-a4.html",
    "poster-a4-final.png",
    "poster-a4-v3.png", "poster-a4-v4.png",
    "poster-a4-v5.png", "poster-a4-v5.pdf",
    "poster-a4-2026-11-19T06-37.png", "poster-a4-2026-11-19T06-38.png",
    "poster-a4-2026-11-19T06-39.png", "poster-a4-2026-11-19T06-43.png",
    "poster-a4-2026-11-19T06-53.png", "poster-a4-2026-11-19T06-54.png",
    "poster-a4-2026-11-19T06-59.png",
    "poster-a4-v6-2026-11-19T14-42.png", "poster-a4-v6-2026-11-19T14-43.png",
    "poster-a4-v6-2026-11-19T14-44.png", "poster-a4-v6-2026-11-19T14-45.png",
    "a-shoot.png", "a-album.png", "a-card.png",
]

OLD = [
    "poster.png", "poster.pdf", "poster.html",
    "poster-annotated.png", "poster-annotated.pdf", "poster-annotated.html",
    "tab-shoot.png", "tab-album.png", "tab-card.png",
    "ann-shoot.png", "ann-album.png", "ann-card.png",
]

before = sorted(p.name for p in PRINT.iterdir())
rows = []

for folder, names, why in (
    ("a4_attempts", A4, "superseded A4 render, replaced by poster-a4-v7"),
    ("old_poster", OLD, "first poster set (18 Nov), replaced by the A4 layout"),
):
    dest = BACK / folder
    dest.mkdir(parents=True, exist_ok=True)
    for n in names:
        src = PRINT / n
        if not src.exists():
            continue
        shutil.move(str(src), str(dest / n))
        rows.append((n, f"_backup/print_20261119/{folder}/{n}", why))
        print(f"moved {n} -> {folder}/")

after = sorted(p.name for p in PRINT.iterdir())

log = BACK / "MOVES_20261119.md"
lines = [
    "# Moves 2026-11-19 - docs/print",
    "",
    f"Run at {datetime.now():%Y-%m-%d %H:%M}. Nothing deleted; every file is restorable "
    f"from `_backup/print_20261119/`.",
    "",
    "| file | from | to | why |",
    "|---|---|---|---|",
]
for n, to, why in rows:
    lines.append(f"| {n} | docs/print/{n} | {to} | {why} |")
lines += [
    "",
    f"docs/print before: {len(before)} entries | after: {len(after)} entries",
    "",
    "## Still in docs/print",
    "",
]
for n in after:
    lines.append(f"- {n}")
log.write_text("\n".join(lines) + "\n", encoding="utf-8")

print(f"\nbefore {len(before)} entries, after {len(after)} entries")
print("remaining:", ", ".join(after))
print("log:", log)
