# A Shared Event Album: From Brief to a Deployed System

**Oranut Suphatamat (Dao)** · Business Analyst / Solution Architect

A web album for a 650-guest celebration. Guests open one link, shoot in the browser, see a shared gallery, and download a thank-you card. It runs on the Cloudflare free tier and is live at `shared-album.keepsakestudio.workers.dev`.

## Problem and constraints

| Problem | Constraint that shaped the answer |
|---|---|
| Collect photos from 650 guests in one place | 100,000 Worker requests/day, 10 ms CPU, 10 GB R2, 50 subrequests |
| No app install, no account | One link, no login, no cookies |
| iPhone photos must open on Android | HEIC converted to JPEG on the device before upload |
| Venue wifi drops often | IndexedDB queue with automatic retry |
| Hosts need a copy and the album must close itself | Google Drive archive and two clocks (uploads vs viewing) |

## Role and deliverables

| Role | Work | Evidence |
|---|---|---|
| BA | Elicited the brief, mapped stakeholders, defined 17 FRs and 12 NFRs, acceptance criteria, MoSCoW | PRODUCT-BRIEF, SRS, USER-STORIES, RTM |
| SA | Build/buy analysis, database-free architecture, API contract, key model, 10 decision records | C4, DATA-MODEL, API-CONTRACT, ADR |
| Delivery | Test strategy, 42 security cases, 31 production contracts, 11 device profiles, measured results | TEST-PLAN, TEST-CASES, UAT |

## Architecture in one view

```
guest → Worker (/api/config, /api/upload, /api/list, /api/page)
          ├── R2: m/<id>.jpg, -t.jpg, -p.jpg, video
          ├── Durable Objects: UploadGuard, SyncLock
          └── cron */15 → Google Drive (drive.file)
```

No database by design: the gallery is derived from `R2.list()` and key grouping, so there is no state to synchronise and no database bill.

## Measured outcomes

| Metric | Result | Method |
|---|---|---|
| Requests, first album open | 5 (was 17) | Counted in Chromium 390×844 |
| Requests, 15-photo page | 4 | one list + three bundles |
| `/api/page` CPU | median 4.0 ms, p90 8.0 ms | `wrangler tail` |
| Uploads at scenario L | 2,000/2,000 in 157 s | 200 guests × 5 photos |
| Concurrent use | 140 requests, 0 errors in 22.7 s | scenario test |
| Accessibility | axe 0 violations | three tabs |
| First framed preview on 3G | 271 ms (was 16,691) | network matrix |
| Cost | 0 THB on the free tier | production telemetry |

## Production evidence

- Live deploy: version `68a43215` at `https://shared-album.keepsakestudio.workers.dev`
- `prod_test --skip-upload`: **31/31**
- Headers/CSP/cache: **12/12** (CSP `base-uri 'none'`, self-hosted fonts, no Google request)
- Fonts in a real browser: **9/9**, zero CSP violations
- Local: unit 30/30, security 5/5 suites, UI 22/22, device matrix 11/11, venue 11/11

## What is not proven

1. **UAT with three real testers** is unsigned; UAT-01..06 are "not tested".
2. **Five real handsets** (camera, HEIC, share sheet, LINE) have not been rehearsed.
3. **650 guests on venue wifi** has no multi-client load test.
4. **The Google Drive archive** is disabled until a real folder id is set.

These limits are written in the documents, not hidden.

## The document set

25 documents in Thai and English: discovery (3), requirements (5), modeling (5), design (3), quality (4), delivery (3), plus 50 PDFs and a case study as the entry point.

Contact: see the attached résumé.
