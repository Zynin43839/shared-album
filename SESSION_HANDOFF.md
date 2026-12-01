# SESSION_HANDOFF — portfolio fork

## What this repository is

`shared-album` is a portfolio fork of a private event project: a link-based photo
album where guests shoot in the browser, see each other's photos in one grid, and
download a thank-you card with their own name. The engineering is unchanged; the
family, the photographs and the wedding specifics are gone.

- Origin: a real 650-guest wedding album, built and run on the Cloudflare free tier.
- This copy: generic event, abstract placeholder art, new palette and type.
- Source of truth for the thinking: `CASE-STUDY.md` (short) and `docs/` (long).

## What was removed or replaced

| Item | Original | Here |
|---|---|---|
| Couple names | the family's names | `Demo Couple` |
| Event date | 22 Nov 2026 | 14 Feb 2027 |
| Event code | a private code | `demo-code` (dev), `demo-2027` (prod config) |
| Domain / worker | private `*.workers.dev` | `shared-album` (placeholders) |
| Drive folder | a real folder id | `REPLACE_ME_DRIVE_FOLDER_ID` |
| Couple photographs | two studio photos | abstract silhouettes, generated, no faces |
| Screenshots | real guests' photos | only `docs/screenshots/portfolio/` remains |
| Public legal pages | wedding wording | event wording |
| Card message | the couple's wording | `ขอบคุณสำหรับทุกช่วงเวลาดี ๆ / ที่เราได้สร้างร่วมกัน` |

Nothing was deleted from the original project; this is a copy.

## What changed visually

| Token | Original | Portfolio |
|---|---|---|
| Page | warm ivory `#fbf8f3` | cool slate `#f5f6f8` |
| Accent text | sage `#556f43` | deep teal `#2f5d62` |
| Decoration | coral `#d4685e` | copper `#b45a3c` |
| Hairlines | gold `#c0a062` | copper gold `#b98a4b` |
| Display serif | Playfair Display | Fraunces |
| UI sans | Noto Sans Thai | IBM Plex Sans Thai |
| Card canvas | ivory + sage | slate + teal |

The ornament SVGs are unchanged on purpose: they are content, not theme.

## Current state

- Runs locally: `npx wrangler dev --port 8787` → `http://127.0.0.1:8787/?e=demo-code`.
- Deployed to Cloudflare: `https://shared-album.keepsakestudio.workers.dev` (version `68a43215`,
  24 Nov 2026) with `wrangler deploy -c wrangler.prod.toml`. The worker name, bucket and Drive
  folder in this fork are the author's own, not placeholders. Older evidence files in `docs/`
  still name the previous host `shared-album.shared-album.workers.dev`; those are dated records
  and were not rewritten.
- Google Drive archive is optional; leave `DRIVE_FOLDER_ID` empty and the cron does
  nothing.
- Evidence available in this copy: **26 Nov 2026** — unit 30/30, UI 22/22, security
  S-series 25/25 (5/5 suites); **24 Nov 2026** — fonts 9/9, text-200 6/6, and the
  document-set gate PASS; older figures below are from the
  previous round: `npm run test:unit` 22/22, text property tests 9/9,
  `scripts/card_test.mjs` PASS (six frames, one message, TH/EN, download),
  `docs/screenshots/portfolio/cover.png` and `card.png`.

## How to deploy your own copy

1. `npx wrangler r2 bucket create <your-bucket>` and set `bucket_name` in both toml
   files.
2. Set `EVENT_NAMES`, `EVENT_TITLE`, `EVENT_DATE`, `EVENT_CODE`, `EXPIRES_AT`,
   `UPLOAD_UNTIL` in `wrangler.prod.toml`.
3. `npx wrangler deploy -c wrangler.prod.toml`.
4. Optional archive: create a Google Cloud OAuth client with the `drive.file` scope,
   then `python scripts/drive_setup.py --client-json <client_secret.json>` and set
   `DRIVE_FOLDER_ID`.
5. Run `node scripts/prod_smoke.mjs` against your URL.

## Where the reasoning lives

