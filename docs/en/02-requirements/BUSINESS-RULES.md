# Business Rules: shared-album

> Domain rules that define what counts as correct in the shared event photo album, from BR-01 to BR-08
> Unlike functional requirements, they are always-on conditions rather than behaviour a user orders
> And unlike risks, they are prohibitions the system can enforce, not reasons a goal might be missed

## 1. Document Control
| Item | Detail |
| --- | --- |
| Document name | Business Rules, shared-album shared event photo album |
| Document ID | D-08 |
| Version | 1.0 |
| Date prepared | 25 November 2026 |
| Prepared by | Business Analyst / System Analyst (portfolio owner) |
| Approved by | Project host (Product Owner, SH-01) as named in [STAKEHOLDER-MATRIX](../01-discovery/STAKEHOLDER-MATRIX.md) |
| Status | Complete 1.0 |
| Related documents | [SRS](SRS.md), [USE-CASES](USE-CASES.md), [USER-STORIES](USER-STORIES.md), [TRACEABILITY-MATRIX](TRACEABILITY-MATRIX.md), [SECURITY](../../../docs/SECURITY.md), [RETENTION](../../../docs/RETENTION.md) |
| Central register | [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) |

## 2. Purpose

This document answers "which conditions must the system always preserve so that data stays correct, safe and consistent with the agreement made with the host", and then "where in the system is each condition enforced, and what proves that it works".

Functional requirements say what the system does. Business rules say what counts as correct. The clearest example in this project is FR-06, which says a guest can review a file before sending it, while BR-01 and BR-06 say that the file only enters the system when a usable name exists and the key is still unused.

All eight rules are cited from [SRS](SRS.md) in the "Related business rules" row of each FR, so the trail can be checked in both directions.

## 3. Scope

### 3.1 What counts as a business rule here
| Criterion | Description |
| --- | --- |
| Enforceable | There is a point in the system that rejects a request or blocks an action when the condition is false, not merely a hint on screen |
| Stable through the event | Independent of the order in which the user acts, or the date |
| Has a business reason or a citable ceiling | Every rule states whether it comes from a host decision, a platform ceiling, or test evidence |
| Clear damage when violated | The consequence of a violation is written for each rule, rather than the phrase "not best practice" |

### 3.2 What does not count as a business rule
| Type | Example in this project | Where it lives |
| --- | --- | --- |
| Functional requirement | "A guest can upload without signing up" | [SRS](SRS.md) FR-01 to FR-17 |
| Quality attribute | "The first album open uses no more than 5 requests" | [SRS](SRS.md) NFR-01 to NFR-12 |
| Business risk | "Guests do not take part because the steps are cumbersome" | [PRODUCT-BRIEF](../01-discovery/PRODUCT-BRIEF.md) section 9, IDs RISK-B-01 to RISK-B-05 |
| Technical risk | "The 100,000 requests per day run out" | [RISK-REGISTER](../05-quality/RISK-REGISTER.md) IDs R-01 to R-12 |
| Assumptions and constraints | "The whole room sits behind one IP" | [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) section 4.8, IDs A-01 to A-06 and C-01 to C-08 |

The separation matters because this document set has previously read a risk as a rule, which led the team to enforce something nobody had agreed. Section 8 explains how rules relate to both sets of risks.

## 4. Rule categories
| Category | IDs | Subject | Main enforcement point |
| --- | --- | --- | --- |
| Guest identity | BR-01, BR-02 | Usable names and duplicate names | client |
| File type and size | BR-03, BR-04, BR-05 | Which files get in, and how many bytes get in | client and server |
| Data integrity | BR-06, BR-07 | Write once, and the order guests see | server |
| Time frame | BR-08 | Two clocks that close different parts of the system | server and cron |

## 5. The eight business rules

### 5.1 Summary table
| ID | Rule | Category | Enforcement point | Related FR | Test cases |
| --- | --- | --- | --- | --- | --- |
| BR-01 | The name must contain letters, must not be all digits, must have no symbols | Identity | client | FR-02 | TC-12 |
| BR-02 | A duplicate name must offer a chip for the guest to choose; never change it silently | Identity | client | FR-02 | TC-12 |
| BR-03 | The file must be a photo or video verified from its real bytes | File | client and server | FR-04, FR-07 | TC-04, TC-14 |
| BR-04 | Photo not larger than 12 MB, video not larger than 80 MB | File | client, server, platform | FR-03, FR-04, FR-05, FR-06 | TC-04 |
| BR-05 | Total video must not exceed 4,000 MB, and photos are never rejected because of that budget | File | server (queue) | FR-05, FR-17 | TC-24 |
| BR-06 | An upload cannot be overwritten (create-only) | Data | server | FR-06, FR-13, FR-16 | TC-05 |
| BR-07 | New photos are shown before older ones | Data | server and client | FR-08 | TC-16 |
| BR-08 | After `UPLOAD_UNTIL` sending stops but reading works; after `EXPIRES_AT` everything is closed | Time | server and cron | FR-14, FR-17 | TC-09 |

