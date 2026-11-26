# Non-Functional Requirements Specification: shared-album

> Quality requirements for the shared-album shared event photo album, written as measurable quality scenarios
> Mapped to ISO/IEC 25010:2023, with the values actually measured and their evidence codes
> This document expands NFR-01 to NFR-12 from the [SRS](../02-requirements/SRS.md) without changing their meaning or their numbers

## 1. Document Control
| Item | Detail |
| --- | --- |
| Document name | Non-Functional Requirements Specification, shared-album shared event photo album |
| Document ID | D-18 |
| Version | 1.0 |
| Date prepared | 25 November 2026 |
| Prepared by | Business Analyst / System Analyst (portfolio owner) |
| Approved by | Project host (Product Owner, SH-01) as named in [STAKEHOLDER-MATRIX](../01-discovery/STAKEHOLDER-MATRIX.md) |
| Status | Complete 1.0 |
| Related documents | [SRS](../02-requirements/SRS.md), [TRACEABILITY-MATRIX](../02-requirements/TRACEABILITY-MATRIX.md), [TEST-PLAN](TEST-PLAN.md), [UAT](UAT.md), [RISK-REGISTER](RISK-REGISTER.md), [API-CONTRACT](../04-design/API-CONTRACT.md) |
| Central register | [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) |

## 2. Purpose and Scope

### 2.1 Purpose

This document answers three questions: what quality means for this system, what it is measured with, and whether it passes yet. Functional requirements state what the system must do; this document states how well it must do it, under which conditions, and with which evidence.

Quality that cannot be measured is an opinion, so every requirement here is written as a six-part quality scenario with a target number, a repeatable measurement method, and the value actually measured. Where no value exists yet, the document says "not measured" and names the method that would produce it. No number is filled in to look complete.

### 2.2 Scope

In scope

1. The 12 quality characteristics coded NFR-01 to NFR-12 in [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) section 4.6 and [SRS](../02-requirements/SRS.md) section 4
2. The mapping of those characteristics onto the ISO/IEC 25010:2023 product quality model
3. The measured values, the measurement methods, and the evidence codes E0 to E19
4. The environments in which the values were measured, and the measurement gaps still open

Out of scope

1. The functional requirements FR-01 to FR-17 and their Given/When/Then acceptance criteria, which sit in [SRS](../02-requirements/SRS.md) section 3
2. Test procedures and test cases, which sit in [TEST-PLAN](TEST-PLAN.md) and [TEST-CASES](../../../docs/TEST-CASES.md)
3. Risk assessment and mitigation, which sits in [RISK-REGISTER](RISK-REGISTER.md)
4. Architectural decisions and their reasoning, which sit in [ADR](../04-design/ADR.md)

### 2.3 Readers and what they take from this document
| Reader | What they use |
| --- | --- |
| Tester | The pass criterion and measurement method of each NFR, to write cases and decide outcomes |
| Acceptor | A summary table showing which items pass, which pass in part, and where the evidence sits |
| Day-of-event operator | The values to watch during the event and the values that are hard ceilings |
| Portfolio reader | A trace of how quality requirements were turned into numbers and evidence |

## 3. How to read a quality scenario

### 3.1 The six parts of a scenario

Each NFR is written as a single card that answers: who or what is the source, what happens, in which environment, which part of the system is affected, how the system responds, and at which value it counts as passing.
| Part | Term | Question it answers | Example in this document |
| --- | --- | --- | --- |
| Source | Source | Who or what creates the event | A guest opening the link for the first time |
| Stimulus | Stimulus | What event occurs | Opening a 15-photo album page |
| Environment | Environment | Under which conditions it occurs | Chromium at 390x844 on production |
| Affected part | Artifact | Which part of the system is measured | `/api/config`, `/api/list`, `/api/page` |
| Response | Response | What the system does | Bundles thumbnails into one response and caches the reply |
| Measure | Response Measure | Which value is read and at what point it passes | Worker requests per first open, no more than 5 |

### 3.2 Three status values

The statuses here use the same wording as [SRS](../02-requirements/SRS.md) sections 4.1 and 8.2, so that the two documents cannot disagree.
| Status | Meaning | Condition that makes this value apply |
| --- | --- | --- |
| met | A value has been measured and matches the criterion | Repeatable by the stated method, with no outstanding condition affecting the result |
| partially met | Partial evidence exists, but a condition remains untested | The available value comes from a calculation, a simulated browser, or a test machine, not from all real conditions |
| not met | The measured value does not match the criterion, or no evidence exists at all | Used when the criterion genuinely fails, not when it has not been measured yet |
| not measured | The criterion is clear but there is no number yet | The row must also state the measurement method and what has to be prepared |

"Not measured" is not a quality status but an evidence status, which is why it appears in the measured value column rather than the status column. No item in this set is in the not met state.