| Question | File |
|---|---|
| Why is the album built this way? | `CASE-STUDY.md`, `docs/DESIGN.md` |
| What did the simulated devices break? | `CASE-STUDY.md` §2–§5, `docs/LIMITATIONS.md` |
| How is it tested? | `docs/TESTING.md`, `scripts/test_runner.mjs` |
| What is the security model? | `docs/SECURITY.md` |
| What are the capacity numbers? | `docs/CAPACITY-RESULTS.md`, `docs/CPU-MEASUREMENTS.md` |
| What is deliberately missing? | `docs/LIMITATIONS.md`, `docs/RISK-ANALYSIS.md` |


## Production deploy and verification (24 Nov 2026)

| Item | Value |
| --- | --- |
| URL | https://shared-album.keepsakestudio.workers.dev |
| Version ID | `68a43215-dfac-4981-9141-b218445af91c` |
| Command | `wrangler deploy -c wrangler.prod.toml` |
| Contract suite | `prod_test.py --skip-upload`: **31/31** |
| Headers and fonts | CSP `base-uri 'none'`, no Google origin, HSTS, nosniff, app.js revalidate, fonts immutable: **12/12** |
| Browser fonts | `fonts_test.mjs` against production: **9/9** (no third-party font request, no CSP violation) |

Two things the deploy exposed:

1. `public/_headers` carried a UTF-8 BOM from an earlier PowerShell edit. workerd tolerated it; the
   Cloudflare API rejected the file (`Expected a path before headers`). The BOM was stripped and the
   deploy succeeded.
2. `wrangler.prod.toml` had `DRIVE_FOLDER_ID = "REPLACE_ME_DRIVE_FOLDER_ID"`, which is truthy and would
   make the cron call Drive with a non-existent folder. It is now empty, which disables the archive;
   set the real folder id when the archive is ready.

Write-path checks (412 precondition_failed, 429 failed-auth block) were proven locally and were not repeated on
the live album, to avoid writing and then deleting objects in the public album.

## BA/SA document set (added 24 Nov 2026)

A 25-document Business Analyst / Solution Architect portfolio, written in Thai with an English
mirror, follows the RAG-Diary convention.

| Item | Where |
|---|---|
| Entry point | `docs/README.md` (Thai), `docs/en/README.md` (English) |
| Register, canonical IDs, evidence baseline | `docs/DOCUMENT-PLAN.md` |
| Documents D-00 to D-24 | `docs/00-case-study` … `docs/06-delivery` |
| PDFs (25 + 25) | `output/pdf/`, `output/pdf/en/` |
| Build | `python scripts/build_docs_pdf.py [--en] [--only <ID>]` |
| Gate | `python scripts/qa_docs.py` (files, links, ID coverage, mojibake, PDFs) |

Facts the set deliberately records rather than hides:

- The card has six frames but **one message set per language** (the code, not the older test
  notes, is the source of record).
- Thumbnails are **360 px** for photos and 480 px for a video poster.
- ZIP exists only as `public/zip.js` plus a script-level test; the portfolio build has **no ZIP
  button**, so FR-12 is partial.
- `/api/limits` requires the `x-sync-token` header, and `/api/sync` does not check its method.
- UAT is unsigned: UAT-01 to UAT-06 are documented with "not tested" because no real testers
  and no real event exist in this fork.
- Real-device coverage and a 650-guest venue run remain open (see `docs/LIMITATIONS.md`).

### Web-fundamentals fixes (24 Nov 2026)

