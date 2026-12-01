# User Acceptance Test (UAT): shared-album

> User acceptance test plan for the shared-album shared event photo album
> Binds scenarios UAT-01 to UAT-06 to UC-01 to UC-06 and the FR groups, with preconditions, test scripts,
> acceptance criteria, a results table, and a three-role sign-off table
> Every result field in this document reads "not tested", because no run with real users has happened yet
> Testing by an agent or an automated browser is not acceptance and cannot sign on a user's behalf

## 1. Document Control
| Item | Detail |
| --- | --- |
| Document name | User Acceptance Test Plan, shared-album shared event photo album |
| Document ID | D-21 |
| Version | 1.0 |
| Date prepared | 25 November 2026 |
| Prepared by | Business Analyst / System Analyst (portfolio owner) |
| Approved by | Project host (Product Owner, SH-01) as named in [STAKEHOLDER-MATRIX](../01-discovery/STAKEHOLDER-MATRIX.md) |
| Status | Complete 1.0 |
| Related documents | [SRS](../02-requirements/SRS.md), [USE-CASES](../02-requirements/USE-CASES.md), [USER-STORIES](../02-requirements/USER-STORIES.md), [TRACEABILITY-MATRIX](../02-requirements/TRACEABILITY-MATRIX.md), [TEST-PLAN](TEST-PLAN.md), [NFR-SPEC](NFR-SPEC.md) |
| Central register | [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) |

## 2. Purpose and Scope

### 2.1 Purpose

Technical testing proves the system works to contract, but not that a real guest can use it on their own phone. In a venue with poor signal, this document sets out how three real user roles try the whole thing themselves and then decide whether the system serves the reception.

The document does three things.

1. Defines six acceptance scenarios bound to UC-01 to UC-06 and the related FR groups.
2. Defines entry criteria, exit criteria, and rules for recording results that forbid inventing them.
3. Defines a sign-off table for three accepting roles, with signature and date fields left empty.

### 2.2 Scope
| In scope | Out of scope |
| --- | --- |
| Six guest paths (enter, shoot or choose, review and send, view and search, download a photo, thank-you card) | API contract, security, accessibility and load testing (in [TEST-PLAN](TEST-PLAN.md)) |
| The decision of real users and their sign-off | Measuring CPU and request counts (in [NFR-SPEC](NFR-SPEC.md)) |
| The limitations that must be disclosed before signing | Day-of-event operator tasks (UC-07, UC-08), which follow the runbook and are checked by TC-22 and TC-23 |

### 2.3 Rules for recording results
| Rule | Reason |
| --- | --- |
| Every result field starts at "not tested" and may change only when a real tester records it after completing every step | Guessing a result makes the acceptor believe something that did not happen |
| The tester must not be a developer in that round | Reduces bias from someone who already knows where the buttons are |
| At least three real testers are required, with at least one real phone per operating system | Browser limits are a feature ceiling (C-05) |
| An agent, a subagent, or an automated script cannot record a result in a tester's name, and cannot sign | Acceptance is a person's responsibility, not a tool's |
| A defect found must have an ID, a severity, and an owner before it can be closed | Prevents closing a defect with "it will probably pass" |

## 3. Participants and roles
| Role | ID | Duty in UAT | Can sign |
| --- | --- | --- | --- |
| Host (Product Owner) | SH-01 | Sets the acceptance criteria, tests as a user, decides accept or reject | Yes |
| Guest representative | SH-02 | Tests on their own phone as a real guest and reports friction | Yes |
| Day-of-event operator | SH-03 | Prepares the album, checks `/api/limits` with the `x-sync-token` header, removes test data afterwards, and confirms the workload is manageable | Yes |
| Business Analyst / System Analyst | BA/SA | Prepares scripts, times the runs, records results, and gathers defects | Does not sign on an acceptor's behalf |
| Automated test suite | none | Runs before UAT so that the system is known not to be broken from the start | Cannot sign |

Separating roles this way makes clear who actually accepts. The document author is not the acceptor, and a tool's result is not a user's result.

## 4. Environment for UAT

