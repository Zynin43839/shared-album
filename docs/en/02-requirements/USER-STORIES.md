# User Stories and Acceptance Criteria: shared-album

> Turns the functional requirements in the SRS into stories for each user group, with Given/When/Then acceptance criteria
> Used for estimation, prioritisation and testing, without changing the meaning of any FR

## 1. Document Control
| Item | Detail |
| --- | --- |
| Document name | User Stories and Acceptance Criteria, shared-album shared event photo album |
| Document ID | D-06 |
| Version | 1.0 |
| Date prepared | 25 November 2026 |
| Prepared by | Business Analyst / System Analyst (portfolio owner) |
| Approved by | Project host (Product Owner, SH-01) |
| Status | Complete 1.0 |
| Related documents | [SRS](SRS.md), [PRODUCT-BRIEF](../01-discovery/PRODUCT-BRIEF.md), [STAKEHOLDER-MATRIX](../01-discovery/STAKEHOLDER-MATRIX.md), [USE-CASES](USE-CASES.md), [TEST-PLAN](../05-quality/TEST-PLAN.md) |
| Central register | [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) |

## 2. Purpose and reading method

This document answers what each user group needs and when that need counts as genuinely met. The main viewpoint is the user, not the system. Every story follows INVEST: independent, negotiable, valuable to the user, estimable, small enough, and testable.

A story's priority is the highest priority among the functional requirements it covers. For example, US-03 covers FR-03 to FR-07, all of which are Must, so it is Must. US-10 covers FR-15 and FR-16, which are Should, but also carries FR-14 and FR-17, which are Must, so it is Must.

Acceptance criteria are numbered so they can be cited individually, for example "AC 2 of US-04". Every criterion is written as Given/When/Then so that two testers write the same case without interpreting it differently.

## 3. Personas
| Persona | ID | Context | Goal | What they worry about | How the system answers |
| --- | --- | --- | --- | --- | --- |
| Guest | SH-02 | A guest at a reception of about 650 people, on a mobile phone, opening the link from a chat app, with no preparation and no manual | Take and send a photo within a few seconds and see the event's photos | Photos lost when the network drops, the camera not opening, their own photos not appearing | Blocks capture until a name exists, provides an offline queue, states the cause in Thai, and falls back to the device camera |
| Host | SH-01 | Owner of the event and Product Owner, deciding scope, closing dates and where the copy is kept | Collect every guest photo, see photos during the event, and hold the original copy | Lost photos, an album left open after the event, costs running away | Two clocks set in advance, archive to the host's Drive, and measured cost figures |
| Event-day operator | SH-03 | The host or a helper holding the token and following the runbook | Know the current state of the system and fix problems quickly without losing data | Deleting the wrong photo, deploying over the event, not knowing storage is full | A purge that requires a token and has a dry run, `/api/sync` and `/api/limits` for status, and written steps |
| Portfolio reader | SH-07 | An interviewer or hiring manager reading this document set | See how requirements, decisions and evidence connect | Documents citing figures that cannot be checked, or claiming completion while gaps remain | Every story is tied to FRs and test cases, and open gaps are stated clearly |

The four personas come from [STAKEHOLDER-MATRIX](../01-discovery/STAKEHOLDER-MATRIX.md). The portfolio reader is not a technical user of the system but is a user of this document set, so they have a story about the ability to trace work.