| Change | Where | Verification |
| --- | --- | --- |
| Failed `If-None-Match` answers `412 Precondition Failed` | `src/worker.js`, `public/app.js` | Two uploads with one id: 200 then 412 (local) |
| Static caching made explicit | `public/_headers` | `curl -I`: JS revalidate, SW no-cache, art/fonts immutable |
| CSP `base-uri 'none'` | `src/worker.js`, `public/_headers` | Header check |
| Fonts self-hosted (17 woff2, 360 KB) | `public/fonts/`, `public/index.html` | `scripts/fonts_test.mjs` 9/9 |
| Queue asks for persistent storage | `public/queue.js` | Code review; UI test unaffected |
| Pixel cap 50 MP and 300 main uploads per name per day | `src/worker.js`, `src/lib.js`, `wrangler*.toml` | Unit 24/24; crafted 65535 x 65535 JPEG gets 413 |
| Text at 200% (WCAG 1.4.4) | layout | `scripts/text_200_test.mjs` 6/6 |
| Failed secrets throttled (30 per 5 min per IP, 300 s block, constant-time compare) | `src/worker.js`, `wrangler*.toml` | `auth_abuse_test.py`: 30 x 403, 10 x 429, recovery |
| Guest quota counts stored files only (reserve, release on 412/507) | `src/worker.js` | `guest_quota_release_test.py`: 7/7 |
| Stale cursor returns the first page | `src/worker.js` | `r2_pagination_test.py`: garbage cursor returns 5 items |

Evidence and the remaining open points: `.qa/reports/web_fundamentals_review_20261124.md`.

## Portfolio package (25 Nov 2026)

What a reviewer receives, beyond the 25-document set:

| Item | Where | Build / gate |
|---|---|---|
| Two-page brief, Thai and English | `docs/portfolio/BRIEF.md`, `BRIEF.en.md` | `python scripts/build_brief_pdf.py` → `output/pdf/portfolio/BRIEF-TH.pdf`, `BRIEF-EN.pdf` |
| Ten-slide deck (Thai, 16:9, speaker notes) | `output/presentation/shared-album-portfolio.pptx` | `python scripts/build_portfolio_deck.py` |
| Architecture image for the deck | `output/presentation/img/c4-context.png` (+ `.mmd`, config) | `python scripts/build_portfolio_assets.py` |
| UAT run book (3 testers, 5 handsets, blank result sheets) | `docs/portfolio/UAT-KIT.md`, `UAT-KIT.en.md` | none — it is a form, not a result |
| 25 + 25 documents and 50 PDFs | `docs/`, `output/pdf/`, `output/pdf/en/` | `python scripts/build_docs_pdf.py [--en]`, `python scripts/qa_docs.py` |

Slide layout was checked by exporting all ten slides to PNG through PowerPoint and reading each
image, not by trusting the generator. The two flow diagrams on slides 5 and 6 are drawn natively
in PowerPoint because the full Mermaid diagrams are unreadable at slide scale.

The deck states four unproven items on its own slide: real-person UAT, five real handsets,
650 guests on venue wifi, and the disabled Drive archive.

## Session 2026-11-26 (third pass): Cloudflare deploy audit

Scanned the Worker and the front end against the Workers Free limits (live docs fetched 2026-11-26) and
the reference library. Full report: `.qa/reports/cloudflare_deploy_audit_20261126.md`.

One real defect, fixed:

| Item | Before | After |
|---|---|---|
| Archive batch | 24 files, on the assumption that one object costs 2 subrequests | `syncBatchLimit()` derives it from `SYNC_SUBREQUEST_BUDGET` (default 50) and the real cost of 4 (R2 get, Drive session, Drive PUT, marker): 10 files on Free, 24 on Paid |

The assumption mattered because 24 x 4 = 96 against a 50-subrequest ceiling, so a free-plan cron would
have pushed about 12 files and failed the rest every 15 minutes. The archive is still disabled
(`DRIVE_FOLDER_ID` empty), so nothing was lost in production. Documents that quote the batch or the daily
throughput now state both plans; unit tests are 30.

Open findings, not fixed: `public/app.js` is a 3,398-line module (126 functions); CPU headroom on the
bundle endpoint is 2 ms (8 ms p90 vs 10 ms); 24 silent catches; the auth throttle is per isolate.
An empty `EVENT_CODE` still opens the album, which makes the post-deploy probe (`prod_test.py`) the
first step after any Git-based deploy.

## Deploy 2026-11-27 (Workers Builds, version c0d7a155)

The Git integration is connected: Cloudflare Workers Builds watches `production` and deploys with
`npx wrangler deploy -c wrangler.ci.toml`. A merge of `main` into `production` (`b6e1bf2`) produced
version `c0d7a155-24d2-42ac-b5af-a375782b7f6e`.

