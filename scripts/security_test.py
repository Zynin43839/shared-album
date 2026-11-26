#!/usr/bin/env python3
"""Security regression suite, built from the Cloudflare security-audit-skill.

Two modes:

  local  (default)  writes a few objects and is meant for a throwaway dev server
  --prod            read-only: no upload that can store, no budget exhaustion

Every case names the trust boundary it crosses and the result it must produce.

    python scripts/security_test.py --base http://127.0.0.1:8795 --code demo-code
    python scripts/security_test.py --prod --base https://album.example --code demo-2027
"""
from __future__ import annotations

import argparse
import hashlib
import http.client
import json
import os
import sys
from urllib.parse import urlparse

RESULTS = []
TIMEOUT = 30


def check(cid, title, ok, detail=""):
    RESULTS.append((cid, bool(ok), title, detail))
    print(f"{'PASS' if ok else 'FAIL'}  {cid:<4} {title}" + (f"  [{detail}]" if detail else ""))


def call(method, url, headers=None, body=None, chunked=False):
    u = urlparse(url)
    conn = http.client.HTTPConnection(u.hostname, u.port or 80, timeout=TIMEOUT)
    path = u.path + (("?" + u.query) if u.query else "")
    hdrs = {"user-agent": "security-suite/1.0", "connection": "close"}
    hdrs.update(headers or {})
    try:
        if chunked:
            conn.request(method, path, body=iter([body or b""]), headers=hdrs, encode_chunked=True)
        else:
            conn.request(method, path, body=body, headers=hdrs)
        r = conn.getresponse()
        data = r.read()
        return r.status, dict((k.lower(), v) for k, v in r.getheaders()), data
    finally:
        conn.close()


def jbody(data):
    try:
        return json.loads(data.decode("utf-8", "replace"))
    except Exception:  # noqa: BLE001
        return {}


def upload(url, ctype, blob, chunked=False):
    # a chunked request must NOT carry content-length, or the server sees a length
    # and the case proves nothing
    headers = {"content-type": ctype}
    if not chunked:
        headers["content-length"] = str(len(blob))
    return call("POST", url, headers, blob, chunked)