### 3.3 Evidence codes

Codes E0 to E19 mean what [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) section 6 says. Every value cited here points back to one source file. The codes used most often in this document:
| Code | File | What it is read for |
| --- | --- | --- |
| E5 | [SECURITY](../../../docs/SECURITY.md) | Headers, file inspection, rate limiter, video budget, create-only |
| E6 | [TESTING](../../../docs/TESTING.md) | Test suites and network matrix results |
| E8 | [CAPACITY-RESULTS](../../../docs/CAPACITY-RESULTS.md) | Load results, real ceilings, and where the system starts to break |
| E9 | [CPU-MEASUREMENTS](../../../docs/CPU-MEASUREMENTS.md) | CPU per endpoint and 24-hour telemetry |
| E10 | [EVIDENCE](../../../docs/EVIDENCE.md) | Platform ceilings and external references |
| E11 | [QUOTA-OPTIONS](../../../docs/QUOTA-OPTIONS.md) | Request-count model and the effect of bundle read |
| E12 | [RISK-ANALYSIS](../../../docs/RISK-ANALYSIS.md) | Storage, cost, and trade-offs |
| E13 | [LIMITATIONS](../../../docs/LIMITATIONS.md) | Gaps and blind spots |
| E15 | [SCENARIOS](../../../docs/SCENARIOS.md) | Results of the S, M, L, E, V tests |
| E16 | [QA-REPORT](../../../docs/QA-REPORT.md) | Real user paths and the message table |
| E17 | `src/worker.js` | Routes, guards, bundle and sync in the actual code |
| E18 | `wrangler.toml` | Bindings, cron, and configuration values |

### 3.4 How to read an ESTIMATE value

Some numbers here are unit-price estimates rather than an actual invoice, notably R2 storage and the overage charge. Those values are tagged ESTIMATE in the measured value column and must not be read as money already spent. The rule comes from [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) section 5 item 5 and [RISK-ANALYSIS](../../../docs/RISK-ANALYSIS.md).

## 4. Mapping to ISO/IEC 25010:2023

The ISO/IEC 25010:2023 product quality model works as a shared language when talking to a client, because it shows which requirement is about performance, which about reliability, and which about use. This table is a design mapping, not a certification that the product complies with the whole standard.
| NFR | Dimension in this system | Primary characteristic (25010:2023) | Secondary characteristic | Note on the mapping |
| --- | --- | --- | --- | --- |
| NFR-01 | Request efficiency | Performance efficiency | Time behaviour, resource utilisation | Measures request count and the time the user waits |
| NFR-02 | CPU efficiency | Performance efficiency | Resource utilisation, capacity | CPU per invocation is the constrained resource |
| NFR-03 | Capacity | Performance efficiency | Capacity | The daily request ceiling is the capacity limit of the system |
| NFR-04 | Availability | Reliability | Fault tolerance, availability | The system must tolerate a failing guard without failing the whole event |
| NFR-05 | Resilience | Reliability | Recoverability | Recovers work cut off mid-flight without losing files |
| NFR-06 | Write security | Security | Integrity | Prevents overwriting another person's data |
| NFR-07 | File security | Security | Integrity, authenticity | Inspects the file type from real bytes before accepting |
| NFR-08 | Privacy | Security | Confidentiality | This standard places privacy under security rather than as a separate characteristic |
| NFR-09 | Accessibility | Interaction capability | Accessibility, user assistance | The 2023 standard renamed usability to interaction capability |
| NFR-10 | Compatibility | Compatibility | Co-existence, interoperability, flexibility (adaptability) | Works with different browsers and operating systems, and the layout adapts to width |
| NFR-11 | Cost | Not directly in the model | Performance efficiency (capacity) | Cost is a business constraint, not a product quality dimension, so it is tracked separately |
| NFR-12 | Care and support | Interaction capability | Maintainability (analysability), user error protection | A message that names the cause helps both guest and operator, and every failure needs a way forward |

Reading this table carries three implications that must be stated plainly.

1. One NFR can map to more than one characteristic, because real quality is not cleanly separated. NFR-03 is about capacity, which is part of performance, but its consequence is cost, which is a business constraint.
2. NFR-11 is not in the 25010:2023 model because that model assesses product quality, not price. Mapping cost onto any characteristic is therefore an approximation, not a definition. Stating directly that it is a business constraint is more honest.
3. Compatibility and flexibility are different things even when measured in the same case. NFR-10 therefore has compatibility as its primary characteristic, in the sense of coexisting with different browsers and operating systems, and flexibility as its secondary characteristic, in the sense that the layout adapts to width.

