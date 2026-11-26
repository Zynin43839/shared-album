"""Does the archive survive Google throttling? Prove it against the mock Drive.

Flow (local dev on :8789, isolated R2 state, mock Drive on :8799):

  1. seed 3 photos
  2. mock refuses every PUT with 503 backendError  -> sync must push 0, fail 3,
     write NO synced/ marker, and record state/last-failed.json
  3. mock accepts                              -> the next run must push all 3 and
     write the markers
  4. a third run must find nothing pending (no duplicates)

Run: python scripts/sync_throttle_test.py
"""
from __future__ import annotations

import io
import json
import os
import random
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

sys.path.insert(0, "scripts")
import drive_mock  # noqa: E402

from PIL import Image  # noqa: E402

BASE = "http://127.0.0.1:8789"
CODE = "demo-code"
TOKEN = "test-sync-token"
UA = {"user-agent": "sync-throttle-test/1.0"}


def call(path: str, method: str = "GET", body: bytes | None = None, headers: dict | None = None):
    h = dict(UA)
    if headers:
        h.update(headers)
    req = urllib.request.Request(BASE + path, data=body, method=method, headers=h)
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            return r.status, r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode("utf-8", "replace")


def jpeg(kb: int = 80) -> bytes:
    buf = io.BytesIO()
    side = max(64, int((kb * 1024 * 1.6) ** 0.5))
    Image.effect_noise((side, side), 40).convert("RGB").save(buf, "JPEG", quality=80)
    return buf.getvalue()


def mock(path: str) -> dict:
    with urllib.request.urlopen(f"http://127.0.0.1:8799{path}", data=b"" if path.startswith("/control") else None,
                                timeout=10) as r:
        return json.loads(r.read() or b"{}")


def main() -> int:
    drive_mock.serve()
    time.sleep(0.5)

    # 1. seed
    ids = [f"thr{int(time.time() * 1000) - i}-{random.randrange(16 ** 6):06x}" for i in range(3)]
    for uid in ids:
        st, body = call(
            f"/api/upload?e={CODE}&id={uid}&kind=photo&ext=jpg&name={urllib.parse.quote('ทดสอบ ธรอทเทิล')}",
            "POST", jpeg(), {"content-type": "image/jpeg"},
        )
        assert st == 200, f"seed failed: {st} {body}"
    print(f"seeded {len(ids)} photos")

    # 2. every PUT fails
    mock("/control?fails=99")
    st, body = call("/api/sync?force=1&limit=10", headers={"x-sync-token": TOKEN})
    first = json.loads(body)
    print("blocked run:", json.dumps(first, ensure_ascii=False)[:220])

    st, body = call("/api/sync?failed=1", headers={"x-sync-token": TOKEN})
    ledger = json.loads(body)
    stat = mock("/stats")
    print("after block :", stat, "| ledger entries:", len(ledger.get("failed", [])))

    blocked_ok = (
        first.get("pushed") == 0
        and first.get("failed") == len(ids)
        and stat["ok"] == 0
        and len(ledger.get("failed", [])) >= len(ids)
    )

    # 3. Drive recovers
    mock("/control?fails=0")
    st, body = call("/api/sync?force=1&limit=10", headers={"x-sync-token": TOKEN})
    second = json.loads(body)
    stat2 = mock("/stats")
    print("recovered run:", json.dumps(second, ensure_ascii=False)[:220])
    print("after recover:", stat2)

    recovered_ok = second.get("pushed") == len(ids) and second.get("failed") == 0

    # 4. nothing left
    st, body = call("/api/sync?dry=1", headers={"x-sync-token": TOKEN})
    dry = json.loads(body)
    print("dry after  :", json.dumps(dry, ensure_ascii=False)[:200])
    clean_ok = dry.get("pending") == 0

    ok = blocked_ok and recovered_ok and clean_ok
    print("\nchecks: blocked", blocked_ok, "| recovered", recovered_ok, "| nothing pending", clean_ok)
    print("RESULT:", "PASS" if ok else "FAIL")
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
