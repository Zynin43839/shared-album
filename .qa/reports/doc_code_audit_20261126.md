# Code vs documents audit — 26 Nov 2026

Scope: does the 25-document set (TH + EN) describe the code that is actually deployed, and are the
problems found so far all written down with symptom, cause, fix and evidence?

Method: every claim below was read in the file named, at the line named. Code facts come from
`src/worker.js` (1,500 lines, read in the regions cited), `public/app.js` (error copy table,
`explainError`), `public/sw.js`, `tests/guard.test.mjs`, `scripts/security_runner.mjs` (291 lines,
read in full), `scripts/security_test.py` (case ids counted) and both `wrangler*.toml`.

## Verdict

| Area | Result |
|---|---|
| Operational numbers (caps, sizes, windows) | **agree** with the code and the deployed vars |
| Case counts and test totals quoted in documents | **do not agree** (43 vs 42; 21/22 and 24/29 mixed) |
| API contract vs code | **5 mismatches**, two of them material |
| Guest-facing copy table vs code | **7 of 17 codes undocumented** |
| Defect register vs work done on 26 Nov | **5 items missing** |
| Generated security report metadata | **mislabels itself** (says 3 phases, runs 4) |

No file was edited for this audit. Every finding names the exact place to change.

## A. Numbers quoted in documents

| # | Claim | Where | Code truth | Class |
|---|---|---|---|---|
| A1 | "43 เคสความปลอดภัย" / "43 security cases" | 21 occurrences in 13 files: `docs/00-case-study/CASE-STUDY.md:80`, `docs/en/.../CASE-STUDY.md:94`, `docs/05-quality/TEST-PLAN.md:86,95`, `docs/en/05-quality/TEST-PLAN.md:77`, `docs/06-delivery/GLOSSARY.md:95`, `docs/06-delivery/ROADMAP.md:191`, `docs/06-delivery/CHANGE-REQUEST-LOG.md:130`, `docs/TESTING.md:29,126`, `docs/apply/CASE-STUDY-BA-SA.th.md` ×5, `.en.md` ×3, `docs/portfolio/BRIEF.md:23` | 25 S cases (`security_test.py`, S23 absent) + XSS1 + B 6 + G 5 + U 5 = **42**; `security_runner.mjs:181,195,208,222` | Material |
| A2 | Deck slide 8: "unit 24/24 · security 5/5 ชุด (43 เคส) · UI 21/21" | `output/presentation/shared-album-portfolio.pptx` slide 8 | 29/29 (`SESSION_HANDOFF.md:223`), 42 cases, 22/22 (`:224`) | **Blocking** (application artefact) |
| A3 | Brief line 23 says 43 cases while line 55 of the same file says 29/29 and 22/22 | `docs/portfolio/BRIEF.md:23` vs `:55`; same in `BRIEF.en.md` | as A2 | **Blocking** |
| A4 | "unit 22 จาก 22, UI 21 จาก 21, security 43 เคส" as the M2 milestone (17 Nov 2026) | `docs/06-delivery/ROADMAP.md:191` | dated milestone; the same document demands in M5 that numbers match the register (`:194`) | Cosmetic |

Derivation note so the next session does not re-count: `security_runner.mjs` runs five suite runs
(XSS1, S-series 25, B 6, G 5, U 5), which is why "5/5 suites" is right and "43 cases" is not.

## B. API contract vs code

| # | Document says | Code does | Where | Class |
|---|---|---|---|---|
| B1 | `412` for `empty_bucket` on `/api/limits` | `{ "error": "empty_bucket" }, 409` | doc `docs/04-design/API-CONTRACT.md:468`; also `docs/en/04-design/API-CONTRACT.md` §6.7; code `src/worker.js:1402` | Material |
| B2 | Global status table in the same document says `409` for the same case | — | `docs/04-design/API-CONTRACT.md:93` | Material (self-contradiction; the 26 Nov "409 → 412" sweep over-corrected this one row) |
| B3 | `/i/<key>` status table has no `410` row | `410 {"error":"expired"}` after `EXPIRES_AT` | doc `docs/04-design/API-CONTRACT.md:498-507`, EN equivalent; code `src/worker.js:1432` | Material |
| B4 | TH 429 row lists `too_fast`, `too_busy`, `guest_limit`, `too_many_attempts`; EN 429 row lists only `too_fast`, `too_busy` | all four exist | `docs/04-design/API-CONTRACT.md:100` vs `docs/en/04-design/API-CONTRACT.md:105`; code `src/worker.js:1151,1175,1219,36` | Material (bilingual parity) |
| B5 | `410` body for upload/list/page is `{ "expired": true }` | `/api/config` returns `{expired:true}`; upload, list, page and `/i/` return `{"error":"expired"}` | `docs/04-design/API-CONTRACT.md:215,284,331`; code `src/worker.js:1051,1074,1217,1302,1432` | Material |