Maintainability has no NFR of its own in the central register, because all 12 were written from behaviour that guests and operators can touch. Code quality is instead proven by the test suites and the decision records. Maintainability therefore appears in two places here: as the secondary characteristic of NFR-12, in reading a cause out of a message, and in the structural evidence cited in [ADR](../04-design/ADR.md) and [TESTING](../../../docs/TESTING.md). The absence of a dedicated NFR is not an oversight but an acknowledgement that "how easy is the code to maintain" has no agreed number in this document set, and no number should be invented to make the table look complete.

## 5. Quality scenarios, one per requirement

This section is the heart of the document. Each item has a six-part scenario, followed by a table of target, measured value, measurement method, evidence and status.

### 5.1 NFR-01 Request efficiency
| Part | Detail |
| --- | --- |
| Source | Guest (SH-02) opening the album link |
| Stimulus | Opening the album for the first time and scrolling to the next page, 15 photos per page |
| Environment | Production at `shared-album.shared-album.workers.dev`, Chromium 390x844, normal network |
| Affected part | `/api/config`, `/api/list`, `/api/page`, and static assets, which do not count as Worker requests |
| Response | Bundles at most 8 thumbnails per request in one `multipart/mixed` reply, with a 620 KB byte ceiling, and caches the response |
| Measure | Worker requests per first open no more than 5, and a 15-photo album page no more than 5 |
| Item | Detail |
| --- | --- |
| Target | First open of the album no more than 5 requests (measured 5) |
| Measured value | 5 requests per first open (config 1, list 1, bundle 3) down from 17; a 15-photo page down to 4 requests; a repeat open down to 1 request |
| Measurement method | `scripts/req_count.mjs` on Chromium 390x844 counts requests reaching the Worker, confirmed by an L-level scenario |
| Evidence | E11, E8 |
| Status | met |

Reading the value: the old figure of 17 came from 2 config requests plus 15 image requests, and it applied only to the first open on each device. After bundling thumbnails the count fell because a whole page of images now travels in three requests, not because caching works harder, which matters because Cloudflare still counts a request that reaches the Worker even when the reply comes from cache [E11].

### 5.2 NFR-02 CPU efficiency
| Part | Detail |
| --- | --- |
| Source | The Worker that bundles thumbnails |
| Stimulus | A `GET /api/page` request bundling 8 thumbnails, roughly 397 KB in total |
| Environment | Production, free plan with a 10 ms CPU ceiling per invocation |
| Affected part | The Blob assembly function and reads of objects from R2 |
| Response | Assembles the bytes into one Blob before sending, does not enqueue chunk by chunk through JavaScript, and keeps the per-response byte ceiling |
| Measure | p90 of `cpuTime` below 10 ms, with no request rejected with status `exceededCpu` |
| Item | Detail |
| --- | --- |
| Target | `/api/page` p90 below 10 ms (measured 8.0) |
| Measured value | median 4.0 ms, p90 8.0 ms, max 16.0 ms from a cold start; 24-hour telemetry covers 10,028 requests at an average of 1.26 ms, with 44 requests above 10 ms (0.44 percent) and no `exceededCpu` at all |
| Measurement method | Reads `cpuTime` from `wrangler tail --format json` while real requests are fired, confirmed against the account's `events.workersInvocations` dataset |
| Evidence | E9 |
| Status | met |

Reading the value: an experiment that removed the ceiling and pushed until 13 ms still returned HTTP 200 with `outcome: ok`, meaning the 10 ms ceiling does not in practice kill requests. The byte ceiling is kept anyway because 10 ms is the written requirement, and cold starts show values as high as 16 ms [E9].

### 5.3 NFR-03 Capacity
| Part | Detail |
| --- | --- |
| Source | 650 guests at a single event (target figure from [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) section 6) |
| Stimulus | Each guest opens 3 album pages, with uploads running throughout the event |
| Environment | Free tier with a 100,000 Worker request ceiling per day, with the whole room behind one public IP from the venue wifi (C-04) |
| Affected part | The request-count model for the whole event against the daily ceiling |
| Response | Reduces requests per open with bundle read, and enforces a daily read ceiling of 40,000 requests in `UploadGuard` |
| Measure | The calculated request count stays below 100,000 per day with room left for uploads |
| Item | Detail |
| --- | --- |
| Target | 650 guests opening 3 pages each without hitting the quota (57,750 requests = 58 percent) |
| Measured value | 57,750 requests, or 58 percent of the ceiling; uploads for the whole event add 27,200 requests (27 percent); the ceiling is reached at roughly 3,000 guests, or 650 guests opening 15 times; not tested with 650 guests on real wifi |
| Measurement method | Analysis of the request model in E11 (counting only requests that reach the Worker) against the ceiling in E10, with assumptions checked by an L-level scenario that completed 2,000 requests in 157 seconds |
| Evidence | E11, E8 |
| Status | partially met |