## 4. Story summary table
| ID | Persona | As a | I want | So that | Level | Related FR |
| --- | --- | --- | --- | --- | --- | --- |
| US-01 | Guest | Guest who has just scanned the QR code at the venue | To get in with one link, without installing an app or creating an account | I can start taking photos immediately and do not miss the moment | Must | FR-01 |
| US-02 | Guest | Guest who wants their own photos to be findable | To state my name once and have the system remember it | I do not retype my name every time and my photos can still be found | Must | FR-02 |
| US-03 | Guest | Guest holding a phone with photos on it | To take a photo or choose from the library, review the list, and then send | I am sure nothing leaves my device before I allow it, and the photos open on every device | Must | FR-03, FR-04, FR-05, FR-06, FR-07 |
| US-04 | Guest | Guest standing in a room with poor signal | To continue after the network drops without starting over | My photos are not lost and I do not have to retake them | Must | FR-13 |
| US-05 | Guest | Guest opening the album during the event | To see new photos first and to know what to do when the album is closed or full | I do not miss the latest photos and I do not mistake the state for a broken system | Must | FR-08, FR-17 |
| US-06 | Guest | Guest who wants their own photos back | To search my name and filter to only my photos, with a clear empty state | I do not have to scroll through thousands of photos to find mine | Should | FR-09 |
| US-07 | Guest | Guest who wants a photo with a nice frame | To download a single photo with a chosen frame | I get a photo ready to share or print without editing it elsewhere | Should | FR-10 |
| US-08 | Guest | Guest who wants to thank the host | To create a thank-you card carrying my name and a greeting I choose | I get a keepsake from the event without another app | Should | FR-11 |
| US-09 | Guest | Guest who wants to keep several photos | To download a set of photos as one ZIP file | I can keep and forward them conveniently | Could | FR-12 |
| US-10 | Host | Host responsible for the data after the event | The system to copy photos to my Drive, close the album on a set date, and give me a purge tool | I do not have to watch the system and do not depend on a service I cannot control | Must | FR-14, FR-15, FR-16, FR-17 |

Counting: 10 stories cover all 17 FRs. The mapping detail is in section 6.

## 5. Acceptance criteria per story

### US-01 Get in with one link

1. Given a QR code or link for the event, When the link is opened on a mobile phone, Then the cover page appears with the event title and short instructions, with no app install and no login.
2. Given a link with a wrong event code, When the page loads, Then a message says the link is invalid and no photo or guest name appears.
3. Given someone forwards the link into a chat group and it is opened on another device, When the link is opened, Then it still works, because there is no cookie or account to carry along.
4. Given `/api/config` is called without an event code, When the answer is read, Then it is 403 and no event data leaks.

### US-02 State a name once

1. Given no name has been typed, When the photo or video button is tapped, Then the camera does not open and the message `"ใส่ชื่อก่อนนะ แล้วถ่ายรูปได้เลย"` ("Enter your name first, then you can start taking photos") appears.
2. Given a name that is all digits, When the camera is requested, Then the camera stays closed and a message says the name must contain letters.
3. Given a name containing an HTML tag or symbols, When the camera is requested, Then the camera stays closed, a message about symbols appears, and no script runs.
4. Given one usable word as a name, When the button state is checked, Then the take and record buttons unlock, because a single word is enough.
5. Given a usable name, When the page is reloaded, Then the name remains and the buttons stay unlocked.
6. Given another guest uses the same name, When that name is typed, Then a warning with a chip to tap appears, and the system does not change the name by itself.

### US-03 Take a photo and review it before sending

1. Given a usable name and a tap on `"ถ่ายรูป"` ("Take photo"), When one photo is produced, Then the photo enters the review tray and no upload request is made.
2. Given 2 photos are chosen, When the review tray is inspected, Then two rows, the counter `"2 ไฟล์"` ("2 files"), the total size in MB and the `"อัปโหลด (2)"` ("Upload (2)") button are visible.
3. Given 2 photos in the review tray, When one is deleted, Then one row remains and the counter follows.
4. Given a HEIC photo from an iPhone, When the system prepares the file, Then the photo is stored as a JPEG starting with the bytes `ff d8 ff` and opens on Android.
5. Given a 2-second clip is recorded, When the main screen returns, Then the clip is in the review tray as a video with a poster.
6. Given the microphone is blocked but the camera is allowed, When `"อัดวิดีโอ"` ("Record video") is tapped, Then the recording screen still opens and records without sound, and if both are denied there is a path through the device camera.
7. Given the file `note.md` is chosen, When the review tray processes it, Then the file is rejected with a message saying it is not a photo or video, and nothing leaves the device.
8. Given the upload button is pressed, When it succeeds, Then the queue row reads `"ส่งแล้ว"` ("Sent") and the new photo appears as the first item in the album.

### US-04 Continue after the network drops

1. Given the network drops mid-upload, When the retries are exhausted and still fail, Then the row stays in the queue with a retry button and the file stays on the device.
2. Given a file is chosen and the page is refreshed before upload, When the page is opened again, Then the system restores the queue and reports how many files are waiting.
3. Given the network returns, When retry-all is pressed, Then the waiting files upload successfully and no duplicate photo appears.
4. Given the same request is repeated with the same id, When the server answers, Then there is one object in the album and no duplicate pair.

