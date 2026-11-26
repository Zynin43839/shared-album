#!/usr/bin/env python3
"""Application-level abuse behaviour: the upload limiter, and bursts that must not 5xx.

Network-level DoS and Cloudflare WAF rules are outside the code and outside what a
safe local run can prove. What IS in the code, and therefore testable, is the
limiter that exists to stop a runaway client and the promise that a burst answers
with 200/429 rather than an error. This starts from a fresh server with a small
UPLOAD_MAX so the boundary is reachable in seconds instead of 2 000 uploads.

    python scripts/security_guard_test.py --base http://127.0.0.1:8795 --code demo-code \
        --max 5 --token test-sync-token
"""
from __future__ import annotations

import argparse
import http.client
import json
import sys
import threading
from urllib.parse import urlparse

RESULTS = []


def check(cid, title, ok, detail=""):
    RESULTS.append((cid, bool(ok), title, detail))
    print(f"{'PASS' if ok else 'FAIL'}  {cid:<4} {title}" + (f"  [{detail}]" if detail else ""))


def call(method, url, headers=None, body=None):
    u = urlparse(url)
    conn = http.client.HTTPConnection(u.hostname, u.port or 80, timeout=30)
    path = u.path + (("?" + u.query) if u.query else "")
    hdrs = {"user-agent": "security-suite/1.0", "connection": "close"}
    hdrs.update(headers or {})
    try:
        conn.request(method, path, body=body, headers=hdrs)
        r = conn.getresponse()
        return r.status, dict((k.lower(), v) for k, v in r.getheaders()), r.read()
    finally:
        conn.close()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="http://127.0.0.1:8795")
    ap.add_argument("--code", default="demo-code")
    ap.add_argument("--max", type=int, required=True)
    ap.add_argument("--token", default="test-sync-token")
    ap.add_argument("--jpeg", default="docs/screenshots/cards/couple.jpg")
    args = ap.parse_args()

    base, code, limit = args.base.rstrip("/"), args.code, args.max
    with open(args.jpeg, "rb") as fh:
        jpeg = fh.read()

    # ── G01 the upload limiter fires where the ceiling says it should ─────
    statuses = []
    for i in range(limit + 3):
        st, _, _ = call(
            "POST",
            f"{base}/api/upload?e={code}&kind=photo&id=guard-{i:04d}&ext=jpg&name=Guard",
            {"content-type": "image/jpeg", "content-length": str(len(jpeg))},
            jpeg,
        )
        statuses.append(st)

    check("G01", f"the first {limit} uploads are accepted", all(s == 200 for s in statuses[:limit]), ",".join(map(str, statuses[:limit])))
    check("G02", f"the next uploads are refused (429)", statuses[limit] == 429, ",".join(map(str, statuses[limit:])))

    st, hdrs, body = call(
        "POST",
        f"{base}/api/upload?e={code}&kind=photo&id=guard-extra&ext=jpg&name=Guard",
        {"content-type": "image/jpeg", "content-length": str(len(jpeg))},
        jpeg,
    )
    err = json.loads(body or b"{}").get("error", "")
    check("G03", "the refusal says too_fast and carries retry-after",
          st == 429 and err == "too_fast" and hdrs.get("retry-after", "").isdigit(),
          f"{st} {err} retry={hdrs.get('retry-after','')}")

    # ── G04 a burst must answer, not crash ────────────────────────────────
    results = []

    def hit(i):
        try:
            st, _, _ = call("GET", f"{base}/api/list?e={code}")
            results.append(st)
        except Exception as e:  # noqa: BLE001
            results.append(f"ERR:{type(e).__name__}")

    threads = [threading.Thread(target=hit, args=(i,)) for i in range(20)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()

    bad = [r for r in results if isinstance(r, int) and r >= 500]
    weird = [r for r in results if isinstance(r, str)]
    check("G04", "20 concurrent reads answer 200 or 429, never 5xx",
          not bad and not weird and len(results) == 20,
          f"{len(results)} answered, 5xx {len(bad)}, errors {len(weird)}")

    # ── G05 the limiter must not swallow a different guest's IP ───────────
    st, _, _ = call(
        "POST",
        f"{base}/api/upload?e={code}&kind=photo&id=guard-after&ext=jpg&name=Guard",
        {"content-type": "image/jpeg", "content-length": str(len(jpeg)), "cf-connecting-ip": "203.0.113.9"},
        jpeg,
    )
    check("G05", "a different client address gets its own allowance", st == 200, str(st))

    # ── clean up the objects this suite created ──────────────────────────
    try:
        call("POST", f"{base}/api/purge",
             {"x-purge-token": args.token, "content-type": "application/json"},
             json.dumps({"prefix": "m/", "limit": 900}).encode())
    except Exception:  # noqa: BLE001
        pass

    ok = sum(1 for r in RESULTS if r[1])
    print("\n" + "-" * 68)
    print(f"RESULT: {'PASS' if ok == len(RESULTS) else 'FAIL'} ({ok}/{len(RESULTS)})")
    return 0 if ok == len(RESULTS) else 1


if __name__ == "__main__":
    sys.exit(main())
