# -*- coding: utf-8 -*-
"""Build the 10-slide portfolio deck for shared-album.

Output: output/presentation/shared-album-portfolio.pptx  (16:9)

The deck is Thai, with English document names. Every number on a slide comes
from a file in the repository; the unproven items are listed explicitly.
"""
from pathlib import Path

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.dml import MSO_LINE_DASH_STYLE
from pptx.enum.shapes import MSO_CONNECTOR, MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.oxml.ns import qn
from pptx.util import Emu, Inches, Pt
from lxml import etree

ROOT = Path(__file__).resolve().parents[1]
IMG = ROOT / "output" / "presentation" / "img"
OUT = ROOT / "output" / "presentation" / "shared-album-portfolio.pptx"

SLATE = RGBColor(0x23, 0x47, 0x4B)
TEAL = RGBColor(0x2F, 0x5D, 0x62)
COPPER = RGBColor(0xB4, 0x5A, 0x3C)
INK = RGBColor(0x1C, 0x24, 0x28)
MUTED = RGBColor(0x5A, 0x66, 0x6B)
LIGHT = RGBColor(0xED, 0xF2, 0xF3)
PAPER = RGBColor(0xFA, 0xF7, 0xF4)
RULE = RGBColor(0xD9, 0xE2, 0xE4)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)

FONT = "Leelawadee UI"
A = "http://schemas.openxmlformats.org/drawingml/2006/main"


# ---------------------------------------------------------------- primitives
def textbox(slide, x, y, w, h, anchor=MSO_ANCHOR.TOP):
    box = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = box.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = anchor
    tf.margin_left = 0
    tf.margin_right = 0
    tf.margin_top = 0
    tf.margin_bottom = 0
    return tf


def style_run(run, size, color=INK, bold=False, italic=False):
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.italic = italic
    run.font.color.rgb = color
    run.font.name = FONT
    rPr = run._r.get_or_add_rPr()
    for tag in ("a:ea", "a:cs"):
        el = rPr.find(qn(tag))
        if el is None:
            el = etree.SubElement(rPr, qn(tag))
        el.set("typeface", FONT)


def para(tf, text, size=14, color=INK, bold=False, italic=False, align=PP_ALIGN.LEFT,
         before=0, after=6, line=1.25, first=False):
    p = tf.paragraphs[0] if first else tf.add_paragraph()
    p.alignment = align
    p.space_before = Pt(before)
    p.space_after = Pt(after)
    p.line_spacing = line
    run = p.add_run()
    run.text = text
    style_run(run, size, color, bold, italic)
    return p


def bullet(p, char="\u2022", color=COPPER, indent=0.26):
    pPr = p._p.get_or_add_pPr()
    pPr.set("marL", str(int(Inches(indent))))
    pPr.set("indent", str(int(-Inches(indent))))
    for tag, attrs in (("a:buClr", None), ("a:buFont", {"typeface": "Arial"}),
                       ("a:buChar", {"char": char})):
        el = etree.SubElement(pPr, qn(tag))
        if tag == "a:buClr":
            clr = etree.SubElement(el, qn("a:srgbClr"))
            clr.set("val", "%02X%02X%02X" % (color[0], color[1], color[2]))
        for k, v in (attrs or {}).items():
            el.set(k, v)


def bullets(tf, items, size=14, color=INK, space=9, line=1.3):
    for i, item in enumerate(items):
        if isinstance(item, tuple):
            head, body = item
            p = para(tf, head, size, SLATE, True, before=0 if i == 0 else space,
                     after=0, line=line, first=(i == 0))
            bullet(p)
            p2 = para(tf, body, size - 1.5, color, False, before=1, after=0, line=line)
            p2._p.get_or_add_pPr().set("marL", str(int(Inches(0.26))))
        else:
            p = para(tf, item, size, color, False, before=0 if i == 0 else space,
                     after=0, line=line, first=(i == 0))
            bullet(p)


def band(slide, x, y, w, h, color, line=None):
    shp = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(x), Inches(y), Inches(w), Inches(h))
    shp.fill.solid()
    shp.fill.fore_color.rgb = color
    shp.shadow.inherit = False
    if line is None:
        shp.line.fill.background()
    else:
        shp.line.color.rgb = line
        shp.line.width = Pt(0.75)
    return shp