## C. Guest-facing copy table vs code

`public/app.js:574-634` defines 17 codes. `docs/04-design/UI-WIREFRAMES.md:416-427` documents 10
rows. Missing from the table: `expired`, `quota`, `guest_limit`, `heic_unreadable`, `hevc_clip`,
`bad_id`, `length_required`. `guest_limit` is the one added on 26 Nov (P2-7) and it carries
behaviour the table must state: no retry button, the file stays on the phone.

| # | Finding | Where | Class |
|---|---|---|---|
| C1 | Copy table covers 10 of 17 codes | `docs/04-design/UI-WIREFRAMES.md:416`, EN equivalent | Material |
| C2 | FR-17 traceability sends the reader to "QA-REPORT §4" for the 410/429/507 copy table, but §4 is a validation-message table and contains none of those codes | `docs/02-requirements/TRACEABILITY-MATRIX.md:60`; `docs/QA-REPORT.md` §4 | Material (broken trace) |

## D. Defect register completeness

`docs/05-quality/TEST-PLAN.md` §11 holds 12 defects (8 real-condition + 4 bad-input). The 26 Nov
session fixed or decided five more items that never reached that register:

| # | Item | Evidence it exists | In §11? | Class |
|---|---|---|---|---|
| D1 | A refused read spent the daily budget, so a polling client could not recover before UTC midnight | `src/worker.js:858-867`; test `tests/guard.test.mjs:55-75`; probe 3×200 then 17×429 (`SESSION_HANDOFF.md:227`) | no | Material |
| D2 | `guest_limit` shared the congestion copy, so a per-guest quota looked like "many people are sending" | `public/app.js:604-610`; `SESSION_HANDOFF.md:207` | no | Material |
| D3 | A shared `/i/` link outlived `EXPIRES_AT` (media bytes stayed readable through the proxy) | fixed `src/worker.js:1430-1432`; recorded in `docs/SECURITY.md:104` and `docs/RETENTION.md:7` but not as a defect | no | Material |
| D4 | `/api/limits` compared the token with `===` instead of the constant-time helper | `src/worker.js:1368` uses `safeEqual`; `SESSION_HANDOFF.md:210` | no | Minor |
| D5 | Dead shell files (`zip.js`, `text.js`) were precached in the service worker | `public/sw.js:19-32`; `SESSION_HANDOFF.md:209` | no | Minor |

Also missing: TC-07 (`docs/05-quality/TEST-PLAN.md:223`) does not assert "a refused read does not
spend budget", which is the behaviour D1 changed. The unit test asserts it; the documented test
case does not, so the document does not lock the fix.

## E. Internal contradictions and evidence quality

| # | Finding | Where | Class |
|---|---|---|---|
| E1 | Same document gives 409 and 412 for one case | B1/B2 above | Material |
| E2 | Same brief gives 43 cases and 29/29 | A3 | Blocking |
| E3 | `security_runner.mjs` writes "3 phases" and lists A/B/C in every report, but the runner executes A/B/C/D | `scripts/security_runner.mjs:243,247` vs `:275-279`; the 24 Nov report shows 5 rows under a "3 phases" title | Cosmetic (evidence metadata) |
| E4 | `docs/TESTING.md:29` says "four throwaway local servers" (right) while its own count "43" is wrong (A1) | `docs/TESTING.md:29` | Material (same row) |

## F. What does agree (checked, not assumed)

| Claim | Code / var |
|---|---|
| 2,000 uploads / 5 min / IP, fail-open | `src/worker.js:721-722`; `wrangler.toml` |
| 300 main uploads per name per day, released on 412/507 | `src/worker.js:774,1195-1206`; `API-CONTRACT.md:518` |
| 40,000 reads per day; `/api/list` and `/api/page` only, not `/i/` | `src/worker.js:1219,1304`; `NFR-SPEC.md:187`; `SECURITY.md:96,101` |
| 30 failed secrets / 5 min / IP, 300 s block, constant-time compare | `src/worker.js:1002,1010,978`; `wrangler.toml` |
| 50 MP pixel cap, 12 MB photo, 80 MB video | `src/worker.js:1132`; `wrangler.toml` |
| 360 px thumbnails, 200 KB part cap, 620 KB bundle | `src/worker.js:13,1294,1298` |
| `/api/sync` does not check its method, and the document says so | `src/worker.js:362`; `API-CONTRACT.md:343-344` |
| `/i/` needs no event code and is read-only | `src/worker.js:1421-1429`; `API-CONTRACT.md:59` |

