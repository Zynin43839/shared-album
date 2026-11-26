# -*- coding: utf-8 -*-
"""Rebuild the deck's architecture diagram as a PNG (mermaid-cli + Chrome).

The deck's other two diagrams are drawn natively in PowerPoint, so this is the
only image asset. Source and output both live next to each other in
output/presentation/img/ so the asset can be rebuilt in one command.
"""
import json
import os
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
IMG = ROOT / "output" / "presentation" / "img"
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"

SOURCE = """flowchart LR
  G["แขก 650 คน<br/>(SH-02)"]
  H["เจ้าภาพและผู้ดูแล<br/>(SH-01, SH-03)"]
  SYS["shared-album<br/>Worker · R2 · Durable Objects"]
  DR["Google Drive<br/>(SH-06)"]
  CF["Cloudflare platform<br/>(SH-05)"]

  G -->|"เปิดลิงก์ ถ่าย อัปโหลด ดูภาพ"| SYS
  H -->|"ตั้งค่า ตรวจ archive ล้างข้อมูล"| SYS
  SYS -->|"สำเนาต้นฉบับด้วย drive.file"| DR
  H -->|"ถือโฟลเดอร์ปลายทาง"| DR
  CF -->|"runtime, R2, DO, cron"| SYS
"""

CONFIG = {
    "theme": "base",
    "themeVariables": {
        "fontFamily": "Leelawadee UI, Segoe UI, sans-serif",
        "fontSize": "16px",
        "primaryColor": "#ffffff",
        "primaryTextColor": "#1c2428",
        "primaryBorderColor": "#23474b",
        "secondaryColor": "#edf2f3",
        "tertiaryColor": "#faf7f4",
        "lineColor": "#2f5d62",
        "edgeLabelBackground": "#ffffff",
        "clusterBkg": "#faf7f4",
        "clusterBorder": "#d9e2e4",
    },
    "flowchart": {"curve": "basis", "nodeSpacing": 55, "rankSpacing": 70, "htmlLabels": True},
}


def find_mmdc():
    cache = Path(os.environ.get("LOCALAPPDATA", "")) / "npm-cache" / "_npx"
    for candidate in cache.glob("*/node_modules/.bin/mmdc.cmd"):
        return candidate
    raise SystemExit("mmdc not found; run npx @mermaid-js/mermaid-cli once")


def main():
    IMG.mkdir(parents=True, exist_ok=True)
    mmd = IMG / "c4-context.mmd"
    mmd.write_text(SOURCE, encoding="utf-8")
    cfg = IMG / "mermaid-deck.json"
    cfg.write_text(json.dumps(CONFIG, ensure_ascii=False, indent=2), encoding="utf-8")

    env = os.environ.copy()
    env["PUPPETEER_SKIP_DOWNLOAD"] = "1"
    env["PUPPETEER_EXECUTABLE_PATH"] = CHROME
    out = IMG / "c4-context.png"
    cmd = [str(find_mmdc()), "-i", str(mmd), "-o", str(out), "-c", str(cfg),
           "--size", "2000", "-b", "white", "-q"]
    res = subprocess.run(cmd, capture_output=True, text=True, env=env, shell=True)
    if res.returncode != 0 or not out.exists():
        raise SystemExit((res.stderr or res.stdout)[-400:])

    from PIL import Image
    print("saved", out, out.stat().st_size // 1024, "KB", Image.open(out).size)


if __name__ == "__main__":
    main()