# ── local: the write-capable suite ───────────────────────────────────────
def local_cases(base, code, jpeg):
    png = bytes.fromhex("89504e470d0a1a0a") + b"\x00" * 64
    html = b"<html><body><script>alert(1)</script></body></html>"
    svg = b'<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"></svg>'
    q = f"?e={code}"

    st, _, _ = call("GET", f"{base}/api/list")
    check("S01", "no code on /api/list is refused (403)", st == 403, str(st))
    st, _, _ = call("GET", f"{base}/api/list?e=not-the-code")
    check("S02", "wrong code on /api/list is refused (403)", st == 403, str(st))
    st, _, _ = upload(f"{base}/api/upload?kind=photo&id=noauth-0001&ext=jpg", "image/jpeg", jpeg)
    check("S03", "upload without the code is refused (403)", st == 403, str(st))

    up = f"{base}/api/upload{q}&kind=photo&id=audit-sec-0001&ext=jpg&name=Audit"
    st, _, body = upload(up, "image/jpeg", jpeg)
    key1 = jbody(body).get("key", "")
    check("S04", "a fresh upload is stored (200 + key)", st == 200 and bool(key1), f"{st} {key1[:22]}")

    st2, _, body2 = upload(up, "image/jpeg", jpeg)
    check("S05", "the same id again is refused (412 precondition_failed)", st2 == 412, f"{st2} {jbody(body2).get('error','')}")

    st, _, first = call("GET", f"{base}/i/{key1}")
    same = hashlib.sha256(first).hexdigest() == hashlib.sha256(jpeg).hexdigest()
    check("S06", "the stored bytes survived the second attempt", st == 200 and same, f"{st} {len(first)} bytes")

    for cid, ctype, blob, kind, label in (
        ("S07", "image/png", html, "photo", "HTML renamed to PNG"),
        ("S08", "image/png", svg, "photo", "SVG with script renamed to PNG"),
        ("S09", "video/mp4", html, "video", "HTML declared as MP4"),
    ):
        st, _, body = upload(f"{base}/api/upload{q}&kind={kind}&id=audit-bad-{cid.lower()}&ext=jpg", ctype, blob)
        check(cid, f"{label} is refused (415)", st == 415, f"{st} {jbody(body).get('sniffed','')}")

    st, _, _ = upload(f"{base}/api/upload{q}&kind=photo&id=../../escape&ext=jpg", "image/jpeg", jpeg)
    check("S10", "an id with a path separator is refused (400)", st == 400, str(st))

    st, _, _ = upload(f"{base}/api/upload{q}&kind=photo&id=audit-ext-0001&ext=" + "j" * 8, "image/jpeg", jpeg)
    check("S11", "an over-long extension is refused (400)", st == 400, str(st))

    st, _, _ = upload(f"{base}/api/upload{q}&kind=nowhere&id=audit-kind-0001&ext=jpg", "image/jpeg", jpeg)
    check("S12", "an unknown kind is refused (400)", st == 400, str(st))

    st, hdrs, _ = call("POST", f"{base}/i/{key1}")
    check("S13", "POST /i/ is refused (405, Allow: GET, HEAD)", st == 405 and "get" in hdrs.get("allow", "").lower(), str(st))

    traversals = ["/i/m/../secret", "/i/m/..%2f..%2fsecret", "/i/%2e%2e/%2e%2e/etc/passwd", "/i/m/....//secret"]
    leaked = [p for p in traversals if call("GET", base + p)[0] == 200]
    check("S14", "four traversal shapes never return 200", not leaked, ",".join(leaked) or "all refused")

    st, _, _ = call("GET", f"{base}/i/m/does-not-exist.jpg")
    check("S15", "an unknown media key is 404", st == 404, str(st))

    big = jpeg + b"\x00" * (13 * 1024 * 1024 - len(jpeg))
    st, _, body = upload(f"{base}/api/upload{q}&kind=photo&id=audit-big-0001&ext=jpg", "image/jpeg", big)
    check("S16", "a real 13 MB photo is refused (413 too_large)", st == 413 and jbody(body).get("error") == "too_large", str(st))

    st, _, body = upload(f"{base}/api/upload{q}&kind=photo&id=audit-nolen-01&ext=jpg", "image/jpeg", jpeg, chunked=True)
    check("S17", "a chunked upload without Content-Length is refused (411)", st == 411, f"{st} {jbody(body).get('error','')}")

    st, _, _ = call("GET", f"{base}/api/sync?token=test-sync-token&dry=1")
    check("S18", "the sync token in the query string is refused (403)", st == 403, str(st))

    st, _, body = call("GET", f"{base}/api/sync?dry=1", {"x-sync-token": "test-sync-token"})
    check("S19", "the same token in the header works", st in (200, 503), f"{st} {jbody(body).get('dry','')}")

    st, _, body = call("GET", f"{base}/api/limits?mode=fetch&n=1&url=http://example.com/", {"x-sync-token": "test-sync-token"})
    target = jbody(body).get("target", "")
    check("S20", "a foreign fetch target falls back to the allowlisted host",
          st == 200 and "cloudflare.com" in target and "example.com" not in target, f"{st} {target[:48]}")

    need = ["content-security-policy", "x-content-type-options", "referrer-policy",
            "x-frame-options", "permissions-policy", "strict-transport-security"]
    missing = []
    for url in (f"{base}/?e={code}", f"{base}/api/config{q}"):
        _, hdrs, _ = call("GET", url)
        missing += [k for k in need if k not in hdrs]
    check("S21", "six security headers on the document and the API", not missing, ",".join(missing) or "all present")

    st, hdrs, _ = call("OPTIONS", f"{base}/api/upload{q}", {"origin": "https://evil.example", "access-control-request-method": "POST"})
    check("S22", "preflight answers 204 with an explicit allow", st == 204 and "access-control-allow-methods" in hdrs, str(st))

    # ── no accounts exist, so "authorization across users" is tested as capability
    st, _, _ = call("DELETE", f"{base}/api/upload{q}&kind=photo&id=audit-sec-0001&ext=jpg")
    check("S24", "there is no delete verb on the upload route (405)", st == 405, str(st))

    st, _, _ = call("POST", f"{base}/api/purge", {"content-type": "application/json"}, b'{"prefix":"m/"}')
    check("S25", "purge without the operator token is refused (403)", st == 403, str(st))

    st, _, _ = call("GET", f"{base}/api/purge?e={code}")
    check("S26", "purge is POST-only (405)", st == 405, str(st))


