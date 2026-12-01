# Test Plan: shared-album

> Test plan for the shared-album shared event photo album, covering seven test levels and four layers of environment
> Test cases TC-01 to TC-24 bound to FR-01 to FR-17 and NFR-01 to NFR-12, with entry criteria, exit criteria,
> defect severity levels, and a table of the defects actually found during the project
> This document creates no new test results; every status is copied from [TRACEABILITY-MATRIX](../02-requirements/TRACEABILITY-MATRIX.md)
> section 5 and [SRS](../02-requirements/SRS.md) section 8

## 1. Document Control
| Item | Detail |
| --- | --- |
| Document name | Test Plan, shared-album shared event photo album |
| Document ID | D-20 |
| Version | 1.0 |
| Date prepared | 25 November 2026 |
| Prepared by | Business Analyst / System Analyst (portfolio owner) |
| Approved by | Project host (Product Owner, SH-01) as named in [STAKEHOLDER-MATRIX](../01-discovery/STAKEHOLDER-MATRIX.md) |
| Status | Complete 1.0 |
| Related documents | [SRS](../02-requirements/SRS.md), [TRACEABILITY-MATRIX](../02-requirements/TRACEABILITY-MATRIX.md), [USE-CASES](../02-requirements/USE-CASES.md), [NFR-SPEC](NFR-SPEC.md), [RISK-REGISTER](RISK-REGISTER.md), [UAT](UAT.md), [API-CONTRACT](../04-design/API-CONTRACT.md) |
| Central register | [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) |

## 2. Purpose and Scope

### 2.1 Purpose

This document answers three questions an acceptor asks.

1. By what means is this system proven, and what does each test level prove?
2. The 29 requirements: which have a supporting test case, what evidence exists, and are they closed yet?
3. What can this set of tests not do, and which defects were found along the way, with how each was closed?

The aim is not to report "everything passes" but to separate what is fully proven, what is partly proven, and what relies on analysis instead of testing, so that the host can accept risk on real information.

### 2.2 Scope
| In scope | Out of scope |
| --- | --- |
| Test strategy and all seven levels | The measurement criteria of each NFR (in [NFR-SPEC](NFR-SPEC.md)) |
| Test environments and the limits of each layer | Acceptance results from real users (in [UAT](UAT.md)) |
| Test cases TC-01 to TC-24 with preconditions, steps and expected results | Business risk analysis (in [RISK-REGISTER](RISK-REGISTER.md)) |
| Entry criteria, exit criteria, and defect severity levels | The operator manual and the event-day runbook |
| Defects found during the project and the confirming evidence | Cloudflare prices and the actual invoice |

### 2.3 How to read a status
| Status | Meaning in this document |
| --- | --- |
| Passed | A real run or measurement matches every part of the criterion |
| Passed in part | Some real result exists, but a condition remains untested, such as real devices or an external service token |
| Not tested | There is no result at all. This document uses this word instead of guessing an outcome |

Every number in this document cites an evidence code E0 to E19 from [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) section 6, or names the source file in the evidence column. A number that has not been measured is written as "not measured".

## 3. Test strategy

This test set orders work by risk. It does not start from the easiest function to test but from the point where damage cannot be undone.
| Priority | Tested first | Reason |
| --- | --- | --- |
| 1 | Write security (412), file type inspection (415), GPS privacy | Once a guest's photo is overwritten or a location leaks, it cannot be fixed |
| 2 | Request ceiling and rate limiter | When the free platform quota runs out the whole event stops, and a limiter set too low blocks the whole room |
| 3 | The two clocks and album closing | Closing at the wrong time disappoints the whole event, and leaving it open is a false privacy promise |
| 4 | The guest's main path (shoot, review, send, view, search, download) | This is the core value that must work on real phones |
| 5 | Archive, purge, and operator tools | Affects the copy of originals and the right to delete |
| 6 | Visual polish and secondary messages | Can be fixed later without touching data |

Three working principles apply throughout the set.

1. **Stable case IDs.** Cases in [TEST-CASES](../../../docs/TEST-CASES.md) and the automated suites print the same IDs, so a failing line points straight back to a row in the document.
2. **One command, one verdict.** `npm run test:all:local` runs six suites on a server the runner creates, and `npm run test:all:prod` runs three read-only suites against the real host. The runner writes a report to `docs/reports/test-<stamp>.md` and returns a non-zero exit code if anything fails [E6].
3. **Test where it will run.** Suites that need a browser and a server are not moved into CI. CI runs only layers 1 and 2, with `node --check` and `wrangler deploy --dry-run` [E6]. The rest run on a machine with a real browser or against the real host.

## 4. Test levels

The system uses seven levels, each with its own tools and environment. Levels 1 to 3 prove contract and security, levels 4 to 6 prove measurable quality, and level 7 proves that a guest really completes the whole task.
| Level | What it proves | Suites and tools | Environment | Owner |
| --- | --- | --- | --- | --- |
| 1. Unit | Pure logic: `parseKey`, `parseRange`, `mediaUrl`, `groupObjects`, `kindOf`, `nameIssue`, the windows and buckets of the upload guard | `tests/lib.test.mjs`, `tests/util.test.mjs`, `tests/guard.test.mjs` (`node --test`) | No server needed | Dev |
| 2. Integration and contract | The HTTP contract of every endpoint, write then read back, and a ZIP that real unzip tools accept | `prod_test.py` (31 cases), `prod_smoke.mjs`, `zip_test.mjs`, `verify_zip.py` | Local workerd and production | Dev, QA |
| 3. Security | The trust boundary: event code, create-only, file type from real bytes, traversal, headers, CORS, read ceiling, rate limiter, upload close window | `security_runner.mjs` (42 cases across four phases), `npm run test:security:prod` (10 cases) | Local workerd with four separate servers, and production | QA |
| 4. Accessibility | axe violations, tap target size, text size, contrast, font size control | `a11y_test.mjs`, `font_control_test.mjs` | Chromium | QA |
| 5. Performance and capacity | Requests per open, CPU of `/api/page`, request acceptance rate, behaviour when the album is large | `req_count.mjs`, `capacity_test.py`, `flood_test.py`, `prod_load_probe.py`, `heavy_album_test.mjs`, `page_bench.py` | Local workerd, production probe, Pixel 5 profile throttled 4 times | Dev, QA |
| 6. Compatibility | WebKit and Chromium at 320 px to 1280 px, LINE in-app UA, 3G, dead requests, offline, CSP | `device_matrix.mjs` (11 profiles), `device_version_matrix.mjs`, `venue_sim_test.mjs` (11 conditions), `narrow_screen_test.mjs`, `network_matrix.mjs` | Chromium and WebKit | QA |
| 7. End-to-end | The full guest path: name, shoot, review, send, view, search, download, and the card | `ui_test.mjs`, `user_journey.mjs`, `user_explore.mjs`, `card_test.mjs`, `frame_download_test.mjs`, `queue_persist_test.mjs` | Production and local workerd | QA, host |
| Level | Number of suites | Recorded total | Evidence |
| --- | --- | --- | --- |
| 1. Unit | 3 | Passed (project documents record different counts, 15, 17 and 22 cases depending on the round they were added, so no single number is carried across documents) | E6, E15 |
| 2. Integration and contract | 4 | 31/31 on the real host | E6, E7 |
| 3. Security | 2 commands | 43 local cases and 10 production cases | E5, E6 |
| 4. Accessibility | 2 | axe 0 violations | E6, E4 |
| 5. Performance and capacity | 6 | Scenario L 2,000 requests in 157 seconds, 140 concurrent requests in 22.7 seconds with 0 errors | E8, E9, E15 |
| 6. Compatibility | 5 | Venue 11/11, device matrix 11/11 | E6, E8 |
| 7. End-to-end | 6 | 15/15 on production, and 22/22 after cases were added | E6, E16 |

