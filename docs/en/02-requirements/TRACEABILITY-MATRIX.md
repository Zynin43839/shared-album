# Requirements Traceability Matrix (RTM): shared-album

> A trace table linking requirements FR-01 to FR-17 and NFR-01 to NFR-12
> to design, use cases, user stories, test cases and project evidence
> with a forward and backward coverage summary

## 1. Document Control
| Item | Detail |
| --- | --- |
| Document name | Requirements Traceability Matrix, shared-album shared event photo album |
| Document ID | D-09 |
| Version | 1.0 |
| Date prepared | 25 November 2026 |
| Prepared by | Business Analyst / System Analyst (portfolio owner) |
| Approved by | Project host (Product Owner, SH-01) as named in [STAKEHOLDER-MATRIX](../01-discovery/STAKEHOLDER-MATRIX.md) |
| Status | Complete 1.0 |
| Related documents | [SRS](SRS.md), [USER-STORIES](USER-STORIES.md), [USE-CASES](USE-CASES.md), [BUSINESS-RULES](BUSINESS-RULES.md), [TEST-PLAN](../05-quality/TEST-PLAN.md) |
| Central register | [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) |

## 2. Purpose and reading method

This document answers "what did each requirement turn into inside the system, is there a test point supporting it, and has it been proven yet". The point is that an acceptor can see on one page which requirements are closed, which are still open, and where the evidence sits.

Reading the table
| Direction | How to read it | Answers the question |
| --- | --- | --- |
| forward | Left to right: requirement, then design, then UC and US, then TC, then evidence | Has this requirement been built and tested |
| backward | Right to left: which requirements does one TC support | If this test case fails, which requirements are affected |

Status has three values
| Status | Meaning |
| --- | --- |
| Verified | There is measured or tested evidence, and the result matches the pass criterion |
| Partially verified | There is partial evidence, but a condition remains untested, for example real devices or an external service token |
| Open | There is no evidence at all (no item in this set is in this state) |

The "supporting design" column cites design documents and sections verified in this set. If a design document is still in draft, the column cites the document and artefact names instead of section numbers, so that the numbers do not drift when that document is finished.

## 3. Requirements Traceability Matrix

