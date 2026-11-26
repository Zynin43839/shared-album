# -*- coding: utf-8 -*-
"""Render the two-page portfolio brief (TH and EN) to PDF."""
from pathlib import Path

from markdown_it import MarkdownIt
from playwright.sync_api import sync_playwright

from build_docs_pdf import stamp_metadata

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "output" / "pdf" / "portfolio"
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"

CSS = """
@page { margin: 14mm 14mm 14mm 14mm; }
body { font-family: 'Cordia New', 'Leelawadee UI', sans-serif; font-size: 10.5pt;
       line-height: 1.42; color: #1c2428; }
h1 { font-size: 19pt; margin: 0 0 2pt; color: #23474b; line-height: 1.15; }
h2 { font-size: 12.5pt; margin: 10pt 0 3pt; color: #2f5d62;
     border-bottom: 1px solid #d9e2e4; padding-bottom: 1pt; }
p { margin: 2pt 0 4pt; }
p strong { color: #23474b; }
table { border-collapse: collapse; width: 100%; margin: 3pt 0 6pt; font-size: 8.9pt; }
th, td { border: 1px solid #c9d3d5; padding: 2pt 4pt; vertical-align: top; text-align: left; }
th { background: #edf2f3; color: #23474b; }
ul, ol { margin: 2pt 0 4pt 14pt; padding: 0; }
li { margin: 1pt 0; }
code { font-family: Consolas, monospace; font-size: 8.4pt; color: #b45a3c; }
pre { background: #f3f6f6; border-left: 3px solid #c9d6d8; padding: 4pt 6pt; margin: 3pt 0 5pt;
      font-size: 7.6pt; line-height: 1.2; white-space: pre-wrap; }
pre code { color: #333d42; }
h1 + p { font-size: 9.6pt; color: #5a666b; }
"""

md = MarkdownIt("commonmark", {"html": True}).enable(["table"])


def build(src: Path, out: Path, lang: str):
    body = md.render(src.read_text(encoding="utf-8"))
    header = ('<div style="font-size:7.5px;width:100%;padding:0 14mm;color:#5a666b;'
              'display:flex;justify-content:space-between;">'
              '<span>shared-album · portfolio brief</span><span>BA / SA</span></div>')
    footer = ('<div style="font-size:7.5px;width:100%;text-align:center;color:#5a666b;">'
              f'{"Page" if lang == "en" else "หน้า"} '
              '<span class="pageNumber"></span> / <span class="totalPages"></span></div>')
    html = (f"<!doctype html><html><head><meta charset='utf-8'>"
            f"<title>{'Shared album — BA/SA brief' if lang == 'en' else 'อัลบั้มภาพร่วมงาน — บรีฟ BA/SA'}</title>"
            f"<style>{CSS}</style></head>"
            f"<body>{body}</body></html>")
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=CHROME, headless=True)
        page = browser.new_page()
        page.set_content(html, wait_until="load")
        page.pdf(path=str(out), format="A4", print_background=True,
                 display_header_footer=True, header_template=header, footer_template=footer,
                 margin={"top": "14mm", "bottom": "14mm", "left": "14mm", "right": "14mm"})
        browser.close()
    title = ("A Shared Event Album — portfolio brief (EN)" if lang == "en"
             else "อัลบั้มภาพร่วมงาน 650 คน — บรีฟพอร์ตโฟลิโอ")
    stamp_metadata(out, title, lang)
    print(out, out.stat().st_size // 1024, "KB")


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    build(ROOT / "docs" / "portfolio" / "BRIEF.md", OUT / "BRIEF-TH.pdf", "th")
    build(ROOT / "docs" / "portfolio" / "BRIEF.en.md", OUT / "BRIEF-EN.pdf", "en")


if __name__ == "__main__":
    main()
