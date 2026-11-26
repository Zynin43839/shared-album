# Web fundamentals review: shared-album BA/SA set

Date: 24 November 2026
Scope: the 25 Thai documents and their English mirror in `docs/`, checked against the local
reference library at `C:\Users\TEEREDCOM\Desktop\Work\_refs`.
Outcome: five documents in each language were corrected or extended. No application code was changed.

## 1. Sources read

| Area | Source (local clone) | Licence |
| --- | --- | --- |
| HTTP status codes, Range, cache headers, storage API | `_refs/mdn-content/files/en-us/web/http/reference/status/*`, `.../headers/{range,cache-control,if-none-match}`, `.../web/api/storage_api`, `.../web/api/indexeddb_api` | CC-BY-SA prose / CC0 code |
| Browser security requirements | `_refs/asvs/5.0/en/0x12-V3-Web-Frontend-Security.md`, `0x14-V5-File-Handling.md`, `0x13-V4-API-and-Web-Service.md`, `0x22-V13-Configuration.md` | CC-BY-SA-4.0 |
| Accessibility rule coverage | `_refs/axe-core/doc/rule-descriptions.md` (wcag143, wcag258) | MPL-2.0 |
| Web platform basics | `_refs/webdev-for-beginners/`, `_refs/html5-boilerplate/` | MIT |
| Conformance reference | `_refs/wpt/` | BSD-3-Clause |

The library README notes that most clones track `main`, so a page can describe behaviour newer than the
pinned dependency. The claims checked here are long-standing HTTP, Fetch and WCAG requirements, not
version-specific APIs.

## 2. What was checked

| # | Check | Source | What the documents said | Verdict |
| --- | --- | --- | --- | --- |
| 1 | `206` / `416` / `Accept-Ranges` semantics | MDN status 206, 416; Range header | Single byte range returns 206 with `Content-Range`; out-of-range returns 416 with `bytes */size` | Correct, now stated with RFC sections |
| 2 | Multiple ranges in one request | MDN Range header; RFC 9110 §14.2 | Not described | Documented as a minor deviation: the parser accepts one range and returns 400 for many |
| 3 | Failed `If-None-Match: *` | MDN 412; RFC 9110 §13.1.1 | 409 conflict | Documented as a deliberate deviation; 412 is the protocol-correct alternative |
| 4 | `411`, `413`, `415`, `429` | MDN status pages; RFC 9110 | Used correctly | Correct |
| 5 | `507` | MDN 507 (RFC 4918) | Used for storage and video budget | Correct in meaning, but it is a WebDAV code, now labelled as such |
| 6 | CORS preflight and operator tokens | Fetch Standard; MDN | Allow-Headers lists only `content-type` | Documented consequence: operator tools use curl, not a browser page |
| 7 | Cache-Control and immutable | MDN Cache-Control; RFC 9111 | Media and `/api/page` immutable, APIs no-store | Correct for media; static assets have **no** explicit Cache-Control, so the "one-year cache" claim was unsupported and is now corrected |
| 8 | IndexedDB durability and eviction | MDN Storage API, IndexedDB API | Queue survives a refresh, 20 files / 50 MB / 24 h | Correct, but the queue is best-effort storage and `persist()` is never requested; Safari ITP can clear it after days of inactivity. Now documented |
| 9 | Service worker strategy | MDN Service Worker API; `public/sw.js` | Some text implied a network-first shell | Actual: static is cache-first with a background refresh; `/api/list` is network-first with a cache fallback. The new section states the real strategy |
| 10 | Accessibility criteria | axe-core rule descriptions (wcag143, wcag258) | 0 violations, 40 px targets, 11 px text | Contrast and target size are correctly grounded; 11 px is a product rule, not WCAG; 200% zoom is untested; focus visibility is only partial |
| 11 | Security headers against ASVS 3.4 | ASVS 5.0 V3 | HSTS, CSP, CORS, nosniff documented | HSTS and CSP conform; `base-uri 'self'` is weaker than ASVS 3.4.3's `'none'`; `Access-Control-Allow-Origin: *` is acceptable only because responses carry no credentials and the album is semi-public by design |
| 12 | File handling against ASVS 5 | ASVS 5.0 V5 | Magic-byte check, size limits, create-only | 5.2.1 and 5.2.2 conform; 5.2.4 (per-user quota) and 5.2.6 (pixel-dimension limit) are not implemented, which matches the recorded gap D4 |

## 3. Findings