### 3.1 Functional requirements FR-01 to FR-17
| ID | Requirement (summary) | Supporting design | UC | US | TC | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- | --- |
| FR-01 | Access the album by link and event code, with no sign-up | The Worker checks the event code before every path (`withSecurity()`, `handleConfig`) in [C4-ARCHITECTURE](../03-modeling/C4-ARCHITECTURE.md) section 6, decision point W1 in [PROCESS-FLOWS](../03-modeling/PROCESS-FLOWS.md) section 4.1, and the `/api/config` endpoint in [API-CONTRACT](../04-design/API-CONTRACT.md) | UC-01 | US-01 | TC-01, TC-06, TC-11 | Verified | E5, E7, E17 |
| FR-02 | The guest states a name once and the system remembers it | `nameIssue()` and the client-side name gate, the `names` list in `/api/config`, and the stores `localStorage.guest_name` and `my_names` | UC-01 | US-02 | TC-12 | Verified | E16, E1 |
| FR-03 | Take a photo with the camera in the browser | A file input that requests the Capture API, the `"ตรวจก่อนส่ง"` ("Review before sending") tray, and three buttons unlocked by the name | UC-02 | US-03 | TC-03 | Partially verified | E7, E16 |
| FR-04 | Choose a photo or clip from the device library | A multi-file picker, `kindOf()` classifying by bytes, and rejection of a wrong type in the review tray | UC-02 | US-03 | TC-03, TC-04 | Verified | E7, E13 |
| FR-05 | Record video in the page, with a fallback when permission is denied | `getUserMedia` requesting the camera alone, MediaRecorder preferring MP4/H.264, the poster frame, and `/i/<key>` supporting Range and answering 206 | UC-02 | US-03 | TC-04, TC-10 | Partially verified | E6, E12, E13 |
| FR-06 | Review files before sending and delete them | A review tray with the file count, the total size, a per-file delete button and an upload button disabled when empty | UC-03 | US-03 | TC-03, TC-13 | Verified | E16 |
| FR-07 | Prepare files on the device (HEIC to JPEG, resize, strip EXIF, thumbnails) | `prepPhoto()`, `stripJpegMeta()`, resizing the long edge to at most 2048 px, 360 px thumbnails, and keys and metadata in [DATA-MODEL](../03-modeling/DATA-MODEL.md) sections 4 and 5 | UC-03 | US-03 | TC-04, TC-14 | Verified | E10, E5, E13 |
| FR-08 | The shared album shows newest photos first and loads more on demand | `/api/list` with a cursor, `/api/page` batching thumbnails, and grouping keys into rows in [DATA-MODEL](../03-modeling/DATA-MODEL.md) section 7 | UC-04 | US-05 | TC-02, TC-16 | Verified | E15, E11 |
| FR-09 | Search by name and filter "mine", with an empty state | A client-side filter over loaded rows, and three states (loading, empty because of the filter, empty because there are no photos yet) | UC-04 | US-06 | TC-17 | Partially verified | E16, E12 |
| FR-10 | Download a single photo with one of 7 frames | The lightbox, 7 frame swatches, frame drawing with Canvas 2D, and filenames that refer to the photo id | UC-05 | US-07 | TC-19 | Verified | E7, E6 |
| FR-11 | Thank-you card with the guest name, 6 frames, and one message set per language (Thai and English) | Canvas 2D at 1240x1748 px, a flexible name region, and greeting sets in two languages | UC-06 | US-08 | TC-18 | Verified | E16 |
| FR-12 | Download a set of photos as a ZIP | Client-side `zip.js`, filenames carrying the event date, and Thai filenames encoded as UTF-8 | UC-05 | US-09 | TC-20 | Partially verified | E6, E12 |
| FR-13 | Offline queue and resend | An IndexedDB queue (20 files, 50 MB, 24-hour lifetime), `restoreQueue()`, 3 retries with backoff, and resending with the same id | UC-03 | US-04 | TC-15 | Partially verified | E12, E6 |
| FR-14 | Two clocks: upload close and view close | `UPLOAD_UNTIL` checked on the upload path only, `EXPIRES_AT` checked on every endpoint, both values in `/api/config`, and the clock table in [RETENTION](../../../docs/RETENTION.md) | UC-07 | US-10 | TC-09 | Verified | E14, E5 |
| FR-15 | Archive photos to the host's Google Drive | cron every 15 minutes, `SyncLock` with a TTL, a 24-file ceiling per run, the `synced/<id>` marker, and components in [C4-ARCHITECTURE](../03-modeling/C4-ARCHITECTURE.md) section 6 | UC-07 | US-10 | TC-22 | Partially verified | E17, E14, E10 |
| FR-16 | Operator tools: purge, sync, limits | `/api/limits`, `/api/sync`, `/api/purge`, header-only tokens, rejection of methods other than POST, and the section "what verification changed" in [SECURITY](../../../docs/SECURITY.md) | UC-08 | US-10 | TC-23 | Verified | E5, E6, E17 |
| FR-17 | On-screen messages when the album is closed or storage is full | The guest-facing message table covering all 17 codes in `explainError()`, with state and retry button, in [UI-WIREFRAMES](../04-design/UI-WIREFRAMES.md) section 6 | Shared by all UCs | US-05, US-10 | TC-09, TC-24 | Verified | E16, E17, E5 |

