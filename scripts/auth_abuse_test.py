"""Anti-automation check for the two shared secrets, before and after the fix.

Requirement basis (local reference library):
- OWASP ASVS 5.0 V2.4.1 (L2): anti-automation against excessive calls.
- OWASP ASVS 5.0 V6.3.1 (L1): controls against credential brute force.
- OWASP WSTG-ATHN-03: lockout/rate limiting on guessing attempts.

Expected after the fix: the first AUTH_FAIL_MAX failures return 403, later ones
return 429 with Retry-After, the correct secret is refused while the block is
active, and it works again once the block expires.

Start the server with a short block for the test:
  wrangler dev --var AUTH_FAIL_MAX:30 --var AUTH_BLOCK_S:2
"""
import argparse
import json
import time
import urllib.error
import urllib.request
from collections import Counter


def call(url, headers=None):
    req = urllib.request.Request(url, headers=headers or {})
    try:
        with urllib.request.urlopen(req, timeout=10) as r:
            return r.status, r.read()
    except urllib.error.HTTPError as e:
        return e.code, e.read()


def phase(name, base, fail_max, guess, correct, headers=None, block_wait=3):
    print(f"== {name}: {fail_max + 10} wrong attempts ==")
    counts = Counter()
    for i in range(fail_max + 10):
        status, _ = call(guess(i), headers)
        counts[status] += 1
    print("status counts:", dict(counts))

    status_while_blocked, _ = call(correct, headers)
    print("correct secret while blocked:", status_while_blocked)
    time.sleep(block_wait)
    status_after, body = call(correct, headers)
    print("correct secret after the block:", status_after)

    ok = (counts.get(403) == fail_max and counts.get(429) == 10
          and status_while_blocked == 429 and status_after == 200)
    print(f"{name}: {'PASS' if ok else 'FAIL'}")
    return ok


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="http://127.0.0.1:8789")
    ap.add_argument("--code", default="demo-code")
    ap.add_argument("--token", default="testtoken")
    ap.add_argument("--fail-max", type=int, default=30)
    ap.add_argument("--block-wait", type=int, default=3)
    args = ap.parse_args()
    base = args.base.rstrip("/")

    # Clear any block left by a previous run: wait, then authenticate successfully.
    time.sleep(args.block_wait + 1)
    call(f"{base}/api/list?e={args.code}")

    code_ok = phase(
        "event code", base, args.fail_max,
        lambda i: f"{base}/api/list?e=wrong{i:04d}",
        f"{base}/api/list?e={args.code}",
        block_wait=args.block_wait,
    )
    token_ok = None

    # The token phase needs a different header per attempt, so it is written out.
    print(f"== operator token: {args.fail_max + 10} wrong attempts ==")
    counts = Counter()
    for i in range(args.fail_max + 10):
        status, _ = call(f"{base}/api/sync?dry=1", {"x-sync-token": f"wrong{i:04d}"})
        counts[status] += 1
    print("status counts:", dict(counts))
    while_blocked, _ = call(f"{base}/api/limits?n=1", {"x-sync-token": args.token})
    print("correct token while blocked:", while_blocked)
    time.sleep(args.block_wait)
    after, _ = call(f"{base}/api/limits?n=1", {"x-sync-token": args.token})
    print("correct token after the block:", after)
    token_ok = (counts.get(403) == args.fail_max and counts.get(429) == 10
                and while_blocked == 429 and after in (200, 409))
    print(f"operator token: {'PASS' if token_ok else 'FAIL'} (after block: {after}; 409 = empty bucket)")

    print()
    if code_ok and token_ok:
        print("RESULT: PASS (failures are throttled, the block expires)")
    else:
        print("RESULT: FAIL (expected 30x403, 10x429, then recovery)")


if __name__ == "__main__":
    main()