def cell_border(cell, color=RULE, width=0.75):
    tcPr = cell._tc.get_or_add_tcPr()
    for tag in ("a:lnL", "a:lnR", "a:lnT", "a:lnB"):
        for old in tcPr.findall(qn(tag)):
            tcPr.remove(old)
    xml = ('<a:%s xmlns:a="%s" w="%d" cap="flat" cmpd="sng" algn="ctr">'
           '<a:solidFill><a:srgbClr val="%02X%02X%02X"/></a:solidFill>'
           '<a:prstDash val="solid"/></a:%s>')
    for idx, tag in enumerate(("a:lnL", "a:lnR", "a:lnT", "a:lnB")):
        el = etree.fromstring(xml % (tag.replace("a:", ""), A, int(width * 12700),
                                     color[0], color[1], color[2], tag.replace("a:", "")))
        tcPr.insert(idx, el)


def table(slide, x, y, w, heights, widths, rows, size=11, header=True):
    shape = slide.shapes.add_table(len(rows), len(rows[0]), Inches(x), Inches(y),
                                   Inches(w), Inches(sum(heights)))
    tbl = shape.table
    tbl.first_row = False
    tbl.horz_banding = False
    for i, cw in enumerate(widths):
        tbl.columns[i].width = Inches(cw)
    for i, rh in enumerate(heights):
        tbl.rows[i].height = Inches(rh)
    for r, row in enumerate(rows):
        for c, value in enumerate(row):
            cell = tbl.cell(r, c)
            cell.margin_left = Inches(0.09)
            cell.margin_right = Inches(0.07)
            cell.margin_top = Inches(0.05)
            cell.margin_bottom = Inches(0.05)
            cell.vertical_anchor = MSO_ANCHOR.MIDDLE
            cell_border(cell)
            cell.fill.solid()
            if r == 0 and header:
                cell.fill.fore_color.rgb = SLATE
            else:
                cell.fill.fore_color.rgb = WHITE if r % 2 else LIGHT
            tf = cell.text_frame
            tf.word_wrap = True
            p = tf.paragraphs[0]
            p.space_before = Pt(0)
            p.space_after = Pt(0)
            p.line_spacing = 1.15
            run = p.add_run()
            run.text = str(value)
            if r == 0 and header:
                style_run(run, size, WHITE, True)
            elif c == 0:
                style_run(run, size, SLATE, True)
            else:
                style_run(run, size, INK)
    return tbl


def notes(slide, text):
    slide.notes_slide.notes_text_frame.text = text


def node(slide, x, y, w, h, label, size=10.5, fill=WHITE, color=SLATE,
         border=RULE, bold=True, radius=0.12):
    shp = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(x), Inches(y),
                                 Inches(w), Inches(h))
    shp.adjustments[0] = radius
    shp.fill.solid()
    shp.fill.fore_color.rgb = fill
    shp.shadow.inherit = False
    shp.line.color.rgb = border
    shp.line.width = Pt(0.9)
    tf = shp.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    tf.margin_left = Inches(0.06)
    tf.margin_right = Inches(0.06)
    tf.margin_top = Inches(0.03)
    tf.margin_bottom = Inches(0.03)
    p = tf.paragraphs[0]
    p.alignment = PP_ALIGN.CENTER
    p.line_spacing = 1.1
    p.space_after = Pt(0)
    run = p.add_run()
    run.text = label
    style_run(run, size, color, bold)
    return shp


def line(slide, x1, y1, x2, y2, color=TEAL, width=1.25, dash=None, arrow=True):
    conn = slide.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, Inches(x1), Inches(y1),
                                      Inches(x2), Inches(y2))
    conn.line.color.rgb = color
    conn.line.width = Pt(width)
    if dash is not None:
        conn.line.dash_style = dash
    if arrow:
        ln = conn.line._get_or_add_ln()
        tail = etree.SubElement(ln, qn("a:tailEnd"))
        tail.set("type", "triangle")
        tail.set("w", "med")
        tail.set("len", "med")
    return conn


def edge_label(slide, x, y, w, text, size=9.5, align=PP_ALIGN.CENTER):
    tf = textbox(slide, x, y, w, 0.26)
    para(tf, text, size, MUTED, first=True, after=0, line=1.0, align=align)


def chrome(slide, kicker, title, number):
    band(slide, 0, 0, 0.16, 7.5, COPPER)
    tf = textbox(slide, 0.92, 0.52, 11.4, 0.28)
    para(tf, kicker.upper(), 9.5, COPPER, True, first=True, after=0, line=1.0)
    tf = textbox(slide, 0.92, 0.82, 11.4, 0.6)
    para(tf, title, 25, SLATE, True, first=True, after=0, line=1.1)
    band(slide, 0.92, 1.44, 1.15, 0.035, COPPER)
    tf = textbox(slide, 0.92, 6.98, 8.0, 0.25)
    para(tf, "shared-album · BA / SA portfolio · 26 Nov 2026", 8.5, MUTED, first=True,
         after=0, line=1.0)
    tf = textbox(slide, 11.6, 6.98, 0.9, 0.25)
    para(tf, "%02d / 10" % number, 8.5, MUTED, align=PP_ALIGN.RIGHT, first=True,
         after=0, line=1.0)


