# -*- coding: utf-8 -*-
"""Build the 25 BA/SA PDFs (Thai and English) for shared-album.

Markdown -> HTML (markdown-it) -> A4 PDF via Playwright Chromium.
Mermaid fenced blocks are rendered to SVG with mermaid-cli (cached by hash) and
embedded as images, so the PDF shows diagrams, not source code.

Usage:
    python scripts/build_docs_pdf.py
    python scripts/build_docs_pdf.py --en
    python scripts/build_docs_pdf.py --only D-05-SRS D-16-API-CONTRACT
"""
import argparse
import base64
import hashlib
import mimetypes
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from markdown_it import MarkdownIt
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"
OUT = ROOT / "output" / "pdf"
DIAG_CACHE = ROOT / "output" / "diagrams"
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
AUTHOR = "Oranut Suphatamat (Dao)"


def stamp_metadata(path, title, lang):
    """Set document properties so the PDF carries the author, not the browser."""
    import fitz

    doc = fitz.open(str(path))
    meta = doc.metadata or {}
    meta.update({
        "title": title,
        "author": AUTHOR,
        "subject": ("shared-album: BA/SA document set" if lang == "en"
                    else "shared-album: ชุดเอกสาร BA/SA"),
        "keywords": "BA, SA, requirements, architecture, test plan, Cloudflare Workers",
    })
    doc.set_metadata(meta)
    tmp = path.with_suffix(".tmp.pdf")
    doc.save(str(tmp), garbage=3, deflate=True)
    doc.close()
    tmp.replace(path)

TARGETS = {
    "D-00-README": "README.md",
    "D-01-CASE-STUDY": "00-case-study/CASE-STUDY.md",
    "D-02-PRODUCT-BRIEF": "01-discovery/PRODUCT-BRIEF.md",
    "D-03-STAKEHOLDER-MATRIX": "01-discovery/STAKEHOLDER-MATRIX.md",
    "D-04-AS-IS-TO-BE": "01-discovery/AS-IS-TO-BE.md",
    "D-05-SRS": "02-requirements/SRS.md",
    "D-06-USER-STORIES": "02-requirements/USER-STORIES.md",
    "D-07-USE-CASES": "02-requirements/USE-CASES.md",
    "D-08-BUSINESS-RULES": "02-requirements/BUSINESS-RULES.md",
    "D-09-TRACEABILITY-MATRIX": "02-requirements/TRACEABILITY-MATRIX.md",
    "D-10-PROCESS-FLOWS": "03-modeling/PROCESS-FLOWS.md",
    "D-11-C4-ARCHITECTURE": "03-modeling/C4-ARCHITECTURE.md",
    "D-12-DATA-MODEL": "03-modeling/DATA-MODEL.md",
    "D-13-SEQUENCE-DIAGRAMS": "03-modeling/SEQUENCE-DIAGRAMS.md",
    "D-14-DFD-PRIVACY": "03-modeling/DFD-PRIVACY.md",
    "D-15-UI-WIREFRAMES": "04-design/UI-WIREFRAMES.md",
    "D-16-API-CONTRACT": "04-design/API-CONTRACT.md",
    "D-17-ADR": "04-design/ADR.md",
    "D-18-NFR-SPEC": "05-quality/NFR-SPEC.md",
    "D-19-RISK-REGISTER": "05-quality/RISK-REGISTER.md",
    "D-20-TEST-PLAN": "05-quality/TEST-PLAN.md",
    "D-21-UAT": "05-quality/UAT.md",
    "D-22-ROADMAP": "06-delivery/ROADMAP.md",
    "D-23-CHANGE-REQUEST-LOG": "06-delivery/CHANGE-REQUEST-LOG.md",
    "D-24-GLOSSARY": "06-delivery/GLOSSARY.md",
}