### 5.2 BR-01 The name must contain letters, must not be all digits, must have no symbols
| Item | Detail |
| --- | --- |
| Rule wording | The name must contain letters, must not be all digits, must have no symbols |
| Enforced meaning | A usable name must contain at least one letter, must not be all digits, and must contain no forbidden character as checked by `nameIssue()` |
| Reason | The name is the only tool that lets a guest find their own photos (FR-09). A name made of digits or carrying an HTML tag makes the search fail and opens a path for text to be parsed as markup |
| Origin | The host decision on the name gate, plus defects found in testing (E16). Defects 1 and 2 were the names `<script>alert(1)</script>` and `12345 67890`, which had previously passed validation |
| Enforcement point | client, before the camera or the upload button opens. The system sends no request until the name passes |
| Consequence if violated | Many photos end up with no findable owner, and there is a script injection path through names shown on screen |
| Related FR and UC | FR-02, UC-01 |
| Test cases | TC-12 (N-01 to N-06, U03, S12) |
| Evidence | E16, E1 |

### 5.3 BR-02 A duplicate name must offer a chip for the guest to choose; never change it silently
| Item | Detail |
| --- | --- |
| Rule wording | A duplicate name must offer a chip for the guest to choose; never change it silently |
| Enforced meaning | When the typed name matches a name already in the album, the system must show a warning and a chip to tap once, and must not alter the name without asking |
| Reason | Changing a name automatically means the guest cannot find their own photos later, because the name on screen is not the name used for search. Letting the guest choose once preserves both accuracy and speed |
| Origin | A host decision after finding that duplicate names mixed two people's photos (RISK-ANALYSIS item 2.4 remains open in the part where the system cannot separate owners), and the requirement in FR-02 |
| Enforcement point | client only, because the server keeps no name register. The comparison uses the `names` list delivered with `/api/config` and `my_names` on the device |
| Consequence if violated | A guest sees a name that is not theirs, and two people's photos are searched together with nobody aware |
| Related FR and UC | FR-02, UC-01 A2 |
| Test cases | TC-12 (N-06) |
| Evidence | E16 |

> Recorded limitation: this rule is enforceable as advice, not as a prohibition, because the system has no accounts and no name database. A guest determined to reuse a name can do so, and the photos sit under the same name. What the system can do is make the guest see the collision and choose knowingly.

### 5.4 BR-03 The file must be a photo or video verified from its real bytes
| Item | Detail |
| --- | --- |
| Rule wording | The file must be a photo or video verified from its real bytes |
| Enforced meaning | The file type is decided from the first 32 bytes, not from the extension or the `content-type` the sender declares. Accepted types are JPEG, PNG, WebP, HEIC/HEIF, MP4/MOV and WebM |
| Reason | Extensions and `content-type` can be forged. Storing a file declared as a photo whose content is HTML makes the browser interpret it wrongly and damages the album |
| Origin | A security decision, and the browser ceiling that cannot display a file it cannot decode (E5, E13) |
| Enforcement point | client checks with `kindOf()` to reject early, and the server checks with `sniffBody` before every write to R2 |
| Consequence if violated | Files that cannot be opened are stored in the album, and there is a path for non-media content to be served from the event domain |
| Related FR and UC | FR-04, FR-07, UC-02, UC-03 |
| Test cases | TC-04 (P25 to P29, S07 to S12), TC-14 |
| Evidence | E5, E6 |

### 5.5 BR-04 Photo not larger than 12 MB, video not larger than 80 MB
| Item | Detail |
| --- | --- |
| Rule wording | Photo not larger than 12 MB, video not larger than 80 MB |
| Enforced meaning | The size checked is the size of the file about to be sent to the system. A photo over 12 MB and a video over 80 MB must be rejected before being written to R2 |
| Reason | Both ceilings were chosen to sit under the 100 MB request body ceiling of the free plan, and to keep one photo small enough to be read in batches inside the CPU ceiling |
| Origin | Platform ceilings and deployment configuration (E10, E18). The values 12 and 80 come from `MAX_PHOTO_MB` and `MAX_VIDEO_MB` |
| Enforcement point | client checks before sending so the guest sees the message immediately, the server checks at `content-length`, and the platform enforces 100 MB as the final gate |
| Consequence if violated | The request is rejected mid-flight, bytes are left stranded, and the guest loses time without knowing the cause |
| Related FR and UC | FR-03, FR-04, FR-05, FR-06, UC-02, UC-03 |
| Test cases | TC-04 (P29, U-04) |
| Evidence | E18, E10 |