### US-05 See new photos first

1. Given the album holds morning photos and evening photos, When the album tab is opened, Then the latest photos are on the first page.
2. Given more than one page of photos, When `"โหลดเพิ่ม"` ("Load more") is pressed, Then the next page is appended with no duplicates and no broken images.
3. Given the cursor in hand can no longer be used, When the next page is requested, Then the system returns the first page again instead of showing an error.
4. Given the album has closed on its date, When the link is opened, Then a message says viewing is closed and no photo leaks.
5. Given storage is full during upload, When send is pressed, Then a message says the album is temporarily full and states that the file is still on the device and can be tried again later.

### US-06 Find my own photos

1. Given photos from several guests in the album, When one person's full name is typed, Then only photos matching that name are shown.
2. Given a name that is not in the album, When the result arrives, Then the message `"ไม่พบภาพของ ..."` ("No photos found for ...") appears with the counter `0 รูป` ("0 photos"), and it is not an empty grid that cannot be told apart from loading.
3. Given the `"ของฉัน"` ("Mine") filter is tapped and the guest has no photos yet, When the result arrives, Then the same empty message as a failed search appears.
4. Given text containing an HTML tag is typed in the search field, When the result renders, Then no script runs and the filter still matches the literal string.
5. Given search only finds photos already loaded, When the on-screen message is read, Then it states that scope and offers the load-more action.

### US-07 Download a photo with a frame

1. Given a photo is open in the lightbox, When download is tapped, Then 7 frame swatches appear centred in the bar and the default is no frame.
2. Given one swatch is chosen, When the preview is inspected, Then the framed preview is shown in place before download.
3. Given a framed photo is downloaded, When the file is opened, Then it is a PNG with the chosen frame and the filename contains the photo id.
4. Given a set is downloaded as a ZIP after choosing a frame, When the files are inspected, Then the photos in the ZIP are originals with no frame applied.

### US-08 Create a thank-you card

1. Given the card tab is open and a guest name already exists, When a frame and a greeting are chosen, Then the card preview is drawn on the page with no text clipped.
2. Given a guest name of 40 characters, When the card is downloaded, Then the last row of ink stays above the bottom edge and no character is lost.
3. Given no guest name, When the card is downloaded, Then a complete card is still produced, because the name is optional.
4. Given the language is switched at the language selector, When the preview is inspected, Then the greeting list and the card text switch to Thai or English as chosen.
5. Given the card is downloaded, When the file is inspected, Then it is a PNG of 1240x1748 px.

### US-09 Download a set of photos

1. Given several photos are selected, When a ZIP download is requested, Then the file opens with standard unzip and the CRC of every file is correct.
2. Given a ZIP of a 100-photo album is downloaded on a laptop, When the file is opened, Then the number of photos matches the number on the button.
3. Given the album has not loaded every page, When the ZIP button is pressed, Then the label states that it covers the photos already loaded, so nobody assumes the whole album is included.
4. Given Thai photo filenames, When the ZIP is opened with a standard tool, Then the names display correctly with no mojibake.

### US-10 Host keeps a copy and closes the album

1. Given the upload close date has passed, When a guest tries to upload, Then the answer is 410 and a message says uploading is closed, while viewing and downloading still work.
2. Given the album close date has passed, When the link is opened or any API is called, Then the answer is 410 and the screen states that viewing is closed.
3. Given `GET /api/sync?dry=1` is called with a token, When the answer is read, Then the `pending` count is visible and the host knows whether the Drive copy is keeping up.
4. Given new files are not yet in Drive, When cron runs, Then that run copies no more than 24 files, and the next run continues without overlapping a run still in progress.
5. Given `/api/purge` is called with GET or without a token, When the system checks the request, Then the answer is 405 or 403 and no object is deleted.
6. Given a token is sent in the query string, When the system checks the request, Then it is rejected, because the token has to stay in the header.

