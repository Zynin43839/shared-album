# Change Request Log: shared-album

> A record of the change requests that actually occurred in the project, with their impact, their implementation evidence,
> and an impact analysis template for the next request

## Document Control
| Item | Detail |
| --- | --- |
| Document name | Change Request Log, shared-album shared event photo album |
| Document ID | D-23 |
| Version | 1.0 |
| Date prepared | 25 November 2026 |
| Prepared by | Business Analyst / System Analyst (owner of the work) |
| Approved by | Project host (Product Owner, SH-01). Item-by-item approval as stated in the tables is not specified |
| Status | Complete 1.0 |
| Related documents | [SRS](../02-requirements/SRS.md), [ROADMAP](ROADMAP.md), [TRACEABILITY-MATRIX](../02-requirements/TRACEABILITY-MATRIX.md), [RISK-REGISTER](../05-quality/RISK-REGISTER.md) |
| Central register | [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) |

## 1. Purpose and scope

### 1.1 Purpose

This document answers the question "what changed along the way, why, and what did the change affect", so that requirements cannot drift without a trail. Every request here happened in the project. None is a worked example. Each one has evidence of whether it reached the code.

The reason for keeping this log when the team is one person is that an unrecorded change becomes a new fact whose origin nobody remembers. When someone later asks why the system has two clocks, or why this build has no ZIP button, the answer has to be in a file rather than in the writer's memory.

### 1.2 Scope
| In scope | Out of scope |
| --- | --- |
| Requests that changed scope, behaviour or contract | Future release plans (in [ROADMAP](ROADMAP.md)) |
| Impact on FRs, NFRs, business rules and the documents in the set | Full architectural reasoning (in [ADR](../04-design/ADR.md)) |
| Implementation evidence and closing status | Ordinary bug notes that change no requirement (in TEST-CASES and LIMITATIONS) |
| The impact analysis template for a new request | Budget approval, which is outside the authority of the BA/SA |

### 1.3 Recording principles

1. Record only what the files in the project confirm. Where there is no evidence, write "not specified" rather than guessing a date or an approver.
2. Implementation and approval are two different things. The system may be live with no signature, and the log must keep the two apart.
3. A timing impact that was never measured says "not measured". It is not turned into hours so that the table looks complete.
4. Every request must link to at least one requirement or business rule ID. If none can be found, the request is not clear enough yet.

## 2. The change control process

### 2.1 The six steps
| Step | Step name | What happens | Required outcome | Responsible |
| --- | --- | --- | --- | --- |
| 1 | Request | The requester says what does not work or what should change, with the evidence they saw | One paragraph that tells a reader what is being asked | Requester |
| 2 | Impact analysis | Find the requirements, rules, documents and API contracts affected, then assess scope, time and risk | An impact table following the template in section 6 | BA/SA |
| 3 | Decision | Approve, reject, defer, or ask for more information | One decision with its reason and the name of the decider | Host (SH-01) |
| 4 | Implementation | Change the code or the documents as decided | A merged change, or a new document | BA/SA |
| 5 | Verification | Run the test cases tied to that requirement, plus neighbouring cases that could break | Test results naming the case and the date | BA/SA |
| 6 | Record | Update the ID, the status, the evidence and the affected documents | A row that can be closed with evidence, or an open row with an owner | BA/SA |

### 2.2 Statuses used
| Status | Meaning | Condition before changing status |
| --- | --- | --- |
| New | Recorded, not yet analysed | A requester exists and the request is one paragraph |
| Awaiting decision | Impact analysis complete, no decision yet | The impact table is complete in every field |
| Approved | Decided to proceed | The decider's name and the date exist |
| In progress | Work has started | Scope is clear |
| Closed | Done and verified | Test evidence exists and the documents are updated |
| Rejected | Decided not to proceed | The reason and the consequence are recorded |

### 2.3 Who has authority to decide
| Request type | Decider | Reason |
| --- | --- | --- |
| A change to behaviour guests see | Host (SH-01) | The person who carries the reputation of the event |
| A change to architecture or the API contract | BA/SA proposes, host approves | It affects cost and long-term care |
| A change to operator procedure | Operator (SH-03) | The person who runs the procedure |
| A change to copy or colour with no behaviour impact | BA/SA | It sits inside the delegated design scope |