The first build was also the test of `keep_vars`: the config has no `[vars]`, yet
`/api/config?e=demo-2027` still answers 200 and a wrong or missing code answers 403, so the dashboard
values survived. Live checks: `prod_test` 31/31, read-only security PASS, fonts PASS, unknown path 404
with the branded page, `X-Robots-Tag: noindex, nofollow` present. Evidence:
`.qa/reports/deploy_20261127.md`.

Preview builds are off on purpose: `wrangler preview` is not in Wrangler 4, and Cloudflare does not issue
Version URLs for Workers with Durable Objects.

## Deploy 2026-11-26 (version 92968027)

`npx wrangler deploy -c wrangler.prod.toml` → version `92968027-ceb9-4af0-9c2e-db0c2f3a3daa`.
Source: https://github.com/Zynin43839/shared-album, first commit `60c2ffb` (public; `wrangler.prod.toml`
stays git-ignored because it carries the event code and names).
Live checks on the new build: `prod_test --skip-upload` 31/31, `security_runner.mjs --prod` 10/10,
`fonts_test.mjs` 9/9 with zero CSP violations. Evidence: `.qa/reports/deploy_20261126.md`.

Two facts about the live configuration:

1. Production has **no `SYNC_TOKEN`**, so `/api/purge` and `/api/sync` answer 503 and `/api/limits`
   answers 403. That is the documented "not configured" behaviour and keeps the admin surface off a
   public album. Set the secret only when the archive is being run.
2. `security_test.py` P08 now accepts 403 or 503 for "purge without the operator token". The contract
   allows both; the case still requires that no key is deleted. Local S25 still asserts 403.

Open after this deploy: `/i/` expiry cannot be observed until `EXPIRES_AT`; no real phone was used;
UAT and the 650-guest venue test remain open.

## Session 2026-11-26 (second pass): code and documents aligned

An audit read `src/worker.js`, `public/app.js`, `public/sw.js`, `tests/guard.test.mjs`,
`scripts/security_runner.mjs` and `scripts/security_test.py` against the 50 documents. Findings and their
resolution: `.qa/reports/doc_code_audit_20261126.md`.

Code changed (no product behaviour change):

| File | Change | Reason |
|---|---|---|
| `scripts/security_runner.mjs` | `--prod` reads `BASE_URL`/`EVENT_CODE`, default is the live host; report header now says 4 phases and lists A–D | The old default host no longer resolves, and every evidence report described itself as 3 phases while running 4 |

Documents changed to match the code:

| Document | Change |
|---|---|
| `API-CONTRACT` TH/EN | `/api/limits` empty bucket is 409 (TH was 412); `/i/` gained its 410 row; the 410 body split (config/list/page `expired: true`, upload and `/i/` `error: expired`); EN 429 row gained `guest_limit` and `too_many_attempts` |
| `UI-WIREFRAMES` TH/EN | Copy table rebuilt from `explainError()`: 18 rows, every reachable code, 5xx fallback and 412; `quota` noted as unreachable |
| `TRACEABILITY-MATRIX` TH/EN | FR-17 now points at UI-WIREFRAMES §6 instead of a QA-REPORT section that held no such table |
| `TEST-PLAN` TH/EN | Five defects from this session added to §11.1; TC-07 now asserts a refused read spends no budget |
| 13 files | Security case count 43 → 42; unit 24 → 29; UI 21 → 22, with the two dated mentions (M2 milestone, CR log) keeping their date and the current count beside it |
| `RETENTION.md` | States that media cached on a guest device survives the closing date, and what the privacy page does and does not promise |
| `docs/portfolio/BRIEF*.md`, deck | Numbers and date refreshed; deck regenerated |

Verification: `node scripts/security_runner.mjs` 5/5 suites (42 cases, header correct),
`python scripts/qa_gate.py` PASS 38/38, `qa_docs` PASS, `qa_portfolio` PASS 14/14.

Open items this pass did not close:

1. **Production still runs `68a43215` (24 Nov).** The 26 Nov fixes exist in the working tree only.
   Deploying changes the live album and needs the owner's word.
