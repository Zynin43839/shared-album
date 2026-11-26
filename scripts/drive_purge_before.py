"""Delete archive files created before 14 February 2027 (Thailand time).

Lists first, prints what will go, deletes in batches, then lists again to prove the
folder only holds files from the 22nd onward.

    python scripts/drive_purge_before.py            # dry: list and classify
    python scripts/drive_purge_before.py --go       # delete
"""
import json
import pathlib
import sys
import urllib.error
import urllib.parse
import urllib.request

BASE = "https://shared-album.shared-album.workers.dev"
TOKEN = pathlib.Path(
    pathlib.Path.home(), "AppData/Local/Temp/opencode/purge_token.txt"
).read_text(encoding="utf-8").strip()
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130 Safari/537.36"
CUTOFF = "2027-02-14T00:00:00+07:00"
GO = "--go" in sys.argv


def get(path):
    req = urllib.request.Request(f"{BASE}{path}", headers={"user-agent": UA, "x-sync-token": TOKEN})
    return json.load(urllib.request.urlopen(req, timeout=120))


def delete(ids):
    q = urllib.parse.urlencode({"deleteIds": ",".join(ids), "confirm": "yes"})
    req = urllib.request.Request(
        f"{BASE}/api/sync?{q}", headers={"user-agent": UA, "x-sync-token": TOKEN}, method="GET"
    )
    return json.load(urllib.request.urlopen(req, timeout=180))


listing = get("/api/sync?list=1")
files = listing.get("files", [])
print("files in the archive:", len(files))

old = [f for f in files if (f.get("createdTime") or "") < CUTOFF]
keep = [f for f in files if (f.get("createdTime") or "") >= CUTOFF]
print(f"before {CUTOFF}: {len(old)}   on/after: {len(keep)}")

for f in sorted(old, key=lambda x: x.get("createdTime") or "")[:40]:
    print(f"  del  {f.get('createdTime')}  {f.get('name')}")
if len(old) > 40:
    print(f"  ... and {len(old) - 40} more")

print("\nkept, newest first:")
for f in sorted(keep, key=lambda x: x.get("createdTime") or "", reverse=True)[:10]:
    print(f"  keep {f.get('createdTime')}  {f.get('name')}")

if not GO:
    print("\ndry run: nothing deleted. re-run with --go")
    raise SystemExit(0)

ids = [f["id"] for f in old if f.get("id")]
deleted = 0
for i in range(0, len(ids), 20):
    batch = ids[i : i + 20]
    out = delete(batch)
    deleted += out.get("deleted", 0)
    print(f"batch {i // 20 + 1}: deleted {out.get('deleted')} errors {out.get('errors')}")
print("total deleted:", deleted)

after = get("/api/sync?list=1")
left = after.get("files", [])
old_left = [f for f in left if (f.get("createdTime") or "") < CUTOFF]
print("files now:", len(left), "| still before the cutoff:", len(old_left))
for f in old_left[:10]:
    print("  still:", f.get("createdTime"), f.get("name"))