### 4.1 Components
| Component | Value | Note |
| --- | --- | --- |
| Host | `https://shared-album.keepsakestudio.workers.dev` | Real production, not localhost (the earlier host `shared-album.shared-album.workers.dev` appears only in evidence dated before 24 Nov 2026) |
| Event code | `demo-2027` | The code production uses, per [SECURITY](../../../docs/SECURITY.md), and it must be rotated before printing real materials per A-08 |
| Build under test | The Worker deployed on the test day | The deploy date and time must be recorded in the results table |
| Phones | iPhone Safari, iPhone LINE in-app, Android Chrome, Android LINE in-app | At least one per operating system, and at least one using LINE because it is the highest-risk case |
| Network | One wifi access point letting several devices out through one IP, plus one round on 4G | Simulates conditions C-04 and M07 |
| Seed data | At least 60 photos from at least 3 names, so that there is more than one page (15 photos per page) | Seeded with `scripts/demo_seed.mjs` and removed with `delete_test_items.py`, which has a `--dry-run` mode |
| Recording tools | The results table in section 7, screenshots, `wrangler tail` | Capture a screenshot of every step that fails |
| Operator token | The header `x-sync-token` for `/api/limits` | Not the event code, and never placed in a query string |

### 4.2 What cannot be run in this fork
| Item | Can it run | Reason | Available substitute |
| --- | --- | --- | --- |
| The full UAT set | Not yet | It needs three real people on their own phones, not software | Scripts are prepared and will run before the event or in a rehearsal |
| FR-15 archive to Google Drive | Not yet | The Google token is in Testing status and expires after 7 days, and the fork has no real Drive folder | `sync_test.py` and `lock_test.py` against `drive_mock.py` |
| The wifi condition with 650 guests | Not yet | No venue and no guests in that number | Capacity test and flood test on local workerd |
| The storage full message (507) on production | Not yet | Production has no storage-full simulation switch | `storage_full_test.mjs` on local workerd with `SIMULATE_STORAGE_FULL=1` |
| Downloading a ZIP from the screen | Not yet | The portfolio build has the ZIP writer at `public/zip.js` but no button in the UI | `zip_test.mjs` and `verify_zip.py` at script level only |
| One real event | Not yet | This fork has no real event and no real guests | Use as a pre-event checklist and record results in the rehearsal |

This table must be read before the results table, because it explains why the result fields are empty, and it is not because testing was forgotten.

## 5. Entry and exit criteria

### 5.1 Entry criteria
| # | Criterion | Evidence that must be seen | Status |
| --- | --- | --- | --- |
| 1 | The deployed Worker passes the contract against the real host | `prod_test.py --skip-upload` gives 31/31 | Not checked for the UAT round |
| 2 | The page loads in both Chromium and WebKit | `prod_smoke.mjs` passes | Not checked for the UAT round |
| 3 | The unit, ZIP and security suites pass | All three commands return 0 | Not checked for the UAT round |
| 4 | The album has enough seed data to test | At least 60 photos from 3 names | Not prepared |
| 5 | Three testers confirm their own date and device | A schedule table and device models | Not confirmed |
| 6 | A test data deletion plan exists | `delete_test_items.py --dry-run` passes and it is known what will be deleted | Not confirmed |
| 7 | The event code and distributed link are correct | Opening the link shows the cover, not a 403 | Not checked for the UAT round |

### 5.2 Exit criteria
| # | Exit criterion | Target value | Status |
| --- | --- | --- | --- |
| 1 | Every UAT scenario has a result from a real tester | 6 of 6 scenarios, with at least 3 people per scenario | Not tested |
| 2 | The number of passing scenarios meets the target | At least 5 of 6 pass, and any that fails has a written agreement | Not tested |
| 3 | No Blocking or Major defect outstanding | 0 items | Not tested |
| 4 | Remaining limitations are recorded and acknowledged | The table in section 10 is read and signed alongside | Not signed |
| 5 | Test data is removed and the album returns to the agreed state | No `TEST-` name and the same object count | Not done |
| 6 | All three accepting roles have signed | Three signature and date fields complete | Not signed |

No exit criterion passes at the time of writing, and this document will not be adjusted to look as though it does before real testing happens.

## 6. Acceptance scenarios

The six scenarios are bound to UC-01 to UC-06 per the central register and cover the main FR groups that guests touch directly. FR-14, FR-15 and FR-16 sit in UC-07 and UC-08, which are operator work, so they are checked by TC-09, TC-22 and TC-23 in [TEST-PLAN](TEST-PLAN.md) rather than by guest UAT.

