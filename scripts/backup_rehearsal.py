"""Backup + restore rehearsal against the live album.

Nothing is uploaded and nothing is deleted. The script:

  1. lists the album
  2. downloads every original through /i/
  3. writes a real ZIP (with a manifest inside)
  4. reopens it, checks every CRC, compares size + sha256 with the manifest
  5. extracts it to a scratch folder and confirms every photo decodes and every
     video keeps its container header

A restore is only proven if step 5 passes: the bytes that come back out are the
bytes the album serves.

Usage:
    python scripts/backup_rehearsal.py [--base URL] [--code CODE] [--out DIR]
"""
from __future__ import annotations

import argparse
import hashlib
import json
import pathlib
import shutil
import tempfile
import urllib.request
import zipfile
from datetime import datetime

UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/130 Safari/537.36")
ROOT = pathlib.Path(__file__).resolve().parents[1]


def get(url: str) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Referer": url})
    return urllib.request.urlopen(req, timeout=120).read()


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="https://shared-album.shared-album.workers.dev")
    ap.add_argument("--code", default="demo-2027")
    ap.add_argument("--out", default=str(ROOT / "_backup" / "rehearsal"))
    a = ap.parse_args()

    base = a.base.rstrip("/")
    outdir = pathlib.Path(a.out)
    outdir.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now().strftime("%Y%m%d-%H%M")
    archive = outdir / f"album-{stamp}.zip"
    scratch = pathlib.Path(tempfile.gettempdir()) / "opencode" / "restore-rehearsal"
    if scratch.exists():
        shutil.rmtree(scratch)
    scratch.mkdir(parents=True)

    data = json.loads(get(f"{base}/api/list?e={a.code}"))
    items = data.get("items") or []
    print(f"album items : {len(items)}")

    manifest = []
    failures = []
    for i, it in enumerate(items, 1):
        url = base + it["url"]
        try:
            blob = get(url)
        except Exception as exc:  # noqa: BLE001
            failures.append(f"{it['id']}: download failed ({exc})")
            continue
        ext = pathlib.Path(it["url"]).suffix or ".bin"
        name = f"{i:03d}-{it.get('guest', 'guest').strip().replace(' ', '_')}-{it['id']}{ext}"
        manifest.append({
            "entry": name,
            "id": it["id"],
            "guest": it.get("guest", ""),
            "url": it["url"],
            "size": len(blob),
            "sha256": hashlib.sha256(blob).hexdigest(),
            "bytes": blob,
        })
        print(f"  [{i}/{len(items)}] {name}  {len(blob) // 1024} KB")

    with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED) as zf:
        for m in manifest:
            zf.writestr(m["entry"], m["bytes"])
        zf.writestr(
            "manifest.json",
            json.dumps(
                [{k: v for k, v in m.items() if k != "bytes"} for m in manifest],
                ensure_ascii=False, indent=2),
        )

    print(f"\narchive     : {archive.name}  {archive.stat().st_size / 1024 / 1024:.2f} MB")

    with zipfile.ZipFile(archive) as zf:
        bad = zf.testzip()
        names = [n for n in zf.namelist() if n != "manifest.json"]
        print(f"entries     : {len(names)} (+ manifest)")
        if bad:
            failures.append(f"CRC failed on {bad}")
        if len(names) != len(manifest):
            failures.append(f"entry count {len(names)} != items {len(manifest)}")

        for m in manifest:
            if m["entry"] not in names:
                failures.append(f"missing entry {m['entry']}")
                continue
            info = zf.getinfo(m["entry"])
            if info.file_size != m["size"]:
                failures.append(f"{m['entry']}: size {info.file_size} != {m['size']}")
            out = scratch / m["entry"]
            out.parent.mkdir(parents=True, exist_ok=True)
            out.write_bytes(zf.read(m["entry"]))
            digest = hashlib.sha256(out.read_bytes()).hexdigest()
            if digest != m["sha256"]:
                failures.append(f"{m['entry']}: sha256 changed on restore")
            # decoded sanity: a restored photo must still open
            if out.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"}:
                try:
                    from PIL import Image
                    with Image.open(out) as im:
                        im.verify()
                except Exception as exc:  # noqa: BLE001
                    failures.append(f"{m['entry']}: image does not decode ({exc})")
            elif out.suffix.lower() in {".mp4", ".mov"}:
                head = out.read_bytes()[:12]
                if b"ftyp" not in head:
                    failures.append(f"{m['entry']}: no ftyp box")

    (outdir / f"manifest-{stamp}.json").write_text(
        json.dumps([{k: v for k, v in m.items() if k != "bytes"} for m in manifest],
                   ensure_ascii=False, indent=2),
        encoding="utf-8")

    total = sum(m["size"] for m in manifest)
    print(f"data        : {total / 1024 / 1024:.2f} MB across {len(manifest)} files")
    print(f"restored to : {scratch}")
    if failures:
        print("\nFAIL")
        for f in failures:
            print("  -", f)
        return 1
    print("\nRESULT: PASS — every file round-trips byte for byte and still decodes")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
