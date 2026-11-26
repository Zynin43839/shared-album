#!/usr/bin/env python3
"""After UPLOAD_UNTIL the album still reads, but nothing can be sent.

Started against a dev server with a past UPLOAD_UNTIL:

    python scripts/upload_closed_test.py --base http://127.0.0.1:8801 --code demo-code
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


def call(method, url, headers=None, body=None):
    u = urlparse(url)
    conn = http.client.HTTPConnection(u.hostname, u.port or 80, timeout=30)
    path = u.path + (("?" + u.query) if u.query else "")
    hdrs = {"user-agent": "upload-closed-suite/1.0", "connection": "close"}
    hdrs.update(headers or {})
    try:
        conn.request(method, path, body=body, headers=hdrs)
        r = conn.getresponse()
        data = r.read()
        return r.status, dict((k.lower(), v) for k, v in r.getheaders()), data
    finally:
        conn.close()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="http://127.0.0.1:8801")
    ap.add_argument("--code", default="demo-code")
    ap.add_argument("--jpeg", default="docs/screenshots/cards/couple.jpg")
    args = ap.parse_args()
    base, code = args.base.rstrip("/"), args.code
    with open(args.jpeg, "rb") as fh:
        jpeg = fh.read()

    st, _, body = call("GET", f"{base}/api/config?e={code}")
    cfg = json.loads(body or b"{}")
    check("U01", "config reports the upload window is closed", st == 200 and cfg.get("canUpload") is False, f"{st} canUpload={cfg.get('canUpload')}")
    check("U02", "config still exposes both dates", bool(cfg.get("uploadUntil")) and bool(cfg.get("expiresAt")), f"{cfg.get('uploadUntil')} / {cfg.get('expiresAt')}")

    st, _, body = call(
        "POST",
        f"{base}/api/upload?e={code}&kind=photo&id=closed-0001&ext=jpg&name=Late",
        {"content-type": "image/jpeg", "content-length": str(len(jpeg))},
        jpeg,
    )
    err = json.loads(body or b"{}").get("error", "")
    check("U03", "an upload after the cutoff is refused (410 upload_closed)", st == 410 and err == "upload_closed", f"{st} {err}")

    st, _, _ = call("GET", f"{base}/api/list?e={code}")
    check("U04", "reading the album still works after the cutoff", st == 200, str(st))

    st, _, _ = call("GET", f"{base}/?e={code}")
    check("U05", "the page itself still opens", st == 200, str(st))

    ok = sum(1 for r in RESULTS if r)
    print("\n" + "-" * 60)
    print(f"RESULT: {'PASS' if ok == len(RESULTS) else 'FAIL'} ({ok}/{len(RESULTS)})")
    return 0 if ok == len(RESULTS) else 1


if __name__ == "__main__":
    sys.exit(main())