Not covered by this audit, and stated so it is not assumed: the frontend rendering paths, the card
renderer, and the Drive archive code were not opened; the audit covers the API surface, the guard,
the copy table, the cache list and the test runners.

## Resolution (same session, 26 Nov 2026)

| Finding | What changed | File |
|---|---|---|
| A1 (43 cases) | Replaced with 42 in 13 files; the two dated mentions (M2 milestone, CR log) keep 43 with the date and the current count beside it | `CASE-STUDY`, `TEST-PLAN`, `GLOSSARY`, `ROADMAP`, `TESTING`, `apply/*`, `BRIEF*` |
| A2/A3 (deck and brief disagree) | Deck regenerated from the builder: 29/29, 42, 22/22, date 26 Nov; brief line 23 now 42 | `scripts/build_portfolio_deck.py`, `BRIEF*.md` |
| A4 | Dated milestone annotated instead of rewritten | `ROADMAP` TH/EN |
| B1/B2 (`empty_bucket` 409 vs 412) | TH §6.7 corrected to 409, matching the code and the EN doc | `API-CONTRACT` TH |
| B3 (`/i/` 410 missing) | 410 row added to the media status table | `API-CONTRACT` TH/EN |
| B4 (EN 429 row) | Added `guest_limit` and `too_many_attempts` | `API-CONTRACT` EN |
| B5 (410 bodies) | Global row now splits config/list/page (`expired: true`) from upload//`/i/` (`error: expired`), verified line by line against `src/worker.js:1051,1074,1217,1302,1432` | `API-CONTRACT` TH/EN |
| C1 (copy table) | Rebuilt from `explainError()`: 18 rows covering every reachable code plus the 5xx fallback and 412 | `UI-WIREFRAMES` TH/EN |
| C2 (FR-17 trace) | Repointed to UI-WIREFRAMES §6 | `TRACEABILITY-MATRIX` TH/EN |
| D1–D5 (missing defects) | Five rows added to §11.1 | `TEST-PLAN` TH/EN |
| TC-07 | Now asserts that a refused read spends no budget and writes no counter | `TEST-PLAN` TH/EN |
| E3 (report header) | Report says 4 phases and lists A–D; `--prod` also honours `BASE_URL`/`EVENT_CODE` instead of the retired host | `scripts/security_runner.mjs` |
| RETENTION cache gap | States that cached media on a guest device survives the closing date, and what the privacy page does and does not promise | `docs/RETENTION.md` |

Verification after the changes: `node scripts/security_runner.mjs` 5/5 suites (42 cases, report header
now correct), `python scripts/qa_gate.py` PASS 38/38, `qa_docs` PASS, `qa_portfolio` PASS.

## Still open after the fixes

| Item | Why it is open | Who can close it |
|---|---|---|
| Production runs version `68a43215` (24 Nov) | The 26 Nov code fixes (read-quota accounting, `/i/` 410, guest copy) exist only in the working tree; deploying changes the live album | Owner approval, then `wrangler deploy` |
| `public/privacy.html:44` promises a Drive copy | `DRIVE_FOLDER_ID` is empty, so the archive is off; the sentence is true only when the archive is enabled | Owner: set a real folder id, or soften the sentence |
| ~47 scripts still default to the retired host | Only the evidence-critical runner was fixed; the rest fail with a DNS error rather than a clear message | Decide on one default (localhost) and sweep |


## Fix order that was followed

1. **A2/A3 (Blocking)** — regenerate the brief and the deck from one source of truth for numbers, and
   add those numbers to `.qa/checklist.json` so a regression fails the gate.
2. **B1/B2, B3, B4, B5** — one pass over both API-CONTRACTs; these are the places a reviewer checks
   line by line against the code.
3. **C1/C2** — regenerate the copy table from `explainError` (17 rows) and repoint FR-17.
4. **D1–D5 + TC-07** — add five rows to TEST-PLAN §11 and one assertion to TC-07.
5. **A1** — replace 43 with 42 across 13 files, or, where the text is a dated measurement, state the
   date and the count at that date.
6. **E3** — fix the report header so the evidence file describes itself correctly.