# ── prod: read-only, safe on the live album ──────────────────────────────
def prod_cases(base, code, jpeg):
    q = f"?e={code}"
    st, _, _ = call("GET", f"{base}/api/list")
    check("P01", "live: no code on /api/list is refused (403)", st == 403, str(st))
    st, _, _ = call("GET", f"{base}/api/list?e=not-the-code")
    check("P02", "live: wrong code on /api/list is refused (403)", st == 403, str(st))

    st, _, _ = call("POST", f"{base}/api/upload?kind=photo&id=prodauth-0001&ext=jpg",
                    {"content-type": "image/jpeg", "content-length": str(len(jpeg))}, jpeg)
    check("P03", "live: upload without the code is refused (403), nothing stored", st == 403, str(st))

    need = ["content-security-policy", "x-content-type-options", "referrer-policy",
            "x-frame-options", "permissions-policy", "strict-transport-security"]
    missing = []
    for url in (f"{base}/?e={code}", f"{base}/api/config{q}"):
        _, hdrs, _ = call("GET", url)
        missing += [k for k in need if k not in hdrs]
    check("P04", "live: six security headers on the document and the API", not missing, ",".join(missing) or "all present")

    traversals = ["/i/m/../secret", "/i/m/..%2f..%2fsecret", "/i/%2e%2e/%2e%2e/etc/passwd"]
    leaked = [p for p in traversals if call("GET", base + p)[0] == 200]
    check("P05", "live: traversal shapes never return 200", not leaked, ",".join(leaked) or "all refused")

    st, hdrs, _ = call("POST", f"{base}/i/m/anything.jpg")
    check("P06", "live: POST /i/ is refused (405)", st == 405, str(st))

    st, _, _ = call("GET", f"{base}/api/purge?e={code}")
    check("P07", "live: purge is POST-only (405)", st == 405, str(st))

    st, _, _ = call("POST", f"{base}/api/purge", {"content-type": "application/json"}, b'{"prefix":"m/"}')
    # 403 when a token is configured and not presented; 503 when the endpoint is off
    # because SYNC_TOKEN was never set. Both refuse the call and neither deletes a key.
    check("P08", "live: purge without the operator token is refused (403 or 503)", st in (403, 503), str(st))

    st, hdrs, _ = call("OPTIONS", f"{base}/api/upload{q}", {"origin": "https://evil.example", "access-control-request-method": "POST"})
    check("P09", "live: preflight answers 204", st == 204, str(st))

    st, _, _ = call("GET", f"{base}/api/config{q}")
    check("P10", "live: config answers 200 with a JSON body", st == 200, str(st))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default=os.environ.get("BASE_URL", "http://127.0.0.1:8795"))
    ap.add_argument("--code", default=os.environ.get("EVENT_CODE", "demo-code"))
    ap.add_argument("--prod", action="store_true", help="read-only cases against a live host")
    ap.add_argument("--jpeg", default="docs/screenshots/cards/couple.jpg")
    args = ap.parse_args()

    base = args.base.rstrip("/")
    with open(args.jpeg, "rb") as fh:
        jpeg = fh.read()

    if args.prod:
        print(f"mode: production read-only against {base}\n")
        prod_cases(base, args.code, jpeg)
    else:
        print(f"mode: local write-capable against {base}\n")
        local_cases(base, args.code, jpeg)

    ok = sum(1 for r in RESULTS if r[1])
    print("\n" + "-" * 68)
    print(f"RESULT: {'PASS' if ok == len(RESULTS) else 'FAIL'} ({ok}/{len(RESULTS)})")
    return 0 if ok == len(RESULTS) else 1


if __name__ == "__main__":
    sys.exit(main())

