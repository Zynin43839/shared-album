# Glossary: shared-album

> The glossary of terms and reference IDs for the 25-document BA/SA set
> The single place that answers "what does this ID mean" and "what does this word mean in this set"

## Document Control
| Item | Detail |
| --- | --- |
| Document name | Glossary, shared-album shared event photo album |
| Document ID | D-24 |
| Version | 1.0 |
| Date prepared | 25 November 2026 |
| Prepared by | Business Analyst / System Analyst (owner of the work) |
| Approved by | Project host (Product Owner, SH-01). Formal approval not specified |
| Status | Complete 1.0 |
| Related documents | All 24 documents in the set, and [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) |
| Central register | [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) |

## 1. Purpose and how to use it

### 1.1 Purpose

This document set carries dozens of ID families, each with its own owner and its own counting rule. A reader who opens a document halfway through therefore needs one place that says `R-11` is a risk and not a requirement, and that `C-01` in QA-REPORT is a card test case rather than a constraint. This document is that place.

The second goal is consistency of language. This set deliberately uses certain words instead of others, for example "guest" rather than "user", and "event code" rather than "password". Mixing them up misleads the reader at the point that matters most, which is access rights.

### 1.2 How to use it

1. When you meet an abbreviation or an ID you do not recognise, look in section 2 first, because it holds every ID table.
2. When you meet a technical term, look in section 3, which explains it and names the document that goes further.
3. When you write a new document, use the words in section 4 and avoid the words in section 5.
4. When you cite another document, use the name and the D-xx ID from section 6.

## 2. ID glossary