2. `public/privacy.html` line 44 promises a Drive copy while `DRIVE_FOLDER_ID` is empty. Either set a
   real folder id or soften the sentence.
3. About 47 scripts still default to the retired host `shared-album.shared-album.workers.dev`; only the
   evidence-critical runner was fixed. Choose one default before sweeping them.

## Known gaps in the fork

1. Some `docs/*.md` still describe the wedding-scale numbers (650 guests, 13 600
   objects). They are honest measurements from the original event and are labelled as
   such in `CASE-STUDY.md`; rewrite them if you want a purely synthetic case.
2. The photograph placeholders are abstract by design, so the card preview looks like
   a template. Replace `public/art/cards/couple*.webp` with any 750×1000 photo.
3. `scripts/*` that reference the original host (`prod_smoke`, `prod_test`, `journey`,
   `device_version_matrix`) must point at your own URL (`BASE_URL`).
4. The service worker caches the shell; after changing copy, bump `SHELL` in
   `public/sw.js` or use `?reset=1`.

## Next steps worth doing

- Replace the two placeholder portraits and take fresh portfolio screenshots.
- Run `npm run test:security` once against this copy (it needs local dev only).
- Add a short GIF of the guest journey to the README.

## Session 2026-11-26: documentation consistency and quota fixes

Four decisions were taken before any file was edited, because each one changes published
behaviour or a published fact:

| Item | Decision | Why |
|---|---|---|
| Real-device claim | The project has never been tested on a real phone; all evidence is browser simulation | Resolves `AGENTS_HUB` "never done" against CASE-STUDY section 4 and 10; the bug symptom and fix stay unchanged |
| Read quota (P2-8) | Check the counter first, increment only when the read is allowed | A refused request no longer spends budget or writes storage, so a polling client recovers at the UTC reset |
| Dead code (P3-12) | Keep `public/zip.js` and `public/text.js`, remove both from `SHELL_FILES` | zip.js is the tested core of the partial FR-12 and is imported by `scripts/zip_test.mjs` and `scripts/prod_test.py`; text.js duplicates helpers in app.js |
| Media route (P3-15) | `/i/` obeys `EXPIRES_AT` (410) and still takes no event code; add the lifecycle guidance | A shared photo link stops on the album closing date without breaking links that are already out there |

Changes, by item:

| Item | Files | Change |
|---|---|---|
| P0-2 | `AGENTS_HUB.md`, `CASE-STUDY.md`, `README.md`, `SESSION_HANDOFF.md`, `docs/TEST-CASES.md`, `docs/en/00-case-study/CASE-STUDY.md`, `docs/apply/CASE-STUDY-BA-SA.{th,en}.md` | Real-device claims changed to simulation; the symptom, cause and fix in CASE-STUDY section 4 are kept |
| P0-3 | 20 files, 28 points | Documented `409 conflict` changed to `412 precondition_failed`; 409 `empty_bucket` for `/api/limits` and the historical F-01 notes were left alone |
| P1-6 | `src/worker.js`, `public/app.js`, `README.md`, `CASE-STUDY.md`, `AGENTS_HUB.md`, `docs/CPU-MEASUREMENTS.md`, `docs/{05-quality,en/05-quality}/NFR-SPEC.md` | Thumbnail 360 px, bundle 620 KB with a 200 KB part cap, security case count 25 |
| P2-7 | `public/app.js`, `scripts/ui_test.mjs` | `guest_limit` has its own message and keeps the file for a later manual send; `retry-after` is read from the response |
| P2-8 | `src/worker.js`, `tests/guard.test.mjs` | Allowed reads increment; refusals neither increment nor write |
| P3-12 | `public/sw.js` (SHELL v11) | zip.js and text.js left the precache (9,071 bytes less); the files are kept |
| P3-13 | `src/worker.js` | `/api/limits` compares the token with `safeEqual`, still 403 when `SYNC_TOKEN` is unset |
| P3-15 | `src/worker.js`, `docs/SECURITY.md`, `docs/RETENTION.md`, `tests/media.test.mjs`, `package.json` | `/i/` answers 410 after `EXPIRES_AT`; lifecycle rule documented; unit test added |