Reading the value: 58 percent is a calculation, not a measurement at the venue, so this item is not closed. The closest tests are scenario L (200 guests, five photos each) and scenario V (120 people viewing and 20 uploading at once, 140 requests in 22.7 seconds with no errors), which prove the mechanism works at that level but are not 650 people on venue wifi [E15].

Caution when reading: the 40,000-request daily read ceiling in `UploadGuard` counts only `/api/list` and `/api/page`, not `/i/`, which serves media bytes, so it is not the same unit as the 57,750 requests that include media reads. Comparing the two numbers directly would mislead [E5].

### 5.4 NFR-04 Availability
| Part | Detail |
| --- | --- |
| Source | The `UploadGuard` Durable Object that counts rate and budget |
| Stimulus | The counter errors, times out, or is unavailable |
| Environment | Event day with guests sending files continuously, where the guard is an extra layer rather than an indispensable one |
| Affected part | The `POST /api/upload` path |
| Response | Lets the request through (fail-open) instead of rejecting it, because blocking the whole room is worse than letting it pass |
| Measure | When the guard errors, an upload request must still go through, not be rejected because the counter broke |
| Item | Detail |
| --- | --- |
| Target | With the Durable Object down, uploads still work (fail-open) |
| Measured value | The fail-open logic is confirmed by reading the code and by the guard test suite; forcing the Durable Object to actually fail is not measured |
| Measurement method | Inspection of the guard call path in `src/worker.js` together with `scripts/_guard_test.py` and `tests/guard.test.mjs` (5 cases) |
| Evidence | E5, E17 |
| Status | partially met |

Reading the value: the evidence that would close this item is a test that makes the guard genuinely fail, because reading the code confirms only the intent of the path, not the behaviour under real failure. During review it emerged that the limiter had been set to 300 per 5 minutes per IP, which would block the whole room. An experiment with 600 requests let 300 through and rejected 24, so the limit was raised to 2,000 per 5 minutes per IP, and repeating the experiment produced 0 errors [E5, E8].

### 5.5 NFR-05 Resilience
| Part | Detail |
| --- | --- |
| Source | A guest in an area with an unstable signal |
| Stimulus | The network drops mid-upload, or the tab is closed, refreshed, or the screen locks during the request |
| Environment | A phone that keeps the queue in IndexedDB (maximum 20 files, 50 MB, 24-hour lifetime) |
| Affected part | The client-side upload queue and resending with the same id |
| Response | Keeps the file on the device, retries 3 times with backoff, then stops with a message and a retry button |
| Measure | A file cut off mid-flight is not lost from the device and resends successfully when the network returns, without creating a duplicate |
| Item | Detail |
| --- | --- |
| Target | Uploads recover after the network drops mid-upload |
| Measured value | Queue test passes 11 of 11 cases; a clip cut off mid-request leaves no broken object and has a retry path; a network-cut rehearsal on real devices is not measured |
| Measurement method | Tests that cut the network mid-request (chaos and blindspots) together with the queue persistence test and `restoreQueue()` |
| Evidence | E12, E6 |
| Status | partially met |

Reading the value: this passes on Chromium but not yet on real devices across operating systems, so the phrase "recovers" is not fully true yet, because the problems actually seen on phones usually come from operating system behaviour, such as backgrounding the app, rather than from JavaScript alone [E12, E13].

### 5.6 NFR-06 Write security
| Part | Detail |
| --- | --- |
| Source | A guest or link holder trying to overwrite another person's object |
| Stimulus | Sending `POST /api/upload` with an id that already exists, which can be found from `/api/list` |
| Environment | A system with no accounts and no sessions, using the event code as the only credential (C-03) |
| Affected part | The call to `BUCKET.put` on R2 |
| Response | Uses `onlyIf: if-none-match *` so that only a key that does not exist can be written, and replies 412 on collision |
| Measure | A write request using an existing key must get 412 and the bytes of the existing object must not change |
| Item | Detail |
| --- | --- |
| Target | Uploads create only; an overwrite gets 412 |
| Measured value | 412, with the original bytes unchanged; uploading the same id twice leaves one item |
| Measurement method | A test that overwrites an id known from `/api/list`, then checks the bytes before and after |
| Evidence | E5, E6, E15 |
| Status | met |

Reading the value: this is an example of protecting the right layer. Because the system has no per-user permissions to check, it protects at the write layer instead. Preventing overwrites solves a problem that would really affect data, while access stays semi-public as the host chose (C-03) [E5].