### 3.2 Quality attributes NFR-01 to NFR-12
| ID | Requirement (summary) | Supporting design and measurement method | UC | US | TC | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- | --- |
| NFR-01 | First album open uses no more than 5 requests | bundle read through `/api/page` batching thumbnails, the request model in [QUOTA-OPTIONS](../../../docs/QUOTA-OPTIONS.md), counted with `scripts/req_count.mjs` | UC-01, UC-04 | US-01, US-05 | TC-16 (tests the supporting mechanism) | Verified | E11, E8 |
| NFR-02 | `/api/page` p90 below 10 ms | Batching blobs instead of streaming them back through the queue, and reading `cpuTime` from `wrangler tail` plus 24-hour telemetry | UC-04 | US-05 | No dedicated TC (measured with telemetry) | Verified | E9 |
| NFR-03 | 650 guests opening 3 pages each stay inside the quota | A model of 57,750 requests (58 percent of the ceiling), and the 40,000-request daily read ceiling in `UploadGuard` | UC-01, UC-04, UC-07 | US-01, US-05, US-10 | TC-07 (tests the supporting mechanism) | Partially verified | E11, E8, E5 |
| NFR-04 | Uploads still work when the Durable Object fails | `UploadGuard` designed fail-open, and a limiter of 2,000 uploads per 5 minutes per IP | UC-03, UC-08 | US-03 | TC-08 (tests the supporting mechanism) | Partially verified | E5, E17 |
| NFR-05 | Recovery after the network drops mid-upload | IndexedDB queue, 3 retries, `restoreQueue()`, and resending with the same id | UC-03 | US-04 | TC-15 | Partially verified | E12, E6 |
| NFR-06 | Uploads are create-only; overwriting returns 412 | `BUCKET.put` with `onlyIf: if-none-match *`, and the client building a new id when it receives 412 | UC-03 | US-03 | TC-05 | Verified | E5, E6, E15 |
| NFR-07 | Type verified from real bytes; a wrong type returns 415 | `sniffBody()` checking the first 32 bytes before writing, and `nosniff` in the headers | UC-02, UC-03 | US-03 | TC-04 | Verified | E5, E6 |
| NFR-08 | No GPS stored in sent photos | `stripJpegMeta()` removing APP1 and comment segments, re-encoding when a photo must be rotated, and `Permissions-Policy: geolocation=()` | UC-03 | US-03 | TC-11, TC-14 | Verified | E5 |
| NFR-09 | axe 0 violations, tap targets 40 px, text 11 px | Colour tokens, contrast and tap target sizes in [DESIGN](../../../docs/DESIGN.md), and `a11y_test.mjs`, `device_matrix.mjs`, `font_control_test.mjs` | UC-04, UC-06 | US-05, US-08 | TC-21 | Verified | E6, E4 |
| NFR-10 | WebKit and Chromium from 320 px to 1280 px | A layout tested with `venue_sim_test.mjs`, `device_matrix.mjs` and `narrow_screen_test.mjs` | UC-02, UC-04, UC-05 | US-03, US-05, US-07 | TC-21 | Partially verified | E6, E8, E13 |
| NFR-11 | Stays inside the free tier throughout the event | Requests and CPU inside the ceilings, a 4,000 MB video budget, and the storage and cost figures in [RISK-ANALYSIS](../../../docs/RISK-ANALYSIS.md) | UC-07, UC-08 | US-10 | No dedicated TC (Analysis) | Partially verified | E8, E9, E12 |
| NFR-12 | Every failure has a guest-facing message and a remedy | A message table of 7 main cases, and keeping "sending too fast" distinct from "album full" | Shared by all UCs | US-05, US-10 | TC-09, TC-24 | Verified | E16, E13 |

## 4. Forward coverage summary

### 4.1 Counts and coverage rates
| Indicator | Value (count) | Base (count) | Rate (percent) |
| --- | --- | --- | --- |
| All requirements with a row in the RTM | 29 | 29 | 100.0 |
| FR with UC support | 17 | 17 | 100.0 |
| FR with US support | 17 | 17 | 100.0 |
| FR with at least one TC | 17 | 17 | 100.0 |
| NFR with a TC that tests its own criterion directly | 7 | 12 | 58.3 |
| NFR with a TC that tests the supporting mechanism only | 3 | 12 | 25.0 |
| NFR measured by tooling or analysis only | 2 | 12 | 16.7 |
| Requirements carrying an evidence ID | 29 | 29 | 100.0 |
| Requirements in status Verified | 18 | 29 | 62.1 |
| Requirements in status Partially verified | 11 | 29 | 37.9 |
| Requirements in status Open | 0 | 29 | 0.0 |

The figures in this table are calculated from the row counts in section 3, not estimated. 11 of 17 FRs fully pass (64.7 percent) and 7 of 12 NFRs fully pass (58.3 percent), which matches the summaries in [SRS](SRS.md) sections 8.1 and 8.2.