## 5. Test environments

### 5.1 Environment layers
| Layer | Address and components | Used for levels | Limits to know |
| --- | --- | --- | --- |
| Local workerd | `http://127.0.0.1:8787` from `npm run dev` (wrangler dev in local mode) with simulated R2 and Durable Object in `.wrangler/`, event code `demo-code` | 1, 2, 3, 4, 5, 6, 7 | State is lost when `.wrangler/` is deleted, and some constants are lowered so that ceilings are reachable, for example `UPLOAD_MAX`, `READ_BUDGET_DAY`, `VIDEO_BUDGET_MB` |
| Production | `https://shared-album.keepsakestudio.workers.dev`, event code `demo-2027` which [SECURITY](../../../docs/SECURITY.md) records as still printed on materials | 2, 3, 5, 7 | Most suites run read-only. Writes leave test objects that must be removed with `delete_test_items.py` or `purge.py` |
| Browser engine | Chromium and WebKit through Playwright, 11 phone profiles between 320 and 430 px at DPR 2 to 3, and desktop 1280x860 | 4, 6, 7 | Simulated browsers, not real phones |
| Network | 3G 400 kbps with 400 ms RTT, Slow 4G 1.6 Mbps, Fast 4G 9 Mbps, WiFi 30 Mbps per `network_matrix.mjs` | 5, 6, 7 | Simulated through devtools, not the venue wifi |
| Real phones | iPhone Safari, iPhone LINE in-app, Android Chrome, Android LINE in-app, Samsung Internet (groups M01 to M10) | 7 (demonstration) | Requires a person holding the real device, and results must be recorded by hand |

### 5.2 Limits of the environments
| Limit | Effect on reading the results |
| --- | --- |
| No real venue wifi with 650 guests behind one IP | The request ceiling figure of 57,750 requests (58 percent) is a calculation, not a measurement at the venue [E11] |
| No real camera in the automated environment | `rec_test.mjs` uses Chromium's fake camera, which proves only that the code path runs [E6] |
| No genuinely full R2 | The 507 path is fired with the switch `SIMULATE_STORAGE_FULL=1`, not with real full storage [E13] |
| No real Google Drive in the test round | Archiving is tested against a mock Drive (`drive_mock.py`), and real tokens expire after 7 days [E10] |
| No iOS device for native HEIC decoding | HEIC conversion is tested with real files on desktop, not on iPhone Safari [E13] |

## 6. Test cases TC-01 to TC-24

### 6.1 Summary table
| ID | Subject | Requirement | Level | Main suite | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| TC-01 | `/api/config` contract and credential check | FR-01 | Integration | `prod_test.py` (P10 to P13) | Passed | E5, E7, E16 |
| TC-02 | `/api/list` contract, pagination, grouping | FR-08 | Integration | `prod_test.py` (P14 to P17) | Passed | E15, E11 |
| TC-03 | Full photo upload and read back | FR-03, FR-04, FR-06 | Integration, end-to-end | `prod_test.py` (P20 to P24), `ui_test.mjs` | Passed | E7, E16 |
| TC-04 | Reject wrong size, type, and id | FR-04, FR-05, FR-07, NFR-07 | Security, integration | `security_runner.mjs` (S07 to S12), `prod_test.py` (P25 to P29), `format_test.mjs` | Passed | E5, E6, E13 |
| TC-05 | Overwriting an existing id must get 412 | NFR-06 | Security | `security_runner.mjs` (S04 to S06) | Passed | E5, E6, E15 |
| TC-06 | Wrong event code and missing code | FR-01 | Security | `security_runner.mjs` (S01 to S03), `prod_test.py` (P11, P12) | Passed | E5, E7 |
| TC-07 | Daily read ceiling | NFR-03 | Security, capacity | `security_runner.mjs` (B01 to B06) | Passed | E5, E8 |
| TC-08 | Upload rate limiter | NFR-04 | Security, capacity | `security_runner.mjs` (G01 to G05), `guards_test.mjs` | Passed | E5, E8 |
| TC-09 | Upload close and album close | FR-14, FR-17, NFR-12 | Security, integration | `security_runner.mjs` (U01 to U05), `upload_closed_test.py` | Passed | E14, E5 |
| TC-10 | Range, traversal, and missing keys | FR-05 | Security, integration | `security_runner.mjs` (S13 to S15), `prod_test.py` (P31, P32) | Passed | E5, E6 |
| TC-11 | Security headers, CSP, and CORS | FR-01, NFR-08 | Security | `security_runner.mjs` (S21, S22), `test_runner.mjs` header check, `venue_sim_test.mjs` | Passed | E5, E6 |
| TC-12 | Name gate and name validation | FR-02 | Unit, end-to-end | `name_required_check.mjs`, `name_dupe_test.mjs`, `tests/util.test.mjs`, `ui_test.mjs` | Passed | E16, E1 |
| TC-13 | Review before sending, and no send before confirmation | FR-06 | End-to-end | `ui_test.mjs` (U-01, U-04, U-05) | Passed | E16, E7 |
| TC-14 | HEIC conversion and EXIF stripping | FR-07, NFR-08 | Unit, integration | `format_test.mjs`, `exif_test.py`, `prep_test.mjs` | Passed | E10, E5, E13 |
| TC-15 | Offline queue and recovery | FR-13, NFR-05 | End-to-end, chaos | `queue_persist_test.mjs`, `blindspots_test.mjs` | Passed on Chromium | E12, E6 |
| TC-16 | Newest-first order and load more | FR-08, NFR-01 | End-to-end, capacity | `scenario_test.py` (scenario L), `heavy_album_test.mjs`, `req_count.mjs` | Passed | E15, E11, E6 |
| TC-17 | Search, mine filter, and empty states | FR-09 | End-to-end | `ui_test.mjs` (A-01 to A-06), `user_explore.mjs` | Passed in part | E16, E12 |
| TC-18 | Building and downloading the card | FR-11 | End-to-end | `card_test.mjs` | Passed | E16, E1 |
| TC-19 | Downloading a photo with a frame | FR-10 | End-to-end | `frame_download_test.mjs`, `ui_test.mjs` (U20) | Passed | E7, E6 |
| TC-20 | ZIP correctness | FR-12 | Integration (script level) | `zip_test.mjs`, `verify_zip.py` | Passed in part | E6, E12, E0 |
| TC-21 | Accessibility and responsive layout | NFR-09, NFR-10 | Accessibility, compatibility | `a11y_test.mjs`, `device_matrix.mjs`, `venue_sim_test.mjs`, `font_control_test.mjs` | Passed on simulated browsers | E6, E4, E8 |
| TC-22 | Archive and lock | FR-15 | Integration | `sync_test.py`, `lock_test.py`, `drive_mock.py` | Passed in part | E17, E14, E10 |
| TC-23 | Purge and operator tools | FR-16 | Security, integration | `security_runner.mjs` (S24 to S26), `prod_test.py` (P34), `purge.py` | Passed | E5, E6, E17 |
| TC-24 | Storage full and video budget | FR-17, NFR-12 | End-to-end, security | `storage_full_test.mjs`, `guards_test.mjs`, `ui_test.mjs` | Passed | E16, E13, E5 |

### 6.2 TC-01 `/api/config` contract and credential check
| Item | Detail |
| --- | --- |
| Requirement | FR-01 |
| Precondition | The server is available and the `EVENT_CODE` of that environment is known |
| Steps | 1) `GET /api/config?e=<code>` 2) `GET /api/config` with no code 3) `GET /api/config?e=<code>x` 4) Read the response body and search for `bucket`, `secret`, `token`, `access_key`, `r2.dev` |
| Expected result | Step 1 returns 200 with JSON carrying `title`, `names`, `date`, `maxPhotoMb` (12), `maxVideoMb` (80) and integer positive ceilings. Steps 2 and 3 return 403 `bad_code`. Step 4 finds no forbidden string at all |
| Suite | `prod_test.py` (P10 to P13) |
| Status | Passed |
| Evidence | E5, E7, E16 |

