# RISK ANALYSIS — failure simulation, trade-offs, decisions

Written 2026-11-18. Purpose: before any deploy, list how this system breaks, separate our bugs from
platform limits, and put a price next to every mitigation so the owner can choose.

Rule applied: *Design for Failure* and *Root Cause Before Editing* (global AGENTS.md).

Legend — **Cause**: `O` = our logic, `P` = platform/tool limit (documented, cannot be coded away).
**Status**: `closed` = mitigated and verified, `open` = needs a decision or work.

---

## 0. What the simulation varied
| Dimension | Values exercised |
|---|---|
| Guests | 1 → 650 |
| Files per guest | 1 → 20 |
| File size | 8 KB → 80 MB |
| Network | good, slow uplink, dropped mid-body, offline |
| Concurrency | 1 → 200 parallel uploads |
| State | fresh, mid-upload refresh, two devices one name, expired link, full storage |
| Operator | wrong code, stale cursor, deploy mid-event, two dev servers at once |

---

## 1. Phone and browser
| # | Failure | Cause | Status | Fix / evidence |
|---|---|---|---|---|
| 1.1 | Photo taken, then the browser is killed before upload | O | closed | Files park in the IndexedDB queue (20 files / 50 MB, 24 h TTL); the pending banner offers "ส่งตอนนี้". Verified by `queue_test` (11/11). |
| 1.2 | iPhone refuses to play a clip | P+O | closed | Cause was ours: `/i/` answered 200 for every request, Safari needs 206. `parseRange` added; production returns `206 bytes 0-99/692` (D50). |
| 1.3 | HEIC/TIFF uploads fine but shows blank in some browsers | P | open | The Worker accepts the bytes, but not every browser can render HEIC. Trade-off below (D-A). |
| 1.4 | LINE in-app browser breaks the service worker | P | closed | The SW is deliberately not registered inside `Line/` UA. |
| 1.5 | Camera permission denied | O | closed | Explicit message + "choose from library" fallback (ui_test asserts the text). |
| 1.6 | Device storage almost full → queue write fails | O | closed | 80% quota guard + message; the file stays in the page until the guest frees space. |
| 1.7 | Double tap on "อัปโหลด" | O | closed | Upload button disabled while a batch runs; per-item state machine. |
| 1.8 | Refresh mid-upload | O | closed | Queue is durable; `restoreQueue()` resumes and toasts "กู้คืน n ไฟล์". |

## 2. Network
| # | Failure | Cause | Status | Fix / evidence |
|---|---|---|---|---|
| 2.1 | Upload times out on venue wifi | O | closed | 3 retries with backoff, then the file is kept locally with a plain-language message. |
| 2.2 | Request body cut mid-flight | O | closed | Server validates `content-length`; client retries the same id (idempotent by key). |
| 2.3 | Slow first paint on 4G | O | closed | Page 15 photos + bundled thumbs: first album open went 15 → 4 requests. |
| 2.4 | Two devices, same guest name | O | open | Names are not unique per device; the album shows both. Acceptable, but it is why the duplicate-name nudge exists. |

## 3. Worker / API
| # | Failure | Cause | Status | Fix / evidence |
|---|---|---|---|---|
| 3.1 | 100,000 requests/day exhausted | P | open | Measured: open = 4 requests first, 1 repeat (SW). 650 guests × 5 pages ≈ 39k–78k. Above that the platform answers 429/5xx; there is no code fix. Trade-off D-B. |
| 3.2 | CPU limit 10 ms exceeded | P | closed | `/api/page` measured median 4 ms, p90 8 ms after replacing the stream re-enqueue with blob concatenation. |
| 3.3 | 50 subrequests per invocation | P | closed | Drive sync capped at 24 objects/run (25 + token fetch = 51 > 50). |
| 3.4 | Stale R2 cursor returns 500 | O | closed | `handleList` retries without the cursor and returns a fresh first page. |
| 3.5 | Two writes to one key | O | closed | R2 answers 412 `precondition_failed`; the client retries with a new id. |
| 3.6 | Bad event code | O | closed | 403 + a message that says to rescan the QR (no error codes shown). |
| 3.7 | Album expires mid-event | O | closed | `EXPIRES_AT` 2026-12-29; 410 with its own screen. |
| 3.8 | Non-browser UA blocked by Cloudflare (1010) | P | closed | All test scripts send a browser UA. |

## 4. Storage
| # | Failure | Cause | Status | Fix / evidence |
|---|---|---|---|---|
| 4.1 | 13,600 objects ≈ 12.6 GB > 10 GB free | P | open | Overage ~5.6 THB/month, already accepted by the owner. Not a defect. |
| 4.2 | R2 rejects a write when full | O | closed | `storage_full` → 507 → plain message "อัลบั้มเต็มพื้นที่แล้ว แจ้งเจ้าภาพ". |
| 4.3 | Test data visible to guests | O | open | `clean_album.py --all --yes` before the event; needs the owner's go-ahead (destructive). |