### 5.7 NFR-07 File security
| Part | Detail |
| --- | --- |
| Source | A malicious party sending a dangerous file named as an image |
| Stimulus | `POST /api/upload` declaring `content-type` as `image/jpeg` while the real bytes are HTML or text |
| Environment | The normal upload path, with no additional WAF or bot rule |
| Affected part | The `sniffBody()` function and the write to R2 |
| Response | Reads the first 32 bytes, compares them with known signatures, and rejects before any data is written to R2 |
| Measure | A file whose first bytes do not match the declared type must get 415 before anything is written to R2 |
| Item | Detail |
| --- | --- |
| Target | Type inspected from real bytes; a wrong-type file gets 415 |
| Measured value | 415 in every case tested; accepted types are JPEG, PNG, WebP, HEIC/HEIF, MP4/MOV and WebM, judged from the first 32 bytes |
| Measurement method | A test that uploads HTML or text named `.jpg` and checks that no new object appears |
| Evidence | E5, E6 |
| Status | met |

Reading the value: inspecting the real bytes is necessary because `content-type` comes from the client and can be forged. The check runs on two layers, on the client so the user does not waste time, and in the Worker so no other path can bypass it [E5].

### 5.8 NFR-08 Privacy
| Part | Detail |
| --- | --- |
| Source | A guest sending a phone photo with embedded GPS coordinates |
| Stimulus | A JPEG containing APP1, which carries location coordinates, entering the file preparation step |
| Environment | Client-side processing before upload, plus a `Permissions-Policy` header that disables geolocation |
| Affected part | The `stripJpegMeta()` function and image re-encoding |
| Response | Removes APP1 and comments, or re-encodes the whole image when it must be rotated per EXIF, so that the tags disappear together with the rotation |
| Measure | A stored image must contain no APP1 and no location-carrying section |
| Item | Detail |
| --- | --- |
| Target | No GPS stored in uploaded images |
| Measured value | The system strips APP1 or re-encodes the whole image until the tags are gone, including images that need EXIF rotation; video files are not separately inspected for location metadata |
| Measurement method | A test with a JPEG carrying GPS coordinates, then inspection of the stored file's bytes, plus a check that `Permissions-Policy` contains `geolocation=()` |
| Evidence | E5 |
| Status | met |

Reading the value: the proven scope is JPEG, and video has no separate evidence. The item therefore passes against the written criterion, but a reader who interprets it as "every file" must accept that a gap remains, recorded in section 8 [E5].

### 5.9 NFR-09 Accessibility
| Part | Detail |
| --- | --- |
| Source | A guest with poor eyesight, a small screen, or a screen reader |
| Stimulus | Using all three tabs at different font sizes and zoom levels |
| Environment | Chromium, 11 device profiles, font scale 0.9 to 1.25 times |
| Affected part | All three tab screens and the font size control |
| Response | Uses colour tokens that pass contrast, makes tap targets large enough, and keeps controls from overflowing when zoomed |
| Measure | 0 axe violations, every tap target at least 40 px wide or tall, and the smallest text at 11 px |
| Item | Detail |
| --- | --- |
| Target | axe 0 violations, 40 px tap targets, 11 px text |
| Measured value | 0 violations on all three tabs; passes every profile; body contrast 6.8:1 and buttons 4.5:1; the four-level font control does not overflow |
| Measurement method | `a11y_test.mjs`, `device_matrix.mjs` across 11 profiles, `font_control_test.mjs` at 0.9 to 1.25 times, and a contrast check of every colour pair |
| Evidence | E6, E4 |
| Status | met |

Reading the value: 11 px is the accepted minimum, not a desirable target. On a 320 px screen that size makes reading hard for older guests, an outcome recorded in [LIMITATIONS](../../../docs/LIMITATIONS.md) item B10 and the reason the font size control exists [E6].

### 5.10 NFR-10 Compatibility
| Part | Detail |
| --- | --- |
| Source | Guests on a wide range of phones, from old iPhones to Android 16, and on in-app chat browsers |
| Stimulus | Opening and using the album at screen widths from 320 px to 1280 px |
| Environment | WebKit and Chromium including a LINE user agent, 3G, dead requests, and offline mode |
| Affected part | The layout of all three tabs and the primary functions |
| Response | Adapts the layout to width, avoids horizontal scroll, and provides a fallback when a browser capability is missing |
| Measure | No horizontal scroll, no console errors, and all primary functions working at every width in that range |
| Item | Detail |
| --- | --- |
| Target | WebKit and Chromium at 320 px to 1280 px |
| Measured value | Venue simulation passes 11 of 11 cases; device matrix passes 11 of 11 profiles; a 1280x860 desktop does not break the layout; no matrix on real devices yet |
| Measurement method | `venue_sim_test.mjs`, `device_matrix.mjs`, `narrow_screen_test.mjs` |
| Evidence | E6, E8, E13 |
| Status | partially met |

Reading the value: all 11 profiles are simulated browsers with a set user agent and screen size, not real devices. What real devices add is the camera, HEIC decoding, and the share sheet, which are exactly where this item is not fully proven [E13].