### 2.1 Document IDs and requirement IDs
| Prefix | Meaning | Range used in this set | Example | Owning document |
| --- | --- | --- | --- | --- |
| D-xx | Document: the number of a document in the 25-document set | D-00 to D-24 | D-05 is the SRS | [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) |
| P-xx | Problem: a problem the system has to solve | P-01 to P-06 | P-03 iPhone photos do not open on Android | [PRODUCT-BRIEF](../01-discovery/PRODUCT-BRIEF.md) |
| G-xx | Goal: a measurable goal | G-01 to G-05 | G-04 a dropped connection loses no photos | [PRODUCT-BRIEF](../01-discovery/PRODUCT-BRIEF.md) |
| IS-xx | In Scope: a capability built this round | IS-01 to IS-10 | IS-07 offline queue and resend | [SRS](../02-requirements/SRS.md) |
| OS-xx | Out of Scope: a capability deliberately cut | OS-01 to OS-06 | OS-02 central database | [SRS](../02-requirements/SRS.md) |
| SH-xx | Stakeholder | SH-01 to SH-07 | SH-02 guest at the event | [STAKEHOLDER-MATRIX](../01-discovery/STAKEHOLDER-MATRIX.md) |
| FR-xx | Functional Requirement | FR-01 to FR-17 | FR-14 two clocks | [SRS](../02-requirements/SRS.md) |
| NFR-xx | Non-Functional Requirement: a measurable quality attribute | NFR-01 to NFR-12 | NFR-06 create-only upload | [SRS](../02-requirements/SRS.md), [NFR-SPEC](../05-quality/NFR-SPEC.md) |
| UC-xx | Use Case | UC-01 to UC-08 | UC-03 review and upload | [USE-CASES](../02-requirements/USE-CASES.md) |
| US-xx | User Story: a story of a guest or the host | US-01 to US-10 | US-04 resend after the connection drops | [USER-STORIES](../02-requirements/USER-STORIES.md) |
| BR-xx | Business Rule | BR-01 to BR-08 | BR-08 readable after upload closes, fully closed after the album closes | [BUSINESS-RULES](../02-requirements/BUSINESS-RULES.md) |
| TC-xx | Test Case: system-level test case | TC-01 to TC-24 | TC-05 overwriting an existing id must return 412 | [TEST-PLAN](../05-quality/TEST-PLAN.md) |
| UAT-xx | User Acceptance Test: acceptance scenario | UAT-01 to UAT-06 | UAT-01 enter the album with a link and a name | [UAT](../05-quality/UAT.md) |
| R-xx | Risk | R-01 to R-12 | R-11 search and ZIP limited to loaded data | [RISK-REGISTER](../05-quality/RISK-REGISTER.md) |
| GAP-xx | Gap: the distance between the current state and the wanted state | GAP-01 to GAP-06 | GAP-03 iPhone files do not open on other devices | [AS-IS-TO-BE](../01-discovery/AS-IS-TO-BE.md) |
| CR-xx | Change Request | CR-01 to CR-06 | CR-04 bundle thumbnails | [CHANGE-REQUEST-LOG](CHANGE-REQUEST-LOG.md) |
| ADR-xx | Architecture Decision Record | ADR-01 to ADR-10 | ADR-03 bundle thumbnails within a byte ceiling | [ADR](../04-design/ADR.md) |
| PF-xx | Process Flow: process diagram | PF-01 to PF-03 | PF-03 archive to Google Drive | [PROCESS-FLOWS](../03-modeling/PROCESS-FLOWS.md) |
| SEQ-xx | Sequence Diagram | SEQ-01 to SEQ-05 | SEQ-02 uploading one file | [SEQUENCE-DIAGRAMS](../03-modeling/SEQUENCE-DIAGRAMS.md) |
| PII-xx | Personally Identifiable Information: an item of personal data | PII-01 to PII-07 | PII-01 guest name | [DFD-PRIVACY](../03-modeling/DFD-PRIVACY.md) |
| DFD | Data Flow Diagram | Uses the file name DFD-PRIVACY with no number | DFD-PRIVACY level 0 and level 1 | [DFD-PRIVACY](../03-modeling/DFD-PRIVACY.md) |
| A-xx | Assumption: a registered assumption | A-01 to A-08 | A-05 the album is semi-public | [SRS](../02-requirements/SRS.md) |
| C-xx | Constraint: a limit that shapes the design | C-01 to C-08 | C-01 the free tier ceiling | [SRS](../02-requirements/SRS.md) |
| L-xx | Locked decision: an agreed decision for the document set | L-01 to L-07 | L-04 the ID families in use | [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) |
| E0 to E19 | Evidence: evidence held in the project | E0 to E19 | E14 is RETENTION | [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) |
| M1 to M5 | Milestone | M1 to M5 | M2 event-day build ready | [ROADMAP](ROADMAP.md) |
| AC | Acceptance Criteria | No number, counted inside each FR | AC item 3 of FR-06 | [SRS](../02-requirements/SRS.md) |
| GL-xx | Reserved prefix for glossary items | Not used in this set | GL-01 (none yet) | This document |

A note on M: the milestones in [ROADMAP](ROADMAP.md) use a single digit (`M1` to `M5`), while the device test cases in [TEST-CASES](../../../docs/TEST-CASES.md) use two digits (`M01` to `M10`). They are therefore told apart by the number of digits, not by a hyphen.

### 2.2 Set-level test case IDs