### 5.6 BR-05 Total video must not exceed 4,000 MB, and photos are never rejected because of that budget
| Item | Detail |
| --- | --- |
| Rule wording | Total video must not exceed 4,000 MB, and photos are never rejected because of that budget |
| Enforced meaning | The system counts every byte of video accepted for the album and rejects a new clip once the total reaches 4,000 MB. Photos must always pass, even when the video budget is full |
| Reason | One clip takes tens of times the space of a photo. If 650 guests each sent a 70 MB clip the result would be about 45 GB, far beyond the 10 GB of R2 in the free plan (E5). Limiting video alone protects the space for photos, which are the main purpose of the event |
| Origin | The platform ceiling (R2 10 GB-month) and the owner's decision to reserve space for photos first (E5, E10) |
| Enforcement point | server, through the Durable Object `UploadGuard`, which is the only place that can hold the running total without races, and which answers 507 `video_full` |
| Consequence if violated | Storage fills during the event and photos, the most valuable thing the event produces, are rejected because clips consumed the space first |
| Related FR and UC | FR-05, FR-17, UC-03 E6 |
| Test cases | TC-24 (storage_full, guards ui) |
| Evidence | E5, E8 |

> Note: this counter is fail-open. If the Durable Object fails, uploads still pass (NFR-04). The result is that the system may accept video beyond the budget, but it will not block the whole event because a counter broke.

### 5.7 BR-06 An upload cannot be overwritten (create-only)
| Item | Detail |
| --- | --- |
| Rule wording | An upload cannot be overwritten (create-only) |
| Enforced meaning | Every write succeeds only when the key does not exist yet. A second writer using an existing key must receive 412, and the bytes of the existing object must not change |
| Reason | The event code is the only credential, and a guest can see other people's keys through `/api/list`. If overwriting were possible, one guest could replace another's photo with a single request |
| Origin | A security decision from the code review on 20 November 2026, which changed writes to `If-None-Match: *` (E5) |
| Enforcement point | server, at `BUCKET.put` on every write. The client receives 412 and builds a new id instead of retrying with the same key |
| Consequence if violated | One guest's photo disappears with no trace and nobody is told |
| Related FR and UC | FR-06, FR-13, FR-16, UC-03 A3 and E4, UC-08 |
| Test cases | TC-05 (S04 to S06) |
| Evidence | E5, E6 |

> A useful side effect: because the write is create-only, resending with the same id is safe. Photos neither duplicate nor overwrite each other (NFR-06), which is why the offline queue in FR-13 can resend without an extra status table.

### 5.8 BR-07 New photos are shown before older ones
| Item | Detail |
| --- | --- |
| Rule wording | New photos are shown before older ones |
| Enforced meaning | Rows in the album are ordered from the most recently uploaded photo to the oldest, and when the next page loads the new rows are appended with no duplicates |
| Reason | During the event guests care about what has just arrived, so the latest photos must be on the first page. The reverse order would require reading the entire list before rendering, which exceeds the request and CPU ceilings |
| Origin | The design constraint of having no database (C-02), and building the id from an inverted timestamp in the code (E17, E1) |
| Enforcement point | server builds the id from an inverted timestamp so that a new photo's key sorts smallest in R2 order, and reads the real time from `customMetadata.ts`; the client keeps the received order and appends on load-more |
| Consequence if violated | A guest sees old photos first and concludes the photo just sent has vanished, which is exactly the symptom that makes guests shoot again |
| Related FR and UC | FR-08, FR-09, UC-04 |
| Test cases | TC-16 (scenario L) |
| Evidence | E17, E15 |

> Recorded side effect: a photo uploaded slowly sinks gradually as newer photos arrive, so the system adds explanatory copy and points to search (RISK-ANALYSIS item 5.3).