This project has one host and one team, so several requests were decided before anything was written down. This document back-fills from evidence and marks every point where no signature exists. Not inventing an approver name matters more than a complete-looking table.

## 3. Request summary

### 3.1 Summary table
| ID | Confirmable date | Requester | Subject | Requirements affected | Status |
| --- | --- | --- | --- | --- | --- |
| CR-01 | Before 15 November 2026 | Host (SH-01) | Separate the upload closing date from the album closing date (two clocks) | FR-14, BR-08 | Closed |
| CR-02 | 19 November 2026 | BA/SA | Second version of the duplicate-name helper, counting names instead of comparing them | FR-02, BR-02 | Closed |
| CR-03 | 20 November 2026 | BA/SA | Create-only upload, after the security review | NFR-06, BR-06 | Closed |
| CR-04 | 16 November 2026 | BA/SA | Bundle thumbnails to cut requests | NFR-01, NFR-02, NFR-03 | Closed |
| CR-05 | 19 November 2026 | BA/SA | Convert HEIC to JPEG at file selection | FR-07, NFR-08 | Closed |
| CR-06 | 18 November 2026 | BA/SA | The search empty state and the scope of ZIP | FR-09, FR-12, R-11 | Partly open |

The dates in this column are dates the evidence confirms, not the dates the requests were raised, because the submission date of CR-01 to CR-03 and CR-05 was not recorded at the time. Assigning a submission date in hindsight would be inventing data.

### 3.2 What cannot be recorded
| Item | Status | Effect on reading the table | Who can confirm it |
| --- | --- | --- | --- |
| The submission date of CR-01, CR-02, CR-03 and CR-05 | Not specified | The confirmed-result date is used, not the request date | Host (SH-01) and the BA/SA who owns the work |
| Written approval for every item | Not specified | The status Closed means built and tested, not signed | Host (SH-01) |
| The actual time each of the six items took | Not measured (CR-04 carries an ESTIMATE of 4 to 6 hours) | Impact tables show only time that has a number in the evidence | BA/SA from the work log |

## 4. Request detail

### CR-01 Two clocks: separate the upload closing date from the album closing date
| Item | Detail |
| --- | --- |
| Confirmable date | In effect in the build tested on 15 November 2026 (case TC-09). Submission date and approval date not specified |
| Requester | Host (SH-01) |
| Request | Stop accepting photos soon after the event, but keep the album open for guests to view and download for another month |
| Reason | The host's single need contains two conditions that converge: no new photos after a set window, and guests still able to return and browse for a long time. One value can only satisfy one of them |
| Requirements and documents affected | [FR-14](../02-requirements/SRS.md), [BR-08](../02-requirements/BUSINESS-RULES.md), `/api/config`, `/api/upload`, [RETENTION](../../../docs/RETENTION.md), [ADR-07](../04-design/ADR.md), every screen that shows a date |
| Scope impact | Adds one config variable and two check points: `UPLOAD_UNTIL` is checked on upload only, while `EXPIRES_AT` is checked on every endpoint. It touches more than ten config values and every screen that has to state a date |
| Time impact | Not measured, but the scope covers more than ten config values and every screen that shows a date |
| Risk impact | Reduces the risk of guests uploading photos from another event after this one, and the risk of the album closing so early that guests cannot download in time. It adds a new risk: the two values could disagree and the screen would state the wrong date |
| Decision | Implemented in the build as two separate values. Formal approval not specified. The approver is the host (SH-01) |
| Implementation and evidence | `UPLOAD_UNTIL` answers 410 `upload_closed` once the time passes while reads still work, and `EXPIRES_AT` answers 410 `expired` on every endpoint. The values in use are 28 November 2026 and 29 December 2026 [E14, E18]. The upload_closed case and E04 pass [E5, E7] |
| Status | Closed |

