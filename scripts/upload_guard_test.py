"""Probe the upload guard + signature check on a local dev server.

Run against `wrangler dev --var UPLOAD_MAX:3 --var UPLOAD_WINDOW_S:60`:
the fourth valid upload must be refused, the junk one must be refused first.
"""
import json
import pathlib
import random
import urllib.error
import urllib.request

BASE = "http://127.0.0.1:8787"
CODE = "demo-code"
JPG = pathlib.Path("docs/screenshots/cards/couple.jpg").read_bytes()


def post(body: bytes, ctype: str, kind: str = "photo", ext: str = "jpg") -> tuple[int, str]:
    rid = "guard%08d" % random.randint(0, 99999999)
    url = f"{BASE}/api/upload?e={CODE}&id={rid}&kind={kind}&ext={ext}&name=GuardTest"
    req = urllib.request.Request(url, data=body, method="POST", headers={"content-type": ctype})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return r.status, r.read().decode()[:80]
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()[:80]


results = []
results.append(("valid jpeg #1",) + post(JPG, "image/jpeg"))
results.append(("valid jpeg #2",) + post(JPG, "image/jpeg"))
results.append(("junk renamed jpg",) + post(b"this is not an image at all", "image/jpeg"))
results.append(("valid jpeg #3",) + post(JPG, "image/jpeg"))
results.append(("valid jpeg #4 (over the cap)",) + post(JPG, "image/jpeg"))

for name, status, body in results:
    print(f"{status}  {name:32s} {body}")

ok = (
    results[0][1] == 200
    and results[1][1] == 200
    and results[2][1] == 415
    and results[3][1] == 200
    and results[4][1] == 429
)
print("\nRESULT:", "PASS" if ok else "FAIL")