### 6.3 TC-02 `/api/list` contract, pagination, grouping
| Item | Detail |
| --- | --- |
| Requirement | FR-08 |
| Precondition | The album holds at least one photo, including a photo whose main file and thumbnail are both stored |
| Steps | 1) `GET /api/list?e=<code>` 2) Check that `items[]` and a `cursor` key exist 3) Follow the cursor to the next page 4) Check the fields of every item (`id`, `ts`, `guest`, `type`, `size`, `url`, `thumb`) 5) Upload a thumbnail before its main file and observe the result 6) Check that no item is served from `r2.dev` |
| Expected result | 200 with a `cursor`, items ordered newest to oldest, a thumbnail that arrives before its main file answered with 200 but not shown in the album until the main file arrives, thumbnails at 360 px and video posters at 480 px, and no item pointing at `r2.dev` |
| Suite | `prod_test.py` (P14 to P17), `scenario_test.py` (thumbnail-first case) |
| Status | Passed |
| Evidence | E15, E11 |

### 6.4 TC-03 Full photo upload and read back
| Item | Detail |
| --- | --- |
| Requirement | FR-03, FR-04, FR-06 |
| Precondition | A valid event code, and one JPEG file of about 150 KB |
| Steps | 1) `POST /api/upload` with `kind=photo` 2) Wait, then call `/api/list` 3) `GET` the returned URL 4) Upload `kind=thumb` 5) `GET /i/<key>` |
| Expected result | Step 1 returns 200 with `{ok, key:"m/...", url}`. Step 2 shows the item within 10 seconds. Step 3 returns 200 with `image/jpeg`, the same byte size and an immutable `cache-control`. Step 4 stores a key ending in `-t.jpg`. Step 5 returns 200 `image/jpeg` from the same proxy |
| Suite | `prod_test.py` (P20 to P24), `ui_test.mjs` (U-02) |
| Status | Passed |
| Evidence | E7, E16 |

### 6.5 TC-04 Reject wrong size, type, and id
| Item | Detail |
| --- | --- |
| Requirement | FR-04, FR-05, FR-07, NFR-07 |
| Precondition | Prepare test files: text renamed to `.jpg`, HTML and SVG renamed to `.png` or `.mp4`, a `.mov` clip from an iPhone, 13 MB of content, an abnormally long extension, an `id` that is too short, an unknown `kind`, and a JPEG whose header declares 65535 x 65535 pixels |
| Steps | 1) Upload each file 2) Check the status code and error message 3) Count objects in R2 before and after 4) Choose the `.mov` clip in the UI and read the message 5) Upload the JPEG that declares 65535 x 65535 pixels |
| Expected result | A file whose bytes do not match the declared type gets 415 before any write; 13 MB of content gets 413 `too_large` with nothing stored; a wrong extension or id gets 400 `bad_ext` or `bad_id`; an unknown `kind` gets 400 `bad_kind`; the `.mov` clip is rejected with a message saying it will not play on Android phones and suggesting a re-record or a photo instead; the object count does not rise, and an image declaring more than 50 million pixels gets 413 `too_many_pixels` with no write |
| Suite | `security_runner.mjs` (S07 to S12), `prod_test.py` (P25 to P29), `format_test.mjs` |
| Status | Passed |
| Evidence | E5, E6, E13 |

### 6.6 TC-05 Overwriting an existing id must get 412
| Item | Detail |
| --- | --- |
| Requirement | NFR-06 |
| Precondition | The `id` of an existing photo is known from `/api/list`, and the bytes of the original object have been saved |
| Steps | 1) `POST /api/upload` with the same `id` and new bytes 2) Read the status code 3) `GET` the original object and compare the bytes 4) Repeat once more and count the items |
| Expected result | Both attempts return 412 `precondition_failed`, the bytes of the original object are unchanged down to a single byte, the album still holds one item for that id, and a client that generates a new id can continue |
| Suite | `security_runner.mjs` (S04 to S06) |
| Status | Passed |
| Evidence | E5, E6, E15 |

### 6.7 TC-06 Wrong event code and missing code
| Item | Detail |
| --- | --- |
| Requirement | FR-01 |
| Precondition | No data preparation needed |
| Steps | 1) `GET /api/config` with no `e` 2) `GET /api/list` with a wrong code 3) Open the page through a link with the code removed 4) Check that no guest name or album item appears in the response |
| Expected result | Steps 1 and 2 return 403 `bad_code` without touching R2. Step 3 shows the message `"ลิงก์ไม่ถูกต้อง"` ("Invalid link") and no photo at all. No endpoint is open without a code or token |
| Suite | `security_runner.mjs` (S01 to S03), `prod_test.py` (P11, P12), `ui_test.mjs` (Q04) |
| Status | Passed |
| Evidence | E5, E7 |

### 6.8 TC-07 Daily read ceiling
| Item | Detail |
| --- | --- |
| Requirement | NFR-03 |
| Precondition | A fresh state, because the counter lives in a Durable Object and counts per UTC day, so `READ_BUDGET_DAY` must be set low to make the ceiling reachable |
| Steps | 1) Read `/api/list` N times 2) Read once more, the N+1 attempt 3) Call `/api/page` and see whether it shares the counter 4) Call `/i/<key>` past the ceiling and observe |
| Expected result | Attempts 1 to N all pass, attempt N+1 gets 429 `too_busy` with `retry-after`, `/api/page` uses the same counter, `/i/` is not blocked as designed, a refused attempt spends no budget and writes no counter (five more attempts still get 429 and the counter does not move), and the real production ceiling is 40,000 per day |
| Suite | `security_runner.mjs` (B01 to B06, phase B) |
| Status | Passed |
| Evidence | E5, E8 |

### 6.9 TC-08 Upload rate limiter
| Item | Detail |
| --- | --- |
| Requirement | NFR-04 |
| Precondition | `UPLOAD_MAX` set low and `UPLOAD_WINDOW_S` set short, so the ceiling is reachable within test time |
| Steps | 1) Fire uploads up to the ceiling 2) Fire one more 3) Fire 20 concurrent reads 4) Fire from a second client address |
| Expected result | Going over the ceiling returns 429 `too_fast` with `retry-after` and a message distinct from the album-full case, 20 concurrent requests produce no 5xx, the second client gets its own quota, the value used in production is 2,000 per 5 minutes per IP, and requests are allowed through when the counter fails |
| Suite | `security_runner.mjs` (G01 to G05, phase C), `guards_test.mjs` (rate phase) |
| Status | Passed |
| Evidence | E5, E8 |

### 6.10 TC-09 Upload close and album close
| Item | Detail |
| --- | --- |
| Requirement | FR-14, FR-17, NFR-12 |
| Precondition | In one phase `UPLOAD_UNTIL` is set in the past, and in another `EXPIRES_AT` is set 2 minutes ahead |
| Steps | 1) After `UPLOAD_UNTIL`, `POST /api/upload` 2) Call `/api/list` and `/api/page` 3) Wait for `EXPIRES_AT` to pass, then call `/api/config`, `/api/list`, `/api/upload` 4) Open the page and read the message |
| Expected result | Step 1 returns 410 `upload_closed`. Step 2 still returns 200 on both (readable but not writable). Step 3 returns 410 `expired` on every path without a redeploy. Step 4 shows the message `"ปิดรับชมแล้ว"` ("viewing is closed") with no photo or guest name leaking out |
| Suite | `security_runner.mjs` (U01 to U05, phase D), `upload_closed_test.py`, `prod_test.py` (E04 done by hand) |
| Status | Passed |
| Evidence | E14, E5 |