Besides TC-01 to TC-24, which are system-level cases, there are sub-case IDs that begin with a single letter. These are not requirement IDs and should never be cited as requirements.
| Group | Means | Example | Where the set comes from |
| --- | --- | --- | --- |
| P | HTTP and API contract on the real host | P10 to P13 | [TEST-CASES](../../../docs/TEST-CASES.md) |
| U | The guest path in the browser | U-02, U-05 | [TEST-CASES](../../../docs/TEST-CASES.md) |
| V | The in-page video recorder | V01 to V06 | [TEST-CASES](../../../docs/TEST-CASES.md) |
| M | Real devices (manual) | M01, M02 | [TEST-CASES](../../../docs/TEST-CASES.md) |
| Q | QR and the link guests receive | Q04 | [TEST-CASES](../../../docs/TEST-CASES.md) |
| E | Event-day rehearsal | E04 | [TEST-CASES](../../../docs/TEST-CASES.md) |
| R | Recovery when something goes wrong | R01 to R04 | [TEST-CASES](../../../docs/TEST-CASES.md) |
| S | Security (and stability probes in a separate file) | S01 to S26 as the central register cites them | [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) TC-10, TC-11, TC-23, [STABILITY](../../../docs/STABILITY.md) |
| N | Name gate and name validation | N-01 to N-06 | [QA-REPORT](../../../docs/QA-REPORT.md) |
| A | Album, search and empty states | A-02 to A-05 | [QA-REPORT](../../../docs/QA-REPORT.md) |
| C | Thank-you card | C-01 to C-05 | [QA-REPORT](../../../docs/QA-REPORT.md) |
| D | Devices and screen widths | D-01, D-02 | [QA-REPORT](../../../docs/QA-REPORT.md) |
| G | Rate limit and video budget | G01 to G05 | [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) TC-08 |
| B | Daily read ceiling | B01 to B06 | [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) TC-07 |

### 2.3 Careful with IDs that look the same
| Problem found | Example that causes confusion | How to tell them apart |
| --- | --- | --- |
| A single letter is used both as a test group and as a requirement ID | `C-01` in QA-REPORT is a card case, while `C-01` in the SRS is the free tier ceiling constraint | Read the owning document and the section. Inside a test case table, treat it as a case |
| A single letter is used both as a test group and as a risk ID | `R01` in TEST-CASES is a recovery case, while `R-01` in RISK-REGISTER is the risk that requests run out | There are 12 risks and they live only in the risk register, while there are 4 recovery cases |
| The letter S is used both in the security set and in stability probes | `S02` in STABILITY is a Range request, while `S02` in the central register sits in the event-code checks (TC-06) | The security set has 42 cases and STABILITY has 15, so read the file name |
| A single letter is used both as a test group and as an evidence ID | `E04` in TEST-CASES is the event-day rehearsal, while `E4` in the central register is DESIGN | Evidence is written as E followed by digits with no leading zero |
| A diagram node looks like an ID | `W2`, `W10`, `G6`, `B9` in PROCESS-FLOWS | They are Mermaid node names, not test IDs and not requirement IDs |
| A test set name with no number | `queue test`, `scenario L`, `HEIC-REAL`, `storage_full` | They are file or case names in TESTING and TEST-CASES. They are usable as evidence but have no sequence number, so always cite the source file with them |

This observation is not a defect that can be fixed in a day, because renaming IDs would break the links in every document that already cites them. The proposed fix is to add a prefix to test case IDs in the next revision round, for example turning `C-01` into `TCC-01`. That has to be done across the whole set at once and recorded as a new CR, not one document at a time.