### 5.9 BR-08 After `UPLOAD_UNTIL` sending stops but reading works; after `EXPIRES_AT` everything is closed
| Item | Detail |
| --- | --- |
| Rule wording | After `UPLOAD_UNTIL` sending stops but reading works; after `EXPIRES_AT` everything is closed |
| Enforced meaning | The `UPLOAD_UNTIL` check applies to the upload path only. The `EXPIRES_AT` check applies to every endpoint that returns data. Both values must be sent with `/api/config` so the screen can show the dates |
| Reason | The host wants to stop accepting photos soon after the event while still letting guests browse and download for several weeks. A single value would force a choice between the two |
| Origin | The host decision on dates and closing order, recorded with the configured values (E14). At the time of writing, `UPLOAD_UNTIL` = 2026-11-28 and `EXPIRES_AT` = 2026-12-29 |
| Enforcement point | server checks the two values at different layers of route handling, cron stops by itself when no config is found, and the client shows both dates separately |
| Consequence if violated | The album accepts photos after the event, or stays open for viewing past the deadline, which makes the promise on the privacy page untrue |
| Related FR and UC | FR-14, FR-17, UC-07 |
| Test cases | TC-09 (E04, U01 to U05, upload_closed) |
| Evidence | E14, E5 |

> Note: both values are environment variables, not constants in the code, so a closing date can be moved without deploying new code (FR-14 AC 4).

## 6. Decision tables

### 6.1 DT-1 Guest name acceptance

This table applies when a guest types a name and tries to open the camera or the upload button. The system evaluates from top to bottom, and the first matching row is the result.
| # | Name empty or whitespace only | Longer than 40 characters | Contains a forbidden character | Contains at least one letter | Duplicates a name in the album | Result | Message or action |
| --- | --- | --- | --- | --- | --- | --- | --- |
| R1 | Yes | - | - | - | - | Reject | `"ใส่ชื่อก่อนนะ แล้วถ่ายรูปได้เลย"` ("Enter your name first, then you can start taking photos") and the camera does not open |
| R2 | No | Yes | - | - | - | Truncate, then evaluate R3 onwards | Keep at most 40 characters |
| R3 | No | No | Yes | - | - | Reject | `"ชื่อไม่ต้องมีสัญลักษณ์พิเศษ ใช้ตัวอักษรเท่านั้น"` ("No special symbols in the name, letters only") |
| R4 | No | No | No | No | - | Reject | `"ชื่อต้องมีตัวอักษร ไม่ใช่ตัวเลขล้วน"` ("The name must contain letters, not only digits") |
| R5 | No | No | No | Yes | Yes, and this name has not been used on this device | Unlock with a warning | Show a chip to tap once; do not change the name |
| R6 | No | No | No | Yes | Yes, but the name is in `my_names` | Unlock | No warning, because it is this device's own name |
| R7 | No | No | No | Yes | No | Unlock | Store the name and start working immediately |

Notes on DT-1

1. The branch at R2 is a conversion, not a rejection. A guest who types too much is not blocked and the photo still uploads (FR-02 AC 6).
2. The order of R3 before R4 matters, because a name such as `<script>` contains both letters and symbols. The correct message is about symbols, not about digits.
3. Duplicate comparison happens on the client, using the `names` list in `/api/config` and `my_names` in `localStorage`, with no extra server call.
4. A name that passes every condition but contains unusual characters not on the forbidden list is still accepted, because this rule forbids only what it detects and states, not everything that is not a Latin letter.

### 6.2 DT-2 File acceptance

#### Part 1: order of checks

The system checks in this order, one step at a time. The first failing step is the final answer, and no object is written until every step passes.
| Order | Condition checked | If it fails | HTTP status | Object written | Rule |
| --- | --- | --- | --- | --- | --- |
| 1 | The time has not passed `UPLOAD_UNTIL` | Reject | 410 `upload_closed` | Not written | BR-08 |
| 2 | The request carries `content-length` | Reject | 411 | Not written | BR-04 |
| 3 | The size is inside the ceiling for its type (photo 12 MB, video 80 MB) | Reject | 413 `too_large` | Not written | BR-04 |
| 4 | The declared `content-type` starts with `image/` or `video/` | Reject | 415 `bad_type` | Not written | BR-03 |
| 5 | The first 32 bytes match the declared type | Reject | 415 `bad_type` | Not written | BR-03 |
| 6 | If it is a video, the 4,000 MB budget still has room | Reject video only | 507 `video_full` | Not written | BR-05 |
| 7 | The key about to be written does not exist in the bucket | Reject | 412 `precondition_failed` | Not overwritten | BR-06 |
| 8 | Every check above passed | Accept | 200 with `key` and `url` | Written once | BR-03 to BR-06 |