### 6.11 TC-10 Range, traversal, and missing keys
| Item | Detail |
| --- | --- |
| Requirement | FR-05 |
| Precondition | One real video or photo key is available and its byte length is known |
| Steps | 1) `GET /i/<key>` with `Range: bytes=0-99` 2) `POST /i/<key>` 3) Fire four traversal patterns 4) Call a key that does not exist 5) `HEAD /i/<key>` 6) A `Range` beyond the file size 7) Multiple ranges in one request 8) A malformed `Range` |
| Expected result | Step 1 returns 206 with a correct `content-range` (measured `bytes 0-99/692`) so Safari can play and seek. Step 2 must not create or change any data. Step 3 returns 200 for none of the four patterns. Step 4 returns 404, not 500. Step 5 returns 200 with `accept-ranges: bytes` and `content-length` but no body. Step 6 returns 416 with `content-range: bytes */<size>`. Step 7 returns 200 with the whole file (a complex Range is ignored). Step 8 returns 200 with the whole file |
| Suite | `security_runner.mjs` (S13 to S15), `prod_test.py` (P31, P32) |
| Status | Passed |
| Evidence | E5, E6 |

Note: [CAPACITY-RESULTS](../../../docs/CAPACITY-RESULTS.md) section 1 records that `POST /i/<key>` returns the object instead of 405 (W2), while suite S13 to S15 expects 405, so this must be confirmed again before TC-10 is fully closed. Creating or changing no data remains a condition that must hold in either case [E8].

### 6.12 TC-11 Security headers, CSP, and CORS
| Item | Detail |
| --- | --- |
| Requirement | FR-01, NFR-08 |
| Precondition | The main document and `/api/config` are reachable |
| Steps | 1) Read the headers of the document and of `/api/config` 2) Check the preflight `OPTIONS /api/config` 3) Use all three tabs while listening for `securitypolicyviolation` 4) Check that `Permissions-Policy` disables geolocation 5) Fire a preflight that requests `x-sync-token` 6) Check that `base-uri` and `object-src` are restricted |
| Expected result | All six headers present on both paths (`Content-Security-Policy`, `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`, `Strict-Transport-Security`), the normal preflight returns 204 with `allow-methods`, the CSP has no inline script and includes `frame-ancestors 'none'`, no violation occurs while using the three tabs, `geolocation=()`, step 5 is blocked because `allow-headers` lists only `content-type` (confirms limit F-04), and step 6 shows `object-src 'none'` and `base-uri 'none'` (ASVS 3.4.3 recommends `base-uri 'none'`; the code is not changed yet) |
| Suite | `security_runner.mjs` (S21, S22), the header check in `test_runner.mjs`, `venue_sim_test.mjs` (CSP scenario) |
| Status | Passed |
| Evidence | E5, E6 |

### 6.13 TC-12 Name gate and name validation
| Item | Detail |
| --- | --- |
| Requirement | FR-02 |
| Precondition | The first screen is opened with empty `localStorage`, and another guest already uses a duplicate name in the album |
| Steps | 1) Tap the photo button with the name field empty 2) Type a name that is all digits 3) Type a name containing an HTML tag or symbols 4) Type one usable name and reload 5) Have a second tester type the same name 6) Submit a 300-character name |
| Expected result | Step 1 leaves the camera closed and shows `"ใส่ชื่อก่อนนะ แล้วถ่ายรูปได้เลย"` ("Enter your name first, then you can start taking photos"). Step 2 shows `"ชื่อต้องมีตัวอักษร ไม่ใช่ตัวเลขล้วน"` ("The name must contain letters, not only digits"). Step 3 shows `"ชื่อไม่ต้องมีสัญลักษณ์พิเศษ ใช้ตัวอักษรเท่านั้น"` ("No special symbols in the name, letters only") and the name renders as text, not as code. Step 4 keeps the name and the buttons stay unlocked. Step 5 shows a warning with a badge to tap, and the system does not rename anyone by itself. Step 6 trims the value to 40 characters and the photo still uploads |
| Suite | `tests/util.test.mjs` (`nameIssue`), `name_required_check.mjs`, `name_dupe_test.mjs`, `ui_test.mjs` (U03), `security_runner.mjs` (XSS1) |
| Status | Passed |
| Evidence | E16, E1 |

### 6.14 TC-13 Review before sending, and no send before confirmation
| Item | Detail |
| --- | --- |
| Requirement | FR-06 |
| Precondition | A usable name is set, and there are two photos plus one 12.1 MB photo |
| Steps | 1) Choose two photos and capture the network log 2) Delete one 3) Inspect the review tray with no files 4) Press upload once 5) Choose the 12.1 MB photo |
| Expected result | Step 1 shows no upload request at all and the button reads `"อัปโหลด (2)"` ("Upload (2)"). Step 2 leaves one row and the counter reads `"1 ไฟล์ · x.x MB"` ("1 file, x.x MB"). Step 3 disables the upload button with no way to force a send. Step 4 marks the row as `"ส่งแล้ว"` ("Sent") and the tray disappears. Step 5 is rejected with a size message before reaching the server |
| Suite | `ui_test.mjs` (U-01, U-04, U-05 and U04 to U07) |
| Status | Passed |
| Evidence | E16, E7 |

### 6.15 TC-14 HEIC conversion and EXIF stripping
| Item | Detail |
| --- | --- |
| Requirement | FR-07, NFR-08 |
| Precondition | A real HEIC photo from an iPhone, a JPEG carrying GPS coordinates, a 3200x2400 photo at 4.74 MB, a flat 6000x4000 photo at 4.84 MB, and a photo that needs rotation per EXIF orientation |
| Steps | 1) Run every file through file preparation 2) Read the first bytes of the stored file 3) Search for APP1 and GPS strings 4) Measure size and quality against the original 5) Open the rotated photo and check the orientation 6) Check that a missing thumbnail is skipped rather than fetched into the bundle |
| Expected result | First bytes are `ff d8 ff` and the photo opens on Android; no APP1 or GPS remains; the 4.74 MB photo drops to about 0.73 MB, or 15.3 percent of the original; the 6000x4000 photo becomes 2048x1365 at about 0.13 MB with PSNR 42.6 dB and SSIM 0.991; a rotated photo is rotated correctly with no orientation tag left behind; thumbnails are 360 px and video posters 480 px; the bundle skips photos without a thumbnail instead of fetching the full file |
| Suite | `format_test.mjs` (HEIC-REAL, MOV), `exif_test.py`, `prep_test.mjs` |
| Status | Passed |
| Evidence | E10, E5, E13 |

### 6.16 TC-15 Offline queue and recovery
| Item | Detail |
| --- | --- |
| Requirement | FR-13, NFR-05 |
| Precondition | Files exist in the queue, the network can be cut, and there is a clip cut off mid-request |
| Steps | 1) Choose files then reload 2) Cut the network mid-upload then reconnect 3) Let the retries run out 4) Resend with the same id 5) Close the page while a clip is uploading |
| Expected result | The queue persists in IndexedDB (maximum 20 files, 50 MB, 24 hours) and returns after a reload; the row offers a retry and recovers when the network returns; retries stop after 3 attempts with backoff; resending with the same id creates no duplicate; a cut-off clip stores nothing and offers a retry button |
| Suite | `queue_persist_test.mjs`, `blindspots_test.mjs` (ABORT-VIDEO, DROP) |
| Status | Passed on Chromium |
| Evidence | E12, E6 |