### 4.2 Distribution by use case
| UC | FR covered (count) | TC tied (count) | Note |
| --- | --- | --- | --- |
| UC-01 | 3 | 3 | FR-01, FR-02, FR-17 |
| UC-02 | 3 | 3 | FR-03, FR-04, FR-05 |
| UC-03 | 4 | 6 | FR-06, FR-07, FR-13, FR-17 |
| UC-04 | 3 | 3 | FR-08, FR-09, FR-17 |
| UC-05 | 2 | 2 | FR-10, FR-12 |
| UC-06 | 1 | 1 | FR-11 |
| UC-07 | 3 | 2 | FR-14, FR-15, FR-17 |
| UC-08 | 1 | 1 | FR-16 |

FR-17 is counted in four UCs because it is a requirement about copy that occurs together with those UCs. The counts therefore should not be added straight to 17. This table shows the testing load per UC, not the number of unique requirements.

### 4.3 Requirements with no dedicated TC
| ID | Reason there is no dedicated TC | Verification actually used |
| --- | --- | --- |
| NFR-01 | The request count per album open is the sum of several requests, not the behaviour of one case | Count requests with `scripts/req_count.mjs` (E11) and confirm with TC-16 under load |
| NFR-02 | A value measured from the live system, not behaviour tested by one case | Read `cpuTime` from `wrangler tail` and 24-hour telemetry (E9) |
| NFR-03 | The criterion is a number calculated from the request model, not the result of one case | Analysis from the model against the ceiling (E11, E8); TC-07 tests the mechanism that prevents exceeding the ceiling |
| NFR-04 | The criterion is behaviour when the Durable Object fails, which has never been simulated | Inspection of the guard call path and guard tests (TC-08) |
| NFR-11 | A total across requests, CPU and storage, not a test case | Analysis of real usage against the ceilings (E8, E9, E12) |

The 7 requirements with a TC that tests the criterion directly are NFR-05 to NFR-10 and NFR-12. The remaining 5 in the table above either have a TC that tests the supporting mechanism (NFR-01, NFR-03, NFR-04) or use no TC at all (NFR-02, NFR-11).

## 5. Backward trace (TC to requirement)
| TC | What it tests | FR supported | NFR supported | TC status |
| --- | --- | --- | --- | --- |
| TC-01 | `/api/config` contract and authorisation | FR-01 | - | Pass (P10 to P13) |
| TC-02 | `/api/list` contract, pagination and grouping | FR-08 | - | Pass (P14 to P17) |
| TC-03 | End-to-end photo upload and read back | FR-03, FR-04, FR-06 | - | Pass (P20 to P24, U-02) |
| TC-04 | Rejection of wrong size, type and id | FR-04, FR-05, FR-07 | NFR-07 | Pass (P25 to P29, S07 to S12) |
| TC-05 | Overwriting an existing id must return 412 | - | NFR-06 | Pass (S04 to S06) |
| TC-06 | Wrong event code and missing code | FR-01 | - | Pass (S01 to S03) |
| TC-07 | Daily read ceiling | - | NFR-03 | Pass (B01 to B06) |
| TC-08 | Upload rate limiter | - | NFR-04 | Pass (G01 to G05) |
| TC-09 | Upload close and album close | FR-14, FR-17 | NFR-12 | Pass (U01 to U05) |
| TC-10 | Range, traversal and a missing key | FR-05 | - | Pass (S13 to S15, P31, P32) |
| TC-11 | Security headers, CSP and CORS | FR-01 | NFR-08 | Pass (S21, S22) |
| TC-12 | Name gate and name validation | FR-02 | - | Pass (N-01 to N-06) |
| TC-13 | Review before sending, and nothing sent before confirmation | FR-06 | - | Pass (U-01, U-05) |
| TC-14 | HEIC conversion and EXIF stripping | FR-07 | NFR-08 | Pass (HEIC-REAL, exif) |
| TC-15 | Offline queue and recovery | FR-13 | NFR-05 | Pass on Chromium (queue test 11/11) |
| TC-16 | Newest-first ordering and load-more | FR-08 | NFR-01 | Pass (scenario L) |
| TC-17 | Search, mine filter and empty state | FR-09 | - | Partial pass (A-02 to A-05) |
| TC-18 | Card creation and download | FR-11 | - | Pass (C-01 to C-05) |
| TC-19 | Photo download with a frame | FR-10 | - | Pass (U-20) |
| TC-20 | ZIP correctness | FR-12 | - | Partial pass (case E03 not yet run) |
| TC-21 | Accessibility and responsive layout | - | NFR-09, NFR-10 | Pass on simulated browsers (11 profiles) |
| TC-22 | Archive and lock | FR-15 | - | Partial pass (mock Drive, token still open) |
| TC-23 | Purge and operator tools | FR-16 | - | Pass (S24 to S26, P34) |
| TC-24 | Storage full and video budget | FR-17 | NFR-12 | Pass (storage_full, guards ui) |