### CR-02 Second version of the duplicate-name helper: counting names instead of comparing them
| Item | Detail |
| --- | --- |
| Confirmable date | Fixed and tested on 19 November 2026. Submission date not specified |
| Requester | BA/SA, from duplicate-name testing in the browser |
| Request | Make the duplicate-name warning actually work, and offer a chip for the guest to choose from without renaming them silently |
| Reason | The first version filtered out names equal to that guest's own name before comparing, which left nothing to compare. The warning therefore never appeared, even though the business rule requires it |
| Requirements and documents affected | [FR-02](../02-requirements/SRS.md), [BR-02](../02-requirements/BUSINESS-RULES.md), [UI-WIREFRAMES](../04-design/UI-WIREFRAMES.md), TC-12 |
| Scope impact | Changes the logic inside one client-side function and adds a test case with two devices under the same name. It affects no API and no data structure |
| Time impact | Not measured |
| Risk impact | Reduces the risk of two guests using the same name and seeing each other's photos without knowing. A residual risk remains that people with the same name see each other's photos, which is accepted because there are no accounts |
| Decision | Count duplicate names instead of comparing the list, then offer the name with a numeric suffix for the guest to tap. The system does not rename anyone. Formal approval not specified (host SH-01) |
| Implementation and evidence | `name_dupe_test.mjs` passes: two photos are uploaded under the name `สมชาย` (Somchai), a third guest typing the same name is offered `สมชาย 2` (Somchai 2), the system does not rename without consent, and a unique name is left untouched [E6]. The SAME-NAME blindspot case confirms that photos from both people remain in the album [E13] |
| Status | Closed |

### CR-03 Create-only upload after the security review
| Item | Detail |
| --- | --- |
| Confirmable date | Coded and tested in the 43-case security round recorded on 20 November 2026. Approval date not specified |
| Requester | BA/SA, from the security review results |
| Request | Forbid overwriting an existing object, and answer 412 when an id repeats |
| Reason | Photo ids appear in `/api/list` for everyone to see, and writing to R2 overwrites by default when a key exists. One guest could therefore overwrite another guest's photo without needing any special permission |
| Requirements and documents affected | [NFR-06](../02-requirements/SRS.md), [BR-06](../02-requirements/BUSINESS-RULES.md), `/api/upload`, [ADR-05](../04-design/ADR.md), [SECURITY](../../../docs/SECURITY.md), TC-05 |
| Scope impact | Adds the header `If-None-Match: *` at one write point, and the client interprets 412 as an id collision and generates a new id. No read path is affected |
| Time impact | Not measured |
| Risk impact | Reduces the risk of overwriting someone else's photo from "possible if you know the id" to "not possible", but does not prevent reading, because the album is still semi-public with no accounts or login per OS-01 |
| Decision | Use create-only for every write of a photo, a thumbnail and a poster. Formal approval not specified (host SH-01) |
| Implementation and evidence | Cases S04 to S06 and TC-05 pass: uploading an existing id returns 412, and resending after a dropped connection is safe because a retry with the same id cannot damage the photo [E5, E7]. The table "What the 2026-11-20 audit changed" records this round [E5] |
| Status | Closed |

### CR-04 Bundle thumbnails to cut requests
| Item | Detail |
| --- | --- |
| Confirmable date | 16 November 2026 |
| Requester | BA/SA, from the request model in [QUOTA-OPTIONS](../../../docs/QUOTA-OPTIONS.md) |
| Request | Make opening an album page use fewer requests to the Worker without reducing the number of photos a guest sees |
| Reason | A page of 15 photos cost 15 requests and the first album open cost 17, against a ceiling of 100,000 requests per day. The model of 650 guests opening three pages each came to 57,750 requests, or 58% of the ceiling, which left little margin once guests browsed again or uploaded more |
| Requirements and documents affected | [NFR-01](../02-requirements/SRS.md), [NFR-02](../02-requirements/SRS.md), [NFR-03](../02-requirements/SRS.md), `/api/page`, [ADR-03](../04-design/ADR.md), [API-CONTRACT](../04-design/API-CONTRACT.md), [RISK-REGISTER](../05-quality/RISK-REGISTER.md) |
| Scope impact | Adds a new endpoint that returns several thumbnails in one response, up to 8 images, with a 200 KB ceiling per part and 620 KB per response, plus a fallback to per-image requests when the bundle fails |
| Time impact | Roughly 4 to 6 hours, an ESTIMATE from the options table [E11] |
| Risk impact | Cuts requests per use: the first album open from 17 to 5 and a page of 15 photos from 15 to 4, which lowers the chance of hitting the 100,000 requests per day ceiling. It adds the risk of a slower first image because the whole bundle has to arrive, and adds code complexity because a fallback path is needed |
| Decision | Use the bundle read for thumbnails only. Video stays on separate requests because it needs Range. Formal approval not specified (host SH-01) |
| Implementation and evidence | The first album open costs 5 requests (previously 17) and a page of 15 photos costs 4 (previously 15). CPU for `/api/page` is 4.0 ms median and 8.0 ms p90, inside the 10 ms ceiling, with no `exceededCpu` in 24 hour telemetry [E11, E8, E9] |
| Status | Closed |

