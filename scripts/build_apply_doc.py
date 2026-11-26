"""Build the BA/SA case-study .docx from its Markdown source.

Usage:
    python scripts/build_apply_doc.py docs/apply/CASE-STUDY-BA-SA.th.md
    python scripts/build_apply_doc.py docs/apply/CASE-STUDY-BA-SA.en.md

The Markdown is the source of record. This script only renders it, so text edits
belong in the .md file, never in the .docx (project rule: generators are
creation-only, edits happen at the source).
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK, WD_LINE_SPACING
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

TEAL = RGBColor(0x2F, 0x5D, 0x62)
COPPER = RGBColor(0xB4, 0x5A, 0x3C)
INK = RGBColor(0x22, 0x2A, 0x2E)
GREY = RGBColor(0x5A, 0x66, 0x6B)
RULE = "D9E2E4"
SHADE = "EDF2F3"
CODE_SHADE = "F4F6F7"

BODY_LATIN = "Calibri"
BODY_THAI = "Leelawadee UI"
MONO = "Consolas"
USABLE_CM = 17.0


# ---------------------------------------------------------------- xml helpers
def set_cell_shading(cell, hex_color: str) -> None:
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), hex_color)
    tc_pr.append(shd)


def set_paragraph_shading(paragraph, hex_color: str) -> None:
    p_pr = paragraph._p.get_or_add_pPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), hex_color)
    p_pr.append(shd)


def set_paragraph_border(paragraph, side: str = "bottom", color: str = RULE, size: int = 6) -> None:
    p_pr = paragraph._p.get_or_add_pPr()
    borders = p_pr.find(qn("w:pBdr"))
    if borders is None:
        borders = OxmlElement("w:pBdr")
        p_pr.append(borders)
    el = OxmlElement(f"w:{side}")
    el.set(qn("w:val"), "single")
    el.set(qn("w:sz"), str(size))
    el.set(qn("w:space"), "4")
    el.set(qn("w:color"), color)
    borders.append(el)


def set_run_fonts(run, latin: str = BODY_LATIN, thai: str = BODY_THAI) -> None:
    run.font.name = latin
    r_pr = run._element.get_or_add_rPr()
    fonts = r_pr.find(qn("w:rFonts"))
    if fonts is None:
        fonts = OxmlElement("w:rFonts")
        r_pr.insert(0, fonts)
    fonts.set(qn("w:ascii"), latin)
    fonts.set(qn("w:hAnsi"), latin)
    fonts.set(qn("w:cs"), thai)
    fonts.set(qn("w:eastAsia"), thai)


def add_field(paragraph, instr: str, placeholder: str = "1") -> None:
    run = paragraph.add_run()
    fld_begin = OxmlElement("w:fldChar")
    fld_begin.set(qn("w:fldCharType"), "begin")
    run._r.append(fld_begin)

    run2 = paragraph.add_run()
    instr_el = OxmlElement("w:instrText")
    instr_el.set(qn("xml:space"), "preserve")
    instr_el.text = f" {instr} "
    run2._r.append(instr_el)

    run3 = paragraph.add_run()
    fld_sep = OxmlElement("w:fldChar")
    fld_sep.set(qn("w:fldCharType"), "separate")
    run3._r.append(fld_sep)

    run4 = paragraph.add_run(placeholder)
    set_run_fonts(run4)

    run5 = paragraph.add_run()
    fld_end = OxmlElement("w:fldChar")
    fld_end.set(qn("w:fldCharType"), "end")
    run5._r.append(fld_end)


def keep_with_next(paragraph) -> None:
    paragraph.paragraph_format.keep_with_next = True


# ---------------------------------------------------------------- inline text
INLINE_RE = re.compile(r"(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))")


def add_inline(paragraph, text: str, size: float | None = None, color: RGBColor | None = None,
               bold: bool = False, italic: bool = False) -> None:
    for part in INLINE_RE.split(text):
        if not part:
            continue
        if part.startswith("**") and part.endswith("**") and len(part) > 4:
            run = paragraph.add_run(part[2:-2])
            run.bold = True
        elif part.startswith("`") and part.endswith("`") and len(part) > 2:
            run = paragraph.add_run(part[1:-1])
            set_run_fonts(run, MONO, MONO)
            run.font.size = Pt((size or 10.5) - 1.0)
            run.font.color.rgb = COPPER
            continue
        elif part.startswith("[") and "](" in part and part.endswith(")"):
            label = part[1:part.index("](")]
            url = part[part.index("](") + 2:-1]
            run = paragraph.add_run(f"{label} ({url})" if url.startswith("http") else label)
        else:
            run = paragraph.add_run(part)
        set_run_fonts(run)
        if size:
            run.font.size = Pt(size)
        if color:
            run.font.color.rgb = color
        if bold:
            run.bold = True
        if italic:
            run.italic = True


# ---------------------------------------------------------------- md parsing
def split_front_matter(text: str) -> tuple[dict, str]:
    if not text.startswith("---"):
        return {}, text
    end = text.find("\n---", 3)
    if end == -1:
        return {}, text
    raw = text[3:end].strip()
    meta = {}
    for line in raw.splitlines():
        if ":" in line:
            key, value = line.split(":", 1)
            meta[key.strip()] = value.strip().strip('"')
    return meta, text[end + 4:]


def is_table_sep(line: str) -> bool:
    cells = [c.strip() for c in line.strip().strip("|").split("|")]
    return bool(cells) and all(re.fullmatch(r":?-{2,}:?", c) for c in cells)


def split_row(line: str) -> list[str]:
    return [c.strip() for c in line.strip().strip("|").split("|")]


def cell_weight(text: str) -> float:
    weight = 0.0
    for ch in text:
        weight += 1.35 if "\u0e00" <= ch <= "\u0e7f" else 0.62
    return max(weight, 3.0)


def column_widths(rows: list[list[str]], ncols: int) -> list[float]:
    """Balance table width: every column gets a floor, the rest follows content."""
    base = 2.0
    if base * ncols >= USABLE_CM:
        base = USABLE_CM / ncols
    scores = []
    for i in range(ncols):
        values = [r[i] for r in rows[1:] if i < len(r) and r[i]]
        avg = sum(cell_weight(v) for v in values) / len(values) if values else 3.0
        header = cell_weight(rows[0][i]) if i < len(rows[0]) else 3.0
        scores.append(avg * 0.75 + header * 0.45)

    widths = [base] * ncols
    free = USABLE_CM - base * ncols
    active = list(range(ncols))
    cap = 8.0
    for _ in range(4):
        if not active or free <= 0.01:
            break
        total_score = sum(scores[i] for i in active) or 1.0
        capped = []
        for i in active:
            give = free * scores[i] / total_score
            if widths[i] + give > cap:
                free -= cap - widths[i]
                widths[i] = cap
                capped.append(i)
        if not capped:
            for i in active:
                widths[i] += free * scores[i] / total_score
            break
        active = [i for i in active if i not in capped]
    return widths



def add_table(doc, rows: list[list[str]]) -> None:
    header, body = rows[0], rows[1:]
    ncols = max(len(r) for r in rows)
    table = doc.add_table(rows=1, cols=ncols)
    table.style = "Table Grid"
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False

    widths = [Cm(w) for w in column_widths(rows, ncols)]

    hdr = table.rows[0]
    tr_pr = hdr._tr.get_or_add_trPr()
    tbl_header = OxmlElement("w:tblHeader")
    tbl_header.set(qn("w:val"), "true")
    tr_pr.append(tbl_header)
    cant = OxmlElement("w:cantSplit")
    tr_pr.append(cant)
    for i in range(ncols):
        cell = hdr.cells[i]
        cell.width = widths[i]
        set_cell_shading(cell, SHADE)
        p = cell.paragraphs[0]
        p.paragraph_format.space_before = Pt(1.5)
        p.paragraph_format.space_after = Pt(1.5)
        add_inline(p, header[i] if i < len(header) else "", size=8.0, bold=True, color=TEAL)

    for r in body:
        row = table.add_row()
        row_tr = row._tr.get_or_add_trPr()
        row_tr.append(OxmlElement("w:cantSplit"))
        for i in range(ncols):
            cell = row.cells[i]
            cell.width = widths[i]
            p = cell.paragraphs[0]
            p.paragraph_format.space_before = Pt(1)
            p.paragraph_format.space_after = Pt(1)
            p.paragraph_format.line_spacing = 1.0
            add_inline(p, r[i] if i < len(r) else "", size=8.0)

    # small cell margins so dense tables fit
    tbl_pr = table._tbl.tblPr
    mar = OxmlElement("w:tblCellMar")
    for side, val in (("top", 40), ("bottom", 40), ("left", 70), ("right", 70)):
        el = OxmlElement(f"w:{side}")
        el.set(qn("w:w"), str(val))
        el.set(qn("w:type"), "dxa")
        mar.append(el)
    tbl_pr.append(mar)

    spacer = doc.add_paragraph()
    spacer.paragraph_format.space_after = Pt(4)
    spacer.paragraph_format.space_before = Pt(0)
    spacer.paragraph_format.line_spacing = 1.0


def add_code_block(doc, lines: list[str]) -> None:
    for idx, line in enumerate(lines):
        p = doc.add_paragraph()
        pf = p.paragraph_format
        pf.space_before = Pt(3 if idx == 0 else 0)
        pf.space_after = Pt(3 if idx == len(lines) - 1 else 0)
        pf.line_spacing = 1.0
        pf.left_indent = Cm(0.35)
        pf.keep_with_next = idx < len(lines) - 1
        set_paragraph_shading(p, CODE_SHADE)
        set_paragraph_border(p, "left", color="C9D6D8", size=10)
        run = p.add_run(line if line else " ")
        set_run_fonts(run, MONO, MONO)
        run.font.size = Pt(7.0)
        run.font.color.rgb = RGBColor(0x33, 0x3D, 0x42)


def add_rule(doc) -> None:
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(2)
    p.paragraph_format.space_after = Pt(6)
    set_paragraph_border(p, "bottom", color="DCE4E6", size=4)


# ---------------------------------------------------------------- cover / chrome
def build_cover(doc, meta: dict) -> None:
    for _ in range(3):
        doc.add_paragraph()

    label = doc.add_paragraph()
    label.paragraph_format.space_after = Pt(6)
    r = label.add_run("PORTFOLIO CASE STUDY")
    set_run_fonts(r)
    r.font.size = Pt(9)
    r.font.color.rgb = COPPER
    r.bold = True
    r.font.all_caps = True

    title = doc.add_paragraph()
    title.paragraph_format.space_after = Pt(8)
    title.paragraph_format.line_spacing = 1.05
    r = title.add_run(meta.get("title", "Case Study"))
    set_run_fonts(r)
    r.font.size = Pt(23)
    r.font.color.rgb = TEAL
    r.bold = True

    sub = doc.add_paragraph()
    sub.paragraph_format.space_after = Pt(18)
    r = sub.add_run(meta.get("subtitle", ""))
    set_run_fonts(r)
    r.font.size = Pt(13)
    r.font.color.rgb = GREY

    add_rule(doc)

    facts = [
        ("เวอร์ชัน / Version", meta.get("version", "")),
        ("วันที่ / Date", meta.get("date", "")),
        ("ขอบเขต / Scope", meta.get("scope") or ("โปรเจกต์เดียว 12 บท ทุกตัวเลขอ้างอิงหลักฐาน"
                                                if meta.get("lang") != "en" else
                                                "One project, 12 chapters, every figure traced")),
        ("ผู้จัดทำ / Author", meta.get("author", "") or " "),
    ]
    table = doc.add_table(rows=0, cols=2)
    table.autofit = False
    for key, value in facts:
        row = table.add_row()
        row.cells[0].width = Cm(5.0)
        row.cells[1].width = Cm(12.0)
        p0 = row.cells[0].paragraphs[0]
        r0 = p0.add_run(key)
        set_run_fonts(r0)
        r0.font.size = Pt(9)
        r0.font.color.rgb = GREY
        p1 = row.cells[1].paragraphs[0]
        r1 = p1.add_run(value)
        set_run_fonts(r1)
        r1.font.size = Pt(10)
        r1.font.color.rgb = INK

    doc.add_paragraph()
    note = doc.add_paragraph()
    note.paragraph_format.space_before = Pt(10)
    note.paragraph_format.right_indent = Cm(1.5)
    r = note.add_run(
        "Every figure in this document is traced to a file in the repository. "
        "Appendix A lists the evidence IDs used in the text."
        if meta.get("lang") == "en" else
        "ตัวเลขทุกตัวในเอกสารนี้อ้างอิงไฟล์ในโปรเจกต์ ภาคผนวก A อธิบายรหัสหลักฐานที่ใช้ในเนื้อหา"
    )
    set_run_fonts(r)
    r.font.size = Pt(9)
    r.font.color.rgb = GREY
    r.italic = True

    doc.add_page_break()


def build_contents(doc, headings: list[tuple[int, str]]) -> None:
    p = doc.add_paragraph()
    p.paragraph_format.space_after = Pt(10)
    r = p.add_run("CONTENTS" if not any("\u0e00" <= c <= "\u0e7f" for _, h in headings for c in h) else "สารบัญ")
    set_run_fonts(r)
    r.font.size = Pt(9)
    r.bold = True
    r.font.color.rgb = COPPER

    for level, text in headings:
        if level > 1:
            continue
        para = doc.add_paragraph()
        pf = para.paragraph_format
        pf.left_indent = Cm(0)
        pf.space_before = Pt(7)
        pf.space_after = Pt(0)
        pf.line_spacing = 1.1
        r = para.add_run(text)
        set_run_fonts(r)
        r.font.size = Pt(11)
        r.bold = True
        r.font.color.rgb = TEAL
    doc.add_page_break()


def add_running_headers(doc, title: str) -> None:
    section = doc.sections[0]
    section.different_first_page_header_footer = True
    header = section.header
    hp = header.paragraphs[0]
    hp.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    hr = hp.add_run(title)
    set_run_fonts(hr)
    hr.font.size = Pt(8)
    hr.font.color.rgb = GREY
    set_paragraph_border(hp, "bottom", color="E3EAEB", size=4)

    footer = section.footer
    fp = footer.paragraphs[0]
    fp.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = fp.add_run("")
    set_run_fonts(r)
    add_field(fp, "PAGE")
    mid = fp.add_run(" / ")
    set_run_fonts(mid)
    mid.font.size = Pt(8)
    mid.font.color.rgb = GREY
    add_field(fp, "NUMPAGES")
    for run in fp.runs:
        run.font.size = Pt(8)
        run.font.color.rgb = GREY


# ---------------------------------------------------------------- body
def render_body(doc, body: str) -> list[tuple[int, str]]:
    headings: list[tuple[int, str]] = []
    lines = body.splitlines()
    i = 0
    first_h1 = True
    while i < len(lines):
        line = lines[i]
        stripped = line.strip()

        if not stripped:
            i += 1
            continue

        if stripped.startswith("```"):
            i += 1
            block = []
            while i < len(lines) and not lines[i].strip().startswith("```"):
                block.append(lines[i].rstrip())
                i += 1
            i += 1
            add_code_block(doc, block)
            continue

        if stripped.startswith("|"):
            rows = []
            while i < len(lines) and lines[i].strip().startswith("|"):
                if not is_table_sep(lines[i]):
                    rows.append(split_row(lines[i]))
                i += 1
            if rows:
                add_table(doc, rows)
            continue

        if stripped == "---":
            add_rule(doc)
            i += 1
            continue

        m = re.match(r"^(#{1,3})\s+(.*)$", stripped)
        if m:
            level = len(m.group(1))
            text = m.group(2).strip()
            headings.append((level, text))
            p = doc.add_paragraph()
            pf = p.paragraph_format
            if level == 1:
                is_appendix = text.lower().startswith(("ภาคผนวก", "appendix"))
                if not first_h1:
                    pf.page_break_before = is_appendix
                first_h1 = False
                pf.space_before = Pt(6 if is_appendix else 18)
                pf.space_after = Pt(8)
                r = p.add_run(text)
                set_run_fonts(r)
                r.font.size = Pt(15.5)
                r.bold = True
                r.font.color.rgb = TEAL
                set_paragraph_border(p, "bottom", color="B45A3C", size=8)
            elif level == 2:
                pf.space_before = Pt(12)
                pf.space_after = Pt(4)
                r = p.add_run(text)
                set_run_fonts(r)
                r.font.size = Pt(11.2)
                r.bold = True
                r.font.color.rgb = TEAL
            else:
                pf.space_before = Pt(8)
                pf.space_after = Pt(3)
                r = p.add_run(text)
                set_run_fonts(r)
                r.font.size = Pt(10.2)
                r.bold = True
                r.font.color.rgb = INK
            keep_with_next(p)
            i += 1
            continue

        if stripped.startswith(">"):
            text = stripped[1:].strip()
            p = doc.add_paragraph()
            pf = p.paragraph_format
            pf.left_indent = Cm(0.4)
            pf.right_indent = Cm(0.4)
            pf.space_before = Pt(6)
            pf.space_after = Pt(8)
            set_paragraph_shading(p, SHADE)
            add_inline(p, text, size=9.5, italic=True, color=GREY)
            i += 1
            continue

        if re.match(r"^[-*]\s+", stripped):
            text = re.sub(r"^[-*]\s+", "", stripped)
            p = doc.add_paragraph(style="List Bullet")
            p.paragraph_format.space_after = Pt(2)
            p.paragraph_format.line_spacing = 1.25
            add_inline(p, text, size=9.8)
            i += 1
            continue

        m_order = re.match(r"^(\d+)\.\s+(.*)$", stripped)
        if m_order:
            number, text = m_order.groups()
            p = doc.add_paragraph()
            pf = p.paragraph_format
            pf.left_indent = Cm(0.75)
            pf.first_line_indent = Cm(-0.5)
            pf.space_after = Pt(2)
            pf.line_spacing = 1.2
            num_run = p.add_run(f"{number}.  ")
            set_run_fonts(num_run)
            num_run.font.size = Pt(9.8)
            num_run.bold = True
            num_run.font.color.rgb = TEAL
            add_inline(p, text, size=9.8)
            i += 1
            continue

        p = doc.add_paragraph()
        pf = p.paragraph_format
        pf.space_after = Pt(4)
        pf.line_spacing = 1.2
        add_inline(p, stripped, size=9.8, color=INK)
        i += 1

    return headings


def build(md_path: Path) -> Path:
    text = md_path.read_text(encoding="utf-8")
    meta, body = split_front_matter(text)
    meta["lang"] = "en" if md_path.stem.endswith("en") else "th"

    doc = Document()
    section = doc.sections[0]
    section.page_width = Cm(21.0)
    section.page_height = Cm(29.7)
    section.left_margin = Cm(1.7)
    section.right_margin = Cm(1.7)
    section.top_margin = Cm(1.75)
    section.bottom_margin = Cm(1.55)
    section.header_distance = Cm(0.9)
    section.footer_distance = Cm(0.8)

    normal = doc.styles["Normal"]
    normal.font.name = BODY_LATIN
    normal.font.size = Pt(9.8)
    normal.element.rPr.rFonts.set(qn("w:cs"), BODY_THAI)
    normal.element.rPr.rFonts.set(qn("w:eastAsia"), BODY_THAI)
    normal.paragraph_format.space_after = Pt(4)

    build_cover(doc, meta)

    # Collect headings first so the contents page can be written before the body.
    headings: list[tuple[int, str]] = []
    for line in body.splitlines():
        m = re.match(r"^(#{1,2})\s+(.*)$", line.strip())
        if m:
            headings.append((len(m.group(1)), m.group(2).strip()))
    build_contents(doc, headings)

    render_body(doc, body)

    add_running_headers(doc, meta.get("title", "Case Study"))

    props = doc.core_properties
    props.author = meta.get("author", "")
    props.last_modified_by = meta.get("author", "")
    props.title = meta.get("title", "")
    props.subject = meta.get("subtitle", "")
    props.comments = ""
    props.category = "Portfolio case study"
    props.keywords = "business analysis, solution architecture, case study"
    props.revision = 1

    out = md_path.with_suffix(".docx")
    try:
        doc.save(out)
    except PermissionError:
        print(f"LOCKED: {out} is open in Word. Close it and run again.")
        sys.exit(2)
    return out


def main() -> None:
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(1)
    for arg in sys.argv[1:]:
        path = Path(arg)
        if not path.exists():
            print(f"missing: {path}")
            sys.exit(1)
        out = build(path)
        print(f"built {out} ({out.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()