Backward counts
| Indicator | Value (count) |
| --- | --- |
| All TCs in the central register | 24 |
| TCs citing at least one FR | 20 |
| TCs citing at least one NFR | 11 |
| TCs citing both FR and NFR | 7 |
| TCs not tied to an FR (tied to an NFR, or a quality case) | 4 |

TC-05, TC-07, TC-08 and TC-21 are quality and security cases, so they tie directly to NFRs rather than FRs, and should not be dropped for having "no FR behind them". The arithmetic check is 20 plus 11 minus 7 equals 24, which accounts for every item in the register.

## 6. Partially passing requirements and the reasons

The following 11 requirements have partial evidence but do not yet meet the criterion, so they are not counted as Verified. The reasons in the table are taken directly from [SRS](SRS.md) sections 8.1 and 8.2, with no rewording to make them look better.
| ID | Status | Reason it is not closed | Evidence held | What must be done to close it |
| --- | --- | --- | --- | --- |
| FR-03 | Partially verified | Real device cameras are not yet tested across every group (M01 to M07) | U01, U04, M01, M02 in part (E7, E16) | Rehearse on 5 devices across the M groups before the event |
| FR-05 | Partially verified | The recorder was tested on Chromium with a simulated camera; real devices are incomplete | V01 to V06 (E6) | Test on one real iPhone and one real Android device |
| FR-09 | Partially verified | The empty state was fixed in code but has not been re-tested with real data in the album | A-01 to A-06 (E16) | Seed sample photos and re-run A-02 to A-05 |
| FR-12 | Partially verified | The 100-photo ZIP rehearsal on a laptop (case E03 in [TEST-CASES](../../../docs/TEST-CASES.md)) has not been run | U12 (E6) | Run case E03 and check the file count and CRCs |
| FR-13 | Partially verified | Network cuts on real devices are not tested on every operating system | queue test 11/11 (E12) | Test M08 on at least one device per operating system |
| FR-15 | Partially verified | Tested against a mock Drive, and the Google token still expires in 7 days | sync test, lock test (E17, E14) | Renew the token and run sync against real Drive until `pending: 0` |
| NFR-03 | Partially verified | It is a calculation; 650 guests on real venue wifi has not been tested | 57,750 requests, or 58 percent (E11, E8) | Load test from several clients at the real venue |
| NFR-04 | Partially verified | The guard logic is confirmed, but the Durable Object has never been forced to fail | Reading the code and the guard test suite (E5, E17) | Make the guard answer with an error and confirm uploads pass |
| NFR-05 | Partially verified | Tested on Chromium only | queue test 11/11 (E12) | Test recovery on real devices |
| NFR-10 | Partially verified | All 11 profiles are simulated browsers; there is no real device matrix yet | venue simulation 11/11 (E6, E8) | Run the device matrix on real devices |
| NFR-11 | Partially verified | Requests and CPU are inside the ceiling, but R2 storage is estimated above 10 GB-month at 13,600 objects (about 12.6 GB) | Cost 0 baht and an estimated excess of 5.6 baht per month (E12, E9) | The host decides to accept the excess or to lower the video limit |

Note on reading the figures: 12.6 GB and 5.6 baht are ESTIMATEs from unit pricing, not an actual invoice, so they should not be cited as costs already incurred.