#### Part 2: effect of the video budget and storage on each file type
| File type | 4,000 MB video budget | R2 storage | Result | Rule |
| --- | --- | --- | --- | --- |
| Photo | Room left | Room left | Accept 200 | BR-03, BR-04 |
| Photo | Full | Room left | Accept 200, because photos are never rejected on account of the video budget | BR-05 |
| Video | Room left | Room left | Accept 200 | BR-03, BR-04 |
| Video | Full | Room left | Reject 507 `video_full` and offer to send a photo instead | BR-05 |
| Photo or video | Not relevant | Full | Reject 507 `storage_full`, and the file stays on the device | BR-05 |

Notes on DT-2

1. The size check uses `content-length` as the first gate and checks the real bytes again, because `content-length` can be declared falsely.
2. The codes `bad_kind`, `bad_id` and `bad_ext` are parameter format checks, not file checks, so in practice they occur before step 1 and are not shown in this table.
3. The video budget and storage are two different conditions, so the on-screen messages must differ, which lets guests make different decisions (FR-17).
4. When any step fails, the system must not write a partial object to R2, because a half-written file would corrupt the album listing.

## 7. Assumptions

1. All eight rules are enforced in the real code (E17, E5), not merely stated in a document. Acceptance therefore has to look at tests, not at wording.
2. Guest names are not stored as a server-side register, so BR-02 is enforceable as advice and should not be read as "the system prevents duplicate names".
3. The sizes in BR-04 are the sizes of the files about to be sent to the system after preparation, not the original sizes from the camera. A 4.74 MB photo after preparation is about 0.73 MB, or 15.3 percent of the original (E10).
4. The values 12 MB, 80 MB, 4,000 MB, 40,000 requests per day and the two closing dates are deployment configuration (E18, E5, E14). They can change without changing a rule, but this document must be updated at the same time.
5. The eight rules do not cover deleting photos during the event, content moderation, or face blurring, because those three are out of scope (OS-03, A-03) and are recorded as open risks.
6. File type checking trusts the file bytes. It does not verify that the content is a safe image, so a file that is valid by bytes but has inappropriate content passes this rule and has to be handled by the host's policy.

## 8. Relationship to risks

A business rule is not a risk, and a risk is not a rule. This document should not be used as a risk register, and the risk register should not be used as a list of prohibitions.
| ID set | Where it lives | Answers the question | Example |
| --- | --- | --- | --- |
| BR-01 to BR-08 | This document | Which conditions must the system always preserve | The name must contain letters |
| RISK-B-01 to RISK-B-05 | [PRODUCT-BRIEF](../01-discovery/PRODUCT-BRIEF.md) section 9 | What stops the business goals being met | Guests do not take part because the steps are cumbersome |
| R-01 to R-12 | [RISK-REGISTER](../05-quality/RISK-REGISTER.md) | What makes the system fail, and how it is handled | The 100,000 requests per day run out |

Three connections genuinely exist.
| Rule | Related risk | Relationship |
| --- | --- | --- |
| BR-01, BR-02 | RISK-B-01 | A name step that is too long makes guests give up, but removing the step entirely makes photos unfindable |
| BR-04, BR-05 | R-02, R-03, RISK-B-03 | Size ceilings and the video budget are the measures that prevent storage filling mid-event |
| BR-06 | R-06 | create-only is the measure that closes the risk of overwriting another person's photo |

## 9. References
| Document | Relationship |
| --- | --- |
| [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) | Central register of BR-01 to BR-08 and the figures every document must share |
| [SRS](SRS.md) | FR-01 to FR-17 that cite a rule in the "Related business rules" row |
| [USE-CASES](USE-CASES.md) | UC-01 to UC-08 and the exception flows these rules produce |
| [USER-STORIES](USER-STORIES.md) | Acceptance criteria connected to each rule |
| [TRACEABILITY-MATRIX](TRACEABILITY-MATRIX.md) | Table linking FRs to UC, TC and evidence |
| [PRODUCT-BRIEF](../01-discovery/PRODUCT-BRIEF.md) | RISK-B-01 to RISK-B-05, which are business risks rather than rules |
| [RISK-REGISTER](../05-quality/RISK-REGISTER.md) | R-01 to R-12, which are technical risks |
| [SECURITY](../../../docs/SECURITY.md) | Source of the file checks, the limiters, the video budget and create-only (E5) |
| [RETENTION](../../../docs/RETENTION.md) | Source of the two clocks and the deletion order (E14) |
| [API-CONTRACT](../04-design/API-CONTRACT.md) | Contracts of the endpoints these rules enforce |
| [TEST-PLAN](../05-quality/TEST-PLAN.md) | TC-01 to TC-24 that verify each rule |
| [QA-REPORT](../../../docs/QA-REPORT.md) | Defects that led to BR-01 and BR-02 (E16) |