### 6.1 UAT-01 Entering the album by link and name
| Item | Detail |
| --- | --- |
| UC and FR | UC-01, FR-01, FR-02 |
| Precondition | A link with the correct embedded event code, a browser with no `localStorage` for this domain, and another guest already using a duplicate name in the album |
| Script | 1) Open the link from LINE, then again from a normal browser 2) Check the cover, the host name, the date, and all three tabs 3) Tap the photo button with the name field empty 4) Type a name that is all digits 5) Type a name containing an HTML tag or symbols 6) Type one usable name 7) Reload the page 8) Have another tester type the same name as step 6 9) Open a link with the code removed |
| Expected result | Step 2 shows the complete cover with no console errors. Step 3 leaves the camera closed and shows `"ใส่ชื่อก่อนนะ แล้วถ่ายรูปได้เลย"` ("Enter your name first, then you can start taking photos"). Step 4 shows `"ชื่อต้องมีตัวอักษร ไม่ใช่ตัวเลขล้วน"` ("The name must contain letters, not only digits"). Step 5 shows `"ชื่อไม่ต้องมีสัญลักษณ์พิเศษ ใช้ตัวอักษรเท่านั้น"` ("No special symbols in the name, letters only") and the text renders as text, not code. Step 6 unlocks the buttons. Step 7 keeps the name. Step 8 shows a warning with a badge to tap, and the system does not rename anyone by itself. Step 9 shows `"ลิงก์ไม่ถูกต้อง"` ("Invalid link") and no photo at all |
| Acceptance criterion | Every step passes, and no photo or guest name leaks out when the code is missing |
| Status | Not tested |

### 6.2 UAT-02 Taking a photo or choosing from the library
| Item | Detail |
| --- | --- |
| UC and FR | UC-02, FR-03, FR-04, FR-05 |
| Precondition | A usable name is set; one real HEIC photo and one `.mov` clip are on the iPhone; one Android phone is available; the camera and microphone permission state of each phone is known |
| Script | 1) Press the photo button and take one photo with the device camera 2) Choose one photo and one video in a single action 3) Feed an image file through the record-video button 4) Choose a `note.md` file 5) Record a 2-second clip in the page and stop 6) Block only the microphone and record again 7) Deny both camera and microphone and inspect the fallback 8) Choose the `.mov` clip from the library |
| Expected result | Steps 1 and 2 place files in the review tray with the correct types and no request leaves the device. Step 3 says `"ไฟล์นี้เป็นรูปภาพ"` ("This file is a photo"). Step 4 is rejected with `"ไฟล์นี้ไม่ใช่รูปหรือวิดีโอ เลือกไฟล์อื่นนะ"` ("This file is not a photo or a video, please choose another file"). Step 5 puts the clip in the tray as a video with a poster, choosing MP4/H.264 when the browser supports it. Step 6 keeps the record screen open with a moving preview. Step 7 shows a message suggesting the device camera, and choosing from the library still works. Step 8 is rejected with a message saying clips from iPhone will not play on Android phones, and suggesting a re-record or a photo instead |
| Acceptance criterion | Photos and videos are classified correctly, nothing is sent before confirmation, and every rejection has a message naming the way forward |
| Status | Not tested |

### 6.3 UAT-03 Review and upload
| Item | Detail |
| --- | --- |
| UC and FR | UC-03, FR-06, FR-07, FR-13, FR-17 |
| Precondition | A usable name; one HEIC photo; one photo longer than 2048 px on the long edge; one clip; an Android phone for opening the converted photo |
| Script | 1) Choose two photos and watch the counter and the network log 2) Delete one 3) Press upload 4) Open the Android phone and search for that photo 5) Cut the network mid-upload, then reconnect 6) Close the page after choosing files, then reopen 7) Record a clip and cut the network while it sends |
| Expected result | Step 1 shows no upload request and the button reads `"อัปโหลด (2)"` ("Upload (2)"). Step 2 leaves `"1 ไฟล์ · x.x MB"` ("1 file, x.x MB"). Step 3 marks the row `"ส่งแล้ว"` ("Sent"), the tray disappears, and the photo appears in the album within 10 seconds. Step 4 opens the HEIC photo on Android because it was converted to JPEG. Step 5 shows a retry path and recovers without a duplicate. Step 6 brings the files back into the queue. Step 7 stores nothing for the cut-off clip and offers a retry button |
| Acceptance criterion | Nothing leaves the device before confirmation is pressed, HEIC opens on another operating system, an upload on 4G completes within 30 seconds, and recovery creates no duplicate |
| Status | Not tested |

The storage-full and video-budget messages are not tested in this scenario, because production has no simulation switch. Both messages are checked in TC-24 on local workerd instead.