## 7. Open gaps and the requirements affected

This table is carried over from [SRS](SRS.md) section 8.3 without changing the facts, with one added column for the RTM rows affected.
| # | Gap | IDs affected | Class | How to close |
| --- | --- | --- | --- | --- |
| 1 | No matrix yet on every real device | FR-03, FR-05, FR-13, NFR-10 | Material | Rehearse on 5 devices across the M groups before the event |
| 2 | Never run with 650 guests on real venue wifi | NFR-03, NFR-11 | Blocking if not rehearsed | Load test from several clients at the real venue |
| 3 | The Drive token expires in 7 days and there is no alerting | FR-15 | Blocking if archive is the primary store | Renew and set a reminder, or publish the app |
| 4 | R2 storage estimated about 2.6 GB above the free tier | NFR-11 | Material | Accept the excess charge, or lower the video limit |
| 5 | NFR-04 not fully proven | NFR-04 | Material | Test by making the guard answer with an error |
| 6 | Search and ZIP limited to data already loaded | FR-09, FR-12 | Material | Align button labels and copy with the truth, or load more during search |
| 7 | No moderation and no face blurring | FR-04, FR-07 (side effect) | Material | Agree a written policy before the event |
| 8 | No alerting when the system fails | FR-15, NFR-11 | Cosmetic to Material | Set one external uptime check |

None of the eight gaps turns any requirement into "no evidence", but they keep 11 requirements in section 6 from closing. The distinction matters: having partial evidence is not the same as being fully proven.

## 8. References
| Document | Relationship |
| --- | --- |
| [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) | Central register of FR, NFR, UC, US, BR, TC and evidence E0 to E19 |
| [SRS](SRS.md) | Wording of FR-01 to FR-17 and NFR-01 to NFR-12 with the statuses in section 8 |
| [USER-STORIES](USER-STORIES.md) | Source of the US column and the coverage table in section 6 of that document |
| [USE-CASES](USE-CASES.md) | Source of the UC column and the FR coverage table in section 8 of that document |
| [BUSINESS-RULES](BUSINESS-RULES.md) | BR-01 to BR-08 that underpin several requirements in this table |
| [PRODUCT-BRIEF](../01-discovery/PRODUCT-BRIEF.md) | Goals G-01 to G-05 and the RISK-B risks the requirements answer |
| [AS-IS-TO-BE](../01-discovery/AS-IS-TO-BE.md) | Gaps GAP-01 to GAP-06 that individual requirements close |
| [C4-ARCHITECTURE](../03-modeling/C4-ARCHITECTURE.md) | Components cited in the design column |
| [DATA-MODEL](../03-modeling/DATA-MODEL.md) | Keys and metadata cited by FR-07 and FR-08 |
| [PROCESS-FLOWS](../03-modeling/PROCESS-FLOWS.md) | PF-01 to PF-03 and the HTTP status codes |
| [API-CONTRACT](../04-design/API-CONTRACT.md) | Endpoints cited in the design column |
| [UI-WIREFRAMES](../04-design/UI-WIREFRAMES.md) | Screens and states cited by the user-facing FRs |
| [NFR-SPEC](../05-quality/NFR-SPEC.md) | Measurement method for all 12 NFRs |
| [TEST-PLAN](../05-quality/TEST-PLAN.md) | Source of TC-01 to TC-24 and the test levels |
| [TEST-CASES](../../../docs/TEST-CASES.md) | Cases P, U, V, M, Q, E, R cited in the TC status column |
| [QA-REPORT](../../../docs/QA-REPORT.md) | On-screen messages and real user path results (E16) |
| [SECURITY](../../../docs/SECURITY.md) | File checks, limiters, video budget and create-only (E5) |
| [RETENTION](../../../docs/RETENTION.md) | The two clocks and the deletion order (E14) |
| [RISK-ANALYSIS](../../../docs/RISK-ANALYSIS.md) | Storage and cost figures cited by NFR-11 (E12) |
| [LIMITATIONS](../../../docs/LIMITATIONS.md) | Gaps and blind spots carried into section 7 (E13) |