### 5.11 NFR-11 Cost
| Part | Detail |
| --- | --- |
| Source | The host (SH-01) who set a budget of 0 baht (C-06) |
| Stimulus | Usage across the whole event window, from one day before to one month after |
| Environment | The Workers and R2 free tier, and Google Drive with the `drive.file` scope |
| Affected part | Request count, CPU, R2 operations, R2 storage, and the monthly charge |
| Response | Uses an album with no database, caps the video budget at 4,000 MB, and warns the host when storage nears full |
| Measure | Requests, CPU and R2 operations stay within the free ceilings, and the actual charge is 0 baht |
| Item | Detail |
| --- | --- |
| Target | Stays inside the free tier for the whole event |
| Measured value | About 20,000 requests per day against a ceiling of 100,000; average CPU 1.26 ms against a ceiling of 10 ms; about 6,000 R2 operations per day; charge 0 baht; R2 storage at 13,600 objects estimated at 12.6 GB against a 10 GB-month ceiling (ESTIMATE) |
| Measurement method | Analysis of real usage figures against the ceilings in E10, plus reading the dashboard and telemetry; the overage cost is estimated from R2 unit prices |
| Evidence | E8, E9, E12 |
| Status | partially met |

Reading the value: requests and CPU are clearly inside the ceiling, but storage is not. At 13,600 objects it is estimated at 12.6 GB, roughly 2.6 GB over, with an estimated overage of about 5.6 baht per month, which the host has accepted. Both numbers are ESTIMATE values from unit prices rather than an actual invoice, and the behaviour of R2 when a bucket is genuinely full has not been observed [E12, E13].

Caution: [CAPACITY-RESULTS](../../../docs/CAPACITY-RESULTS.md) estimates storage from its components, roughly 6 GB for 13,600 photos plus 1.5 GB of thumbnails, while [RISK-ANALYSIS](../../../docs/RISK-ANALYSIS.md) states 12.6 GB for the same object count. The two come from different counting bases, photos only versus all objects, so this document uses 12.6 GB as locked by [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) section 6 and does not add or average the two.

### 5.12 NFR-12 Care and support
| Part | Detail |
| --- | --- |
| Source | A guest who hits a failure during use |
| Stimulus | The Worker replies 410, 429 `too_fast`, 507 `storage_full`, or 507 `video_full` |
| Environment | The screen the guest is actually using, with no technical team beside them |
| Affected part | The message table and the error-code translation in the UI |
| Response | Translates the code into a Thai message that names the cause and the next step, with a button that actually works, keeping "sending too often" separate from "album full" |
| Measure | Every case in the message table must have a message naming the cause and the next action, with no case where the screen stays silent or shows an error code |
| Item | Detail |
| --- | --- |
| Target | Every failure has a message telling the guest what happened and what to do |
| Measured value | Passes across the 7 main cases in the message table: wrong name format, wrong file type, nothing found, sending too often, storage full, video budget full, and album closed |
| Measurement method | Inspection of the message table against the codes the Worker returns, and tests of the paths that produce each message |
| Evidence | E16, E13 |
| Status | met |

Reading the value: the message `"อัลบั้มเต็มสำหรับวันนี้"` ("the album is full for today") used to be shown for rate limiting too, which misled guests and made them stop shooting. Separating the messages was therefore not a wording change but a fix to the behaviour the wording had changed [E5, E16].

## 6. Summary table
| ID | Dimension | Target | Measured value | Status | Evidence |
| --- | --- | --- | --- | --- | --- |
| NFR-01 | Request efficiency | First open no more than 5 requests | 5 requests (was 17) | met | E11, E8 |
| NFR-02 | CPU efficiency | `/api/page` p90 below 10 ms | 8.0 ms (median 4.0) | met | E9 |
| NFR-03 | Capacity | 650 guests x 3 pages within quota | 57,750 requests (58 percent) | partially met | E11, E8 |
| NFR-04 | Availability | Uploads work with the Durable Object down | fail-open logic confirmed, not yet forced to fail | partially met | E5, E17 |
| NFR-05 | Resilience | Recovery after the network drops | queue test 11/11, real devices not tested | partially met | E12, E6 |
| NFR-06 | Write security | Overwrite gets 412 | 412 with the original bytes unchanged | met | E5, E6, E15 |
| NFR-07 | File security | Wrong-type file gets 415 | 415 before anything is stored | met | E5, E6 |
| NFR-08 | Privacy | No GPS in uploaded images | APP1 stripped or re-encoded (JPEG) | met | E5 |
| NFR-09 | Accessibility | axe 0 violations, 40 px taps, 11 px text | 0 violations, 11 profiles, contrast 6.8:1 | met | E6, E4 |
| NFR-10 | Compatibility | WebKit and Chromium, 320 to 1280 px | 11/11 simulated cases, no real devices | partially met | E6, E8, E13 |
| NFR-11 | Cost | Inside the free tier for the whole event | requests and CPU inside, storage estimated over | partially met | E8, E9, E12 |
| NFR-12 | Care and support | Every failure has a message and a way forward | passes 7 main cases | met | E16, E13 |