## 3. Technical terms
| Term | Meaning in this document set | Document that goes further | Watch out for |
| --- | --- | --- | --- |
| R2 | Cloudflare object storage. No charge for egress, a charge for storage | [C4-ARCHITECTURE](../03-modeling/C4-ARCHITECTURE.md), [DATA-MODEL](../03-modeling/DATA-MODEL.md) | The free ceiling is 10 GB-month, not 10 GB for life |
| Worker request | A request that reaches Worker code. Cache hits count, static assets do not | [QUOTA-OPTIONS](../../../docs/QUOTA-OPTIONS.md) | Cache does not reduce request count, because the Worker runs before the cache |
| static asset | A file in `public/` that Cloudflare serves itself without entering the Worker | [C4-ARCHITECTURE](../03-modeling/C4-ARCHITECTURE.md) | Cannot store guest uploads, and does not support Range |
| Durable Object | A stateful object that processes one request at a time, used as a mutex and a counter | [C4-ARCHITECTURE](../03-modeling/C4-ARCHITECTURE.md) | There are two: `SyncLock` and `UploadGuard` |
| subrequest | A request the Worker sends out during one execution | [C4-ARCHITECTURE](../03-modeling/C4-ARCHITECTURE.md) | The ceiling of 50 per invocation is why the archive moves 10 files per round on Free (4 subrequests per file) |
| bundle read | Combining several thumbnails into one HTTP response with `multipart/mixed` | [ADR-03](../04-design/ADR.md), [API-CONTRACT](../04-design/API-CONTRACT.md) | Ceiling of 8 images, 200 KB per part and 620 KB per response |
| create-only | A write that fails when the key already exists, using `If-None-Match: *` | [ADR-05](../04-design/ADR.md), [SECURITY](../../../docs/SECURITY.md) | Prevents overwriting, does not prevent reading |
| fail-open | When the guard fails, let the next request through instead of blocking it | [ADR-06](../04-design/ADR.md), [SECURITY](../../../docs/SECURITY.md) | Chosen because the whole room sits behind one IP |
| Range request | A request for part of a byte range. Must answer 206 with `Content-Range` | [API-CONTRACT](../04-design/API-CONTRACT.md), [STABILITY](../../../docs/STABILITY.md) | Safari needs a 206 before it will play video |
| cursor | The pointer to the next page of an R2 listing | [API-CONTRACT](../04-design/API-CONTRACT.md), [DATA-MODEL](../03-modeling/DATA-MODEL.md) | An old cursor may stop working if objects were added in between |
| poster frame | The still image shown in place of a video before it plays | [DATA-MODEL](../03-modeling/DATA-MODEL.md) | Stored as `m/<id>-p.jpg` at 480 px |
| thumbnail | The 360 px image used in the album grid | [DATA-MODEL](../03-modeling/DATA-MODEL.md) | Stored as `m/<id>-t.jpg` and used in the bundle |
| prep | Preparing a file on the device before sending: convert, resize, re-encode, strip EXIF, build a thumbnail | [ADR-08](../04-design/ADR.md), [LIMITATIONS](../../../docs/LIMITATIONS.md) | Done on the client to cut both storage and send time |
| EXIF and APP1 | The data block in a JPEG that holds camera information, including GPS coordinates | [DFD-PRIVACY](../03-modeling/DFD-PRIVACY.md), [SECURITY](../../../docs/SECURITY.md) | The system strips APP1 and comments before sending |
| HEIC and HEVC | The still and video formats iPhone uses by default | [LIMITATIONS](../../../docs/LIMITATIONS.md), [SRS](../02-requirements/SRS.md) | HEIC is converted, MOV is rejected with a message |
| residual risk | A risk that remains after the measure is applied | [RISK-REGISTER](../05-quality/RISK-REGISTER.md) | Every remaining item needs an owner and a way to close it |
| MoSCoW | A way of ordering priority as Must, Should, Could, Won't | [SRS](../02-requirements/SRS.md), [ROADMAP](ROADMAP.md) | One set for the whole document set. Never reorder for a single document |
| NFR | A measurable quality attribute such as time, performance or security | [NFR-SPEC](../05-quality/NFR-SPEC.md) | Every NFR needs a measurement method and a tool |
| Worker secret | A secret held on Cloudflare that never appears in code or a URL | [SECURITY](../../../docs/SECURITY.md) | Used for `SYNC_TOKEN` and `GOOGLE_REFRESH_TOKEN` |
| header `x-sync-token` | How the operator token is sent | [API-CONTRACT](../04-design/API-CONTRACT.md) | Changed from a query string on 20 November 2026 |
| presigned URL | A signed URL that reads an object straight from R2 for a limited time | [QUOTA-OPTIONS](../../../docs/QUOTA-OPTIONS.md) | Cannot be used with a custom domain, and has no CDN cache |
| custom domain | Your own domain bound to a bucket so media does not consume Worker requests | [QUOTA-OPTIONS](../../../docs/QUOTA-OPTIONS.md) | The zone must be in the same account as the bucket |
| lifecycle rule | An R2 rule that deletes objects by upload age | [RETENTION](../../../docs/RETENTION.md) | Not used here, because deleting by age is not the same as deleting after the event |
| TTL | The expiry time of a lock or a value in storage | [C4-ARCHITECTURE](../03-modeling/C4-ARCHITECTURE.md) | Used with `SyncLock` so a lock does not stay stuck if the isolate dies |
| service worker | A browser script that keeps the shell working offline | [C4-ARCHITECTURE](../03-modeling/C4-ARCHITECTURE.md) | Not registered inside LINE, because it breaks the app there |
| IndexedDB | The in-browser database that holds the upload queue | [SEQUENCE-DIAGRAMS](../03-modeling/SEQUENCE-DIAGRAMS.md) | The queue must survive a refresh |
| localStorage | Small in-browser value storage, used to remember the guest name and `my_names` | [DATA-MODEL](../03-modeling/DATA-MODEL.md) | Not a place for secrets, and it disappears in private mode |
| CSP | Content Security Policy: a policy that limits where scripts and media may come from | [SECURITY](../../../docs/SECURITY.md) | The reason a HEIC converter build without `unsafe-eval` is required |
| p90 | The 90th percentile of a measured value | [NFR-SPEC](../05-quality/NFR-SPEC.md), [CPU-MEASUREMENTS](../../../docs/CPU-MEASUREMENTS.md) | Always reported with the median, because a mean hides the long tail |
| cold start | The first request after a Worker is woken up, which takes longer than usual | [CPU-MEASUREMENTS](../../../docs/CPU-MEASUREMENTS.md) | Measured at up to 16 ms, which is why the byte ceiling stays |
| idempotent | Repeating the operation changes nothing, for example resending the same photo under the same id | [SECURITY](../../../docs/SECURITY.md) | Relies on create-only and on time-based ids |