### 6.17 TC-16 Newest-first order and load more
| Item | Detail |
| --- | --- |
| Requirement | FR-08, NFR-01 |
| Precondition | The album holds enough photos to exceed one page, and a scale-level suite has seeded a large number of photos |
| Steps | 1) Upload a new photo then open the first page 2) Count Worker requests on the first open 3) Press load more 4) Open a 300-photo album and a 1,201-item album on a Pixel 5 profile throttled 4 times |
| Expected result | The newest photo always appears on the first page (ids invert the timestamp and the real time is read from `customMetadata.ts`); the first open uses 5 requests (config 1, list 1, bundle 3) down from 17; a 15-photo page uses 4 requests; a repeat open uses 1 request; load more works; scenario L completes 2,000 requests in 157 seconds; the 1,201-item album shows its first photo in 5.3 seconds, 12 photos in 5.6 seconds, and 187 photos after 12 load-more taps in 18.3 seconds, with no broken images |
| Suite | `scenario_test.py` (scenario L), `heavy_album_test.mjs`, `req_count.mjs`, `ui_test.mjs` (U09, E02) |
| Status | Passed |
| Evidence | E15, E11, E6 |

Note on the numbers: 1,201 items is the album seeded for the heavy album suite, while the scenario test album held 1,299 items across 16 pages after the run. They are different rounds and should not be compared [E15, E6].

### 6.18 TC-17 Search, mine filter, and empty states
| Item | Detail |
| --- | --- |
| Requirement | FR-09 |
| Precondition | The album holds photos from at least three names, and there is a name with no photos at all |
| Steps | 1) Search a name exactly 2) Press the `"ของฉัน"` ("mine") filter 3) Search a name that does not exist 4) Search text containing an HTML tag 5) Tap one photo and download it |
| Expected result | A name search shows only that name's photos; `"ของฉัน"` ("mine") shows only photos bound to the name on this device; the three empty states are distinguishable (loading, empty because of the filter, empty because there are no photos yet) with the message `"ไม่พบภาพของ ... ในภาพที่โหลดมา ลองพิมพ์ชื่อให้สั้นลง หรือกด โหลดเพิ่ม"` ("No photos of ... among the loaded items; try a shorter name, or press load more"); HTML text renders as text with no script running; the downloaded file name contains the photo code |
| Suite | `ui_test.mjs` (A-01 to A-06), `user_explore.mjs` |
| Status | Partially verified |
| Evidence | E16, E12 |

### 6.19 TC-18 Building and downloading the card
| Item | Detail |
| --- | --- |
| Requirement | FR-11 |
| Precondition | A usable guest name is set, and one more attempt is made with no name |
| Steps | 1) Open the card tab and count the frames 2) Choose a frame and a message 3) Switch between Thai and English 4) Enter a 40-character name 5) Download and measure the file size |
| Expected result | There are 6 frames and one message set per language (Thai and English), not several sets per frame; the preview is drawn with nothing cut off; a 40-character name puts the last ink row at 1597 px, inside the 1730 px limit; the download is a PNG at 1240x1748 px; the card still downloads with no name entered |
| Suite | `card_test.mjs` |
| Status | Passed |
| Evidence | E16, E1 |

### 6.20 TC-19 Downloading a photo with a frame
| Item | Detail |
| --- | --- |
| Requirement | FR-10 |
| Precondition | The album holds at least one photo |
| Steps | 1) Open the lightbox 2) Count the frame swatches 3) Choose each frame and inspect the preview 4) Download 5) Check the file name |
| Expected result | There are 7 swatches centred in the bar; choosing a frame shows the PNG preview in place without closing the lightbox; the default is a plain photo with no frame; the downloaded file is a PNG whose name contains the photo code; ZIP still sends originals without a frame |
| Suite | `frame_download_test.mjs`, `ui_test.mjs` (U18, U20) |
| Status | Passed |
| Evidence | E7, E6 |

### 6.21 TC-20 ZIP correctness
| Item | Detail |
| --- | --- |
| Requirement | FR-12 |
| Precondition | Image files are available on the machine and the scripts can run |
| Steps | 1) Run `zip_test.mjs` to build a file 2) Open the file with `verify_zip.py`, which uses Python's `zipfile` 3) Check the CRC and the Thai file names |
| Expected result | The generated file opens in real unzip tools; the CRC is correct for every entry; Thai file names are stored as UTF-8 and read back correctly; the set file name carries the event date |
| Suite | `zip_test.mjs`, `verify_zip.py` (script level only) |
| Status | Partially verified |
| Evidence | E6, E12, E0 |

A limitation that must be stated accurately: the portfolio build contains the ZIP writer at `public/zip.js` but **has no ZIP button on screen**, so it can only be tested at script level. There is no user path to press, and it must not be claimed that users can download a ZIP [E0].

### 6.22 TC-21 Accessibility and responsive layout
| Item | Detail |
| --- | --- |
| Requirement | NFR-09, NFR-10 |
| Precondition | The server is available and an album has enough photos to scroll |
| Steps | 1) Run axe on all three tabs 2) Measure tap targets and text size on every profile 3) Measure contrast for every colour pair 4) Use the font size control at four levels 5) Test at 320, 360, 390, 430, 768 and 1280 px 6) Resize text to 200% at 390 px and check overflow and clipping |
| Expected result | axe 0 violations on all three tabs; every tap target at least 40 px wide or tall; the smallest text 11 px; body contrast 6.8:1 and buttons 4.5:1; the four-level control does not overflow and the value survives a reload; text at 200% has no horizontal scroll and nothing is clipped; no horizontal scroll and no console errors at any width; venue simulation passes 11 of 11 and the device matrix passes 11 of 11 profiles |
| Suite | `a11y_test.mjs`, `device_matrix.mjs`, `venue_sim_test.mjs`, `font_control_test.mjs`, `narrow_screen_test.mjs`, `text_200_test.mjs` |
| Status | Passed on simulated browsers |
| Evidence | E6, E4, E8 |

### 6.23 TC-22 Archive and lock
| Item | Detail |
| --- | --- |
| Requirement | FR-15 |
| Precondition | A mock Drive or a real Drive folder, and a token that still works |
| Steps | 1) Call `GET /api/sync?dry=1` with the token in a header 2) Run one cron round 3) Fire two rounds at once 4) Expire the token and run again |
| Expected result | The dry run returns the `pending` count without copying files; a normal round copies no more than 24 files (at most 2,304 files per day from 96 rounds); the marker `synced/<id>` is written only after a successful upload; the lock either prevents overlapping rounds or lets work continue fail-open while tolerating at most one duplicate set of files; an expired token stops the job without breaking other endpoints; `pending` grows until an operator sees it |
| Suite | `sync_test.py`, `lock_test.py`, `drive_mock.py` |
| Status | Partially verified |
| Evidence | E17, E14, E10 |

Note on the contract: the `/api/sync` implementation does not check the HTTP method, so there is no 405 on this path. The test therefore confirms the dry run behaviour and header-based authorisation only, and it must not be written that a 405 exists [E17].

### 6.24 TC-23 Purge and operator tools
| Item | Detail |
| --- | --- |
| Requirement | FR-16 |
| Precondition | An operator token is available, and a set of objects ending in the `m/` prefix has been written for deletion |
| Steps | 1) Call `/api/purge` with GET 2) Call it with POST and no token 3) Call it with POST, a token, and the prefix `m/` 4) Call it with the token in the query string 5) Call `/api/limits` with the header `x-sync-token` |
| Expected result | Step 1 returns 405 and deletes nothing. Step 2 returns 403 and deletes nothing. Step 3 returns the number actually deleted, and markers stay until cleared separately. Step 4 is rejected because the token must be in a header only. Step 5 shows the 40,000-request daily read ceiling, the 4,000 MB video budget, and current usage |
| Suite | `security_runner.mjs` (S24 to S26), `prod_test.py` (P34), `purge.py` |
| Status | Passed |
| Evidence | E5, E6, E17 |

