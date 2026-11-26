# -*- coding: utf-8 -*-
"""Portfolio gate: presence, shape and honesty of the application package.

Checks
  1. 25 Thai + 25 English document PDFs exist and are non-trivial in size
  2. Two-page briefs exist in both languages
  3. The deck has 10 slides, 16:9, speaker notes on every slide, no mojibake
  4. Every PDF and the deck carry the author in document properties
  5. The UAT kit exists and still says "not tested" (no results were invented)

Exit code 0 only when every check passes.
"""
import sys
import zipfile
from pathlib import Path

import fitz
from pptx import Presentation

ROOT = Path(__file__).resolve().parents[1]
AUTHOR = "Oranut Suphatamat (Dao)"
FORBIDDEN = ("Steve Canny", "python-pptx", "Suphantamat")

results = []


def check(name, ok, detail=""):
    results.append((name, ok, detail))
    print(f"{'PASS' if ok else 'FAIL'}  {name}{(' — ' + detail) if detail else ''}")


def main():
    th = sorted((ROOT / "output" / "pdf").glob("D-*.pdf"))
    en = sorted((ROOT / "output" / "pdf" / "en").glob("D-*.pdf"))
    check("Thai PDFs 25/25", len(th) == 25, f"{len(th)} found")
    check("English PDFs 25/25", len(en) == 25, f"{len(en)} found")
    small = [p.name for p in th + en if p.stat().st_size < 50_000]
    check("no PDF under 50 KB", not small, ", ".join(small[:3]))

    briefs = {"TH": ROOT / "output" / "pdf" / "portfolio" / "BRIEF-TH.pdf",
              "EN": ROOT / "output" / "pdf" / "portfolio" / "BRIEF-EN.pdf"}
    for lang, path in briefs.items():
        ok = path.exists() and fitz.open(str(path)).page_count == 2
        check(f"brief {lang} is exactly 2 pages", ok,
              f"{path.stat().st_size // 1024} KB" if path.exists() else "missing")

    deck_path = ROOT / "output" / "presentation" / "shared-album-portfolio.pptx"
    prs = Presentation(str(deck_path))
    ratio = prs.slide_width / prs.slide_height
    check("deck has 10 slides", len(prs.slides) == 10, f"{len(prs.slides)} found")
    check("deck is 16:9", abs(ratio - 16 / 9) < 0.01, f"{ratio:.3f}")
    no_notes = [i for i, s in enumerate(prs.slides, 1)
                if not (s.has_notes_slide and s.notes_slide.notes_text_frame.text.strip())]
    check("every slide has speaker notes", not no_notes, f"missing on {no_notes}")

    bad = []
    for i, slide in enumerate(prs.slides, 1):
        chunks = []
        for shp in slide.shapes:
            if shp.has_text_frame:
                chunks.append(shp.text_frame.text)
            if shp.has_table:
                chunks += [c.text for row in shp.table.rows for c in row.cells]
        text = "\n".join(chunks) + (slide.notes_slide.notes_text_frame.text
                                    if slide.has_notes_slide else "")
        if "\ufffd" in text:
            bad.append(i)
    check("deck has no mojibake (U+FFFD)", not bad, f"slides {bad}")

    kit = ROOT / "docs" / "portfolio" / "UAT-KIT.md"
    kit_en = ROOT / "docs" / "portfolio" / "UAT-KIT.en.md"
    th_text = kit.read_text(encoding="utf-8") if kit.exists() else ""
    en_text = kit_en.read_text(encoding="utf-8") if kit_en.exists() else ""
    check("UAT kit exists (TH + EN)", bool(th_text and en_text))
    check("UAT kit still open", "ยังไม่ทดสอบ" in th_text and "Not tested" in en_text)

    authors = []
    for p in th + en + list(briefs.values()):
        meta = fitz.open(str(p)).metadata or {}
        if (meta.get("author") or "") != AUTHOR:
            authors.append(p.name)
    check("every PDF carries the author property", not authors, ", ".join(authors[:3]))

    with zipfile.ZipFile(deck_path) as z:
        core = z.read("docProps/core.xml").decode("utf-8")
    check("deck carries the author property", AUTHOR in core)
    hits = [w for w in FORBIDDEN if w in core]
    check("deck properties carry no third-party name", not hits, ", ".join(hits))

    failed = [r for r in results if not r[1]]
    print(f"\nRESULT: {'PASS' if not failed else 'FAIL'} ({len(results) - len(failed)}/{len(results)})")
    return 0 if not failed else 1


if __name__ == "__main__":
    sys.exit(main())