## 4. Term consistency table

The second column records the Thai term used in the source set, so a reader comparing the two language versions can map them one to one. The first column is the term to use in this English version.
| Term used in this set | Thai term in the source set | Meaning | Terms avoided |
| --- | --- | --- | --- |
| shared album | `อัลบั้มภาพร่วมงาน` | One album where every guest sees the same photos | public album (wrong, because it is semi-public) |
| host | `เจ้าภาพ` | The person who runs the event and holds the original copies | client, groom, bride |
| guest | `แขก` | A person holding the link who uses the album at the event | user, end user |
| operator | `ผู้ดูแลวันงาน` | The person holding the token who runs purge and sync | admin |
| event code | `รหัสงาน` | The value in the query string that opens the album | password, PIN |
| link | `ลิงก์` | The URL a guest receives and uses to get in | (use URL when the technical address is meant) |
| thumbnail | `ภาพย่อ` | The 360 px image used in the grid | thumb, small picture |
| preview | `ภาพตัวอย่าง` | The image shown before confirmation or before download | loaded image |
| original | `ต้นฉบับ` | The full file that was not resized | big file, full |
| review strip | `แถบตรวจก่อนส่ง` | The area where a guest reviews and deletes files before pressing upload | basket, queue (use queue for the upload queue) |
| offline queue | `คิวออฟไลน์` | The list of files waiting to be sent, kept on the device | holding area |
| two clocks | `สองนาฬิกา` | Keeping `UPLOAD_UNTIL` separate from `EXPIRES_AT` | closing day |
| upload window closed | `ปิดรับส่ง` | The state where `/api/upload` answers 410 but reading still works | event closed, album closed |
| album closed or expired | `ปิดรับชม` | The state where every endpoint answers 410 | album deleted (wrong, because the bytes still exist) |
| request ceiling | `เพดานคำขอ` | The maximum number of requests allowed per day | quota (use for a ceiling the provider sets) |
| rate limit | `ตัวจำกัดอัตรา` | A counter of attempts per time window per IP | ban, block the guest |
| byte budget | `งบไบต์` | The size ceiling per part and per response of the bundle | maximum size (ambiguous) |
| fallback | `ทางถอย` | The spare path when the main method fails | alternative (use when it is genuinely another option) |
| prep | `การเตรียมไฟล์` | Converting and trimming a file on the device before sending | upload (a different step) |
| screen copy | `ข้อความบนหน้าจอ` | The words a guest sees, which count as part of the feature | error message |
| thank-you card | `การ์ดขอบคุณ` | The card a guest downloads carrying their own name | greeting card |
| download | `ดาวน์โหลด` | Saving a file to the device | save picture |
| upload | `อัปโหลด` | Sending a file from the device up to R2 | send picture |