Case-count basis, so the next session does not re-derive it: `scripts/security_test.py`
runs 25 local S cases (S01 to S26 with S23 absent; S07 to S09 share one loop) plus 10
read-only P cases. The other suites add 6 + 5 + 5 python cases and 1 XSS case, which is
41 across the four python suites and 42 with XSS1. `README.md` and `CASE-STUDY.md` state
the S-series number (25) and name the other suites without a second count.

Verification (26 Nov 2026, local workerd):

| Check | Result |
|---|---|
| `npm run test:unit` | 30/30 (24 existing + 6 new) |
| `npm run test:ui` | 22/22, exit 0, no browser errors |
| `SEC_ONLY=a npm run test:security` | S-series 25/25, XSS1 pass |
| `SEC_ONLY=b npm run test:security` | 6/6 |
| Read-quota probe, 20 concurrent at `READ_BUDGET_DAY=3` | 3 x 200, 17 x 429; later requests stay 429 |
| `/api/limits` token probe | 200 / 403 / 403 / 403 (correct, wrong, missing, unset) |

Open items:

1. The BA/SA documents dated 24 Nov and the PDFs still record UI 21/21 and "43 cases".
   They are dated evidence and were not rewritten; rebuild them only if a current number
   is required.
2. `README.md` line 8 and this file's origin section still say the project was built for
   and run at a real 650-guest party. If that event did not happen, those lines need the
   same correction as the device claim.
3. The R2 lifecycle rule for `m/` is documented in `docs/RETENTION.md` but not applied;
   that is an owner action. Browser-cached images on a guest's own device remain
   viewable after `EXPIRES_AT`; a shared URL does not.
4. `allAlbumItems` (`public/app.js`) and `.zipPanel` (`public/styles.css`) are still dead
   by the P3-12 choice. Remove them only with an approved change that also updates the
   tests that reference zip.js.
5. Scratch state from this session (`.wrangler/probe-read-*`, `probe-token-2611`,
   `ui-2611`) can be deleted; no dev server or workerd process was left running.

## Session 2026-11-27: the module split, and the regression a real run caught

### What was done

`public/app.js` was split by screen. Five pull requests, each with its own branch,
CI run and merge into `production`:

| PR | Moved to | Lines out of app.js |
|---|---|---|
| #8 | `lib/core.js` — `state`, `toast`, `saveBlob`, `$`, `q()`, `setExpired()`, `lockActions()` | 90 |
| #9 | `lib/card.js` — the thank-you card, six ornaments, canvas, download | 505 |
| #10 | `lib/photo.js` — scaling, EXIF baking, metadata strip, HEIC, poster | 308 |
| #11 | `lib/album.js` — gallery, tiles, name search, lightbox, framed download; plus `lib/names.js`, `lib/icons.js` | 824 |
| #12 | docs: C4 (TH/EN) and the folder map point at `public/lib/` | — |

`app.js` went from 3,398 to 1,497 lines. The service worker precache list moved
from `wedding-shell-v13` to `v18` across those PRs; every new module was added to
`SHELL_FILES` in the same commit that created it.

### The regression this session introduced, and how it was found

Extracting `lib/card.js` cut a text range from the font listener to the
`initInAppNotice` block. The `navigator.serviceWorker.register('./sw.js')` call sat
inside that range and was dropped. Nothing failed: the page renders, the tests pass,
and the only symptom is that no worker installs, so Cache Storage stays empty and a
repeat visit costs full requests again.

