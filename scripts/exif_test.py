"""EXIF leak test: upload a JPEG carrying a GPS block, then read back what was stored.

Builds a small valid JPEG with a fake APP1 segment that contains the ASCII marker
"GPSLatitude" and an orientation of 1, uploads it through the real page, and
checks that the bytes the album serves no longer contain the marker.
"""
import io
import json
import pathlib
import random
import time
import urllib.request

from PIL import Image

BASE = "http://127.0.0.1:8787"
CODE = "demo-code"

# 1. a real, tiny JPEG
buf = io.BytesIO()
Image.new("RGB", (640, 480), (180, 150, 170)).save(buf, "JPEG", quality=90)
jpeg = buf.getvalue()

# 2. an APP1 block that looks like EXIF and carries a GPS marker, orientation 1
tiff = (
    b"II*\x00" + (8).to_bytes(4, "little")          # TIFF header, IFD at 8
    + (1).to_bytes(2, "little")                      # one entry
    + (0x0112).to_bytes(2, "little") + (3).to_bytes(2, "little")  # orientation, SHORT
    + (1).to_bytes(4, "little") + (1).to_bytes(2, "little") + b"\x00\x00"
    + (0).to_bytes(4, "little")                      # next IFD
)
payload = b"Exif\x00\x00" + tiff + b"GPSLatitude=13.7563N GPSLongitude=100.5018E\x00"
app1 = b"\xff\xe1" + (len(payload) + 2).to_bytes(2, "big") + payload
with_exif = jpeg[:2] + app1 + jpeg[2:]

tmp = pathlib.Path("_backup") / "exif-test.jpg"
tmp.parent.mkdir(parents=True, exist_ok=True)
tmp.write_bytes(with_exif)
print(f"source file: {len(with_exif)} bytes, contains GPS marker: {b'GPSLatitude' in with_exif}")

# 3. upload it the way a guest does: through the page
import asyncio  # noqa: E402
from playwright.async_api import async_playwright  # noqa: E402

NAME = f"ทดสอบ จีพีเอส {random.randint(1000, 9999)}"


async def run():
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(
            executable_path=str(pathlib.Path(pathlib.Path.home(), "AppData/Local/ms-playwright/chromium-1217/chrome-win64/chrome.exe"))
        )
        ctx = await browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
        page = await ctx.new_page()
        await page.goto(f"{BASE}/?e={CODE}", wait_until="domcontentloaded")
        await page.wait_for_timeout(1200)
        await page.fill("#guestName", NAME)
        await page.set_input_files("#capturePhoto", str(tmp))
        await page.wait_for_selector("#reviewWrap:not([hidden])", timeout=20000)
        await page.wait_for_timeout(900)
        await page.click("#reviewSend")
        await page.wait_for_timeout(6000)
        await browser.close()


asyncio.run(run())

# 4. find the stored item and read its bytes
def list_all():
    out, cursor = [], None
    while True:
        url = f"{BASE}/api/list?e={CODE}" + (f"&cursor={cursor}" if cursor else "")
        d = json.loads(urllib.request.urlopen(urllib.request.Request(url, headers={"user-agent": "exif-test/1"})).read())
        out += d.get("items", [])
        cursor = d.get("cursor")
        if not cursor:
            return out


items = [it for it in list_all() if it.get("guest") == NAME]
if not items:
    print("FAIL: the upload never reached the album")
    raise SystemExit(1)

it = items[0]
stored = urllib.request.urlopen(urllib.request.Request(BASE + it["url"], headers={"user-agent": "exif-test/1"})).read()
print(f"stored     : {len(stored)} bytes at {it['url']}")
exif_head = stored[2:4] == b"\xff\xe1" or b"Exif" in stored[:64]
print(f"GPS marker in stored file: {b'GPSLatitude' in stored}")
print(f"EXIF header in stored file: {exif_head}")

ok = b"GPSLatitude" not in stored and b"Exif" not in stored[:64] and stored[:2] == b"\xff\xd8"
print("\nRESULT:", "PASS — the stored photo carries no EXIF" if ok else "FAIL")
raise SystemExit(0 if ok else 1)