### 6.1 Counting
| Status | Count (items) | IDs |
| --- | --- | --- |
| met | 7 | NFR-01, NFR-02, NFR-06, NFR-07, NFR-08, NFR-09, NFR-12 |
| partially met | 5 | NFR-03, NFR-04, NFR-05, NFR-10, NFR-11 |
| not met | 0 | none |
| Total | 12 | NFR-01 to NFR-12 |

This count matches [SRS](../02-requirements/SRS.md) section 8.2 and [TRACEABILITY-MATRIX](../02-requirements/TRACEABILITY-MATRIX.md) section 6. If either document changes a status, this document must change in the same round.

### 6.2 Observations from reading the whole table

1. All seven items that fully pass are measurable in a lab or in production with repeatable tools, and need no condition at the venue.
2. All five partially met items depend on conditions outside the team's control: real guests, real devices, the behaviour of a failing Durable Object, and the actual R2 invoice.
3. No item fails, because the criteria were set to fit the architecture rather than set high and explained afterwards. Five partial passes are the evidence that the criteria have not been lowered to look good.

## 7. Measurement environments

The values cited here come from three different environments, and each value must be read in the knowledge of where it came from.
| Environment | What was measured there | Limits on the reading |
| --- | --- | --- |
| production (`shared-album.shared-album.workers.dev`) | CPU per request, 24-hour telemetry, real request counts, and a read-only production probe of 120 requests (0.12 percent of the daily ceiling) | The probe ran from one client on a single home or office link, so throughput stopped at about 16 req/s because the bottleneck was the link and a round trip of about 350 ms, not the Worker |
| workerd with local R2 on one laptop | UI suites, chaos, guard, queue, a flood of 120 images, and the device matrix | The flood latency figures (p50 3.5 seconds, p95 6.1 seconds at 60 concurrent writers) describe this laptop, not Cloudflare |
| Simulated browsers | Venue simulation with 11 cases, device matrix with 11 profiles, axe, font scaling | These set a user agent and screen size, and do not exercise the real camera, real HEIC decoding, or the system share sheet |

### 7.1 What these environments do not tell us

1. Nothing was measured on real venue wifi, so there is no evidence of how 650 guests behind one public IP would experience the album.
2. Nothing was measured from many clients on separate networks at once. The highest concurrency measured was 140 requests in 22.7 seconds from a few test machines.
3. No cost figure comes from an actual invoice. The storage and overage numbers are ESTIMATE values.
4. The behaviour of the Durable Object under real failure was not measured, nor what R2 returns when a bucket is genuinely full. The storage-full test used the switch `SIMULATE_STORAGE_FULL=1`.

Points 1 to 4 are why NFR-03, NFR-04, NFR-05, NFR-10 and NFR-11 remain unclosed even though numbers exist.

### 7.2 Browser storage behaviour to read alongside NFR-05

| Mechanism | Standard or platform behaviour | Consequence here |
| --- | --- | --- |
| Storage API (`navigator.storage.estimate`) | Quota and usage are estimates; agents may obscure exact values to prevent fingerprinting | The queue uses 80% of quota and keeps a 2 MB margin before writing a file (`public/queue.js`) |
| Bucket mode | The default is `best-effort`, which the agent may clear under storage pressure without warning; `navigator.storage.persist()` asks for `persistent` | The code calls `navigator.storage.persist()` once before the first queue write; if the user or browser refuses, the queue stays best-effort with a 24-hour TTL |
| Safari ITP | WebKit deletes script-writable storage after several days without interaction (a seven-day policy) | A guest returning days later may not see the old queue; files older than 24 hours are already discarded |
| Cache Storage | Separate from the browser HTTP cache and governed by the same storage system | The service worker caches the shell and `/i/` objects under 1.5 MB; clearing site data removes both queue and caches |
| Service worker lifecycle | `skipWaiting()` and `clients.claim()` let a new version take control immediately; static files are cache-first with a background refresh; `/api/list` is network-first with a cache fallback | A guest may see the new shell only on the next reload, and may see an older list while offline, which is intended |
| Fonts | The page loads fonts from `/fonts/fonts.css`, shipped with the site | No third-party request is made for fonts, so no guest IP or Referer leaves the boundary on this path (see D-14) |

These limits explain why NFR-05 is "partially met": the system recovers from a dropped network or a refresh, but not from the browser clearing storage on its own.

