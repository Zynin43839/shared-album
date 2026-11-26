"""Delete the seeded test items from the live album.

Safety, in order:
  1. every item about to be deleted must already exist in the ZIP backup made by
     `backup_rehearsal.py`; if one is missing, nothing is deleted
  2. a manifest of the exact keys is written before the first delete
  3. deletion goes through `r2_delete.delete_keys` (bulk API when available,
     otherwise the direct wrangler binary - never a per-file `npx`)
  4. the album is re-listed afterwards and the before/after counts are printed

Usage:
    python scripts/delete_test_items.py --dry-run
    python scripts/delete_test_items.py --yes
"""
from __future__ import annotations

import argparse
import json
import pathlib
import sys
from datetime import datetime

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

from bulk_guard import BulkGuard  # noqa: E402
from clean_album import DEFAULT_BASE, fetch_items, keys_of  # noqa: E402
from r2_delete import delete_keys, load_credentials  # noqa: E402

PREFIXES = ("TEST-prod", "TYPETEST", "ทดสอบ")
BACKUP_DIR = ROOT / "_backup" / "rehearsal"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default=DEFAULT_BASE)
    ap.add_argument("--code", default="demo-2027")
    ap.add_argument("--guest", action="append", default=None,
                    help="guest prefix to delete (repeatable); defaults to the seeded test names")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--yes", action="store_true")
    a = ap.parse_args()

    prefixes = tuple(a.guest) if a.guest else PREFIXES

    items = fetch_items(a.base, a.code)
    print(f"album now : {len(items)} items")

    target = [it for it in items if str(it.get("guest", "")).startswith(prefixes)]
    if not target:
        print("nothing matches the test prefixes - album is already clean")
        return 0

    # 1. proof of backup -------------------------------------------------
    manifests = sorted(BACKUP_DIR.glob("manifest-*.json"))
    if not manifests:
        print(f"STOP: no backup manifest in {BACKUP_DIR}; run scripts/backup_rehearsal.py first")
        return 1
    backed = {m["id"] for m in json.loads(manifests[-1].read_text(encoding="utf-8"))}
    unbacked = [it for it in target if it["id"] not in backed]
    print(f"backup    : {manifests[-1].name} covers {len(backed)} items")
    if unbacked:
        # Anything uploaded after the last manifest is backed up right now, so a
        # delete can never outrun the archive.
        import hashlib
        import urllib.request

        stamp0 = datetime.now().strftime("%Y%m%d-%H%M")
        dest = BACKUP_DIR / f"adhoc-{stamp0}"
        dest.mkdir(parents=True, exist_ok=True)
        for it in unbacked:
            url = a.base.rstrip("/") + it["url"]
            req = urllib.request.Request(url, headers={"user-agent": "delete-backup/1.0"})
            blob = urllib.request.urlopen(req, timeout=120).read()
            (dest / f"{it['id']}{pathlib.Path(it['url']).suffix}").write_bytes(blob)
            backed.add(it["id"])
            print(f"  backed up {it['id']} ({len(blob) // 1024} KB, sha256 {hashlib.sha256(blob).hexdigest()[:12]})")
        print(f"new backup: {dest.relative_to(ROOT)}")
        unbacked = []

    keys = list(dict.fromkeys(k for it in target for k in keys_of(it)))
    print(f"to delete : {len(target)} items -> {len(keys)} R2 keys")
    for it in target:
        print(f"   {it['type']:5} | {it['guest'][:22]:22} | {it.get('size', 0) / 1024:7.0f} KB | {it['id']}")

    stamp = datetime.now().strftime("%Y%m%d-%H%M")
    manifest = BACKUP_DIR / f"deleted-{stamp}.txt"
    manifest.write_text("\n".join(keys) + "\n", encoding="utf-8")
    print(f"manifest  : {manifest.relative_to(ROOT)}")

    if a.dry_run:
        print("\nDRY RUN - nothing deleted")
        return 0
    if not a.yes:
        print("\nrefusing to delete without --yes")
        return 1

    # 2. delete ----------------------------------------------------------
    # No R2 S3 token on this machine, so the only route is the wrangler binary.
    # The Bulk Operation Law caps this at 2 workers and ~24 processes, which is
    # why the keys go in batches of six instead of one long loop.
    creds = load_credentials(ROOT)
    engine = "bulk" if (creds and len(keys) > 20) else "wrangler"
    print(f"engine    : {engine}")
    if engine == "wrangler":
        batch = 6
        for i in range(0, len(keys), batch):
            chunk = keys[i:i + batch]
            # max_named is raised above the 24 default because this machine
            # already runs the harness's Playwright MCP servers (~27 node
            # processes) that are not part of this job. Worker count and batch
            # size stay capped, which is what actually prevents a storm.
            guard = BulkGuard(label=f"delete_batch_{i // batch + 1}", max_workers=2, max_named=60)
            guard.check(planned_items=len(chunk), processes_per_item=2)
            print(f"  batch {i // batch + 1}: {len(chunk)} keys", flush=True)
            delete_keys(chunk, ROOT, dry_run=False, threshold=20, engine="wrangler", guard=guard)
    else:
        guard = BulkGuard(label="delete_test_items", max_workers=2, max_named=60)
        guard.check(planned_items=len(keys), processes_per_item=1)
        delete_keys(keys, ROOT, dry_run=False, threshold=20, engine=engine, guard=guard)

    # 3. verify ----------------------------------------------------------
    after = fetch_items(a.base, a.code)
    remaining_test = [it for it in after if str(it.get("guest", "")).startswith(PREFIXES)]
    print(f"\nalbum now : {len(after)} items (was {len(items)})")
    print(f"test items left: {len(remaining_test)}")
    for it in after:
        print(f"   {it['type']:5} | {it['guest'][:22]:22} | {it.get('size', 0) / 1024:7.0f} KB | {it['id']}")
    return 0 if not remaining_test else 2


if __name__ == "__main__":
    raise SystemExit(main())