### 6.4 UAT-04 Opening the album and searching for photos
| Item | Detail |
| --- | --- |
| UC and FR | UC-04, FR-08, FR-09 |
| Precondition | The album holds at least 60 photos from at least 3 names, and one name has no photos at all |
| Script | 1) Open the album tab and look at the first photo 2) Press load more twice 3) Search a name exactly 4) Press the `"ของฉัน"` ("mine") filter 5) Search a name that is not in the album 6) Search text containing an HTML tag 7) Tap one photo and download it |
| Expected result | Step 1 shows the newest photo on the first page. Step 2 adds photos with no duplicates. Step 3 shows only that name's photos. Step 4 shows only photos bound to the name on this device. Step 5 shows `"ไม่พบภาพของ ... ในภาพที่โหลดมา ลองพิมพ์ชื่อให้สั้นลง หรือกด โหลดเพิ่ม"` ("No photos of ... among the loaded items; try a shorter name, or press load more") and a counter of 0 photos. Step 6 runs no script and does not break the table. Step 7 downloads a file whose name contains the photo code |
| Acceptance criterion | Newest photos come first, load more works, search really shows only that name's photos, and the three empty states are distinguishable |
| Status | Not tested |

### 6.5 UAT-05 Downloading a photo with a frame
| Item | Detail |
| --- | --- |
| UC and FR | UC-05, FR-10, FR-12 |
| Precondition | At least one photo in the album, one iPhone and one Android phone, and one round opened through LINE |
| Script | 1) Open the lightbox 2) Count the frame swatches 3) Choose each frame and inspect the preview 4) Download the plain photo and a framed photo 5) Repeat on the other phone 6) Repeat inside LINE in-app 7) Check that the file is a PNG and the name contains the photo code |
| Expected result | There are 7 swatches centred in the bar; choosing a frame shows the preview in place without closing the lightbox; the default is a plain photo; the download succeeds on both operating systems; inside LINE the file arrives through the fallback even without `navigator.share`; the file is a PNG and the name contains the photo code |
| Acceptance criterion | Download works on both operating systems and inside LINE, all seven frames display, and no tap leaves the screen silent |
| Status | Not tested |

ZIP sits in FR-12 but is not tested in this scenario, because the portfolio build has no ZIP button on screen. It can only be checked at script level, per TC-20.

### 6.6 UAT-06 Building and downloading the thank-you card
| Item | Detail |
| --- | --- |
| UC and FR | UC-06, FR-11 |
| Precondition | A usable guest name is set, and one more attempt is prepared with no name |
| Script | 1) Open the card tab and count the frames 2) Choose a frame and read the message 3) Switch between Thai and English 4) Enter a 40-character name 5) Inspect the preview and download 6) Repeat with no name 7) Check the file size |
| Expected result | There are 6 frames, and one message set per language rather than several sets per frame; switching language changes both the message list and the card; a 40-character name is not truncated and the last ink row stays inside the card; the download is a PNG at 1240x1748 px; the card still downloads with no name entered |
| Acceptance criterion | All six frames are present, there is one message set per language as agreed, download succeeds on both operating systems, and a long name is neither truncated nor overflowing the card |
| Status | Not tested |

## 7. Results table

### 7.1 Summary by scenario
| Scenario | UC | FR | Testers required (people) | Overall result |
| --- | --- | --- | --- | --- |
| UAT-01 | UC-01 | FR-01, FR-02 | 3 | Not tested |
| UAT-02 | UC-02 | FR-03, FR-04, FR-05 | 3 | Not tested |
| UAT-03 | UC-03 | FR-06, FR-07, FR-13, FR-17 | 3 | Not tested |
| UAT-04 | UC-04 | FR-08, FR-09 | 3 | Not tested |
| UAT-05 | UC-05 | FR-10, FR-12 | 3 | Not tested |
| UAT-06 | UC-06 | FR-11 | 3 | Not tested |

### 7.2 Per-person results

This table must be filled in by hand after real testing, and only then.
| Scenario | Tester (role) | Device and OS | Date | Result | Note |
| --- | --- | --- | --- | --- | --- |
| UAT-01 | Host (SH-01) | | | Not tested | |
| UAT-01 | Guest representative (SH-02) | | | Not tested | |
| UAT-01 | Day-of-event operator (SH-03) | | | Not tested | |
| UAT-02 | Host (SH-01) | | | Not tested | |
| UAT-02 | Guest representative (SH-02) | | | Not tested | |
| UAT-02 | Day-of-event operator (SH-03) | | | Not tested | |
| UAT-03 | Host (SH-01) | | | Not tested | |
| UAT-03 | Guest representative (SH-02) | | | Not tested | |
| UAT-03 | Day-of-event operator (SH-03) | | | Not tested | |
| UAT-04 | Host (SH-01) | | | Not tested | |
| UAT-04 | Guest representative (SH-02) | | | Not tested | |
| UAT-04 | Day-of-event operator (SH-03) | | | Not tested | |
| UAT-05 | Host (SH-01) | | | Not tested | |
| UAT-05 | Guest representative (SH-02) | | | Not tested | |
| UAT-05 | Day-of-event operator (SH-03) | | | Not tested | |
| UAT-06 | Host (SH-01) | | | Not tested | |
| UAT-06 | Guest representative (SH-02) | | | Not tested | |
| UAT-06 | Day-of-event operator (SH-03) | | | Not tested | |