CSS = """
@page { margin: 16mm 15mm 16mm 15mm; }
body { font-family: 'Cordia New', 'Leelawadee UI', sans-serif; font-size: 12pt;
       line-height: 1.5; color: #1c2428; }
h1 { font-size: 19pt; margin: 0 0 10pt; color: #23474b; }
h2 { font-size: 14.5pt; margin: 15pt 0 6pt; color: #2f5d62;
     border-bottom: 1px solid #d9e2e4; padding-bottom: 2pt; }
h3 { font-size: 12.5pt; margin: 11pt 0 4pt; color: #1c2428; }
p, li { font-size: 12pt; }
table { border-collapse: collapse; width: 100%; margin: 7pt 0; font-size: 10pt; }
th, td { border: 1px solid #c9d3d5; padding: 3pt 5pt; vertical-align: top; text-align: left; }
th { background: #edf2f3; color: #23474b; }
code { font-family: Consolas, 'Cascadia Mono', monospace; font-variant-ligatures: none;
       font-size: 9.6pt; background: #f3f6f6; padding: 1pt 3pt; border-radius: 3px; }
pre { font-variant-ligatures: none; background: #f3f6f6; padding: 7pt; border-radius: 4px;
      white-space: pre-wrap; font-size: 8.4pt; line-height: 1.25;
      border-left: 3px solid #c9d6d8; }
pre code { background: none; padding: 0; }
blockquote { margin: 8pt 0; padding: 4pt 9pt; border-left: 3px solid #b45a3c;
             background: #faf6f2; color: #4a5256; }
img { max-width: 100%; max-height: 21cm; display: block; margin: 6pt auto;
      page-break-inside: avoid; }
a { color: #2f5d62; text-decoration: none; }
h1, h2, h3 { page-break-after: avoid; }
tr { page-break-inside: avoid; }
.cover { page-break-after: always; padding-top: 30mm; }
.cover .label { color: #b45a3c; font-size: 9pt; letter-spacing: .1em;
                text-transform: uppercase; font-weight: 700; }
.cover h1 { font-size: 28pt; line-height: 1.15; margin: 8pt 0 6pt; }
.cover .sub { color: #5a666b; font-size: 13pt; margin-bottom: 22pt; }
.cover .rule { border-top: 2px solid #b45a3c; width: 40mm; margin: 14pt 0 16pt; }
.cover table { border: none; font-size: 10.5pt; width: auto; }
.cover td { border: none; padding: 2pt 14pt 2pt 0; color: #1c2428; }
.cover .key { color: #5a666b; }
.cover .note { margin-top: 30mm; color: #5a666b; font-size: 9pt; max-width: 130mm; }
"""

md = MarkdownIt("commonmark", {"html": True, "linkify": True}).enable(["table", "strikethrough"])


def embed_images(html, base_dir):
    def repl(match):
        src = match.group(1)
        if src.startswith(("http://", "https://", "data:")):
            return match.group(0)
        path = Path(src)
        if not path.is_absolute():
            path = Path(os.path.normpath(os.path.join(base_dir, src)))
        if not path.exists():
            return match.group(0)
        mime = mimetypes.guess_type(str(path))[0] or "image/png"
        data = base64.b64encode(path.read_bytes()).decode("ascii")
        return 'src="data:%s;base64,%s"' % (mime, data)

    return re.sub(r'src="([^"]+)"', repl, html)


def find_mmdc():
    cache = Path(os.environ.get("LOCALAPPDATA", "")) / "npm-cache" / "_npx"
    for candidate in cache.glob("*/node_modules/.bin/mmdc.cmd"):
        return str(candidate)
    found = shutil.which("mmdc")
    return found


def render_mermaid(block, lang):
    DIAG_CACHE.mkdir(parents=True, exist_ok=True)
    digest = hashlib.sha1((lang + "\n" + block).encode("utf-8")).hexdigest()[:16]
    out = DIAG_CACHE / f"{digest}.svg"
    if out.exists() and out.stat().st_size > 500:
        return out
    mmdc = find_mmdc()
    with tempfile.NamedTemporaryFile("w", suffix=".mmd", delete=False, encoding="utf-8") as fh:
        fh.write(block)
        src = fh.name
    env = os.environ.copy()
    env["PUPPETEER_SKIP_DOWNLOAD"] = "1"
    env["PUPPETEER_EXECUTABLE_PATH"] = CHROME
    if mmdc:
        cmd = [mmdc, "-i", src, "-o", str(out), "-b", "transparent", "-q"]
        res = subprocess.run(cmd, capture_output=True, text=True, env=env, shell=True)
    else:
        res = subprocess.run(
            ["npx", "-y", "@mermaid-js/mermaid-cli@11", "-i", src, "-o", str(out), "-b", "transparent", "-q"],
            capture_output=True, text=True, env=env, shell=True,
        )
    Path(src).unlink(missing_ok=True)
    if not out.exists() or out.stat().st_size < 500:
        print("  mermaid failed:", (res.stderr or res.stdout or "")[-200:], flush=True)
        return None
    return out