## 5. Terms deliberately not used
| Term | Why it is not used | Used instead |
| --- | --- | --- |
| INP | Not measured in this project, and no number supports it | screen load time, and the p90 of the API |
| SLA | No service level agreement exists with guests, and the team is one person | a measurable target inside an NFR |
| uptime 99.9% | Never measured, and no monitoring tool can produce that number | "no alerting", and the uptime check proposed in v1.2 |
| story point | No measurable velocity exists for a one-person team | a measured time, or an ESTIMATE with its reason |
| `ผู้ใช้` (user) | It blurs guests and the host together | guest, host, operator |
| `คลาวด์` (cloud) | Too broad to say anything | Cloudflare, R2, Workers as the context requires |
| serverless | A market description rather than a description of behaviour | Worker, Durable Object, cron trigger |

## 6. Document map D-00 to D-24
| ID | File | One-line purpose |
| --- | --- | --- |
| D-00 | [README](../README.md) | The entry point to every document, with how to read the set and the order to read it in |
| D-01 | [CASE-STUDY](../00-case-study/CASE-STUDY.md) | The narrative case study of the project, the real incidents and the lessons |
| D-02 | [PRODUCT-BRIEF](../01-discovery/PRODUCT-BRIEF.md) | Problems, goals, measures and strategic options |
| D-03 | [STAKEHOLDER-MATRIX](../01-discovery/STAKEHOLDER-MATRIX.md) | Stakeholders, roles and who decides what |
| D-04 | [AS-IS-TO-BE](../01-discovery/AS-IS-TO-BE.md) | The current state, the wanted state and gaps GAP-01 to GAP-06 |
| D-05 | [SRS](../02-requirements/SRS.md) | Requirements FR-01 to FR-17 and NFR-01 to NFR-12 with acceptance criteria |
| D-06 | [USER-STORIES](../02-requirements/USER-STORIES.md) | Guest and host stories US-01 to US-10 with acceptance criteria per story |
| D-07 | [USE-CASES](../02-requirements/USE-CASES.md) | Use cases UC-01 to UC-08 with main and error paths |
| D-08 | [BUSINESS-RULES](../02-requirements/BUSINESS-RULES.md) | Business rules BR-01 to BR-08 that the system enforces |
| D-09 | [TRACEABILITY-MATRIX](../02-requirements/TRACEABILITY-MATRIX.md) | The table linking requirements, design and test cases |
| D-10 | [PROCESS-FLOWS](../03-modeling/PROCESS-FLOWS.md) | Process flows PF-01 to PF-03 and the request count on each path |
| D-11 | [C4-ARCHITECTURE](../03-modeling/C4-ARCHITECTURE.md) | Context and component architecture, with the reason for each piece |
| D-12 | [DATA-MODEL](../03-modeling/DATA-MODEL.md) | The R2 key model and the metadata that acts as the source of truth |
| D-13 | [SEQUENCE-DIAGRAMS](../03-modeling/SEQUENCE-DIAGRAMS.md) | Sequence diagrams SEQ-01 to SEQ-05 for the important paths |
| D-14 | [DFD-PRIVACY](../03-modeling/DFD-PRIVACY.md) | Personal data flows PII-01 to PII-07 and the trust boundaries |
| D-15 | [UI-WIREFRAMES](../04-design/UI-WIREFRAMES.md) | The three tabs, empty states, errors and the copy guests see |
| D-16 | [API-CONTRACT](../04-design/API-CONTRACT.md) | The API contract for every endpoint, with error codes and ceilings |
| D-17 | [ADR](../04-design/ADR.md) | Decision records ADR-01 to ADR-10 with the options rejected |
| D-18 | [NFR-SPEC](../05-quality/NFR-SPEC.md) | How each NFR is measured, with the tool and the pass criterion |
| D-19 | [RISK-REGISTER](../05-quality/RISK-REGISTER.md) | Risks R-01 to R-12 with owners and measures |
| D-20 | [TEST-PLAN](../05-quality/TEST-PLAN.md) | Test levels, the run plan and how TC-01 to TC-24 connect |
| D-21 | [UAT](../05-quality/UAT.md) | Acceptance scenarios and acceptance evidence from three accepting roles |
| D-22 | [ROADMAP](ROADMAP.md) | Current status, the MoSCoW release plan and milestones M1 to M5 |
| D-23 | [CHANGE-REQUEST-LOG](CHANGE-REQUEST-LOG.md) | Change requests CR-01 to CR-06, the process and the impact template |
| D-24 | This document | Every ID, the technical terms, the term table and the document map |