## 8. Defects found during UAT

There are no entries yet because UAT has not run. The table is prepared so that a defect is recorded the moment it is found, rather than being passed along by word of mouth and lost.
| # | Scenario | Symptom the tester saw | Severity | Fix | Status |
| --- | --- | --- | --- | --- | --- |
| 1 | | | | | |
| 2 | | | | | |
| 3 | | | | | |

Severity uses the same set as [TEST-PLAN](TEST-PLAN.md) section 9, namely Blocking, Major, Minor and Cosmetic. An open Blocking or Major defect fails exit criterion 3 and forbids signing acceptance.

## 9. Sign-off
| Role | Signatory (role) | Decision | Signature | Date |
| --- | --- | --- | --- | --- |
| Host (Product Owner) | SH-01 | | | |
| Guest representative | SH-02 | | | |
| Day-of-event operator | SH-03 | | | |

Signing conditions

1. Signing is allowed when every exit criterion in section 5.2 passes, or when the signatory states in writing, in the note field of the results table, which limitations they accept.
2. The BA/SA prepares the document and records results, and does not sign on an acceptor's behalf.
3. Testing by an agent or an automated script cannot substitute for an acceptor's signature.

## 10. Limitations of UAT
| Limitation | Effect on reading the results | What still has to be decided |
| --- | --- | --- |
| Real guest behaviour | The three testers know the product and follow a script, so they do not represent 650 guests opening the link for the first time in a venue | The number of testers and the variety of devices remain smaller than the real situation |
| Consent and PDPA | The system has no consent screen, no face blurring, and the album is semi-public under C-03 | The host must publish a privacy policy before the event and inform guests through the invitation |
| Moderation policy | There is no image screening, and guests cannot delete other people's photos | It must be agreed in advance who removes inappropriate photos, and how they are removed from R2 without breaking the album |
| Google Drive token | Refresh tokens expire after 7 days and there is no alert | If archive is to be the main store, the token must be renewed with a reminder, or the app published |
| Alerting when the system goes down | No external alerting | One uptime check should be set before the event day |
| Search and ZIP scope | Search and ZIP see only data already loaded | Either accept this or change the wording so that it is truthful |
| No testing at a real event | This fork has no real event, no real guests, and no real Drive copy | UAT must run before the event or in a rehearsal, with results recorded in this document |

None of the seven limitations voids a scenario, but together they make "passed UAT" mean "passed with three testers on their own phones" rather than "passed with the whole room". Writing it this plainly tells the acceptor exactly what risk they are taking on.

## 11. References
| Document | Relationship |
| --- | --- |
| [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) | Central register of UC, FR, TC and evidence E0 to E19 |
| [SRS](../02-requirements/SRS.md) | Acceptance criteria of FR-01 to FR-17 referenced by the UAT scripts |
| [USE-CASES](../02-requirements/USE-CASES.md) | UC-01 to UC-06 bound to the UAT scenarios, and UC-07, UC-08 which are out of scope |
| [USER-STORIES](../02-requirements/USER-STORIES.md) | The user perspective and story-level acceptance criteria |
| [TRACEABILITY-MATRIX](../02-requirements/TRACEABILITY-MATRIX.md) | The FR to TC bindings that UAT builds on |
| [TEST-PLAN](TEST-PLAN.md) | The technical testing that must pass before UAT, and the defect severity levels |
| [NFR-SPEC](NFR-SPEC.md) | Measurement methods for the quality characteristics outside UAT scope |
| [RISK-REGISTER](RISK-REGISTER.md) | Risks R-01 to R-12 referenced in section 10 |
| [SECURITY](../../../docs/SECURITY.md) | Authorisation of `/api/limits` and the status of the production event code (E5) |
| [LIMITATIONS](../../../docs/LIMITATIONS.md) | The gaps still open and the blind spots UAT cannot fix (E13) |
| [TEST-CASES](../../../docs/TEST-CASES.md) | Groups M, Q, E and R used to prepare for UAT (E7) |