Note on authorisation: `/api/limits` checks the header `x-sync-token`, not the event code, as locked in [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) section 6. The API summary table in [SRS](../02-requirements/SRS.md) section 5.2 still describes the `/api/limits` authorisation column as "event code", so it must be corrected to match the code in the next acceptance round [E17].

### 6.25 TC-24 Storage full and video budget
| Item | Detail |
| --- | --- |
| Requirement | FR-17, NFR-12 |
| Precondition | Run on local workerd with the switch `SIMULATE_STORAGE_FULL=1`, and in another phase with `VIDEO_BUDGET_MB=1`, because production has no such switch |
| Steps | 1) Press upload with the full switch on 2) Send a clip once the video budget is exhausted 3) Send a photo once the video budget is exhausted 4) Open the page once the album is closed 5) Walk the message table for all seven cases |
| Expected result | Step 1 returns 507 `storage_full` and shows `"ตอนนี้อัลบั้มเต็ม ส่งเพิ่มไม่ได้ชั่วคราว รูปยังอยู่ในเครื่องคุณ ลองอีกครั้งภายหลังนะ"` ("The album is full right now, so nothing more can be sent for the moment; your photos are still on your device, please try again later") with no file stored. Step 2 returns 507 `video_full` and shows `"อัลบั้มรับวิดีโอครบแล้ว ส่งเป็นรูปแทนได้เลย"` ("The album has taken all the video it can; you can send photos instead"). Step 3 still uploads the photo normally. Step 4 shows the closed message rather than an error code or a blank screen. Step 5 confirms every case has a message and a way forward, no case is silent, and the too-fast message is distinct from the album-full message |
| Suite | `storage_full_test.mjs`, `guards_test.mjs` (ui phase), `ui_test.mjs` (message table), screenshots in `docs/screenshots/errors/` |
| Status | Passed |
| Evidence | E16, E13, E5 |

### 6.26 Checks added after the security review (25 November 2026)

| TC | Additional check | Expected |
| --- | --- | --- |
| TC-02 | Send an unusable `cursor`, then read the first page | The first page returns items, not an empty page |
| TC-05 | Send one id 10 times, then upload a new photo | One file is stored, nine attempts get 412, and the failed attempts do not consume the name quota |
| TC-06 | Send 40 wrong event codes, then the correct one | The first 30 get 403, the next 10 get 429, the correct code is blocked temporarily and works after the block |
| TC-08 | Send 40 wrong `x-sync-token` values | Same as TC-06, and `/api/limits` works after the block expires |

## 7. Entry Criteria

A test round may start only when all eight conditions hold. The checker is the tester, not the developer.
| # | Criterion | Indicator that must be seen | Checker | Status of the latest round |
| --- | --- | --- | --- | --- |
| 1 | Code passes basic checks | `node --check` passes and `wrangler deploy --dry-run` passes | CI | Passed [E6] |
| 2 | Unit and ZIP suites pass | `npm run test:unit` and `npm run test:zip` return 0 | CI | Passed [E6] |
| 3 | Contract against the real host passes | `prod_test.py --skip-upload` gives 31/31 | QA | Passed [E7] |
| 4 | The page loads in both engines | `prod_smoke.mjs` passes on Chromium and WebKit, and the CSP reports no violation | QA | Passed [E6] |
| 5 | The environment counts accurately | For ceiling cases, start from a cleared state and set the constants low enough | Dev | Passed (the script clears state per phase) [E6] |
| 6 | Test data and a deletion plan are ready | It is known which objects will be created, and the delete commands (`delete_test_items.py`, `purge.py`) exist before starting | QA | Passed [E0] |
| 7 | Requirements are stable | [SRS](../02-requirements/SRS.md) version 1.0 with no wording changes during the round | BA | Passed |
| 8 | Testers and real devices are ready (demonstration level only) | At least one phone per group M, with a person holding it | Host | Not complete (see section 10) |

## 8. Exit Criteria
| # | Exit criterion | Target value | Status at the time of writing |
| --- | --- | --- | --- |
| 1 | Every test case has a result | 24 of 24 with some outcome, and part-passed cases state their reason | All 24 (19 passed, 2 conditionally passed, 3 passed in part) |
| 2 | All Must-level FRs pass | 11 of 11 (FR-01 to FR-08, FR-13, FR-14, FR-17) | 8 of 11 (FR-03, FR-05, FR-13 still passed in part) |
| 3 | Should-level FRs pass in proportion | No fewer than 4 of 5 (FR-09, FR-10, FR-11, FR-15, FR-16) | 3 of 5 (FR-09 and FR-15 still passed in part) |
| 4 | Every NFR has a measurement method and none falls below its criterion | 12 of 12 with a measured value or a stated method | All 12 (7 fully passed, 5 passed in part, none below its criterion) |
| 5 | No Blocking or Major defect outstanding | 0 items | 0 items (the 8 defects in section 11.1 are closed) |
| 6 | Measurable quality is within criterion | axe 0 violations, `/api/page` p90 below 10 ms (measured 8.0), no U+FFFD | All three pass [E6, E9] |
| 7 | Test data removed and the album usable | Object count back to the pre-test level, with no `TEST-` name left behind | Passed in the recorded round [E0] |
| 8 | Remaining gaps acknowledged in writing | The host signs off the gaps in [UAT](UAT.md) | Not signed |

**Plain summary: at the time of writing the exit criteria are not met.** Items 2, 3 and 8 remain open, for three reasons that no one can fix by running more tests.

1. There is no real-device matrix covering every device. Real cameras, HEIC decoding on iOS, and the share sheet can only be tested on real phones.
2. The system has never run with 650 guests on real venue wifi. The figure of 57,750 requests (58 percent) is a calculation, not a measurement at the venue [E11].
3. The Google Drive token expires after 7 days and there is no alert, which prevents closing FR-15 [E10].

This document therefore must not be read as "the system is ready on every point" but as "the system has been proven in every environment that can be simulated, with three items left to rehearse before the event".

## 9. Defect severity levels
| Level | Definition | Examples in this project | Decision when found |
| --- | --- | --- | --- |
| Blocking | The system is unusable, data leaks, or data is lost, with no workaround | Another guest's photo can be overwritten, the whole album shows no images, objects deleted before archive lose the copy | Stop testing, fix before continuing, and the round cannot be closed |
| Major | A primary function is wrong but a workaround exists | The rate limiter blocks the whole room, Safari cannot play video without 206, the album opens at the oldest photo | Fix before delivery, but testing may continue |
| Minor | Wrong but with a clear workaround and no data impact | A message is wrong for one case, an empty state does not state its cause, a stale cursor returns 500 instead of the first page | May be fixed in the next round if the host accepts |
| Cosmetic | Visual or wording impact | `kind=poster` accepts images (W1), `POST /i/` does not return 405 (W2) | Record and queue later |

The two middle levels keep their English names so they match the words used in the tools and in project records, while the explanations are in Thai so the host can read them without translation.

## 10. What automation cannot cover