## 8. Open measurement gaps
| # | Gap | Why it cannot be measured yet | Affects NFR | Method that would close it | Class |
| --- | --- | --- | --- | --- | --- |
| 1 | No real-device matrix covering every device | Real cameras, HEIC decoding and share sheets behave differently from simulated browsers | NFR-05, NFR-10 | Rehearse on 5 devices from group M before the event and record results per device | Material |
| 2 | Never run with 650 guests on real venue wifi | The load figures come from a production probe and test machines, not the venue | NFR-03, NFR-11 | Load test from several clients at the venue, or rehearse at 200 people and extrapolate | Blocking if not rehearsed |
| 3 | No concurrency figure from many clients | The existing measurement came from a few test machines on one network, so it measures the test machines' bottleneck more than the system's | NFR-01, NFR-03 | Fire from 20 or more clients on separate networks, recording requests per second and error rate | Material |
| 4 | Real R2 behaviour above the ceiling has not been observed | 12.6 GB and 5.6 baht are ESTIMATE values from unit prices, and the storage-full test uses a simulation switch | NFR-11 | Read a real invoice after one billing cycle, and test against a real bucket near the ceiling | Material |
| 5 | The Durable Object has not been forced to fail | Reading the code confirms intent, not behaviour | NFR-04 | Make the guard error and confirm uploads still pass, then record the result | Material |
| 6 | Location metadata in video is not inspected separately | File preparation strips JPEG EXIF but does not inspect video | NFR-08 | Inspect the bytes of stored video files, or state the scope publicly as not guaranteed | Cosmetic to Material |

Gap 2 is the only one that could make the whole event fail if left open. The other gaps make the numbers in this document less precise than they should be, but do not flip a conclusion.

## 9. References

### 9.1 Documents inside this set
| Document | Relationship |
| --- | --- |
| [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) | NFR IDs, the evidence register, and the numbers every document must share |
| [SRS](../02-requirements/SRS.md) | The wording of NFR-01 to NFR-12 and section 8, Verification |
| [TRACEABILITY-MATRIX](../02-requirements/TRACEABILITY-MATRIX.md) | Binding of NFRs to test cases and statuses |
| [RISK-REGISTER](RISK-REGISTER.md) | The risks that threaten each quality item |
| [TEST-PLAN](TEST-PLAN.md) | The test plan that puts these scenarios into practice |
| [UAT](UAT.md) | Acceptance with real users |
| [API-CONTRACT](../04-design/API-CONTRACT.md) | The endpoints and constants that NFR-01, NFR-02 and NFR-06 refer to |
| [C4-ARCHITECTURE](../03-modeling/C4-ARCHITECTURE.md) | The components that support performance and availability quality |
| [ADR](../04-design/ADR.md) | The reasoning behind bundle read, create-only and fail-open |

### 9.2 Evidence inside the project
| Code | File | Used in section |
| --- | --- | --- |
| E4 | [DESIGN](../../../docs/DESIGN.md) | 5.9 |
| E5 | [SECURITY](../../../docs/SECURITY.md) | 5.4, 5.6, 5.7, 5.8, 5.12 |
| E6 | [TESTING](../../../docs/TESTING.md) | 5.5, 5.9, 5.10 |
| E8 | [CAPACITY-RESULTS](../../../docs/CAPACITY-RESULTS.md) | 5.3, 5.11, 7 |
| E9 | [CPU-MEASUREMENTS](../../../docs/CPU-MEASUREMENTS.md) | 5.2, 5.11 |
| E10 | [EVIDENCE](../../../docs/EVIDENCE.md) | 5.3, 5.11 |
| E11 | [QUOTA-OPTIONS](../../../docs/QUOTA-OPTIONS.md) | 5.1, 5.3 |
| E12 | [RISK-ANALYSIS](../../../docs/RISK-ANALYSIS.md) | 5.5, 5.11 |
| E13 | [LIMITATIONS](../../../docs/LIMITATIONS.md) | 5.8, 5.10, 5.11, 5.12 |
| E15 | [SCENARIOS](../../../docs/SCENARIOS.md) | 5.3, 5.6 |
| E16 | [QA-REPORT](../../../docs/QA-REPORT.md) | 5.12 |
| E17 | `src/worker.js` | 5.4, 5.6 |

### 9.3 External references
| Topic | Source | Checked on |
| --- | --- | --- |
| ISO/IEC 25010:2023 product quality model | ISO/IEC 25010:2023 (Systems and software Quality Requirements and Evaluation, SQuaRE) | The characteristic and sub-characteristic names used here have not been checked against the actual standard text; the real text must be read before citing it externally |
| Workers limits and pricing | developers.cloudflare.com/workers/platform/limits, /pricing | 15 November 2026 |
| R2 limits and pricing | developers.cloudflare.com/r2/pricing, /r2/platform/limits | 15 November 2026 |
| Static assets and request counting | developers.cloudflare.com/workers/static-assets/billing-and-limitations | 16 November 2026 |

Platform prices and ceilings change, so they must be read again before quoting them to a client, following the rule in [EVIDENCE](../../../docs/EVIDENCE.md) and [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) section 5.
