# Load and capacity results (2026-11-19)

Two questions: does the app have defects, and at what scale does the backend stop
coping. Everything below is measured, not estimated, except the quota arithmetic
which is explicitly marked as such.

## 1. Defect sweep
| Suite | Cases | Result |
|---|---|---|
| `stability_test.py` (edge cases: range, duplicate ids, bad cursors, path abuse, 12 parallel uploads, 300-char names) | 15 | **13 OK · 2 WARN · 0 BUG** after fixing the harness |
| `chaos_test.mjs` (double taps, rapid tab switching, cut uploads, offline card, wrong codes) | 41 | **40 PASS · 1 SKIP · 0 FAIL** |
| `venue_sim_test.mjs` (WebKit, LINE, 3G, dead request, offline, 320 px, CSP) | 11 | 11/11 |
| `device_matrix.mjs` (11 phone profiles) | 11 | 11/11 |
| `a11y_test.mjs` (axe) | — | 0 violations |
| `prod_test.py --skip-upload` (live contracts) | 31 | 31/31 |

The first stability run reported 5 BUGs. Four were the harness, not the product:

- three cases used ids like `stab<epoch>`. R2 lists keys ascending and the app
  inverts the clock in its ids so the newest sorts first; a `stab…` id sorts after
  every real key and lands beyond page 1. The suite now builds ids exactly like
  the app (`sid()` in `stability_test.py`), and the cases pass.
- one case uploaded a JPEG under a `.mp4` key. That passed before today's
  signature check and now gets 415 by design; the fixture is a real (tiny) mp4.

Two warnings remain and are accepted:

- **W1** `kind=poster` is accepted for a photo, so a client can write
  `m/<id>-p.jpg` with any image. Impact is cosmetic (the file is still sniffed as
  an image); a stricter rule would break the video-poster flow, which uploads the
  poster after the clip.
- **W2** `POST /i/<key>` returns the object instead of **405**. Harmless, worth
  tightening when the media route is next touched.

### The one real defect this sweep found

`UploadGuard` shipped at **300 uploads per IP per 5 minutes**. At a wedding every
guest behind the venue access point shares one public IP, so the guard would have
started refusing the room. Reproduced locally: 600 upload requests → **300 × 200,
24 × 429**, then abort.

Raised to **2,000 per 5 minutes per IP** (same fail-open behaviour). Re-run:
600 requests, **0 failures**, 40 req/s sustained, p50 50 ms, p95 370 ms.

## 2. Local rehearsal (workerd + local R2, one laptop)
| Run | Requests | Concurrency | Result | Latency |
|---|---|---|---|---|
| 60 guests × 5 files, paced 40/s | 600 | 20 | 0 errors, 40.2 req/s | p50 50 ms · p95 370 ms |
| Flood, 120 photos (157 MB) | 240 | 60 | 0 errors, 14.9 req/s | p50 3.5 s · p95 6.1 s |
| Album list after the flood | — | — | 576 items over 12 pages in 0.4 s | pagination intact |

The flood numbers describe **this laptop**, not Cloudflare: the payload is the
bottleneck (0.3 MB per photo, 60 concurrent writers). No 5xx, no lost writes, and
the album stayed consistent.

## 3. Production probe (read-only, 120 requests = 0.12 % of the daily allowance)
| Concurrency | req/s | p50 | p95 | errors |
|---|---|---|---|---|
| 1 | 2.5 | 356 ms | 734 ms | 0 |
| 5 | 10.9 | 433 ms | 546 ms | 0 |
| 10 | 15.1 | 540 ms | 651 ms | 0 |
| 20 | 16.1 | 706 ms | 1 013 ms | 0 |

Throughput plateaus at ~16 req/s **from one client over one home/office link**.
That ceiling is the probe's own connection and the ~350 ms round trip, not the
Worker. Cloudflare absorbs far more than this; what binds us is quotas, below.

## 4. Where it actually breaks (quota arithmetic)

Measured inputs: a full guest visit costs **11 Worker requests** (`/api/list`,
2 bundles, 7 images), an upload costs **2** (file + thumbnail).
| Limit (free plan) | Our usage at 650 guests | Breaks at |
|---|---|---|
| **100 000 requests/day** | ~20 000/day including browsing | **~3 000 guests** at the same behaviour, or 650 guests opening the album ~15 times each |
| **10 GB R2 storage** | 13 600 photos ≈ 6 GB + 1.5 GB thumbs | **~1 000 guests × 10 photos**, or fewer if clips are long |
| **10 ms CPU per invocation** | `/api/page` bundle: median 4 ms, p90 8 ms (measured with `wrangler tail`) | bundle size beyond ~12 thumbnails, or heavier per-request work |
| **R2 operations** | ~6 000/day | ~1 M/month allowance → not close |
| **Upload guard** | 2 000 / 5 min / IP | a runaway client only |

**The first wall is the daily request allowance, then storage.** Concurrency is
not the wall: the platform scales, and our own guard was mis-set for a shared IP.

## 5. What to watch on the day

1. `/api/page` CPU — if bundles grow, this is the one endpoint that can cross 10 ms.
2. Request count — `wrangler tail` or the dashboard; 20 k/day expected, 100 k is the wall.
3. Storage — check before the event; 10 GB is the hard stop.

Reproduce:

```bash
python scripts/stability_test.py --base http://127.0.0.1:8788
node scripts/chaos_test.mjs                     # BASE_URL=...
python scripts/capacity_test.py --guests 60 --files 5 --rate 40
python scripts/flood_test.py --base ... --photos 120 --videos 0 --concurrency 60
python scripts/prod_load_probe.py               # read-only, capped at 400 requests
```