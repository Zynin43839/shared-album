# Automated tests

One command runs everything:

```bash
npm run test:all:local   # 6 suites, boots its own dev server
npm run test:all:prod    # 3 suites, read-only against the live album
npm run test:all         # both
```

The runner prints one line per suite, writes `docs/reports/test-<stamp>.md`, and
exits non-zero if anything failed. It starts one `wrangler dev` and kills the
process tree in a `finally` block, because a server left running is how this
project froze a laptop once.

## What each tier proves
| Tier | Suite | Proves | Needs |
|---|---|---|---|
| 1 | `tests/lib.test.mjs`, `tests/util.test.mjs`, `tests/guard.test.mjs` (22 cases) | Pure logic: key parsing, range parsing, URL building, date/format helpers, the upload guard's window and buckets | nothing |
| 2 | `zip_test.mjs` + `verify_zip.py` | The ZIP writer still produces an archive a real unzipper accepts (CRC, UTF-8 names) | nothing |
| 3 | `a11y_test.mjs` | axe finds **0** violations on the three tabs | Chromium |
| 4 | `device_matrix.mjs` | 11 phone profiles: no sideways scroll, tap targets ≥ 40 px, text ≥ 11 px, name gate, 6 frames, one message, TH/EN | Chromium |
| 5 | `venue_sim_test.mjs` | The conditions of the party: WebKit engine, LINE in-app UA, 400 kbps, a dead request + retry, offline reload, triple tap, a fake photo, 320 px, CSP | WebKit + Chromium |
| 6 | `prod_smoke.mjs` | The live album loads in Chromium *and* WebKit, album + card render, 0 CSP violations | network |
| 7 | `prod_test.py --skip-upload` | 31 endpoint contracts on the live host (headers, 400/403/410/413/415/429, CORS, range, traversal) | network |
| 8 | header check in the runner | All six security headers on both the document and `/api/config` | network |
| 9 | `cover_flash_test.mjs` | A first visit shows an empty name line, never a placeholder; a refresh paints the cached names before the config answers | Chromium |
| 10 | `shoot_tab_shots.mjs` | Production evidence after a copy/layout change: box insets, the purpose card, the expiry line, the download swatches | network |
| 11 | `npm run test:security` | 42 cases across four throwaway local servers: boundaries, read ceiling, upload limiter, closed upload window, plus stored XSS | Chromium + local wrangler |
| 12 | `cover_wrap_check.mjs` | The cover invitation on seven phone widths: line count, the width of every line, and whether the last line is a fragment | Chromium |
| 13 | `user_explore.mjs` | Plays a guest end to end on production: name gate, one-word name, text-not-markup, reload, empty album, search, back button, long card name, landscape, 150% text, HEIC refusal, one real upload (then purged) | Chromium |
| 14 | `rec_permission_test.mjs` | Camera permission fallbacks: everything denied shows the panel (and hands over to the phone camera), a blocked microphone still opens the recorder silently, and the fallback opens the native capture input | Chromium |
| 15 | `name_required_check.mjs` | Live check of the name gate: empty is refused, one name unlocks, the label reads ชื่อ | network |
| 16 | `name_dupe_test.mjs` | Two photos under สมชาย, then a third guest typing สมชาย is offered "สมชาย 2" and is never renamed without agreeing; a unique name is left alone | Chromium |
| 17 | `device_version_matrix.mjs` | 11 Android/iOS profiles (320-430px, DPR 2-3): cover wrap, name gate, album, card download, plus a feature table per profile | Chromium + WebKit |
| 18 | `font_control_test.mjs` | Text-size control on production: three buttons, four steps, the largest step does not overflow, the choice survives a reload, reset returns to 16px | network |
| 19 | `drive_purge_before.py` | Archive hygiene: lists the couple's Drive folder through `/api/sync?list=1`, deletes only files created before a cut-off through `?deleteIds=`, and re-lists to prove nothing older remains | network |