def blank(prs):
    return prs.slides.add_slide(prs.slide_layouts[6])


# ---------------------------------------------------------------- the deck
def build():
    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)

    # 1 ------------------------------------------------------------ cover
    s = blank(prs)
    band(s, 0, 0, 13.333, 7.5, SLATE)
    band(s, 0, 0, 13.333, 0.1, COPPER)
    tf = textbox(s, 1.0, 1.55, 11.0, 0.4)
    para(tf, "PORTFOLIO CASE STUDY  ·  BA / SA", 11, RGBColor(0xD8, 0xC3, 0xB6), True,
         first=True, after=0, line=1.0)

    tf = textbox(s, 1.0, 2.15, 11.2, 1.9)
    para(tf, "อัลบั้มภาพร่วมงาน 650 คน", 40, WHITE, True, first=True, after=6, line=1.1)
    para(tf, "จากโจทย์ธุรกิจถึงระบบที่ deploy จริง", 24,
         RGBColor(0xE7, 0xEF, 0xF0), False, after=0, line=1.2)

    band(s, 1.0, 4.28, 1.4, 0.045, COPPER)

    tf = textbox(s, 1.0, 4.55, 11.0, 0.45)
    para(tf, "Oranut Suphatamat (Dao)", 16, WHITE, True, first=True, after=2, line=1.1)
    tf = textbox(s, 1.0, 4.95, 11.0, 0.4)
    para(tf, "Business Analyst / Solution Architect", 13,
         RGBColor(0xC9, 0xD8, 0xDA), first=True, after=0, line=1.1)

    tf = textbox(s, 1.0, 5.68, 11.0, 0.9)
    para(tf, "ระบบทำงานจริง:  shared-album.rj-wedding.workers.dev", 11,
         RGBColor(0xD8, 0xC3, 0xB6), first=True, after=3, line=1.2)
    para(tf, "เอกสาร 25 ฉบับ ไทย/อังกฤษ · PDF 50 ฉบับ · 26 พฤศจิกายน 2569", 11,
         RGBColor(0xA9, 0xBC, 0xBF), after=0, line=1.2)
    notes(s, "แนะนำตัวสั้น ๆ: งานนี้เป็นงานจริง ไม่ใช่แบบฝึกหัด ระบบ deploy อยู่และมีหลักฐานวัดผล "
             "สไลด์ที่ 9 จะพูดตรง ๆ ว่าอะไรยังไม่ได้ทดสอบ")

    # 2 ------------------------------------------------------------ problem
    s = blank(prs)
    chrome(s, "01 · Discovery", "โจทย์: ภาพแขก 650 คน กระจายอยู่บนมือถือ 650 เครื่อง", 2)
    rows = [
        ["ปัญหาหน้างาน", "ข้อจำกัดที่กำหนดทางออก"],
        ["ภาพจากแขกอยู่คนละเครื่อง ไม่มีใครรวบรวมให้",
         "Workers 100,000 คำขอ/วัน · CPU 10 ms · R2 10 GB · subrequest 50"],
        ["แขกไม่อยากติดตั้งแอปหรือสมัครบัญชี",
         "ลิงก์เดียว ไม่มีคุกกี้ ไม่มีฐานข้อมูล"],
        ["ภาพ HEIC จาก iPhone เปิดบน Android ไม่ได้",
         "แปลงเป็น JPEG บนเครื่องก่อนส่ง ไม่กิน CPU ฝั่งเซิร์ฟเวอร์"],
        ["เน็ตหน้างานหลุดบ่อยและเป็นช่วง ๆ",
         "คิวใน IndexedDB พร้อมส่งซ้ำอัตโนมัติ"],
        ["เจ้าภาพต้องได้สำเนา และอัลบั้มต้องปิดเอง",
         "archive ไป Google Drive + cron ปิดรับ/ปิดชม"],
    ]
    table(s, 0.92, 1.72, 11.5, [0.5] + [0.72] * 5, [5.1, 6.4], rows, size=12)
    tf = textbox(s, 0.92, 6.05, 11.4, 0.6)
    para(tf, "ทุกข้อจำกัดกลายเป็นข้อกำหนดที่วัดได้ ไม่ใช่คำขวัญ — FR 17 ข้อและ NFR 12 ข้อ "
             "อ้างอิงตัวเลขจริงจากแพลตฟอร์ม", 12, MUTED, italic=True, first=True, after=0)
    notes(s, "จุดสำคัญ: free tier ไม่ใช่ข้ออ้างเรื่องงบ แต่เป็นข้อจำกัดทางเทคนิคที่บังคับสถาปัตยกรรม "
             "เช่น 10 ms CPU ทำให้เลือกย่อภาพบนเครื่องผู้ใช้ ไม่ใช่บน Worker")

    # 3 ------------------------------------------------------------ BA
    s = blank(prs)
    chrome(s, "02 · Business analysis", "จากคำบอกเล่าเป็นข้อกำหนดที่วัดได้", 3)
    rows = [
        ["สิ่งที่ส่งมอบ", "ปริมาณ", "หลักฐาน"],
        ["ความต้องการเชิงหน้าที่ (FR)", "17 ข้อ พร้อมเกณฑ์ยอมรับรายข้อ", "SRS §4"],
        ["ความต้องการที่ไม่ใช่หน้าที่ (NFR)", "12 ข้อ อ้าง ISO/IEC 25010:2023", "NFR-SPEC"],
        ["User stories", "10 เรื่อง ครอบคลุม FR ทั้ง 17", "USER-STORIES §6"],
        ["Use cases", "8 กรณี มีทางเลือกและกรณีผิดพลาด", "USE-CASES"],
        ["Business rules", "8 ข้อ แยกจากสมมติฐานและความเสี่ยง", "BUSINESS-RULES"],
        ["Traceability", "FR → story → use case → test → evidence", "RTM"],
    ]
    table(s, 0.92, 1.72, 11.5, [0.5] + [0.62] * 6, [3.5, 5.4, 2.6], rows, size=12)
    tf = textbox(s, 0.92, 6.15, 11.4, 0.6)
    para(tf, "ผลพลอยได้: เมื่อทุกข้อมีรหัส การเถียงกันเรื่องลำดับความสำคัญจึงอ้างบรรทัดได้ "
             "ไม่ใช่ความเห็น", 12, MUTED, italic=True, first=True, after=0)
    notes(s, "เล่าวิธีทำงาน: เริ่มจาก Product Brief แล้วแตกเป็น FR/NFR ก่อนออกแบบ "
             "RTM ใช้ตรวจว่าทุก FR มีเทสต์และหลักฐาน ไม่มีข้อไหนหลุด")

    # 4 ------------------------------------------------------------ SA
    s = blank(prs)
    chrome(s, "03 · Solution architecture", "สถาปัตยกรรมที่ไม่มีฐานข้อมูล โดยเจตนา", 4)
    tf = textbox(s, 0.92, 1.62, 11.5, 0.8)
    bullets(tf, [
        "Worker เดียวรับทุกเส้นทาง · R2 เก็บไบต์ · Durable Object สองตัวคุมจังหวะ",
        "แกลเลอรีสร้างจาก R2.list() และจัดกลุ่มจากชื่อ key — ไม่มี state ให้ sync ไม่มีค่าฐานข้อมูล",
    ], size=12.5, space=5, line=1.2)

    pic = s.shapes.add_picture(str(IMG / "c4-context.png"), Inches(2.04), Inches(2.46),
                               height=Inches(3.15))
    tf = textbox(s, 0.92, 5.78, 11.4, 0.4)
    para(tf, "C4 level 1 — ผู้ใช้, ระบบ, และระบบภายนอก (Google Drive) · ที่มา D-11",
         10, MUTED, italic=True, first=True, after=0, align=PP_ALIGN.CENTER)
    notes(s, "อธิบาย trade-off: ไม่มีฐานข้อมูล = ไม่มี schema migration ไม่มีค่าใช้จ่าย "
             "แลกกับ query ที่จำกัดมาก ต้องออกแบบ key ให้เรียงตามเวลาได้")

    # 5 ------------------------------------------------------------ upload
    s = blank(prs)
    chrome(s, "04 · Design decision", "เขียนครั้งเดียว ห้ามทับภาพของคนอื่น", 5)

    lanes = [("แขก / เบราว์เซอร์", 1.45), ("Worker", 4.15),
             ("UploadGuard (DO)", 6.85), ("R2", 9.55)]
    for label, x in lanes:
        node(s, x - 1.02, 2.26, 2.04, 0.44, label, 10, LIGHT)
        line(s, x, 2.76, x, 5.42, color=RULE, width=1.0,
             dash=MSO_LINE_DASH_STYLE.DASH, arrow=False)

    steps = [
        (3.12, 1.45, 4.15, "PUT /api/upload?id=<t+rand>", False),
        (3.58, 4.15, 6.85, "allow? (ip, id)", False),
        (3.96, 6.85, 4.15, "ok / 429 too_fast", True),
        (4.44, 4.15, 9.55, "PUT m/<id>.jpg", False),
        (4.82, 9.55, 4.15, "201 / 412 (มีอยู่แล้ว)", True),
        (5.24, 4.15, 1.45, "200 {id} / 412", True),
    ]
    for y, x1, x2, label, dashed in steps:
        line(s, x1, y, x2, y, dash=MSO_LINE_DASH_STYLE.DASH if dashed else None,
             color=MUTED if dashed else TEAL)
        left, width = min(x1, x2), abs(x2 - x1)
        edge_label(s, left, y - 0.30, width, label)

    band(s, 10.15, 3.30, 2.28, 1.62, PAPER, RULE)
    band(s, 10.15, 3.30, 0.05, 1.62, COPPER)
    tf = textbox(s, 10.36, 3.46, 1.94, 1.35)
    para(tf, "412", 20, COPPER, True, first=True, after=2, line=1.0)
    para(tf, "id ซ้ำ = มีภาพนี้แล้ว", 9.5, SLATE, True, after=3, line=1.15)
    para(tf, "ไบต์เดิมไม่ถูกแตะ จึง retry ซ้ำได้ไม่จำกัด", 9.5, INK, after=0, line=1.15)

    tf = textbox(s, 0.92, 5.66, 11.5, 1.1)
    bullets(tf, [
        "id มาจากฝั่งไคลเอนต์: เวลา + ตัวอักษรสุ่ม ไม่ต้องรอเซิร์ฟเวอร์จ่าย id",
        "ตรวจชนิดไฟล์จากไบต์จริงและเพดานพิกเซลก่อนเขียน — ผิดชนิดได้ 415 ก่อนถึง R2",
        "UploadGuard กันยิงถี่ต่อ IP; ถ้า guard ล้ม ระบบปล่อยผ่าน ไม่ปิดอัลบั้มทั้งงาน",
    ], size=11, space=4, line=1.15)
    notes(s, "412 คือหัวใจ: ทำให้ retry ปลอดภัยโดยไม่ต้องมี lock ระดับฐานข้อมูล "
             "และเป็นเหตุผลที่ไม่มีภาพใครถูกทับ แม้กดส่งซ้ำ")

    # 6 ------------------------------------------------------------ resilience
    s = blank(prs)
    chrome(s, "05 · Field reality", "เน็ตหลุดกลางงานก็ไม่เสียภาพ", 6)

    steps = [("เปิดลิงก์เดียว", "ไม่ต้องติดตั้ง"), ("ถ่ายหรือเลือกภาพ", "ในเบราว์เซอร์"),
             ("ย่อ + แปลง JPEG", "บนเครื่องแขก"), ("เข้าคิว IndexedDB", "กันภาพหาย"),
             ("PUT /api/upload", "ส่งซ้ำได้"), ("อยู่ในอัลบั้ม", "ทุกคนเห็นร่วมกัน")]
    x = 0.92
    for i, (head, sub) in enumerate(steps):
        node(s, x, 2.45, 1.6, 1.0, head, 10.5, WHITE if i not in (3, 4) else LIGHT,
             SLATE, RULE if i not in (3, 4) else TEAL)
        shp = s.shapes[-1]
        tf = shp.text_frame
        p2 = tf.add_paragraph()
        p2.alignment = PP_ALIGN.CENTER
        p2.space_before = Pt(2)
        p2.space_after = Pt(0)
        p2.line_spacing = 1.0
        run = p2.add_run()
        run.text = sub
        style_run(run, 8.5, MUTED, False)
        if i < 5:
            line(s, x + 1.6, 2.95, x + 1.98, 2.95, width=1.1)
        x += 1.98

    line(s, 9.64, 3.45, 9.64, 4.14, color=COPPER, width=1.2,
         dash=MSO_LINE_DASH_STYLE.DASH, arrow=False)
    line(s, 9.64, 4.14, 6.86, 4.14, color=COPPER, width=1.2,
         dash=MSO_LINE_DASH_STYLE.DASH, arrow=False)
    line(s, 6.86, 4.14, 6.86, 3.47, color=COPPER, width=1.2,
         dash=MSO_LINE_DASH_STYLE.DASH, arrow=True)
    tf = textbox(s, 6.98, 4.22, 6.2, 0.3)
    para(tf, "ส่งไม่สำเร็จ → ลองใหม่เมื่อมีเน็ต โดยใช้ id เดิม", 9.5, COPPER, first=True,
         after=0, line=1.0)

    tf = textbox(s, 0.92, 4.78, 6.0, 1.5)
    bullets(tf, [
        "คิวอยู่ใน IndexedDB: ปิดแท็บแล้วเปิดใหม่ ยังส่งต่อจากจุดเดิม",
        "อ่านแบบ cursor 15 ภาพต่อหน้า โหลดเพิ่มได้เรื่อย ๆ ไม่ต้องกวาดทั้งอัลบั้ม",
        "บอกสถานะรายไฟล์: ส่งแล้ว · กำลังส่ง · รอส่ง · ส่งไม่สำเร็จ พร้อมเหตุผล",
    ], size=12, space=12, line=1.25)

    band(s, 7.35, 4.78, 5.07, 1.12, LIGHT, RULE)
    band(s, 7.35, 4.78, 0.05, 1.12, COPPER)
    tf = textbox(s, 7.57, 4.9, 4.65, 1.05)
    para(tf, "271 ms", 22, SLATE, True, first=True, after=1, line=1.0)
    para(tf, "ภาพตัวอย่างแรกบน 3G (เดิม 16,691 ms) เพราะใช้ภาพย่อที่สร้างไว้แล้ว",
         9.5, MUTED, after=0, line=1.15)

    tf = textbox(s, 0.92, 6.3, 11.4, 0.4)
    para(tf, "เน็ตหน้างานไม่ต้องดี แค่ต้องไม่ทำให้ภาพหาย — ทุกอย่างที่ค้างอยู่มีที่อยู่บนเครื่องแขก",
         11, MUTED, italic=True, first=True, after=0)
    notes(s, "ยกตัวอย่างจริง: ตอนทดสอบบน 3G ภาพตัวอย่างแรกใช้ 271 ms จากเดิม 16.7 วินาที "
             "เพราะย้ายไปใช้ภาพย่อที่สร้างไว้แล้ว")

    # 7 ------------------------------------------------------------ numbers
    s = blank(prs)
    chrome(s, "06 · Evidence", "ตัวเลขที่วัดได้ ไม่ใช่ความเห็น", 7)
    rows = [
        ["ตัวชี้วัด", "ผลที่วัดได้", "วิธีวัด"],
        ["คำขอเปิดอัลบั้มครั้งแรก", "5 คำขอ (เดิม 17)", "นับคำขอใน Chromium 390×844"],
        ["คำขอหน้า 15 ภาพ", "4 คำขอ", "list 1 + bundle 3"],
        ["CPU ของ /api/page", "median 4.0 ms · p90 8.0 ms", "wrangler tail"],
        ["อัปโหลด scenario L", "2,000/2,000 สำเร็จใน 157 วินาที", "200 แขก × 5 ภาพ"],
        ["ผู้ใช้พร้อมกัน", "140 คำขอ · 0 error · 22.7 วินาที", "scenario V"],
        ["Accessibility", "axe 0 violation", "สามแท็บหลัก"],
        ["ภาพตัวอย่างแรกบน 3G", "271 ms (เดิม 16,691 ms)", "network matrix"],
        ["ต้นทุน", "0 บาท บน free tier", "telemetry ของ production"],
    ]
    table(s, 0.92, 1.68, 11.5, [0.46] + [0.5] * 8, [4.2, 4.5, 2.8], rows, size=11.5)
    tf = textbox(s, 0.92, 6.22, 11.4, 0.4)
    para(tf, "ทุกตัวเลขมีไฟล์ต้นทางใน DOCUMENT-PLAN (รหัส E-series) และ .qa/reports "
             "เปิดตรวจได้ ไม่ได้ประมาณขึ้นมา", 10, MUTED, italic=True, first=True, after=0)
    notes(s, "เน้นว่าทุกตัวเลขมีไฟล์ต้นทาง เช่น E-series ใน DOCUMENT-PLAN "
             "ถ้าถูกถามว่าเชื่อได้แค่ไหน ให้ชี้ไปที่หลักฐาน ไม่ใช่อ้างความจำ")

    # 8 ------------------------------------------------------------ production
    s = blank(prs)
    chrome(s, "07 · Live system", "หลักฐานบน production ไม่ใช่แค่บนเครื่องตัวเอง", 8)

    tiles = [("31/31", "สัญญา production", "prod_test --skip-upload"),
             ("12/12", "header / CSP / cache", "ตรวจจาก response จริง"),
             ("9/9", "ฟอนต์ในเบราว์เซอร์", "CSP violation 0"),
             ("0 บาท", "ต้นทุนต่อเดือน", "free tier ที่ใช้จริง")]
    x = 0.92
    for value, label, sub in tiles:
        band(s, x, 1.72, 2.78, 1.62, LIGHT, RULE)
        band(s, x, 1.72, 2.78, 0.05, TEAL)
        tf = textbox(s, x + 0.18, 1.9, 2.42, 0.7)
        para(tf, value, 26, SLATE, True, first=True, after=0, line=1.0)
        tf = textbox(s, x + 0.18, 2.55, 2.42, 0.7)
        para(tf, label, 10.5, INK, True, first=True, after=2, line=1.15)
        para(tf, sub, 9, MUTED, after=0, line=1.15)
        x += 2.92

    tf = textbox(s, 0.92, 3.66, 11.5, 2.6)
    bullets(tf, [
        ("deploy จริง", "version 68a43215 ที่ shared-album.rj-wedding.workers.dev"),
        ("ทดสอบในเครื่อง", "unit 29/29 · security 5/5 ชุด (42 เคส) · UI 22/22 · "
                          "device matrix 11/11 · venue 11/11"),
        ("ข้อบกพร่องที่เจอและแก้", "ตัวจำกัดอัตราเดิมบล็อกทั้งห้อง (300 ครั้ง/5 นาที/IP) "
                                "จึงปรับเป็น 2,000 และยิงซ้ำ 600 คำขอ ได้ 0 error"),
    ], size=12.5, space=15)
    tf = textbox(s, 0.92, 6.28, 11.4, 0.4)
    para(tf, "หลักฐานทุกบรรทัดอยู่ใน .qa/reports และ docs/reports — ตัวเลขเดียวกัน "
             "กับที่เอกสารทั้ง 25 ฉบับอ้างถึง", 10, MUTED, italic=True, first=True, after=0)
    notes(s, "จุดขายของสไลด์นี้: ตัวเลข 12/12 มาจาก response จริง ไม่ได้มาจากการอ่านโค้ด "
             "และบั๊กตัวจำกัดอัตราคือตัวอย่างที่ดีของการทดสอบที่เปลี่ยนค่าที่ deploy จริง")

    # 9 ------------------------------------------------------------ gaps
    s = blank(prs)
    chrome(s, "08 · Honest limits", "สิ่งที่ยังไม่พิสูจน์ — เขียนไว้ ไม่ได้ซ่อน", 9)
    rows = [
        ["ยังไม่พิสูจน์", "สถานะ", "อะไรจะปิดข้อนี้"],
        ["UAT กับผู้ทดสอบจริง 3 คน", "ยังไม่ทดสอบ", "ลายเซ็นและผลรายข้อ UAT-01..06"],
        ["เครื่องจริง 5 เครื่อง (กล้อง, HEIC, share sheet, LINE)", "ยังไม่ทดสอบ",
         "ตารางอุปกรณ์ + ภาพหน้าจอจากเครื่องจริง"],
        ["แขก 650 คนบน wifi ของสถานที่จริง", "ยังไม่มี load test",
         "ยิงจากหลายไคลเอนต์บน AP จริง"],
        ["Google Drive archive", "ปิดอยู่", "ใส่ folder id จริงแล้วทดสอบสำเนา"],
        ["ไดอะแกรมกว้างบน A4", "อ่านได้แต่เล็ก", "แนบไฟล์ .drawio/.svg ให้ซูม"],
    ]
    table(s, 0.92, 1.72, 11.5, [0.5] + [0.68] * 5, [5.6, 2.4, 3.5], rows, size=11.5)
    tf = textbox(s, 0.92, 5.95, 11.4, 0.8)
    para(tf, "เหตุผลที่แสดงสไลด์นี้: งานวิเคราะห์ที่ดีบอกได้ว่าหลักฐานไหนยังขาด "
             "และอะไรจะทำให้ข้อสรุปเปลี่ยน", 12, MUTED, italic=True, first=True, after=0)
    notes(s, "ตอบคำถามสัมภาษณ์ได้ตรง ๆ: ผม/ดิฉันไม่ได้สร้างผล UAT ขึ้นมาเอง "
             "แต่เตรียมสคริปต์ ตารางอุปกรณ์ และแบบฟอร์มลงนามไว้ให้ทดสอบได้ทันที")

    # 10 ----------------------------------------------------------- package
    s = blank(prs)
    band(s, 0, 0, 13.333, 7.5, PAPER)
    band(s, 0, 0, 0.16, 7.5, COPPER)
    tf = textbox(s, 0.92, 0.85, 11.2, 1.0)
    para(tf, "ชุดเอกสาร 25 ฉบับ · PDF 50 ฉบับ", 27, SLATE, True, first=True, after=0)
    tf = textbox(s, 0.92, 1.42, 11.2, 0.5)
    para(tf, "ไทยและอังกฤษ เนื้อหาตรงกันทุกบท พร้อมไดอะแกรมที่ render เป็นภาพ",
         12.5, MUTED, first=True, after=0)

    cols = [("Discovery", "3 ฉบับ", "brief · stakeholder|as-is / to-be"),
            ("Requirements", "5 ฉบับ", "SRS · stories · use cases|rules · RTM"),
            ("Modeling", "5 ฉบับ", "process · C4 · data|sequence · DFD"),
            ("Design", "3 ฉบับ", "wireframes · API|ADR 10 ข้อ"),
            ("Quality", "4 ฉบับ", "NFR · risk|test plan · UAT"),
            ("Delivery", "3 ฉบับ", "roadmap · change log|glossary")]
    x = 0.92
    for name, count, detail in cols:
        band(s, x, 2.15, 1.82, 1.5, WHITE, RULE)
        tf = textbox(s, x + 0.14, 2.26, 1.56, 0.3)
        para(tf, name.upper(), 8.5, COPPER, True, first=True, after=0, line=1.0)
        tf = textbox(s, x + 0.14, 2.56, 1.56, 0.45)
        para(tf, count, 17, SLATE, True, first=True, after=0, line=1.0)
        tf = textbox(s, x + 0.12, 3.02, 1.60, 0.6)
        for k, chunk in enumerate(detail.split("|")):
            para(tf, chunk, 8.5, MUTED, first=(k == 0), after=0, line=1.15)
        x += 1.94

    tf = textbox(s, 0.92, 4.05, 11.4, 1.6)
    bullets(tf, [
        "ทางเข้า: CASE-STUDY (D-01) อ่านจบใน 10 นาที แล้วค่อยเลือกเอกสารตามบทบาท",
        "หลักฐาน: ทุกตัวเลขอ้างรหัส E-series ใน DOCUMENT-PLAN เปิดตรวจได้",
        "แพ็กเกจสมัครงาน: brief 2 หน้า (ไทย/อังกฤษ) + เด็ค 10 สไลด์ + PDF 50 ฉบับ",
    ], size=12.5, space=8)

    band(s, 0.92, 5.9, 11.5, 0.03, RULE)
    tf = textbox(s, 0.92, 6.05, 5.4, 1.0)
    para(tf, "Oranut Suphatamat (Dao)", 15, SLATE, True, first=True, after=2)
    para(tf, "Business Analyst / Solution Architect", 11, MUTED, after=0)
    tf = textbox(s, 6.6, 6.08, 5.8, 0.9)
    para(tf, "shared-album.rj-wedding.workers.dev", 11, SLATE, True,
         align=PP_ALIGN.RIGHT, first=True, after=2)
    para(tf, "ติดต่อ: ดูเรซูเม่ที่แนบ", 10, MUTED, align=PP_ALIGN.RIGHT, after=0)
    notes(s, "ปิดด้วยการชี้ทางเข้า: ถ้าอ่านได้ 10 นาที ให้เริ่มที่ CASE-STUDY "
             "ถ้าต้องการดูความลึกให้เปิด SRS กับ TEST-PLAN")

    OUT.parent.mkdir(parents=True, exist_ok=True)
    cp = prs.core_properties
    cp.author = "Oranut Suphatamat (Dao)"
    cp.last_modified_by = "Oranut Suphatamat (Dao)"
    cp.title = "อัลบั้มภาพร่วมงาน 650 คน — BA/SA portfolio"
    cp.subject = "Business analysis and solution architecture case study (shared-album)"
    cp.keywords = "BA, SA, solution architecture, requirements, UAT, Cloudflare Workers"
    cp.comments = ""
    cp.category = ""
    prs.save(str(OUT))
    print("saved", OUT, len(prs.slides.__iter__.__self__._sldIdLst), "slides")


if __name__ == "__main__":
    build()