It was found by driving the deployed app in Chromium and reading
`navigator.serviceWorker.getRegistration()` — not by the suite, which had no check
for the worker at all. Live window: versions `9f080942` through `24af83b2`
(PRs #9–#12). Fixed and deployed as `39608c83` (PR #13).

Three changes in PR #13:

1. the `register('./sw.js')` call is back in `app.js`, with its original comment;
2. `sw.js` offline navigation now matches the precache with `ignoreSearch` and
   falls back to `'./'` for navigations. Before this, a navigation carrying
   `?e=<code>` never matched the `'./'` key, so a guest with no signal got the
   browser error page instead of the cached album. `SHELL` bumped to `v18`;
3. `scripts/sw_shell_test.mjs` guards the class: it asserts the page registers a
   worker on its own, that every boot module is in the precache, that no shell file
   404s at install, and that an offline reload still renders. It is registered in
   `.qa/checklist.json`, which is now 40 checks. It was mutation-tested: deleting the
   register line makes it fail 3 checks and exit 1.

### Evidence (27 Nov 2026)

| Check | Result |
|---|---|
| `qa_gate.py` | 40/40, 0 failed, 0 warnings |
| Local full journey (upload -> API -> album -> search -> lightbox -> framed download -> card 1240x1748 -> SW -> cache -> offline reload) | 18/18 |
| Deployed host, before PR #13 | 10/13 — no registration, 0 cache entries, offline reload `ERR_INTERNET_DISCONNECTED` |
| Deployed host, after PR #13 | 13/13 — worker active, 16 shell entries, offline reload renders |
| `scripts/uptime_probe.mjs` | 7/7 |
| Production version | `39608c83` |

### Open items

1. Closed on 28 Nov, with the owner's approval: two test photos (`testsrc` and
   `smptebars` patterns, 1200x800) were uploaded to the deployed album through the guest
   UI under the name `ทดสอบระบบ (ลบได้)`. The deployed pass then read 14/14 with real
   content: 2 tiles, lightbox opened, download 13,365 bytes, card 1240x1748, worker
   active, 18 cache entries, offline reload renders. Those two items are still in the
   live album; remove them from R2 (`m/8204154174308-*`, `m/8204154174318-*`) when the
   demo should be empty again.
2. The Drive archive is still unconfigured (`DRIVE_FOLDER_ID` empty) and has never
   run end to end.
3. UAT with three testers, five handsets and venue wifi is still not started; the
   UAT kit still says "Not tested".
4. The old open item about dead `allAlbumItems` is closed: the function was removed
   in PR #6.
5. Local dev state now holds the photos the run script uploaded (about 100 items in
   `.wrangler` state). It is local-only; delete `.wrangler/state` if a clean album
   is wanted.

## Session 2026-11-30: the claims audit, then direction A

The trigger was the owner opening the public demo and saying the product does not
match what the page advertises. Two rounds followed.

### Round one: the QR (PR #24)

The organizer page said guests scan a QR; the app had none. Added
`public/vendor/qrcode.js` (MIT, Kazuhiko Arase), `public/lib/qr.js`, and a
collapsible QR card under the tabs with download and copy. `SHELL` moved to v19 and
now precaches `lib/strip.js` (imported but never precached) and `lib/qr.js`.

### Round two: direction A (PR #25)

The sales page was rebuilt so the configurator is the first thing on it. The layout
change is the small part; the honest pass is the point:

| Claim | Where it lived | Outcome |
|---|---|---|
| `ข้อความท้ายสตริป` did nothing | configurator field | `meta.footer` is now a real key; booth, news, khanmak and neon draw it. `STRIP_FOOTER` maps to `stripFooter` in the worker config and is passed by `album.js` |
| The logo lands on the strip | configurator field | **removed**. At 600x1800 it collides with the news masthead and the khanmak/neon names, and disappears on the negative stock |
| Custom corporate themes, QR poster, app-side logo | Signature and Studio cards | moved to a `กำลังทำ` status block |

`polaroid` no longer slices the fourth print: the vertical step is derived from the
remaining height, not from the print size.

### The lesson worth keeping

A preview canvas must be judged at its native resolution, not at the size it is
displayed. The 600x1800 strip was shown at 217 px wide, and every collision in the
logo overlay looked like a harmless smudge until the same canvas was rendered at
full size. A control on a sales page that does not reach the renderer is a false
promise, and a thumbnail is not evidence.

### Evidence

- `case_site_test.mjs` PASS, including the two-copies-of-strip.js check.
- `qa_gate.py` PASS 40/40, device matrix 11 devices.
- Hero at 1440x900: strip 110-760, download 772-823, both above the fold.
- Production `/api/config` returns `stripFooter`.
- `main` = `production` = `1c7543e`.