## Network matrix (the owner's three open questions)

`scripts/network_matrix.mjs` runs the real production URL in a fresh browser
context (service worker installs during the run, exactly like a guest's first
visit) at four connection profiles, on a 360 x 780 / DPR 2.25 Android Chrome
profile — the same class as the handset in the defect screenshots.
| profile | down | RTT | framed preview | re-pick | card assets | page |
|---|---|---|---|---|---|---|
| 3G | 400 kbps | 400 ms | **271 ms** | 0 ms | 12 KB | 303 KB |
| Slow 4G | 1.6 Mbps | 150 ms | 258 ms | 0 ms | 12 KB | 485 KB |
| Fast 4G | 9 Mbps | 70 ms | 323 ms | 0 ms | 12 KB | 488 KB |
| WiFi | 30 Mbps | 20 ms | 260 ms | 0 ms | 12 KB | 488 KB |

Before (deploy `5ceaef50`, ornaments warmed at boot, preview from the original):
| profile | framed preview | card assets |
|---|---|---|
| 3G | 16 691 ms | 194 KB |
| Slow 4G | 2 756 ms | 194 KB |
| Fast 4G | 276 ms | 194 KB |

Two fixes produced that: the preview now renders from the thumbnail that is
already decoded (the full-size download is only for the download), and the six
ornaments are no longer warmed at boot — one is warmed, the rest are cached the
first time they are actually used.

Run it with `npm run test:network` (≈4 minutes, the 3G profile dominates).

## The guest journey (end to end, on the live album)