This table is the part to read before trusting any number. Every suite in section 4 simulates an environment, but seven things are out of the tools' reach.
| Topic | Why it cannot be automated | What already substitutes for it | What remains |
| --- | --- | --- | --- |
| Real camera and operating system permission prompts | The file picker offered by the Capture API depends on the OS and the app that opened the link | `rec_test.mjs` uses a fake camera to confirm the code path, and `rec_permission_test.mjs` confirms the fallback when permission is denied | Photos from one real iPhone camera and one real Android camera |
| HEIC decoding on iOS | The decoder belongs to Safari and the OS, not the page | `format_test.mjs` converts a real HEIC to JPEG and confirms the first bytes `ff d8 ff` | An iPhone where Safari itself cannot decode HEIC (a rare case) |
| Share sheet and downloads inside LINE | Each app's WebView has its own dialogs | `blindspots_test.mjs` confirms the fallback when `navigator.share` is absent | The file saving dialog inside LINE itself |
| Venue wifi with 650 guests behind one IP | Real people and equipment are needed in the venue | Capacity test of 40 guests x 3 photos and a flood of 120 photos on local workerd, plus a production probe of 120 requests | A load test from many clients on a real access point, and the behaviour of the 2,000 per 5 minutes limiter |
| Genuinely full R2 | Real storage cannot be taken to its ceiling without damaging data | The 507 path is fired with `SIMULATE_STORAGE_FULL=1` | What R2 actually returns when the bucket is full |
| Bot rules and carrier proxies | This is Cloudflare's decision about the client address | Probes with several User-Agents: browsers get 200, `Python-urllib` gets 403 error 1010 | A phone going out through a proxy that is flagged as suspicious |
| An operator deleting an object while a guest has the album open | A real person has to press delete during use | `blindspots_test.mjs` case DELETED confirms a deleted photo does not leave a broken tile | Cache behaviour in each guest's browser |

The `venue_sim_test.mjs` suite simulates the event conditions across WebKit, a LINE UA, 400 kbps, dead requests, offline, 320 px and CSP, but its own header states that the three items above need real phones. This document therefore claims no more than that [E6].

## 11. Defects found during the project

### 11.1 Defects closed
| # | Symptom observed | Cause | Fix | Confirming case | Status |
| --- | --- | --- | --- | --- | --- |
| 1 | The upload limiter was set to 300 per 5 minutes per IP, so the whole room was blocked at once (600 requests gave 300 with 200 and 24 with 429) | The default assumed one person per IP, but venue wifi puts everyone on one IP | Raised to 2,000 per 5 minutes per IP, kept fail-open behaviour, then fired 600 requests again with 0 errors, 40 requests per second, p50 50 ms, p95 370 ms | G01 to G05 | Closed [E8] |
| 2 | Video on iPhone would not play and could not seek | `/i/` returned 200 with the full file every time, but Safari needs 206 to play a range | Added Range support and returned 206 with `content-range` (measured `bytes 0-99/692`) | S13 to S15, P31 | Closed [E15] |
| 3 | The album opened at the oldest photo, so a guest had to press next about 70 times to reach the reception photos | R2 orders keys ascending, and ids began with a plain epoch | `makeId()` inverts the timestamp (`9999999999999 - now`) so new photos get the smallest key, and the real time is read from `customMetadata.ts` instead of decoding the id | Scenario L, U09 | Closed [E15] |
| 4 | Calling the next page with a stale cursor returned 500 | A cursor R2 would not accept (error 10023) was passed straight into the response | The error is now caught and the first page returned instead of a 500 | `stability_test.py` bad cursor case | Closed [E8] |
| 5 | Writing the same id concurrently returned 500 | No handling for the case where the object already exists during a write | Returns 412 `precondition_failed`, and the client generates a new id and resends | S04 to S06 | Closed [E15] |
| 6 | Two guests with the same name saw each other's photos with no way to separate them | No help to distinguish names, and the system used to rename people by itself | Offers a badge such as `"สมชาย 2"` ("Somchai 2") for the guest to tap, never renames by itself, and never touches a unique name | `name_dupe_test.mjs`, N-06 | Closed [E6] |
| 7 | A HEIC photo from an iPhone would not open on Android | Chromium and Android cannot decode HEIC | Converts on the device with a version of `heic-to` that works under our CSP, then stores JPEG with first bytes `ff d8 ff` | `format_test.mjs` (HEIC-REAL) | Closed [E13] |
| 8 | Android 16 with One UI could not open the recording screen even though the camera permission was granted | The combined camera and microphone request was refused when only the microphone was blocked | Asks for the camera alone first, retries without audio if refused, then forwards to the device camera app | `rec_permission_test.mjs`, V01 to V06 | Closed [E13] |
| 13 | A refused read still spent the daily budget, so a client that kept polling dug itself deeper and could not recover until UTC midnight | The counter was incremented before the decision, and storage was written on every attempt | Decide first, then increment: a refused attempt neither reads nor writes the counter; a unit test asserts the counter stops at the ceiling and storage is written only for allowed reads | `tests/guard.test.mjs` (refused read), B01 to B06 | Closed [E17] |
| 14 | A guest who had used up the daily quota saw "many people are sending at once", which invites a retry that cannot work | The quota and congestion cases shared one message | `guest_limit` has its own message with the reset time, and the file stays on the phone with no retry button | `ui_test.mjs`, TC-08 | Closed [E17] |
| 15 | A `/i/<key>` link shared outside the album still served the bytes after `EXPIRES_AT` | The expiry guard covered the API paths only, not the media path | `/i/` answers 410 `expired` after `EXPIRES_AT`, with a unit test on that path | `tests/media.test.mjs`, TC-09 | Closed [E17] |
| 16 | `/api/limits` compared the token with `===` | Written before a constant-time helper existed | Uses `safeEqual`, and still answers 403 when `SYNC_TOKEN` is unset | `/api/limits` probe 200 / 403 / 403 / 403 | Closed [E17] |
| 17 | The service worker precached files the app never imports (`zip.js`, `text.js`) | `SHELL_FILES` listed everything in `public/` without checking who imports it | Both files left the precache (SHELL v11) but stay in `public/` because `zip.js` is the core of the unfinished FR-12 | `ui_test.mjs`; cache 9,071 bytes smaller | Closed [E17] |

### 11.2 Defects found by firing malformed input
| # | Input used | Symptom | Fix | Status |
| --- | --- | --- | --- | --- |
| 9 | The name `<script>alert(1)</script> ใจดี` | Accepted as a guest name because only the character count was checked | Rejects symbols with `"ชื่อไม่ต้องมีสัญลักษณ์พิเศษ ใช้ตัวอักษรเท่านั้น"` ("No special symbols in the name, letters only") | Closed [E16] |
| 10 | The name `12345 67890` | Accepted as a name because the allowed character set included spaces | Requires at least one letter | Closed [E16] |
| 11 | Uploading `note.md` | A non-image file was placed in the review tray | Rejected in the tray with `"ไฟล์นี้ไม่ใช่รูปหรือวิดีโอ เลือกไฟล์อื่นนะ"` ("This file is not a photo or a video, please choose another file"), and the Worker still returns 415 as a second gate | Closed [E16] |
| 12 | Searching a name that is not in the album | The table went blank and the counter showed a dash, so guests could not tell "not found" from "not loaded yet" | Added empty-state messages that separate the three cases | Fixed in code, not yet retested against real data [E16] |

Tables 11.1 and 11.2 are separate because the causes differ. The first lists defects that came from wrong assumptions about real usage conditions. The second lists defects found by deliberately feeding input a normal user would not type. Both kinds of testing are therefore needed.

## 12. FR and NFR to TC trace summary

The figures in this section are copied directly from [TRACEABILITY-MATRIX](../02-requirements/TRACEABILITY-MATRIX.md) section 5. If the two documents disagree, the RTM is the source of record and this document is corrected.

### 12.1 Functional requirements
| ID | Supporting TC | TC count (items) | Status |
| --- | --- | --- | --- |
| FR-01 | TC-01, TC-06, TC-11 | 3 | Verified |
| FR-02 | TC-12 | 1 | Verified |
| FR-03 | TC-03 | 1 | Partially verified |
| FR-04 | TC-03, TC-04 | 2 | Verified |
| FR-05 | TC-04, TC-10 | 2 | Partially verified |
| FR-06 | TC-03, TC-13 | 2 | Verified |
| FR-07 | TC-04, TC-14 | 2 | Verified |
| FR-08 | TC-02, TC-16 | 2 | Verified |
| FR-09 | TC-17 | 1 | Partially verified |
| FR-10 | TC-19 | 1 | Verified |
| FR-11 | TC-18 | 1 | Verified |
| FR-12 | TC-20 | 1 | Partially verified |
| FR-13 | TC-15 | 1 | Partially verified |
| FR-14 | TC-09 | 1 | Verified |
| FR-15 | TC-22 | 1 | Partially verified |
| FR-16 | TC-23 | 1 | Verified |
| FR-17 | TC-09, TC-24 | 2 | Verified |

