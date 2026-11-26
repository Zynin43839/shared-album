"""R2 behaviour the design relies on: pagination, stale cursor, conditional write.

Basis (local Cloudflare docs):
- r2/consistency.mdx: read-after-write, metadata, deletion and listing are
  strongly consistent.
- r2 error code 10031: a failed conditional header returns 412
  PreconditionFailed, which is what the Worker now returns.
- r2/platform/limits.mdx: a single-part object can be 5 GiB, so an 80 MB clip is
  far below the limit.

Usage:
  python scripts/r2_pagination_test.py --base http://127.0.0.1:8789 --count 200
  python scripts/r2_pagination_test.py --base http://127.0.0.1:8789 --conflict-only
"""
import argparse
import json
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

JPEG = b"\xff\xd8\xff\xe0" + b"\x00" * 400


def call(url, data=None, headers=None, method=None):
    req = urllib.request.Request(url, data=data, headers=headers or {}, method=method)
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            return r.status, r.read()
    except urllib.error.HTTPError as e:
        return e.code, e.read()


def upload(base, code, item_id, guest):
    url = (f"{base}/api/upload?e={code}&id={item_id}&kind=photo&ext=jpg"
           f"&name={urllib.parse.quote(guest)}")
    return call(url, JPEG, {"content-type": "image/jpeg"}, "POST")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="http://127.0.0.1:8789")
    ap.add_argument("--code", default="demo-code")
    ap.add_argument("--count", type=int, default=200)
    ap.add_argument("--conflict-only", action="store_true")
    args = ap.parse_args()
    base, code = args.base.rstrip("/"), args.code
    stamp = int(time.time() * 1000)
    guest = f"Page {stamp}"  # fresh name so the per-guest ceiling cannot mask this test

    if not args.conflict_only:
        print(f"== upload {args.count} images ==")
        ok = 0
        for i in range(args.count):
            status, _ = upload(base, code, f"pg{stamp}-{i:03d}", guest)
            ok += status == 200
        print("uploaded:", ok, "of", args.count)

        print("== walk every page ==")
        cursor, seen, pages = "", [], 0
        while True:
            url = f"{base}/api/list?e={code}" + (f"&cursor={urllib.parse.quote(cursor)}" if cursor else "")
            status, body = call(url)
            if status != 200:
                print("list failed:", status, body[:120])
                break
            data = json.loads(body)
            pages += 1
            seen.extend(item["id"] for item in data.get("items", []))
            cursor = data.get("cursor") or ""
            if not cursor or pages > 50:
                break
        print("pages:", pages, "items:", len(seen), "unique:", len(set(seen)))
        print("duplicates:", len(seen) - len(set(seen)))

        print("== stale/garbage cursor ==")
        status, body = call(f"{base}/api/list?e={code}&cursor=not-a-real-cursor")
        print("garbage cursor status:", status)
        stale_items = 0
        if status == 200:
            data = json.loads(body)
            stale_items = len(data.get("items", []))
            print("returned items:", stale_items, "cursor present:", bool(data.get("cursor")))

    print("== 20 concurrent writes with one id ==")
    dup_id = f"dup{stamp}"
    results = []

    def worker():
        results.append(upload(base, code, dup_id, guest))

    threads = [threading.Thread(target=worker) for _ in range(20)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    counts = {}
    for status, _ in results:
        counts[status] = counts.get(status, 0) + 1
    print("status counts:", counts)

    status, body = call(f"{base}/i/m/{dup_id}.jpg?e={code}")
    print("stored bytes:", len(body), "expected:", len(JPEG), "match:", body == JPEG)

    success = counts.get(200, 0)
    conflict = counts.get(412, 0)
    print()
    stale_ok = args.conflict_only or (status == 200 and stale_items > 0)
    if success == 1 and conflict == 19 and body == JPEG and stale_ok:
        print("RESULT: PASS (one write won, 19 preconditions failed, bytes intact, stale cursor fell back)")
    else:
        print("RESULT: FAIL (expected 1x200 and 19x412 with identical bytes and a non-empty stale-cursor page)")


if __name__ == "__main__":
    main()

