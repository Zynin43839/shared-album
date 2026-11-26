# -*- coding: utf-8 -*-
"""QA gate for the 25-document BA/SA set (Thai + English + PDFs).

Checks: file inventory, required sections, markdown link resolution, canonical
ID coverage, mojibake, CJK leakage, and the PDF exports.

Usage: python scripts/qa_docs.py
Exit code 0 = PASS, 1 = FAIL.
"""
import os
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"
EN = DOCS / "en"
PDF = ROOT / "output" / "pdf"

TARGETS = [
    ("D-00", "README.md"),
    ("D-01", "00-case-study/CASE-STUDY.md"),
    ("D-02", "01-discovery/PRODUCT-BRIEF.md"),
    ("D-03", "01-discovery/STAKEHOLDER-MATRIX.md"),
    ("D-04", "01-discovery/AS-IS-TO-BE.md"),
    ("D-05", "02-requirements/SRS.md"),
    ("D-06", "02-requirements/USER-STORIES.md"),
    ("D-07", "02-requirements/USE-CASES.md"),
    ("D-08", "02-requirements/BUSINESS-RULES.md"),
    ("D-09", "02-requirements/TRACEABILITY-MATRIX.md"),
    ("D-10", "03-modeling/PROCESS-FLOWS.md"),
    ("D-11", "03-modeling/C4-ARCHITECTURE.md"),
    ("D-12", "03-modeling/DATA-MODEL.md"),
    ("D-13", "03-modeling/SEQUENCE-DIAGRAMS.md"),
    ("D-14", "03-modeling/DFD-PRIVACY.md"),
    ("D-15", "04-design/UI-WIREFRAMES.md"),
    ("D-16", "04-design/API-CONTRACT.md"),
    ("D-17", "04-design/ADR.md"),
    ("D-18", "05-quality/NFR-SPEC.md"),
    ("D-19", "05-quality/RISK-REGISTER.md"),
    ("D-20", "05-quality/TEST-PLAN.md"),
    ("D-21", "05-quality/UAT.md"),
    ("D-22", "06-delivery/ROADMAP.md"),
    ("D-23", "06-delivery/CHANGE-REQUEST-LOG.md"),
    ("D-24", "06-delivery/GLOSSARY.md"),
]

ID_CHECKS = [
    ("02-requirements/SRS.md", "FR-", 17),
    ("02-requirements/SRS.md", "NFR-", 12),
    ("02-requirements/USER-STORIES.md", "US-", 10),
    ("02-requirements/USE-CASES.md", "UC-", 8),
    ("02-requirements/BUSINESS-RULES.md", "BR-", 8),
    ("05-quality/TEST-PLAN.md", "TC-", 24),
    ("05-quality/RISK-REGISTER.md", "R-", 12),
    ("04-design/ADR.md", "ADR-", 10),
    ("06-delivery/CHANGE-REQUEST-LOG.md", "CR-", 6),
]

LINK_RE = re.compile(r"\[[^\]]*\]\(([^)]+)\)")
CJK = re.compile(r"[\u3000-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af\u0400-\u04ff]")

fails = []
warns = []


def check(cond, msg):
    if cond:
        print("PASS  " + msg)
    else:
        print("FAIL  " + msg)
        fails.append(msg)


def ids(text, prefix):
    found = set(re.findall(r"\b" + re.escape(prefix) + r"(\d{2})\b", text))
    return found


