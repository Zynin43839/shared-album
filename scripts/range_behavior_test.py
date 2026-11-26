"""Range behaviour against RFC 9110.

Checked (local MDN/RFC references):
- single range -> 206 with Content-Range
- suffix range -> 206
- unsatisfiable -> 416 with `Content-Range: bytes */size`
- malformed or multi-part -> 200 with the whole representation (RFC 9110 §14.2
  allows a server to ignore Range)
- HEAD -> 200 without a body

Usage: python scripts/range_behavior_test.py --base http://127.0.0.1:8795
"""
import argparse
import time
import urllib.error
import urllib.parse
import urllib.request

JPEG = b"\xff\xd8\xff\xe0" + bytes(range(256)) * 4


def call(url, data=None, headers=None, method=None):
    req = urllib.request.Request(url, data=data, headers=headers or {}, method=method)
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            return r.status, {k.lower(): v for k, v in r.headers.items()}, r.read()
    except urllib.error.HTTPError as e:
        return e.code, {k.lower(): v for k, v in e.headers.items()}, e.read()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="http://127.0.0.1:8795")
    ap.add_argument("--code", default="demo-code")
    args = ap.parse_args()
    base, code = args.base.rstrip("/"), args.code
    stamp = int(time.time() * 1000)
    item = f"range{stamp}"
    up = (f"{base}/api/upload?e={code}&id={item}&kind=photo&ext=jpg"
          f"&name={urllib.parse.quote('Range Test')}")
    status, _, _ = call(up, JPEG, {"content-type": "image/jpeg"}, "POST")
    print("upload:", status)
    url = f"{base}/i/m/{item}.jpg?e={code}"
    size = len(JPEG)
    fails = []

    def check(name, ok, detail):
        print(f"{'PASS' if ok else 'FAIL'}  {name}  {detail}")
        if not ok:
            fails.append(name)

    s, h, b = call(url, None, {"Range": "bytes=0-99"})
    check("single range", s == 206 and len(b) == 100 and h.get("content-range") == f"bytes 0-99/{size}",
          f"{s} {len(b)}B {h.get('content-range')}")

    s, h, b = call(url, None, {"Range": "bytes=-50"})
    check("suffix range", s == 206 and len(b) == 50, f"{s} {len(b)}B")

    s, h, b = call(url, None, {"Range": "bytes=0-1,4-5"})
    check("multi-part ignored", s == 200 and len(b) == size, f"{s} {len(b)}B")

    s, h, b = call(url, None, {"Range": "bytes=abc"})
    check("malformed ignored", s == 200 and len(b) == size, f"{s} {len(b)}B")

    s, h, b = call(url, None, {"Range": f"bytes={size + 10}-"})
    check("unsatisfiable", s == 416 and h.get("content-range") == f"bytes */{size}",
          f"{s} {h.get('content-range')}")

    s, h, b = call(url, method="HEAD")
    check("HEAD", s == 200 and len(b) == 0 and h.get("content-length") == str(size),
          f"{s} {len(b)}B {h.get('content-length')}")

    print()
    print("RESULT:", "PASS" if not fails else f"FAIL ({', '.join(fails)})")
    raise SystemExit(0 if not fails else 1)


if __name__ == "__main__":
    main()