All 17 FRs have at least one TC, 100 percent, with no requirement lacking a test point.

### 12.2 Quality characteristics
| ID | Supporting TC | How it is proven | Status |
| --- | --- | --- | --- |
| NFR-01 | TC-16 | Tests the supporting mechanism (bundle and request counting) together with counting through `req_count.mjs` | Verified |
| NFR-02 | No dedicated TC | Measured from `cpuTime` in `wrangler tail` and 24-hour telemetry | Verified |
| NFR-03 | TC-07 | The TC tests the read ceiling, while the 57,750-request criterion comes from a calculation | Partially verified |
| NFR-04 | TC-08 | The TC tests the limiter and fail-open behaviour at guard level | Partially verified |
| NFR-05 | TC-15 | Directly tests the queue and recovery | Partially verified |
| NFR-06 | TC-05 | Directly tests create-only and 412 | Verified |
| NFR-07 | TC-04 | Directly tests type inspection from real bytes and 415 | Verified |
| NFR-08 | TC-11, TC-14 | Tests EXIF stripping together with the header check | Verified |
| NFR-09 | TC-21 | Directly tests axe, tap targets, text and contrast | Verified |
| NFR-10 | TC-21 | Tests WebKit and Chromium from 320 to 1280 px | Partially verified |
| NFR-11 | No dedicated TC | Analysed from requests, CPU and storage against the ceilings | Partially verified |
| NFR-12 | TC-09, TC-24 | Tests the message table across all seven cases | Verified |

NFR-02 and NFR-11 have no dedicated TC because their criteria are system-wide measurements or sums across many requests, not the behaviour of a single case. Both have a measurement method and evidence, so they are not gaps, but they must not be counted as "passed by a TC".

### 12.3 Summary figures that must match the RTM
| Indicator | Value (items or units) | Base | Rate (percent) |
| --- | --- | --- | --- |
| All requirements with a row in the RTM | 29 | 29 | 100.0 |
| FRs with at least one TC | 17 | 17 | 100.0 |
| NFRs whose own criterion is directly tested by a TC | 7 | 12 | 58.3 |
| NFRs whose supporting mechanism only is tested | 3 | 12 | 25.0 |
| NFRs measured by tools or analysis only | 2 | 12 | 16.7 |
| Requirements with status Verified | 18 | 29 | 62.1 |
| Requirements with status Partially verified | 11 | 29 | 37.9 |
| Requirements with status Open | 0 | 29 | 0.0 |
| All TCs in the central register | 24 | 24 | 100.0 |
| TCs that reference at least one FR | 20 | 24 | 83.3 |
| TCs that reference at least one NFR | 11 | 24 | 45.8 |
| TCs that reference both an FR and an NFR | 7 | 24 | 29.2 |
| TCs bound to an NFR or purely a quality case | 4 | 24 | 16.7 |

Back-check of the totals: 20 plus 11 minus 7 equals 24, covering every TC in the register. The four purely quality cases are TC-05, TC-07, TC-08 and TC-21, which are bound directly to NFRs and should not be dropped for having "no FR behind them".

## 13. Test evidence delivered

### 13.1 Evidence sources and where they are kept
| Source | Produced by | Kept at | Status in this fork |
| --- | --- | --- | --- |
| Combined run report | `npm run test:all:local` and `npm run test:all:prod` through `test_runner.mjs` | `docs/reports/test-<stamp>.md` | The folder is created on a run; no file is committed yet |
| Security report | `npm run test:security` through `security_runner.mjs` | `docs/reports/security-<stamp>.md` | The folder is created on a run; no file is committed yet |
| Guest path screenshots | `ui_test.mjs` | `docs/screenshots/test/` | Present in the project as [TEST-CASES](../../../docs/TEST-CASES.md) records |
| Error message screenshots | Manual capture of the wrong code, missing code, failed name, rejected HEIC, rejected MOV, nothing found, and album load failure cases | `docs/screenshots/errors/` | Present in the project |
| Real-device result records | Manual testing of groups M01 to M10 | The result table in [TEST-CASES](../../../docs/TEST-CASES.md) | No results for every device yet |
| Capacity and CPU figures | `capacity_test.py`, `flood_test.py`, `prod_load_probe.py`, `req_count.mjs` | [CAPACITY-RESULTS](../../../docs/CAPACITY-RESULTS.md), [SCENARIOS](../../../docs/SCENARIOS.md), [CPU-MEASUREMENTS](../../../docs/CPU-MEASUREMENTS.md) | Measured figures exist |
| Per-case result tables | `prod_test.py` and the security suites | [TESTING](../../../docs/TESTING.md) and [SECURITY](../../../docs/SECURITY.md) | Complete case tables exist |

### 13.2 What this document does not claim

This document does not claim reports that have not been produced. If `docs/reports/` is empty in this fork, every figure is still traceable to the E1 to E18 files that really exist. When the suites are run in a real environment, the report is written with a timestamped name and becomes additional evidence without any change to this document.

What has no evidence yet, and must not be written as passed
| Item | Status | What must be done to have evidence |
| --- | --- | --- |
| Real-device matrix | Not tested | Rehearse on 5 devices from group M before the event |
| Load test on real venue wifi | Not tested | Gather real clients in the venue |
| ZIP of 100 photos (E03) | Not run | Run on the laptop and compare the file count and CRC |
| Archive against real Drive until `pending: 0` | Not tested | Renew the token and run until the queue is empty |
| Genuinely full R2 | Not tested | Only possible when real storage reaches the ceiling |

## 14. References
| Document | Relationship |
| --- | --- |
| [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) | Central register of TC-01 to TC-24, evidence E0 to E19, and the locked figures |
| [SRS](../02-requirements/SRS.md) | The wording of FR-01 to FR-17, NFR-01 to NFR-12, and section 8, Verification |
| [TRACEABILITY-MATRIX](../02-requirements/TRACEABILITY-MATRIX.md) | Source of the TC to requirement bindings and the summary figures in section 12 |
| [USE-CASES](../02-requirements/USE-CASES.md) | UC-01 to UC-08 referenced by the end-to-end test cases |
| [NFR-SPEC](NFR-SPEC.md) | The measurement method and tools for each NFR |
| [RISK-REGISTER](RISK-REGISTER.md) | Risks R-01 to R-12 that set the priority order in section 3 |
| [UAT](UAT.md) | Acceptance testing by real users and the sign-off table |
| [API-CONTRACT](../04-design/API-CONTRACT.md) | The endpoint contracts that TC-01 to TC-11 check |
| [TESTING](../../../docs/TESTING.md) | Suite names, test levels, and network matrix results (E6) |
| [TEST-CASES](../../../docs/TEST-CASES.md) | The P, U, V, M, Q, E and R cases referenced in the suite column (E7) |
| [CAPACITY-RESULTS](../../../docs/CAPACITY-RESULTS.md) | Load results, real ceilings, and the rate limiter defect (E8) |
| [SCENARIOS](../../../docs/SCENARIOS.md) | Results of the S, M, L, E and V tests and the defects found during them (E15) |
| [SECURITY](../../../docs/SECURITY.md) | Headers, file inspection, limiters, video budget, and create-only (E5) |
| [LIMITATIONS](../../../docs/LIMITATIONS.md) | The gaps and blind spots raised in section 10 (E13) |
| [QA-REPORT](../../../docs/QA-REPORT.md) | On-screen messages and real guest path test results (E16) |