### CR-05 Convert HEIC to JPEG at file selection
| Item | Detail |
| --- | --- |
| Confirmable date | Confirmed with a real HEIC file on 19 November 2026. Submission date not specified |
| Requester | BA/SA, from the symptom that iPhone photos would not open on Android |
| Request | Make photos shot on an iPhone open on every target device without asking the guest to convert anything |
| Reason | Android browsers cannot decode HEIC, so uploaded photos would appear as broken tiles for half the room. That is a failure guests see immediately and it makes the album look broken |
| Requirements and documents affected | [FR-07](../02-requirements/SRS.md), [BR-03](../02-requirements/BUSINESS-RULES.md), [BR-04](../02-requirements/BUSINESS-RULES.md), [NFR-08](../02-requirements/SRS.md), [ADR-08](../04-design/ADR.md), [LIMITATIONS](../../../docs/LIMITATIONS.md) case B1 |
| Scope impact | Adds a conversion step to the client-side pipeline before upload, using a build of the converter that runs under CSP without `unsafe-eval`, and stores JPEG every time |
| Time impact | Not measured, but there is a measurable cost: the converter import is about 3 MB and only happens in browsers that cannot decode HEIC themselves |
| Risk impact | Reduces the risk of half the room seeing broken photos to zero when conversion succeeds. It adds the risk that older devices use more CPU and battery during file preparation, and the risk that a converted file loses pixel-level quality |
| Decision | Convert at file selection rather than at upload, so the guest sees the photo that will actually be sent before pressing send. Formal approval not specified (host SH-01) |
| Implementation and evidence | The stored file starts with the bytes `ff d8 ff` and opens on Android. A 3200×2400 photo of 4.74 MB becomes about 0.73 MB, or 15.3% of the original, and the test image scores PSNR 42.6 dB and SSIM 0.991 [E10, E13]. The HEIC-REAL and exif cases pass [E5] |
| Status | Closed |

### CR-06 The search empty state and the scope of ZIP
| Item | Detail |
| --- | --- |
| Confirmable date | The empty state was fixed in code and recorded in the QA report on 18 November 2026. The ZIP part is still awaiting a decision |
| Requester | BA/SA, from the QA report and the list of items needing a host decision |
| Request | (a) Make an empty search result say "not found" rather than "still loading". (b) Decide whether the ZIP button should download the photos already loaded or fetch the whole album |
| Reason | Both come from the same cause: search and file bundling run on the client, so they only see data already loaded. Without stating the scope, guests interpret it as photos being lost, a misunderstanding that damages trust more than an ordinary bug |
| Requirements and documents affected | [FR-09](../02-requirements/SRS.md), [FR-12](../02-requirements/SRS.md), [R-11](../05-quality/RISK-REGISTER.md), [UI-WIREFRAMES](../04-design/UI-WIREFRAMES.md) sections 6.3 and 6.7, [LIMITATIONS](../../../docs/LIMITATIONS.md) |
| Scope impact | Part (a) is copy and three distinct states: loading, empty because of the filter, and empty because there are no photos yet. Part (b), if the whole album is chosen, significantly affects request count and the time spent bundling files |
| Time impact | Not measured, for either part |
| Risk impact | Reduces the risk of guests believing photos are lost, but does not remove the constraint that search only sees photos already loaded. Renaming the button makes the copy accurate without adding requests |
| Decision | Part (a) is implemented, with the copy "No photos of … among the photos loaded. Try a shorter name, or load more." (`ไม่พบภาพของ … ในภาพที่โหลดมา ลองพิมพ์ชื่อให้สั้นลง หรือกดโหลดเพิ่ม`) Part (b) is undecided. The host (SH-01) must choose between renaming the button to match reality and loading more during search |
| Implementation and evidence | The empty state exists in the code and the copy is written, but it has not been re-tested against an album with real data because the test round cleared the album [E16]. The ZIP writer is in `public/zip.js` and passes the zip test, but the portfolio build has no button in the UI [E0] |
| Status | Partially open (a closed, b awaiting decision) |