def main():
    # 1. inventory
    missing = [rel for _, rel in TARGETS if not (DOCS / rel).exists()]
    missing_en = [rel for _, rel in TARGETS if not (EN / rel).exists()]
    check(not missing, "Thai set: 25/25 files present" + ("" if not missing else " missing " + str(missing)))
    check(not missing_en, "English set: 25/25 files present" + ("" if not missing_en else " missing " + str(missing_en)))

    # 2. required sections + mojibake + CJK
    bad_mojibake = []
    bad_cjk = []
    no_control = []
    no_refs = []
    for rel in [r for _, r in TARGETS]:
        for base in (DOCS, EN):
            p = base / rel
            if not p.exists():
                continue
            text = p.read_text(encoding="utf-8")
            if "\ufffd" in text:
                bad_mojibake.append(str(p.relative_to(ROOT)))
            if CJK.search(text):
                bad_cjk.append(str(p.relative_to(ROOT)))
            head = text[:3000]
            if rel != "README.md" and "Document Control" not in head:
                no_control.append(str(p.relative_to(ROOT)))
            if rel != "README.md" and "References" not in text[-8000:]:
                no_refs.append(str(p.relative_to(ROOT)))
    check(not bad_mojibake, "no U+FFFD in any doc" + ("" if not bad_mojibake else " " + str(bad_mojibake)))
    check(not bad_cjk, "no CJK/Cyrillic characters" + ("" if not bad_cjk else " " + str(bad_cjk)))
    check(not no_control, "every doc opens with Document Control" + ("" if not no_control else " " + str(no_control)))
    check(not no_refs, "every doc ends with References" + ("" if not no_refs else " " + str(no_refs)))

    # 3. link resolution
    dead = []
    total_links = 0
    for base in (DOCS, EN):
        for rel in [r for _, r in TARGETS]:
            p = base / rel
            if not p.exists():
                continue
            text = p.read_text(encoding="utf-8")
            for target in LINK_RE.findall(text):
                if target.startswith(("http://", "https://", "mailto:", "#")):
                    continue
                path_part = target.split("#")[0]
                if not path_part:
                    continue
                total_links += 1
                resolved = (p.parent / path_part).resolve()
                if not resolved.exists():
                    dead.append("%s -> %s" % (p.relative_to(ROOT), target))
    check(not dead, "markdown links resolve (%d checked)" % total_links + ("" if not dead else " dead: " + str(dead[:6])))

    # 4. canonical IDs
    for rel, prefix, expected in ID_CHECKS:
        for base, label in ((DOCS, "TH"), (EN, "EN")):
            p = base / rel
            if not p.exists():
                continue
            text = p.read_text(encoding="utf-8")
            if prefix == "R-":
                found = {m for m in ids(text, "R-") if 1 <= int(m) <= 12}
            else:
                found = ids(text, prefix)
            check(len(found) >= expected, "%s %s: %d/%d IDs" % (label, prefix, len(found), expected))

    # 5. PDFs
    pdf_th = sorted(PDF.glob("D-*.pdf"))
    pdf_en = sorted((PDF / "en").glob("D-*.pdf"))
    check(len(pdf_th) == 25, "PDF Thai: %d/25" % len(pdf_th))
    check(len(pdf_en) == 25, "PDF English: %d/25" % len(pdf_en))
    small = [p.name for p in pdf_th + pdf_en if p.stat().st_size < 50_000]
    check(not small, "every PDF is larger than 50 KB" + ("" if not small else " small: " + str(small)))

    # 6. PDF text sanity (Thai present in TH, no broken glyph run)
    try:
        import fitz
        thai_pdf = PDF / "D-01-CASE-STUDY.pdf"
        doc = fitz.open(thai_pdf)
        text = "".join(page.get_text() for page in doc)
        thai_chars = sum(1 for ch in text if "\u0e00" <= ch <= "\u0e7f")
        check(thai_chars > 2000, "Thai PDF carries Thai text (%d chars)" % thai_chars)
        check(doc.page_count > 2, "Thai PDF has pages (%d)" % doc.page_count)
    except Exception as exc:  # pragma: no cover
        warns.append("PDF text check skipped: %s" % exc)

    print()
    if warns:
        for w in warns:
            print("WARN  " + w)
    if fails:
        print("\nRESULT: FAIL (%d)" % len(fails))
        sys.exit(1)
    print("\nRESULT: PASS")


if __name__ == "__main__":
    main()

