"""Guest quota must count stored files, not failed attempts.

Scenario against a server with GUEST_MAX=5:
  1) store 2 distinct photos                      -> used 2
  2) 10 attempts with one new id                   -> 1 stored, 9x412, used 3
  3) store 2 more distinct photos                  -> used 5
  4) one more distinct photo                       -> 429

If the 9 failed attempts had burned quota, step 3 would already be refused.

Usage: python scripts/guest_quota_release_test.py --base http://127.0.0.1:8794
"""
import argparse
import time
import urllib.error
import urllib.parse
import urllib.request

JPEG = b"\xff\xd8\xff\xe0" + b"\x00" * 400


def call(url, data=None, headers=None, method=None):
    req = urllib.request.Request(url, data=data, headers=headers or {}, method=method)
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            return r.status
    except urllib.error.HTTPError as e:
        return e.code


def upload(base, code, item_id, guest):
    url = (f"{base}/api/upload?e={code}&id={item_id}&kind=photo&ext=jpg"
           f"&name={urllib.parse.quote(guest)}")
    return call(url, JPEG, {"content-type": "image/jpeg"}, "POST")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="http://127.0.0.1:8794")
    ap.add_argument("--code", default="demo-code")
    args = ap.parse_args()
    base, code = args.base.rstrip("/"), args.code
    stamp = int(time.time() * 1000)
    guest = f"Quota {stamp}"
    failures = []

    def step(name, expected, got):
        ok = got == expected
        print(f"{'PASS' if ok else 'FAIL'}  {name}: expected {expected}, got {got}")
        if not ok:
            failures.append(name)

    step("first stored photo", 200, upload(base, code, f"q{stamp}-1", guest))
    step("second stored photo", 200, upload(base, code, f"q{stamp}-2", guest))

    dup = f"q{stamp}-dup"
    codes = [upload(base, code, dup, guest) for _ in range(10)]
    step("one winner among 10 duplicates", 1, codes.count(200))
    step("nine preconditions failed", 9, codes.count(412))

    step("third stored photo", 200, upload(base, code, f"q{stamp}-3", guest))
    step("fourth stored photo", 200, upload(base, code, f"q{stamp}-4", guest))
    step("sixth slot refused", 429, upload(base, code, f"q{stamp}-5", guest))

    print()
    print("RESULT:", "PASS" if not failures else f"FAIL ({', '.join(failures)})")
    raise SystemExit(0 if not failures else 1)


if __name__ == "__main__":
    main()