## 6. Functional requirement coverage
| Requirement | Requirement summary | User story | Coverage status |
| --- | --- | --- | --- |
| FR-01 | Access the album by link and event code, with no sign-up | US-01 | Covered |
| FR-02 | The guest states a name once and the system remembers it | US-02 | Covered |
| FR-03 | Take a photo with the camera in the browser | US-03 | Covered |
| FR-04 | Choose a photo or clip from the device library | US-03 | Covered |
| FR-05 | Record video in the page, with a fallback when permission is denied | US-03 | Covered |
| FR-06 | Review files before sending and delete them | US-03 | Covered |
| FR-07 | Prepare files on the device (HEIC to JPEG, resize, strip EXIF, thumbnails) | US-03 | Covered |
| FR-08 | The shared album shows newest photos first and loads more on demand | US-05 | Covered |
| FR-09 | Search by name and filter "mine", with an empty state | US-06 | Covered |
| FR-10 | Download a single photo with one of 7 frames | US-07 | Covered |
| FR-11 | Thank-you card with the guest name, 6 frames, and one message set per language (Thai and English) | US-08 | Covered |
| FR-12 | Download a set of photos as a ZIP | US-09 | Covered |
| FR-13 | Offline queue and resend | US-04 | Covered |
| FR-14 | Two clocks: upload close and view close | US-10 | Covered |
| FR-15 | Archive photos to the host's Google Drive | US-10 | Covered |
| FR-16 | Operator tools: purge, sync, limits | US-10 | Covered |
| FR-17 | On-screen messages when the album is closed or storage is full | US-05 (guest view), US-10 (host view) | Covered from both views |

This document cites all 17 functional requirements at least once, which is 100 percent coverage (17 of 17). No FR lacks a story, so there is no coverage defect to record.

Two observations worth recording even though they are not defects. US-05 covers two FRs with different beneficiaries: FR-08 is the guest experience and FR-17 is the status messaging. The FR-17 criteria are therefore split into AC 4 and AC 5 of US-05, and again into US-10 from the other side. US-09 is the only story at Could level; if FR-12 were dropped, coverage would fall to 16 of 17, which is acceptable under the agreed MoSCoW ordering.

## 7. Assumptions

1. The four personas come from [STAKEHOLDER-MATRIX](../01-discovery/STAKEHOLDER-MATRIX.md), and no persona has been added that is not in the central register.
2. Story priority follows the highest FR level the story covers, per the table in [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) section 4.6. No priority has been adjusted locally in this document.
3. Every acceptance criterion is testable with the existing test suites or with the ones named in [TEST-PLAN](../05-quality/TEST-PLAN.md). Some require real devices and sit in the M group, which is not yet complete.
4. The guest name is device-local text (localStorage), not an account, so no story covers authentication or account recovery.
5. The FR to US mapping in section 6 must match [TRACEABILITY-MATRIX](TRACEABILITY-MATRIX.md). If that document changes, this one must change with it.
6. The ten stories are the scope of this round. No story has been added for OS-01 to OS-06, because those are agreed as not done.

## 8. References
| Document | Relationship |
| --- | --- |
| [SRS](SRS.md) | Source of FR-01 to FR-17 and the full NFR set |
| [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) | Central IDs, MoSCoW levels and the figures that must match |
| [STAKEHOLDER-MATRIX](../01-discovery/STAKEHOLDER-MATRIX.md) | Source of the personas |
| [PRODUCT-BRIEF](../01-discovery/PRODUCT-BRIEF.md) | Problems and indicators that each story addresses |
| [AS-IS-TO-BE](../01-discovery/AS-IS-TO-BE.md) | Gaps GAP-01 to GAP-06 that the stories answer |
| [USE-CASES](USE-CASES.md) | Activity sequences for UC-01 to UC-08 |
| [BUSINESS-RULES](BUSINESS-RULES.md) | BR-01 to BR-08 cited by the acceptance criteria |
| [TRACEABILITY-MATRIX](TRACEABILITY-MATRIX.md) | Table linking FRs to US, UC, design and test cases |
| [TEST-PLAN](../05-quality/TEST-PLAN.md) | Test plan built on the acceptance criteria |
| [TEST-CASES](../../../docs/TEST-CASES.md) | Cases P, U, V, M, Q, E, R |
| [QA-REPORT](../../../docs/QA-REPORT.md) | On-screen messages and real user path test results (E16) |
| [LIMITATIONS](../../../docs/LIMITATIONS.md) | Gaps that some stories do not yet close (E13) |