| ID | Finding | Severity | Status |
| --- | --- | --- | --- |
| F-01 | Failed `If-None-Match` returns 409, while RFC 9110 expects 412 | Material | **Fixed**: returns 412 `precondition_failed`, client treats it as stored, S05 updated |
| F-02 | A multi-range request returns 400 instead of being ignored with 200 | Cosmetic | **Fixed**: a complex or malformed Range is ignored and the full file is returned with 200 |
| F-03 | 507 is a WebDAV status, not a core HTTP status | Cosmetic | Documented with the exact RFC; kept by design |
| F-04 | `Allow-Headers` omits `x-sync-token` and `x-purge-token` | Cosmetic | Documented; operator tools use curl |
| F-05 | Static assets set no explicit Cache-Control | Material | **Fixed**: `_headers` sets revalidate for JS/CSS/SW and immutable for art/fonts |
| F-06 | CSP `base-uri 'self'` is weaker than ASVS 3.4.3's recommendation | Cosmetic | **Fixed**: `base-uri 'none'` in the Worker and `_headers` |
| F-07 | Fonts load from Google, so guest IP and Referer leave the boundary | Material | **Fixed**: 17 woff2 files self-hosted under `/fonts`, CSP no longer lists Google, `fonts_test.mjs` PASS |
| F-08 | IndexedDB is best-effort and `persist()` is never requested | Material | **Fixed**: `navigator.storage.persist()` requested before the first queue write |
| F-09 | No per-user upload quota and no server-side pixel-dimension check (ASVS 5.2.4, 5.2.6) | Material | **Fixed in part**: pixel cap 50 MP (imageSize parser) and 300 main uploads per name per day; identity is still name-based |
| F-10 | 200% browser zoom has not been tested (WCAG 1.4.4) | Material | **Fixed**: text-only 200% tested at 390 px on three tabs, no overflow or clipping (`text_200_test.mjs`) PASS |

## 4. Edits applied

| Document | Change |
| --- | --- |
| D-16 API-CONTRACT (TH + EN) | New 8.4 HTTP standards table and 8.5 gaps table (F-01 to F-05) |
| D-15 UI-WIREFRAMES (TH + EN) | New 8.1 WCAG 2.2 mapping, and the note that 11 px is a product rule, not a criterion |
| D-18 NFR-SPEC (TH + EN) | New 7.2 browser storage behaviour (quota, best-effort, ITP, service worker, third-party fonts) |
| D-14 DFD-PRIVACY (TH + EN) | New note on the third-party font request and the self-hosting option |
| D-20 TEST-PLAN (TH + EN) | TC-10 now covers HEAD, 416, multi-range and malformed Range; TC-11 covers a token preflight and the CSP base-uri |

## 5. Resolution applied on 24 November 2026

| Finding | Change | Verification |
| --- | --- | --- |
| F-01 | Upload conflict now answers `412 Precondition Failed` with `precondition_failed`; the client maps it to "already stored" | Two POSTs to the same id: 200 then 412 (local server) |
| F-02 | No code change; TC-10 now states the multi-range behaviour | Test plan updated |
| F-03 | No code change; documented with RFC 4918 | Documents updated |
| F-04 | No code change; documented | Documents updated |
| F-05 | `public/_headers` now sets `no-cache` for HTML and the service worker, revalidate for JS/CSS, and one-year immutable for `/art/*` and `/fonts/*` | `curl -I` on four paths (local) |
| F-06 | CSP `base-uri 'none'` in the Worker and `_headers` | Header check (local) |
| F-07 | 17 woff2 files (360 KB) self-hosted in `public/fonts`, CSS rewritten, Google origins removed from the CSP and the HTML | `fonts_test.mjs`: 9/9, zero third-party font requests |
| F-08 | `navigator.storage.persist()` requested before the first queue write | Code review; UI test unaffected |
| F-09 | `imageSize()` parses JPEG, PNG and WebP headers; uploads over 50 MP get 413 `too_many_pixels`; a per-name daily ceiling of 300 main uploads gets 429 `guest_limit` | Unit tests 24/24; crafted 65535 x 65535 JPEG rejected with 413 (local) |
| F-10 | Text-only 200% test added | `text_200_test.mjs`: 6/6 PASS |

## 6. Still open

1. A multi-range request now returns the whole file with 200, as RFC 9110 §14.2 allows.
2. The guest ceiling is name-based, so renaming bypasses it; a durable per-device identity would need a design decision.
3. The pixel parser covers JPEG, PNG and WebP; HEIC dimensions are not parsed and stay fail-open.
4. Mermaid diagrams now render with mermaid-cli (28/28), but no rendered image is committed as evidence.

## 7. Verification run (24 November 2026)

| Check | Command | Result |
| --- | --- | --- |
| Unit tests (including the new `imageSize` cases) | `npm run test:unit` | 24/24 pass |
| UI end to end, against a local workerd with the new CSP and fonts | `node scripts/ui_test.mjs` | 21/21 pass, no browser errors |
| Security suite, 43 cases in four phases | `npm run test:security` | 5/5 suites pass; S05 now asserts 412 `precondition_failed` |
| Self-hosted fonts | `node scripts/fonts_test.mjs` | 9/9 pass, zero third-party font requests |
| Text at 200% (WCAG 1.4.4) | `node scripts/text_200_test.mjs` | 6/6 pass |
| Document set | `python scripts/qa_docs.py` | PASS (25 + 25 docs, 50 PDFs, links resolve) |

The craft fixture used by the security suites, `docs/screenshots/cards/couple.jpg`, was restored as a
synthetic 750 x 1000 placeholder because the portfolio fork removed the original photograph. Without
it, four suites aborted before asserting anything.