`npm run test:journey` runs the whole thing the way a guest does, on a 360 px
Android profile over Slow 4G, and keeps a screenshot of every step in
`%TEMP%\opencode\journey\`:
| step | what a guest sees | measured |
|---|---|---|
| open | first screen with the couple's names | 2.8 s |
| tap ถ่ายรูป with no name | the field is focused and the reason is shown, nothing opens | 0.8 s |
| type a full name | the camera button unlocks | 0.4 s |
| pick a 4.2 MB photo | review strip with the photo | 1.3 s |
| upload | the photo lands in the album | 17.1 s (Slow 4G, 750 kbps up) |
| search own name | the photo is there | instant |
| pick a frame | framed preview | 1.8 s |
| download | a 4.3 MB PNG arrives | 1.8 s |
| thank-you card | 6 frames, one message in TH/EN, 1.1 MB PNG | 5.2 s |

It uploads one photo and **deletes it again** at the end (with the backup step
in `delete_test_items.py`), so running it does not leave test data behind.
Pass `--keep` to inspect the photo in the album first.

## Manual suites that are not in the runner
| Suite | Why not automated here |
|---|---|
| `backup_rehearsal.py` | Downloads and re-uploads 4.6 MB; run it on purpose: `python scripts/backup_rehearsal.py` (writes `_backup/rehearsal/`) |
| `upload_guard_test.py`, `exif_test.py` | They need a local server with a low `UPLOAD_MAX`; run them by hand after touching `handleUpload` |
| `format_test.mjs` | A **real HEIC** converts and is stored as JPEG (first bytes `ff d8 ff`); an iPhone `.mov` clip is refused with a message |
| `storage_full_test.mjs` | The 507 path fired with `SIMULATE_STORAGE_FULL=1`: message shown, nothing stored |
| `heavy_album_test.mjs` | 1 201 items on a Pixel 5 with 4x CPU throttling and Slow 4G: first tile, paging, heap, broken images |
| `guards_test.mjs` | Two phases: `rate` needs a server with `UPLOAD_MAX:2` (the 429 must say "wait a moment", with a `retry-after`); `ui` needs a normal cap and `VIDEO_BUDGET_MB:1` (a clip is refused once the budget is spent, the in-app notice appears for a LINE user agent and not for Safari, and a search reaches a photo that lives on a later page) |
| `delete_test_items.py` | Destructive. Always `--dry-run` first |

## Deliberately not covered

A real phone is still the only way to test the camera, iOS HEIC decoding and the
share sheet. The venue simulation reproduces everything around those three, and
says so in its own header rather than implying more.

## CI

`.github/workflows/ci.yml` runs tiers 1–2 plus `node --check` and a
`wrangler deploy --dry-run` on every push. Tiers 3–5 need a browser and a server,
so they stay local (or move to a self-hosted runner later).

## Cover names and the purpose card (2026-11-20)

The cover h1 used to carry a demo couple as static text, so every refresh painted
those names before `/api/config` answered. The markup is now empty, `.names` keeps
the line height, and the last successful config is cached in `localStorage` under
`cover_cache` (keyed by event code) so a refresh paints the real names instantly.
`cover_flash_test.mjs` proves both halves: first visit early = empty string,
refresh early = the couple's names.

## Security suite

Two commands, built from the Cloudflare `security-audit-skill` and its attack
classes. Every case names a trust boundary and the result that boundary must
produce, so a failure is a defect, not a checklist deviation.

```bash
npm run test:security        # 42 cases, four local phases, about 60 s
npm run test:security:prod   # 10 cases, read-only, against the live album
```

### Why three phases
| phase | state | variables | cases |
|---|---|---|---|
| A | fresh | `READ_BUDGET_DAY=12` | XSS1 + S01–S26 (writes a few objects) |
| B | fresh | `READ_BUDGET_DAY=5` | B01–B06, the read ceiling asserted exactly |
| C | fresh | `UPLOAD_MAX=5`, `UPLOAD_WINDOW_S=60` | G01–G05, the upload limiter and burst safety |
| D | fresh | `UPLOAD_UNTIL=2020-01-01` | U01–U05, the closed upload window: sending refused, reading still works |

The read counter is per UTC day inside the Durable Object, so it can only be
asserted exactly on a fresh state. The upload limiter only becomes reachable when
its ceiling is small. And the S-series writes objects. Hence one wiped state
directory, one server and one variable set per phase, each on a **port the OS
hands out** — fixed ports collided with `workerd` processes left behind by earlier
runs, which accept a connection and never answer, making a healthy server look dead.

### Cases
| case | boundary | expects |
|---|---|---|
| S01–S03 | anonymous to API | no code / wrong code refused (403) |
| S04–S06 | guest A to guest B's media | a reused id is refused (412 `precondition_failed`) and the stored bytes are unchanged |
| S07–S09 | bytes vs declared type | HTML or SVG renamed to PNG/MP4 refused (415) |
| S10–S12 | upload parameters | path separator in id, over-long ext, unknown kind → 400 |
| S13–S15 | media route | POST /i/ 405, four traversal shapes never 200, unknown key 404 |
| S16–S17 | request limits | a real 13 MB body → 413; chunked without length → 411 |
| S18–S19 | operator token | query token 403, header token accepted |
| S20 | diagnostics fetch | a foreign URL falls back to the allowlisted host |
| S21–S22 | headers and CORS | six headers on document and API, preflight 204 |
| S24–S26 | destructive verbs | no delete on upload (405), purge needs the token (403), purge is POST-only (405) |
| B01–B06 | read budget | exactly N reads pass, N+1 is 429 with `retry-after`, `/api/page` shares it, `/i/` is not blocked |
| G01–G05 | abuse behaviour | limiter fires at the ceiling with `too_fast`, 20 concurrent reads never 5xx, a second client address gets its own allowance |
| XSS1 | guest name to DOM | an `<img onerror>` name never executes and renders as text |
| U01–U05 | upload window | after the cutoff `canUpload` is false, upload answers 410 `upload_closed`, list and the page still answer 200 |
| P01–P10 | live host | auth, headers, traversal, method and token checks, read-only |

Each run writes `docs/reports/security-<stamp>.md` with the per-case lines. The
runner purges what it created, stops every server it started, and wipes its state
directory per phase.