## 5. Logic and product
| # | Failure | Cause | Status | Fix / evidence |
|---|---|---|---|---|
| 5.1 | Guest name duplicated | O | closed (v2) | Name field requires first + surname before the camera unlocks; a repeated *first* name offers a one-tap label (`สมชาย ใ.`). |
| 5.2 | Search finds nothing because the photo is on a later page | O | **open — needs decision** | Search filters the loaded buffer only. Guest may think the photo is lost. Options in D-C. |
| 5.3 | Photo "moved to the end" | O | open | Newest-first ordering means an older upload sinks as the event goes on; the footnote now says so and points to search. |
| 5.4 | ZIP "ทั้งหมด" packs only the loaded buffer | O | open | It streams what is in `state.items` (~60–96). A guest expecting 7,500 files gets ~60. Needs a decision (D-D). |
| 5.5 | Card text too long on the tall frame | O | closed | Message anchored under the date; the photo yields down. Verified with an 89-char blessing. |
| 5.6 | Thai line break splits a syllable | O | closed | `Intl.Segmenter` at word granularity. |

## 6. Operator
| # | Failure | Cause | Status | Fix / evidence |
|---|---|---|---|---|
| 6.1 | Two `wrangler dev` on port 8787 | O | closed (today) | Caused a 20 s timeout and a phantom "server down". Always check the listener before starting; kill by owning PID. |
| 6.2 | Deploy while guests are uploading | O | open | A deploy replaces the Worker but R2 keeps writes in flight; the client retries. No data loss observed, not yet exercised on purpose. |
| 6.3 | Wrong `EVENT_CODE` pushed to production | O | closed | Code lives only in the gitignored `wrangler.prod.toml`; `gen-prod-config.mjs` refuses when a secret is missing. |
| 6.4 | Drive token expires in 7 days (Testing app) | P | open | Re-authorise before 23 Nov; documented in D19/D57. |

---

## 7. Trade-offs to decide

### D-A. HEIC and exotic formats
- **Options**: (1) accept as-is; (2) transcode on the phone to JPEG before upload (costs a few seconds per photo, breaks "original quality"); (3) reject non-JPEG with a clear message.
- **Cost/benefit**: (2) guarantees display, loses the original; (1) keeps everything, some images may appear blank in rare browsers.
- **Recommendation**: (1) for the event, (2) as a follow-up toggle.

### D-B. Request budget
- **Options**: (1) stay free and cap the album at ~5 pages/guest; (2) Workers Paid $5 (no daily cap); (3) R2 custom domain (~350–450 THB/yr) to take media off the Worker.
- **Cost/benefit**: (3) removes the biggest consumer (image traffic) for the price of a domain; (2) removes the cap but media still runs through the Worker.
- **Recommendation**: (3) after the event; (1) is enough for 650 guests at 1–3 pages.

### D-C. Name search scope — **the one that can mislead a guest**
- **Options**: (1) search the loaded buffer, with a visible note ("ค้นหาในภาพที่โหลดแล้ว"); (2) search keeps loading pages until found or 3 pages fetched (costs 1–3 requests per search, improves hit rate); (3) no search, only "ของฉัน" filter.
- **Cost/benefit**: (2) is the only option where "ค้นหาชื่อแล้วเจอ" is almost always true; it costs up to 3 requests per search, which at 650 guests × 2 searches is ~3.9k requests — 4% of a day's budget.
- **Recommendation**: (2) with a 3-page cap, then the note.

### D-D. ZIP scope
- **Options**: (1) keep "what is loaded" and rename the button to "ดาวน์โหลดภาพที่เห็น"; (2) fetch every page first, then zip (slow, many requests, 4 GB cap).
- **Cost/benefit**: (2) is honest to the label but a 7,500-file ZIP exceeds the 4 GB / 65,535-entry limits anyway.
- **Recommendation**: (1) rename + a line explaining the cap.

### D-E. Duplicate names with no table reference
- **Options**: (1) label suggestion only (current); (2) also allow a free note ("เพื่อนเจ้าบ่าว") appended.
- **Cost/benefit**: (2) adds a field on a screen meant to be short.
- **Recommendation**: (1), with the note typed inline if the guest wants.

---

## 8. Local gate before deploy (must all pass here first)

1. `npm run test:unit` 30/30
2. `node scripts/ui_test.mjs` 22/22
3. `node scripts/card_test.mjs` 20/20 against the local host
4. `node scripts/narrow_screen_test.mjs` PASS at 320 px
5. `python scripts/check_thai.py` PASS
6. Manual: name gate blocks capture until first+surname; duplicate nudge appears; search + "ของฉัน" work; footnote text reads correctly
7. One forced failure drill: stop the network mid-upload → file stays in the queue → retry succeeds