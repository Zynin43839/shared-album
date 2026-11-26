#!/usr/bin/env python3
"""Prove the daily read ceiling exactly, on a server started with a known budget.

The API suite only proves "some reads are allowed, then 429". This one starts from
a fresh Durable Object (the runner wipes the persist directory) and asserts the
boundary to the request: read N is allowed, read N+1 is refused with a wait.

    python scripts/security_budget_test.py --base http://127.0.0.1:8795 --code demo-code --budget 5
"""
from __future__ import annotations

import argparse
import http.client
import json
import sys
from urllib.parse import urlparse

RESULTS = []


def check(cid, title, ok, detail=""):
    RESULTS.append(bool(ok))
    print(f"{'PASS' if ok else 'FAIL'}  {cid:<4} {title}" + (f"  [{detail}]" if detail else ""))


def call(url, headers=None):
    u = urlparse(url)
    conn = http.client.HTTPConnection(u.hostname, u.port or 80, timeout=20)
    path = u.path + (("?" + u.query) if u.query else "")
    hdrs = {"user-agent": "security-suite/1.0", "connection": "close"}
    hdrs.update(headers or {})
    try:
        conn.request("GET", path, headers=hdrs)
        r = conn.getresponse()
        return r.status, dict((k.lower(), v) for k, v in r.getheaders()), r.read()
    finally:
        conn.close()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="http://127.0.0.1:8795")
    ap.add_argument("--code", default="demo-code")
    ap.add_argument("--budget", type=int, required=True)
    args = ap.parse_args()
    base, code, n = args.base.rstrip("/"), args.code, args.budget

    codes = []
    retry = ""
    for i in range(n + 1):
        st, hdrs, _ = call(f"{base}/api/list?e={code}")
        codes.append(st)
        if st == 429 and not retry:
            retry = hdrs.get("retry-after", "")

    allowed = codes[:n]
    check("B01", f"the first {n} reads are allowed", all(c == 200 for c in allowed), ",".join(map(str, allowed)))
    check("B02", f"read {n + 1} is refused (429)", codes[n] == 429, str(codes[n]))
    check("B03", "the refusal carries a usable retry-after", retry.isdigit() and 1 <= int(retry) <= 90000, retry or "missing")

    st, _, _ = call(f"{base}/api/list?e={code}")
    check("B04", "the next read is still refused (the counter does not reset)", st == 429, str(st))

    # the ceiling covers the second metadata endpoint, not only the list
    st, _, _ = call(f"{base}/api/page?e={code}&k=m/none.jpg")
    check("B05", "/api/page shares the same budget", st == 429, str(st))

    # media bytes are outside the budget by design: the album must keep working
    st, _, _ = call(f"{base}/i/m/none.jpg")
    check("B06", "/i/ is not blocked when the read budget is spent", st == 404, str(st))

    ok = sum(1 for r in RESULTS if r)
    print("\n" + "-" * 68)
    print(f"RESULT: {'PASS' if ok == len(RESULTS) else 'FAIL'} ({ok}/{len(RESULTS)})")
    return 0 if ok == len(RESULTS) else 1


if __name__ == "__main__":
    sys.exit(main())