## 7. Notes on IDs that still do not agree
| Point found | Detail | Effect on the reader | Fix |
| --- | --- | --- | --- |
| Assumptions beyond the central register | The central register lists A-01 to A-06, while SRS section 6.5 adds A-07 and A-08 | A reader who follows the central register will not recognise A-07 and A-08 | Add A-07 and A-08 to the central register before changing any other document |
| TC count disagrees inside the central register | Section 4.7 says TC-01 to TC-20, while section 4.9 and other documents go to TC-24 | Citing TC-21 to TC-24 may look like citing beyond the register | Change the line in section 4.7 to TC-24 |
| One ID with two meanings | C-06 in the central register is the zero-baht budget, while SRS section 2.4 uses C-06 for a one-person team and a token that expires in 7 days | A reader citing C-06 may mean a different thing | Split it into two IDs in the central register, then align the SRS |
| Test case IDs colliding with other IDs | The single letters C, R, E and M are used both as test groups and as IDs for constraints, risks, evidence and milestones | Misreading is easy without the owning document | Add a prefix to test case IDs in the next round and record it as a CR |

All four notes concern the register rather than the content of the requirements. Fixing them therefore starts in [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) and then works through the citing documents, following the rule in section 4 of the central register that forbids creating a new ID inside another document.

## 8. References
| Document | Relationship |
| --- | --- |
| [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) | The source of truth for IDs, number ranges and writing conventions (E0) |
| [SRS](../02-requirements/SRS.md) | Definitions of FR, NFR, AC and the shared vocabulary |
| [C4-ARCHITECTURE](../03-modeling/C4-ARCHITECTURE.md) | The technical component descriptions this glossary abbreviates |
| [API-CONTRACT](../04-design/API-CONTRACT.md) | Endpoint names, error codes and headers cited in the term tables |
| [NFR-SPEC](../05-quality/NFR-SPEC.md) | How p90, availability and other quality criteria are measured |
| [TEST-CASES](../../../docs/TEST-CASES.md) | The P, U, V, M, Q, E, R test sets and their ID format |
| [SECURITY](../../../docs/SECURITY.md) | Security terms: create-only, fail-open and CSP |
| [QUOTA-OPTIONS](../../../docs/QUOTA-OPTIONS.md) | Request terms: Worker request, static asset and presigned URL |
| [RETENTION](../../../docs/RETENTION.md) | Lifecycle terms: two clocks and lifecycle rule |
