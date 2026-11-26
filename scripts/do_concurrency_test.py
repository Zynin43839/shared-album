"""Durable Object counters under concurrency and across a restart.

Basis (local Cloudflare docs):
- durable-objects/platform/limits.mdx: 5 GB storage per account on the free plan,
  10 GB per object, SQL rows unlimited within those limits.
- durable-objects best practice: storage operations inside one object are
  serialized; a counter kept there is race-free.

Run two phases against a server started with GUEST_MAX=5 and READ_BUDGET_DAY=12:
  python scripts/do_concurrency_test.py --phase 1
  # restart the server with the same --persist-to directory
  python scripts/do_concurrency_test.py --phase 2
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
    ap.add_argument("--base", default="http://127.0.0.1:8790")
    ap.add_argument("--code", default="demo-code")
    ap.add_argument("--phase", choices=["1", "2"], default="1")
    ap.add_argument("--uploads-only", action="store_true")
    args = ap.parse_args()
    base, code = args.base.rstrip("/"), args.code
    stamp = int(time.time() * 1000)

    if args.phase == "2":
        status, body = upload(base, code, f"persist{stamp}", "Cap Guest")
        print("after restart, one more upload:", status, body[:90])
        print("RESULT:", "PASS (counter survived the restart)" if status == 429 else "FAIL (counter reset)")
        return

    print("== 10 concurrent uploads, one guest, cap 5 ==")
    results = []

    def worker(i):
        results.append(upload(base, code, f"cap{stamp}-{i:02d}", "Cap Guest")[0])

    threads = [threading.Thread(target=worker, args=(i,)) for i in range(10)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    counts = {}
    for s in results:
        counts[s] = counts.get(s, 0) + 1
    print("status counts:", counts)

    if args.uploads_only:
        print("RESULT:", "PASS" if counts.get(200) == 5 and counts.get(429) == 5 else "FAIL")
        return

    print("== 20 concurrent list calls, read budget 12 ==")
    reads = []

    def reader():
        reads.append(call(f"{base}/api/list?e={code}")[0])

    threads = [threading.Thread(target=reader) for _ in range(20)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    rcounts = {}
    for s in reads:
        rcounts[s] = rcounts.get(s, 0) + 1
    print("status counts:", rcounts)

    ok = counts.get(200) == 5 and counts.get(429) == 5
    reads_ok = rcounts.get(200) == 12 and rcounts.get(429) == 8
    print()
    print("RESULT:", "PASS (5 uploads allowed, 5 refused; 12 reads allowed, 8 refused)"
          if ok and reads_ok else "FAIL (counters did not hold the stated ceilings)")


if __name__ == "__main__":
    main()


