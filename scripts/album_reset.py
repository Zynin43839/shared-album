"""Back up the live album to loose files, then empty it.

1. read /api/list and download every main file and thumbnail (no zip)
2. verify each file landed and is non-zero before anything is deleted
3. write a manifest, then POST /api/purge with the token
4. re-list and prove the album is empty
5. remove the same items from the couple's Drive folder, one id prefix each

    python scripts/album_reset.py            # dry: back up + show what would delete
    python scripts/album_reset.py --go       # actually delete R2 + Drive
"""
import json
import pathlib
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

BASE = "https://shared-album.shared-album.workers.dev"
CODE = "demo-2027"
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130 Safari/537.36"
TOKEN = pathlib.Path(pathlib.Path.home(), "AppData/Local/Temp/opencode/purge_token.txt").read_text(encoding="utf-8").strip()
GO = "--go" in sys.argv

STAMP = time.strftime("%Y%m%d-%H%M")
DEST = pathlib.Path("_backup") / f"album_before_purge_{STAMP}"
DEST.mkdir(parents=True, exist_ok=True)


def get(url, extra=None):
    headers = {"user-agent": UA}
    if extra:
        headers.update(extra)
    req = urllib.request.Request(url, headers=headers)
    return urllib.request.urlopen(req, timeout=60)


def download(url, name):
    """Save one media object; return its byte count."""
    with get(BASE + url) as r:
        data = r.read()
    out = DEST / name
    out.write_bytes(data)
    return out.stat().st_size


# ── 1. inventory ─────────────────────────────────────────────────────────
with get(f"{BASE}/api/list?e={CODE}") as r:
    listing = json.load(r)
items = listing["items"]
print(f"items in album: {len(items)}")
if not items:
    print("nothing to do")
    raise SystemExit(0)

# ── 2. back up every object the list knows about ─────────────────────────
manifest = []
saved = 0
for it in items:
    urls = [("main", it.get("url")), ("thumb", it.get("thumb"))]
    entry = {"id": it["id"], "guest": it.get("guest"), "type": it["type"], "size": it.get("size"), "files": {}}
    for kind, url in urls:
        if not url:
            continue
        key = url.split("/i/", 1)[-1]
        if not key.startswith("m/"):
            continue
        # m/<id>.jpg -> <id>.jpg ; m/<id>-t.jpg -> <id>-t.jpg
        name = key[2:]
        n = download(url, name)
        entry["files"][name] = n
        saved += n
    manifest.append(entry)

missing = [m["id"] for m in manifest if not m["files"] or any(v <= 0 for v in m["files"].values())]
print(f"backed up {saved / 1048576:.2f} MB into {DEST}")
print("entries with a problem:", missing or "none")
if missing:
    print("STOP: a file did not download completely")
    raise SystemExit(1)

(DEST / "manifest.json").write_text(
    json.dumps({"takenAt": STAMP, "items": manifest}, ensure_ascii=False, indent=2), encoding="utf-8"
)
print("manifest written")

if not GO:
    print("\ndry run: nothing deleted. re-run with --go to purge R2 and Drive.")
    raise SystemExit(0)

# ── 3. purge R2 ──────────────────────────────────────────────────────────
def purge(payload):
    req = urllib.request.Request(
        f"{BASE}/api/purge",
        data=json.dumps(payload).encode(),
        headers={"user-agent": UA, "x-purge-token": TOKEN, "content-type": "application/json"},
        method="POST",
    )
    return json.load(urllib.request.urlopen(req, timeout=120))


dry = purge({"prefix": "m/", "limit": 900, "dryRun": True})
print("would delete objects:", dry.get("wouldDelete"))
res = purge({"prefix": "m/", "limit": 900})
print("deleted:", res.get("deleted"), "requested:", res.get("keys"))

# ── 4. prove the album is empty ──────────────────────────────────────────
time.sleep(2)
with get(f"{BASE}/api/list?e={CODE}") as r:
    after = json.load(r)
print("items now:", len(after.get("items", [])), "| cursor:", after.get("cursor"))

# ── 5. Drive copies of the same uploads (file name = key without m/) ─────
print("\nDrive cleanup:")
for it in items:
    q = urllib.parse.urlencode({"cleanup": "1", "prefix": it["id"], "confirm": "yes", "limit": 25})
    req = urllib.request.Request(
        f"{BASE}/api/sync?{q}",
        headers={"user-agent": UA, "x-sync-token": TOKEN},
    )
    try:
        out = json.load(urllib.request.urlopen(req, timeout=120))
        print(f"  {it['id'][:22]:24} deleted={out.get('deleted')} found={out.get('found')}")
    except urllib.error.HTTPError as e:
        print(f"  {it['id'][:22]:24} HTTP {e.code} {e.read()[:120]!r}")
