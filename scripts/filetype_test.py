"""What actually happens with files the album cannot display (DNG, TIFF, HEIC)?

The UI claims a friendly "we can't open this kind of file" message, but nothing
rejects the upload — the browser simply fails to decode it later. This measures
the real behaviour so the copy can tell the truth.
"""
import json
import os
import pathlib
import struct
import time
import urllib.error
import urllib.parse
import urllib.request

BASE = "https://shared-album.shared-album.workers.dev"
CODE = os.environ.get("EVENT_CODE", "demo-code")
TOKEN = (pathlib.Path(os.environ["TEMP"]) / "opencode" / "purge_token.txt").read_text().strip()
UA = {"user-agent": "Mozilla/5.0"}


def call(path, body=None, headers=None, data=None, ctype=None):
    h = dict(UA); h.update(headers or {})
    payload = data
    if body is not None:
        payload = json.dumps(body).encode(); h["content-type"] = "application/json"
    if ctype:
        h["content-type"] = ctype
    req = urllib.request.Request(BASE + path, data=payload, headers=h, method="POST" if payload is not None else "GET")
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            return r.status, json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read() or b"{}")
        except Exception:
            return e.code, {}


def tiff_bytes() -> bytes:
    """A minimal little-endian TIFF header with no pages: valid container, no image."""
    return b"II*\x00" + struct.pack("<I", 8) + struct.pack("<H", 0)


stamp = str(int(time.time()))
cases = [
    ("DNG (RAW)", f"raw{stamp}", "dng", "image/x-adobe-dng", os.urandom(300 * 1024)),
    ("TIFF", f"tif{stamp}", "tiff", "image/tiff", tiff_bytes() + os.urandom(200 * 1024)),
    ("HEIC", f"heic{stamp}", "heic", "image/heic", os.urandom(250 * 1024)),
]

print(f"{'case':12} {'upload':>7} {'in album':>9}")
print("-" * 32)
created = []
for label, ident, ext, ctype, payload in cases:
    q = urllib.parse.urlencode({"e": CODE, "kind": "photo", "id": ident, "name": "TYPETEST", "ext": ext})
    st, _ = call(f"/api/upload?{q}", data=payload, ctype=ctype)
    created.append(ident)
    print(f"{label:12} {st:7}")

st, d = call(f"/api/list?e={CODE}")
ids = {i["id"] for i in d.get("items", [])}
for label, ident, *_ in cases:
    print(f"{label:12} {'yes' if ident in ids else 'no':>9}")

# can the browser actually decode them?
from playwright.sync_api import sync_playwright  # noqa: E402

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=str(pathlib.Path(os.environ["LOCALAPPDATA"]) / "ms-playwright" / "chromium-1217" / "chrome-win64" / "chrome.exe"))
    page = b.new_page()
    page.goto(f"{BASE}/?e={CODE}", wait_until="domcontentloaded")
    for label, ident, ext, *_ in cases:
        url = f"{BASE}/i/m/{ident}.{ext}"
        w = page.evaluate(
            """(u) => new Promise((res) => {
                const img = new Image();
                img.onload = () => res(img.naturalWidth);
                img.onerror = () => res(0);
                img.src = u;
            })""",
            url,
        )
        print(f"{label:12} decode width={w}  {'เล่นได้' if w else 'เล่นไม่ได้ (จะเห็นไทล์ว่าง)'}")
    b.close()

# ── UI level: does the phone refuse it before uploading? ──
raw_path = pathlib.Path(os.environ["TEMP"]) / "opencode" / "type-test"
raw_path.mkdir(parents=True, exist_ok=True)
raw_file = raw_path / "sample.dng"
raw_file.write_bytes(os.urandom(300 * 1024))

with sync_playwright() as p:
    b = p.chromium.launch(
        executable_path=str(
            pathlib.Path(os.environ["LOCALAPPDATA"]) / "ms-playwright" / "chromium-1217" / "chrome-win64" / "chrome.exe"
        )
    )
    page = b.new_page(viewport={"width": 390, "height": 844})
    page.goto(f"{BASE}/?e={CODE}", wait_until="domcontentloaded")
    page.wait_for_timeout(1200)
    page.fill("#guestName", "TYPETEST")
    page.locator("#guestName").blur()
    before = len(call(f"/api/list?e={CODE}")[1].get("items", []))
    page.set_input_files("#pickPhoto", str(raw_file))
    page.wait_for_timeout(900)
    page.click("#reviewSend")          # prep + upload start here
    page.wait_for_timeout(2500)
    body = page.inner_text("body")
    after = len(call(f"/api/list?e={CODE}")[1].get("items", []))
    print(f"UI .dng: message shown={'อัลบั้มยังเปิดไฟล์แบบนี้ไม่ได้' in body}  album {before}->{after}")
    page.screenshot(path=str(pathlib.Path("docs") / "screenshots" / "errors" / "07-raw-refused.png"))
    b.close()

# cleanup
keys = []
for ident in created:
    for ext in ("dng", "tiff", "heic", "jpg"):
        k = f"m/{ident}.{ext}"
        keys += [k, "synced/" + k]
st, d = call("/api/purge", {"keys": keys}, {"x-purge-token": TOKEN})
print("cleanup:", d.get("deleted", d))
