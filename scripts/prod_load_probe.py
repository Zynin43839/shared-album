"""Read-only load probe against the live album: where does latency start to climb?

Deliberately small — the point is to see the shape of the curve, not to burn the
100k/day allowance three days before the event. Each level issues a fixed
number of GETs, and the script refuses to exceed the cap.

    python scripts/prod_load_probe.py                 # 240 requests total
    python scripts/prod_load_probe.py --levels 1,5,10 --per 20
"""
from __future__ import annotations

import argparse
import json
import statistics
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor

BASE = "https://shared-album.shared-album.workers.dev"
CODE = "demo-2027"
UA = {"user-agent": "load-probe/1.0"}


def get(path: str) -> tuple[int, float]:
    t0 = time.perf_counter()
    req = urllib.request.Request(BASE + path, headers=UA)
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            r.read(2048)
            code = r.status
    except Exception as exc:  # noqa: BLE001
        return 599, (time.perf_counter() - t0) * 1000
    return code, (time.perf_counter() - t0) * 1000


def pct(values: list[float], p: float) -> float:
    if not values:
        return 0.0
    values = sorted(values)
    k = max(0, min(len(values) - 1, int(round((p / 100) * (len(values) - 1)))))
    return values[k]


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--levels", default="1,5,10,20", help="concurrency levels")
    ap.add_argument("--per", type=int, default=30, help="requests per level")
    ap.add_argument("--cap", type=int, default=400, help="hard cap on total requests")
    a = ap.parse_args()

    levels = [int(x) for x in a.levels.split(",") if x.strip()]
    planned = len(levels) * a.per
    if planned > a.cap:
        print(f"refusing: {planned} requests > cap {a.cap}")
        return 1
    print(f"probe: {BASE}\nlevels {levels}, {a.per} requests each, total {planned} (cap {a.cap})\n")

    rows = []
    for c in levels:
        for path in ["/api/config?e=" + CODE, "/api/list?e=" + CODE]:
            pass
        lat: list[float] = []
        codes: dict[int, int] = {}
        t0 = time.perf_counter()
        with ThreadPoolExecutor(max_workers=c) as pool:
            for code, ms in pool.map(lambda _: get(f"/api/list?e={CODE}"), range(a.per)):
                lat.append(ms)
                codes[code] = codes.get(code, 0) + 1
        wall = (time.perf_counter() - t0) * 1000
        row = {
            "concurrency": c,
            "requests": len(lat),
            "wall_ms": round(wall),
            "req_per_s": round(len(lat) / (wall / 1000), 1),
            "p50_ms": round(pct(lat, 50)),
            "p95_ms": round(pct(lat, 95)),
            "p99_ms": round(pct(lat, 99)),
            "max_ms": round(max(lat) if lat else 0),
            "codes": codes,
        }
        rows.append(row)
        print(json.dumps(row, ensure_ascii=False))

    with open("docs/reports/load-probe.json", "w", encoding="utf-8") as fh:
        json.dump(rows, fh, ensure_ascii=False, indent=2)
    ok = all(200 in r["codes"] and r["codes"].get(200, 0) == r["requests"] for r in rows)
    print("\nRESULT:", "PASS" if ok else "FAIL (non-200 seen)")
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