## 5. Lessons from the six requests
| Pattern found | Example request | Lesson that carries over |
| --- | --- | --- |
| A request that looks small but touches the whole system | CR-01 | Splitting one concept into two values costs less than chasing screens that show the wrong date later, so it belongs in config from day one |
| Logic that survives reading but not use | CR-02 | Filtering your own name out before comparing sounds reasonable but disables the feature. It needs testing with a real two-device situation, not a code review |
| A hole created by a platform default | CR-03 | Writing an object defaults to overwrite. A system that lets strangers write must change that default rather than adding a check afterwards |
| A cost cut paid for with experience | CR-04 | Every request-cutting measure has a price. The price of the bundle is a slower first image, so a fallback is required, along with a rule for when to take it |
| A gap visible to the naked eye | CR-05 | Broken photos for half the room is a problem guests see before the team does. Measuring with real files from the start would have found it before the event |
| A constraint that turns into a communication problem | CR-06 | When the architecture can only do so much, what remains is telling the truth on screen. Renaming a button is cheaper than rebuilding the architecture |

The overall conclusion is that none of the six requests came from the host changing their mind. Each came from a measurement or a test that showed a previous belief was wrong. All six had a number or a test case behind them before the decision, and the one item without an answer (CR-06 part b) is recorded as open rather than guessed.

## 6. Impact analysis template

Use this template for every new request before deciding. Where a field has no data, write "not specified" or "not measured" and never leave it blank.
| Item | What to fill in | Example from CR-04 |
| --- | --- | --- |
| Request ID and name | The CR ID and a name a reader understands | CR-04 Bundle thumbnails |
| Requester and date | The role name and the date the evidence confirms | BA/SA, 16 November 2026 |
| Measured problem | A number or a symptom that was seen, not a feeling | A page of 15 photos cost 15 requests, the first album open cost 17 |
| Requirements affected | FR, NFR, BR IDs | NFR-01, NFR-02, NFR-03 |
| Documents affected | The documents in the set that must be updated | API-CONTRACT, ADR-03, RISK-REGISTER |
| Scope impact | The parts of the system that must change, and the parts that must not | Adds `/api/page`, leaves upload untouched |
| Time impact | Working hours, marked ESTIMATE or MEASURED | Roughly 4 to 6 hours (ESTIMATE) |
| Risk impact | The risks reduced and the risks added | Requests per page drop to 4 and the first open to 5, adding latency to the first image |
| Options not chosen | The other options with the reason each was dropped | Reducing a page to 8 photos, because the user experience clearly gets worse |
| Decision and decider | Approve, reject or defer, with the name of the decider | Approved by BA/SA, formal approver not specified |
| Verification evidence | Test cases and the numbers after the change | 4 requests per page, p90 8.0 ms |
| Status and closing date | The status per section 2.2 | Closed |

## 7. References
| Document | Relationship |
| --- | --- |
| [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) | CR IDs, requirement IDs and the numbers every document must share (E0) |
| [SRS](../02-requirements/SRS.md) | The requirements and acceptance criteria the six requests affect |
| [BUSINESS-RULES](../02-requirements/BUSINESS-RULES.md) | Rules BR-02, BR-06 and BR-08 that changed or were confirmed |
| [TRACEABILITY-MATRIX](../02-requirements/TRACEABILITY-MATRIX.md) | Linking requirements to test cases after the change |
| [ROADMAP](ROADMAP.md) | The releases that carry the work still open |
| [ADR](../04-design/ADR.md) | The architectural reasoning behind CR-01, CR-03, CR-04 and CR-05 |
| [RISK-REGISTER](../05-quality/RISK-REGISTER.md) | Risks R-10 and R-11, which relate to requests in this log |
| [QUOTA-OPTIONS](../../../docs/QUOTA-OPTIONS.md) | The request model and options that produced CR-04 (E11) |
| [SECURITY](../../../docs/SECURITY.md) | The security review results that produced CR-03 (E5) |
| [QA-REPORT](../../../docs/QA-REPORT.md) | The list of items needing a host decision, which produced CR-06 (E16) |