def replace_mermaid(text, lang, base_dir):
    pattern = re.compile(r"```mermaid\n(.*?)```", re.S)

    def repl(match):
        block = match.group(1).strip() + "\n"
        svg = render_mermaid(block, lang)
        if not svg:
            return match.group(0)
        return f'\n\n<img src="{svg.as_posix()}" alt="diagram">\n\n'

    return pattern.sub(repl, text)


def cover_html(title, doc_id, lang):
    label = "PORTFOLIO · BA / SA" if lang == "en" else "พอร์ตโฟลิโอ · BA / SA"
    sub = ("Business Analysis and System Architecture Document Set"
           if lang == "en" else "ชุดเอกสารวิเคราะห์ธุรกิจและวิเคราะห์ระบบ")
    keys = [("Document", doc_id), ("Version", "1.0"),
            ("Date", "25 November 2026" if lang == "en" else "25 พฤศจิกายน 2569"),
            ("Prepared by", AUTHOR)]
    rows = "".join(f'<tr><td class="key">{k}</td><td>{v}</td></tr>' for k, v in keys)
    note = ("Every figure is traced to a file in the repository. The documents state what is proven and "
            "what is not." if lang == "en" else
            "ตัวเลขทุกตัวอ้างอิงไฟล์ในโปรเจกต์ เอกสารระบุสิ่งที่พิสูจน์แล้วและสิ่งที่ยังไม่พิสูจน์ไว้ตรง ๆ")
    return f"""
<section class="cover">
  <div class="label">{label}</div>
  <h1>{title}</h1>
  <div class="sub">{sub}</div>
  <div class="rule"></div>
  <table>{rows}</table>
  <p class="note">{note}</p>
</section>
"""


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--en", action="store_true")
    ap.add_argument("--only", nargs="*", default=[])
    args = ap.parse_args()
    lang = "en" if args.en else "th"
    base_dir = DOCS / "en" if args.en else DOCS
    out_dir = OUT / "en" if args.en else OUT
    out_dir.mkdir(parents=True, exist_ok=True)

    targets = {k: v for k, v in TARGETS.items() if not args.only or k in args.only}
    built = 0
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=CHROME, headless=True)
        page = browser.new_page()
        for name, rel in targets.items():
            src = base_dir / rel
            if not src.exists():
                print(f"{name:<28} MISSING {rel}", flush=True)
                continue
            text = src.read_text(encoding="utf-8")
            h1 = re.search(r"^#\s+(.+)$", text, re.M)
            title = h1.group(1).strip() if h1 else name
            text = re.sub(r"^#\s+.+\n?", "", text, count=1, flags=re.M)
            text = replace_mermaid(text, lang, src.parent)
            body = embed_images(md.render(text), src.parent)
            header = (f'<div style="font-size:8px;width:100%;padding:0 15mm;color:#5a666b;'
                      f'display:flex;justify-content:space-between;">'
                      f'<span>shared-album · BA/SA document set</span><span>{name}</span></div>')
            footer = (f'<div style="font-size:8px;width:100%;text-align:center;color:#5a666b;">'
                      f'{"Page" if lang == "en" else "หน้า"} '
                      f'<span class="pageNumber"></span> / <span class="totalPages"></span></div>')
            html = (f"<!doctype html><html><head><meta charset='utf-8'><title>{name}</title>"
                    f"<style>{CSS}</style></head><body>"
                    f"{cover_html(title, name, lang)}{body}</body></html>")
            page.set_content(html, wait_until="load")
            pdf_path = out_dir / (name + ".pdf")
            landscape = name in {"D-07-USE-CASES", "D-10-PROCESS-FLOWS", "D-11-C4-ARCHITECTURE", "D-12-DATA-MODEL", "D-13-SEQUENCE-DIAGRAMS", "D-14-DFD-PRIVACY"}
            page.pdf(path=str(pdf_path), format="A4", landscape=landscape, print_background=True,
                     display_header_footer=True, header_template=header, footer_template=footer,
                     margin={"top": "16mm", "bottom": "16mm", "left": "15mm", "right": "15mm"})
            built += 1
            stamp_metadata(pdf_path, name, lang)
            print(f"{name:<28} {pdf_path.stat().st_size // 1024} KB", flush=True)
        browser.close()
    print(f"built {built} PDFs into {out_dir}", flush=True)


if __name__ == "__main__":
    main()


