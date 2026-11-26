# Use Cases: shared-album

> Process-level activity sequences between the user and the system, from UC-01 to UC-08
> With alternative flows, exception flows and the HTTP status codes the system actually answers
> This document turns FR-01 to FR-17 in [SRS](SRS.md) into paths that a screen can be designed from and a test suite can be written from

## 1. Document Control
| Item | Detail |
| --- | --- |
| Document name | Use Cases, shared-album shared event photo album |
| Document ID | D-07 |
| Version | 1.0 |
| Date prepared | 25 November 2026 |
| Prepared by | Business Analyst / System Analyst (portfolio owner) |
| Approved by | Project host (Product Owner, SH-01) as named in [STAKEHOLDER-MATRIX](../01-discovery/STAKEHOLDER-MATRIX.md) |
| Status | Complete 1.0 |
| Related documents | [SRS](SRS.md), [USER-STORIES](USER-STORIES.md), [BUSINESS-RULES](BUSINESS-RULES.md), [TRACEABILITY-MATRIX](TRACEABILITY-MATRIX.md), [PROCESS-FLOWS](../03-modeling/PROCESS-FLOWS.md), [TEST-PLAN](../05-quality/TEST-PLAN.md) |
| Central register | [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) |

## 2. Purpose and scope

This document answers "what does each user group do with the system, where are the choices at each step, and when the system refuses, what does it say". The point is that screen design, API contracts and test cases are all written from the same paths, not from each person's own reading.

Document scope
| In scope | Out of scope |
| --- | --- |
| UC-01 to UC-08 per the central register [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) section 4.5 | Request-level message and header sequences (in [SEQUENCE-DIAGRAMS](../03-modeling/SEQUENCE-DIAGRAMS.md)) |
| Preconditions, main flow, alternatives, exceptions and postconditions | Organisation-level processes and request counts per path (in [PROCESS-FLOWS](../03-modeling/PROCESS-FLOWS.md)) |
| The FR, NFR, BR and TC references each UC uses | The full API contract (in [API-CONTRACT](../04-design/API-CONTRACT.md)) |
| On-screen messages confirmed in [QA-REPORT](../../../docs/QA-REPORT.md) | Copy that has not been written or has not passed testing |

Reading conventions

1. Every UC, FR, NFR, BR and TC ID comes from [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) section 4. No new ID is created in this document.
2. The codes `A1`, `A2` denote alternative flows and `E1`, `E2` denote exception flows within that UC. These are local to the UC and are not evidence IDs E1 to E19.
3. Every exception caused on the server side states the HTTP status code from the table in [PROCESS-FLOWS](../03-modeling/PROCESS-FLOWS.md) section 8, which was verified against the real code (E17). A failure that happens in the browser before reaching the server is marked "no HTTP call is made".
4. Text in quotation marks is copy verified in [QA-REPORT](../../../docs/QA-REPORT.md) section 4 or in the acceptance criteria of [SRS](SRS.md). No new copy has been invented in this document.
5. Every number carries an evidence ID E0 to E19 or names its source file.

## 3. Actors
| Actor | ID | Type | Description | Related UC |
| --- | --- | --- | --- | --- |
| Guest | SH-02 | Primary | End user opening the link from a mobile phone, with no account and no session | UC-01 to UC-06 |
| Host | SH-01 | Primary | Product Owner who holds the Google Drive folder and sets the two closing dates | UC-07, UC-08 |
| Event-day operator | SH-03 | Primary | Token holder who checks status and orders purges per the runbook | UC-08, and manual archive in UC-07 |
| System and cron | No SH ID | Supporting | Cron trigger every 15 minutes, Durable Object, archive jobs that run without a person | UC-07 |
| Platform provider | SH-05 | Supporting | Cloudflare Workers, R2, Durable Objects, which enforce the request, CPU and storage ceilings | UC-01 to UC-08 |
| Archive provider | SH-06 | Supporting | Google Drive as the destination of the copy (scope `drive.file`) | UC-07 |
| Invitation card designer | SH-04 | Secondary | Owner of the card artwork, who does not use the system but sets the artwork licence | UC-06 |

The system has no separate technical role for guests and the host. Both use the same event code, and the difference is knowledge plus the right to hold the operator token (SRS section 2.2).

## 4. Use case diagram

```mermaid
flowchart LR
  G["Guest SH-02"]
  H["Host SH-01"]
  O["Event-day operator SH-03"]
  S["System and cron"]
  CF["Cloudflare: Worker, R2, Durable Object"]
  GD["Google Drive SH-06"]

  G --> UC01["UC-01 Sign in with link and name"]
  G --> UC02["UC-02 Take a photo or choose from the library"]
  G --> UC03["UC-03 Review and upload"]
  G --> UC04["UC-04 Open the album and search photos"]
  G --> UC05["UC-05 Download a photo with a frame"]
  G --> UC06["UC-06 Create and download a thank-you card"]
  H --> UC07["UC-07 Archive to Google Drive"]
  O --> UC08["UC-08 Check status and purge data"]
  S --> UC07

  UC01 --> CF
  UC02 --> CF
  UC03 --> CF
  UC04 --> CF
  UC05 --> CF
  UC08 --> CF
  CF --> UC07
  UC07 --> GD

  UC02 -.->|include| UC01
  UC03 -.->|include| UC01
  UC04 -.->|include| UC01
  UC05 -.->|include| UC01
  UC05 -.->|extend| UC04
  UC08 -.->|extend| UC07
```

Read the diagram left to right. A solid line means an actor triggers that UC. A dashed line is a relation between UCs through `include` or `extend`, per the table in section 7.

FR-17 (on-screen messages when the album is closed or storage is full) is not a UC of its own, because it is a capability that occurs together with every UC. It is therefore not drawn as a separate node and is described in section 9 item 1.

## 5. Overview table
| ID | Name | Primary actor | Supporting actor | FR covered | TC verifying |
| --- | --- | --- | --- | --- | --- |
| UC-01 | Sign in with link and name | Guest | Cloudflare | FR-01, FR-02, FR-17 | TC-01, TC-06, TC-12 |
| UC-02 | Take a photo or choose from the library | Guest | Cloudflare | FR-03, FR-04, FR-05 | TC-03, TC-04, TC-10 |
| UC-03 | Review and upload (including file preparation) | Guest | Cloudflare | FR-06, FR-07, FR-13, FR-17 | TC-03, TC-04, TC-05, TC-13, TC-15, TC-24 |
| UC-04 | Open the album and search photos | Guest | Cloudflare | FR-08, FR-09, FR-17 | TC-02, TC-16, TC-17 |
| UC-05 | Download a photo with a frame | Guest | Cloudflare | FR-10, FR-12 | TC-19, TC-20 |
| UC-06 | Create and download a thank-you card | Guest | None (everything runs in the browser) | FR-11 | TC-18 |
| UC-07 | Archive to Google Drive (system and schedule) | System and cron | Google Drive, Cloudflare | FR-14, FR-15, FR-17 | TC-09, TC-22 |
| UC-08 | Operator checks status and purges data | Event-day operator | Cloudflare | FR-16 | TC-23 |

Counting: 8 UCs cover all 17 FRs. Only FR-17 is shared with other UCs rather than being a standalone UC. The reverse mapping table is in section 8.

## 6. Use case detail

### UC-01 Sign in with link and name
| Item | Detail |
| --- | --- |
| Goal | Let a guest open the album with one link and hold a name that can be used to find their own photos, without signing up or installing an app |
| Primary actor | Guest (SH-02) |
| Stakeholders | Host (SH-01) wants guests to get in easily with no per-person support, operator (SH-03) wants the event code not to leak, Cloudflare (SH-05) enforces the request ceiling |
| Preconditions | The host has deployed and set `EVENT_CODE`, the guest holds the event link or QR code, and the current time has not passed `EXPIRES_AT` (E14) |
| Trigger | The guest scans the QR code or taps the link in a chat group |
| Postconditions (success) | The cover page and all three tabs render, the name is stored in `localStorage.guest_name` with `my_names`, the take, record and library buttons unlock, and no internal data leaks through `/api/config` |
| Postconditions (failure) | No album data or guest name is exposed, and the guest sees a message that states the remedy (scan the QR code again or ask the host for the code) |
| Related FR | FR-01, FR-02, FR-17 |
| Related NFR | NFR-01 (request count at open), NFR-03 (capacity), NFR-12 (a message for every failure) |
| TC verifying | TC-01, TC-06, TC-12 (cases P10 to P13, Q04, S01 to S03, N-01 to N-06) |

**Main flow**

1. The guest opens a URL carrying the query string `?e=<event code>`.
2. The Worker compares the event code with `EVENT_CODE` and checks `EXPIRES_AT` before anything else.
3. The Worker answers with the HTML shell, which is a static asset and is not counted as a Worker request (E11).
4. The page calls `GET /api/config?e=<code>` once and receives `title`, `names`, `date`, `maxPhotoMb`, `maxVideoMb` and the two closing dates (E17).
5. The page shows the cover page, the event title, short instructions and the Capture, Album and Card tabs.
6. The guest taps the name field and types their own name.
7. The system validates the name format with `nameIssue()` and compares it against the `names` list it loaded.
8. The system stores the name in `localStorage.guest_name` and records the names used on this device in `my_names`.
9. The system unlocks the photo, video and library buttons.

**Alternative flows**
| ID | Condition | Behaviour |
| --- | --- | --- |
| A1 | The guest has opened the album on this device before | The system fills the name from `localStorage` and skips steps 6 to 8, so the guest can start taking photos immediately |
| A2 | The typed name matches another guest | The system shows a warning with a chip to tap once, per BR-02, and does not change the name itself (US-02 AC 6) |
| A3 | The name is longer than 40 characters | The system truncates it to 40 characters and continues validation; the photo still uploads (FR-02 AC 6) |
| A4 | The guest opens in private mode or clears storage | The system cannot remember the name, so the guest types it again (SRS section 5.5) |
| A5 | The guest taps the album tab before stating a name | The system allows reading and search, because reading needs no name. Only capture and upload require one (FR-02 AC 1) |

**Exception flows**
| ID | Condition | System response | HTTP status |
| --- | --- | --- | --- |
| E1 | `e` is missing or the event code does not match | `/api/config` answers `bad_code` and the page shows `"ลิงก์ไม่ถูกต้อง"` ("Invalid link") with no photo or guest name | 403 |
| E2 | The time has passed `EXPIRES_AT` | Every endpoint that returns data answers `expired` and the page shows `"ปิดรับชมแล้ว"` ("Viewing is closed") | 410 |
| E3 | The Worker or the platform answers with an internal error | The page states that loading failed and offers a retry, and shows no partial data | 500 (`server_error`) |
| E4 | The name field is empty or only whitespace | The camera does not open and `"ใส่ชื่อก่อนนะ แล้วถ่ายรูปได้เลย"` ("Enter your name first, then you can start taking photos") appears | No HTTP call is made |
| E5 | The name is all digits | The camera does not open and `"ชื่อต้องมีตัวอักษร ไม่ใช่ตัวเลขล้วน"` ("The name must contain letters, not only digits") appears | No HTTP call is made |
| E6 | The name contains an HTML tag or symbols | The camera does not open, `"ชื่อไม่ต้องมีสัญลักษณ์พิเศษ ใช้ตัวอักษรเท่านั้น"` ("No special symbols in the name, letters only") appears, and no script runs | No HTTP call is made |
| E7 | The Worker is not deployed or the route is unknown | The page says the link does not work and asks the guest to scan the QR code again | 404 |

### UC-02 Take a photo or choose from the library
| Item | Detail |
| --- | --- |
| Goal | Get a photo or clip file into the review tray with nothing yet leaving the device |
| Primary actor | Guest (SH-02) |
| Stakeholders | Host (SH-01) wants photos that open on every device, Cloudflare (SH-05) receives the bytes |
| Preconditions | A usable name exists from UC-01, and the time has not passed `UPLOAD_UNTIL` (if it has, the UI states that uploading is closed and disables the upload button, per BR-08) |
| Trigger | The guest taps `"ถ่ายรูป"` ("Take photo"), `"อัดวิดีโอ"` ("Record video") or `"เลือกจากคลัง"` ("Choose from library") |
| Postconditions (success) | The file sits in the `"ตรวจก่อนส่ง"` ("Review before sending") tray with a preview or poster, the file counter and total size are correct, and no upload request exists |
| Postconditions (failure) | No file leaves the device, and the guest sees a message stating what to do next |
| Related FR | FR-03, FR-04, FR-05 |
| Related NFR | NFR-10 (WebKit and Chromium from 320 px to 1280 px), NFR-12 |
| TC verifying | TC-03, TC-04, TC-10 (cases U01, U04, U08, U15, U17, V01 to V06, M01 to M03) |

**Main flow**

1. The guest taps the button that matches the intended action.
2. The system opens the file input that requests the device Capture API, or requests `getUserMedia` when the video button was used.
3. The system reads the file and classifies its type with `kindOf()` from the file bytes, not from the extension.
4. The system rejects anything that is not a photo or video immediately in the review tray.
5. A photo arrives with a preview, or a clip arrives with a poster frame.
6. The counter `"n ไฟล์"` ("n files") and the total size in MB update.
7. The guest sees the review tray and no request has left the device (FR-06 AC 1).

**Alternative flows**
| ID | Condition | Behaviour |
| --- | --- | --- |
| A1 | The guest selects several files in one action, mixing photos and videos | The system classifies each file separately; each keeps its own type (U17) |
| A2 | An image arrives through the video button | The system counts it as a photo and reports `"ไฟล์นี้เป็นรูปภาพ"` ("This file is a photo") (U15) |
| A3 | The microphone is blocked but the camera is allowed | The recording screen opens and records without sound, because the system requested the camera alone first (FR-05 AC 1) |
| A4 | The browser supports several containers | The system picks MP4/H.264 first so that Android devices can play it (V04) |
| A5 | The device does not support the Capture API | The system still opens the library picker and states that option on screen (FR-03 AC 3) |
| A6 | The guest is not happy with a shot | The guest deletes that row in the review tray, following flow A of UC-03 |

**Exception flows**
| ID | Condition | System response | HTTP status |
| --- | --- | --- | --- |
| E1 | Both camera and microphone permission are denied | The system shows a message to use the device camera instead, and the clip can still be uploaded through the library picker | No HTTP call is made |
| E2 | The file is not a photo or video, for example `note.md` | The system rejects it in the review tray with `"ไฟล์นี้ไม่ใช่รูปหรือวิดีโอ เลือกไฟล์อื่นนะ"` ("This file is not a photo or a video, please choose another file") and no upload request is made. If the bytes do reach the Worker, they are rejected there | No HTTP call is made (client side), or 415 `bad_type` |
| E3 | A MOV or HEVC clip from an iPhone | The system rejects it, saying that iPhone clips do not play on Android phones and the guest should record again in the app or send a photo instead (FR-05 AC 6) | No HTTP call is made, or 415 `bad_type` |
| E4 | The photo is larger than 12 MB | The system rejects it in the review tray with a size message before it reaches the server (FR-06 AC 5) | No HTTP call is made, or 413 `too_large` |
| E5 | The clip is larger than 80 MB | The system warns before sending, and the server rejects it if it does arrive | 413 `too_large` |
| E6 | The camera opens but cannot record because the device is short of resources | The system reports the problem and offers the library or the device camera | No HTTP call is made |

### UC-03 Review and upload (including file preparation)
| Item | Detail |
| --- | --- |
| Goal | Prepare the files a guest has confirmed so that they open on every device, and store them in the album exactly once even if the network drops or a send is repeated |
| Primary actor | Guest (SH-02) |
| Stakeholders | Host (SH-01) wants complete photos with no duplicates, Cloudflare (SH-05) enforces size, type, storage and rate |
| Preconditions | Files sit in the review tray from UC-02, a usable name exists, and the time has not passed `UPLOAD_UNTIL` |
| Trigger | The guest taps `"อัปโหลด (n)"` ("Upload (n)") |
| Postconditions (success) | The object is written once under a unique key, thumbnails are available, the queue row reads `"ส่งแล้ว"` ("Sent"), the new photo appears as the first item of the album (BR-07), and the review tray disappears |
| Postconditions (failure) | The file stays on the device and in the queue with a retry button, and no broken object is left in R2 |
| Related FR | FR-06, FR-07, FR-13, FR-17 |
| Related NFR | NFR-02 (CPU), NFR-05 (resilience to network loss), NFR-06 (create-only), NFR-07 (type verified from real bytes), NFR-08 (no GPS), NFR-12 |
| TC verifying | TC-03, TC-04, TC-05, TC-13, TC-15, TC-24 (cases P20 to P29, U-01 to U-07, M08, queue test, storage_full) |

**Main flow**

1. Files from UC-02 enter the preparation step.
2. The system decodes HEIC when the browser cannot, converts to JPEG, resizes the long edge to at most 2048 px and re-encodes.
3. The system strips APP1 and comment segments where the GPS coordinates live, and produces a 360 px thumbnail or a poster for video.
4. The prepared file returns to the review tray with its new size, and the guest can review the list.
5. The guest deletes rows that are not wanted, or taps `"อัปโหลด (n)"` ("Upload (n)") when satisfied.
6. The system builds an id from an inverted timestamp and sends `POST /api/upload` one file at a time with the event code.
7. The Worker checks `content-length`, the declared type and the first 32 bytes, then writes create-only.
8. The Worker answers 200 with `key` and `url`; the queue row reads `"ส่งแล้ว"` ("Sent") and the review tray disappears.
9. The new photo appears as the first item of the album when the guest opens the album tab.

**Alternative flows**
| ID | Condition | Behaviour |
| --- | --- | --- |
| A1 | The network drops mid-request | The system stores the file and metadata in IndexedDB, retries 3 times with backoff, then stops with a `"ลองอีกครั้ง"` ("Try again") button. The file does not leave the device (FR-13 AC 1) |
| A2 | The guest closes the tab or refreshes before upload | When the page is opened again, the system restores the queue and reports how many files are waiting (FR-13 AC 2) |
| A3 | The same request is repeated with the same id | The system receives 412 and retries with a new id, so the album holds one object and no duplicate photo appears |
| A4 | Only some files in the batch upload successfully | Only successful rows read `"ส่งแล้ว"` ("Sent"); the remaining rows stay in the queue with their own status |
| A5 | The guest presses upload repeatedly in quick succession | The button is disabled while the batch is running, so the browser sends no duplicate request (RISK-ANALYSIS item 1.7) |
| A6 | The guest chooses a photo that needs no resize and carries no EXIF | The system strips APP1 and comment segments without re-encoding, to preserve the original quality |

**Exception flows**
| ID | Condition | System response | HTTP status |
| --- | --- | --- | --- |
| E1 | The file exceeds the ceiling for its type | The file stays on the device and a size message appears | 413 `too_large` |
| E2 | The file bytes do not match the declared type | The Worker rejects before writing to R2 | 415 `bad_type` |
| E3 | The id or extension is malformed | No object is written, and the client corrects it and retries | 400 `bad_id` or 400 `bad_ext` |
| E4 | The key being written already exists | The original bytes do not change, and the client retries with a new id (NFR-06) | 412 `precondition_failed` |
| E5 | The time has passed `UPLOAD_UNTIL` | A message says uploading is closed, while viewing, searching and downloading still work (BR-08) | 410 `upload_closed` |
| E6 | The 4,000 MB video budget is full | `"อัลบั้มรับวิดีโอครบแล้ว ส่งเป็นรูปแทนได้เลย"` ("The album has reached its video limit, you can send a photo instead") appears, while photos still upload normally (BR-05) | 507 `video_full` |
| E7 | R2 storage is full | `"ตอนนี้อัลบั้มเต็ม ส่งเพิ่มไม่ได้ชั่วคราว รูปยังอยู่ในเครื่องคุณ ลองอีกครั้งภายหลังนะ"` ("The album is full right now, you cannot send more for the moment. Your photo is still on your device, please try again later") appears and no file is stored | 507 `storage_full` |
| E8 | Sending is faster than the configured rate | `"ตอนนี้มีคนส่งพร้อมกันเยอะ รอสักครู่แล้วลองอีกครั้งนะ"` ("Many people are sending right now, please wait a moment and try again") appears with a retry button, and it is not the album-full message | 429 `too_fast` with `retry-after` |
| E9 | The Durable Object `UploadGuard` answers with an error | The request passes through because the system is designed fail-open, and the guest sees no failure (NFR-04) | 200 |
| E10 | The request has no `content-length` | No object is written, and the client resends with a length | 411 |
| E11 | Battery or screen lock cuts the clip mid-request | No broken object is left in R2 and a retry path exists (FR-13 AC 5) | No status, because the request was cut mid-flight |
| E12 | The device is nearly full so the queue cannot be written | The system reports the condition and keeps the files on screen until the guest frees space (RISK-ANALYSIS item 1.6) | No HTTP call is made |
| E13 | The request method is not POST | No file is processed | 405 `method` |

### UC-04 Open the album and search photos
| Item | Detail |
| --- | --- |
| Goal | Let the guest see everyone's photos in one album with the newest first, and find their own |
| Primary actor | Guest (SH-02) |
| Stakeholders | Host (SH-01) wants guests to see photos during the event, Cloudflare (SH-05) enforces the request ceiling and the daily read ceiling |
| Preconditions | A valid event code, the time has not passed `EXPIRES_AT`, and at least one photo exists (if not, the system shows the empty state) |
| Trigger | The guest taps the album tab, types a name in the search field, or taps the `"ของฉัน"` ("Mine") filter |
| Postconditions (success) | The first page shows the latest photos first, thumbnails are complete, the photo counter is correct, the search or filter result matches the condition, and the empty state states the scope of the result |
| Postconditions (failure) | The guest sees messages that keep "still loading", "nothing matches" and "album closed" distinct |
| Related FR | FR-08, FR-09, FR-17 |
| Related NFR | NFR-01 (requests per page), NFR-02 (CPU of `/api/page`), NFR-03 (capacity), NFR-09 (accessibility), NFR-10, NFR-12 |
| TC verifying | TC-02, TC-16, TC-17 (cases P14 to P17, U09, E02, E05, A-01 to A-06, scenario L) |

**Main flow**

1. The guest taps the album tab.
2. The page calls `GET /api/list?e=<code>` once.
3. The Worker reads `R2.list()` with paging, then groups the keys of the original photo, the thumbnail and the poster into a single row.
4. The Worker hides rows that are not yet complete, so the guest never sees a broken image.
5. The page renders the first 15 photos with the most recently uploaded first (BR-07).
6. Thumbnails are read in batches with `GET /api/page`, at most 8 per request (E17).
7. The guest scrolls and presses `"โหลดเพิ่ม"` ("Load more") to request the next cursor.
8. The guest types a name or taps `"ของฉัน"` ("Mine"), and the system filters on the client from the rows already loaded.
9. The system renders through `textContent` only, together with a photo counter.
10. If nothing is found, the system shows an empty state that states the scope of the result and offers `"โหลดเพิ่ม"` ("Load more").

**Alternative flows**
| ID | Condition | Behaviour |
| --- | --- | --- |
| A1 | Several guests use the same name | The search result shows photos from everyone using that name, because the system keeps no ownership register |
| A2 | Matching rows sit on a page that has not been loaded | The on-screen message states that the search covers photos already loaded and offers the load-more path ([RISK-ANALYSIS](../../../docs/RISK-ANALYSIS.md) item 5.2, E13) |
| A3 | `"ของฉัน"` ("Mine") is tapped and the guest has no photos yet | The system shows the same empty state as a failed search and does not stay on the loading state (FR-09 AC 3) |
| A4 | The guest taps a photo for a full-screen view | The system opens the lightbox and moves to UC-05 when the guest asks for the file |
| A5 | The guest opens a page that was opened before | The service worker serves the shell from cache, so a repeat open is down to 1 request ([QUOTA-OPTIONS](../../../docs/QUOTA-OPTIONS.md), E11), and no service worker is registered in chat app browsers |

**Exception flows**
| ID | Condition | System response | HTTP status |
| --- | --- | --- | --- |
| E1 | The event code is missing or wrong | The page shows `"ลิงก์ไม่ถูกต้อง"` ("Invalid link") and no photo leaks | 403 |
| E2 | The time has passed `EXPIRES_AT` | The page shows `"ปิดรับชมแล้ว"` ("Viewing is closed") and no photo or guest name leaks | 410 `expired` |
| E3 | The cursor in hand cannot be used or has expired | The Worker requests the first page again without the cursor instead of answering with an error | 200 |
| E4 | The daily read ceiling of 40,000 requests is full | The page states that reading is temporarily limited and to try again later, with `retry-after` | 429 `too_busy` |
| E5 | One thumbnail batch fails to load | Rows still render, some thumbnails stay empty, and a retry path or a reload of the same page exists | 500 or no answer received |
| E6 | One row is still missing its thumbnail or original | The system hides that row until it is complete and never shows a broken image (FR-08 AC 4) | 200 |
| E7 | A thumbnail batch request carries no key | No data is read, and the client corrects the request | 400 `no_keys` |
| E8 | The image keys exceed the accepted ceiling | That batch is rejected and the client splits it into smaller batches | 413 |
| E9 | The route handler is called with an unsupported method | No data is read | 405 `method` |

### UC-05 Download a photo with a frame
| Item | Detail |
| --- | --- |
| Goal | Give the guest a file ready to use onward, with a frame chosen before download and a set of photos when several are wanted |
| Primary actor | Guest (SH-02) |
| Stakeholders | Host (SH-01) wants photos downloaded in the ZIP to remain originals, Cloudflare (SH-05) delivers the bytes |
| Preconditions | A photo has been opened from UC-04, and the original can be read |
| Trigger | The guest taps download in the lightbox, or selects several photos and requests a set download |
| Postconditions (success) | A PNG file with or without the chosen frame and a filename that refers to the photo id, or a ZIP file that opens with standard tools |
| Postconditions (failure) | No empty or corrupted file is saved, and the guest sees a message together with other options |
| Related FR | FR-10, FR-12 |
| Related NFR | NFR-10, NFR-12 |
| TC verifying | TC-19, TC-20 (cases U18, U20, U12, E03, frame_download, zip test) |

**Main flow**

1. The guest opens a photo in the lightbox.
2. The guest taps download. The system shows 7 frame swatches centred in the bar, with no frame as the default.
3. The guest chooses a swatch. The system shows the framed preview in place before download.
4. The system draws the frame again with Canvas 2D onto the original photo, because CSS styles do not travel with a downloaded file.
5. The system builds the PNG and names the file with that photo's id.
6. The browser saves the file to the device.

**Alternative flows**
| ID | Condition | Behaviour |
| --- | --- | --- |
| A1 | The guest chooses no frame | The result is a PNG of the original photo with no added frame |
| A2 | The guest selects several photos and requests a set download | The system builds the ZIP on the client from the photos loaded at that moment, names it with the event date, and stores originals with no frame |
| A3 | The album has not loaded every page | The button label states that it covers the photos already loaded, so the guest does not assume the whole album is included (FR-12 AC 3) |
| A4 | The guest opens from a chat app browser that blocks downloads | The system offers a fallback by opening the photo in a new tab or long-pressing to save (A-01 in the SRS) |
| A5 | The filenames are Thai | The ZIP writes filenames as UTF-8 so that standard tools display them correctly (FR-12 AC 4) |

**Exception flows**
| ID | Condition | System response | HTTP status |
| --- | --- | --- | --- |
| E1 | The original cannot be read or has been deleted | The system reports that the photo was not found and does not create an empty file | 404 |
| E2 | The requested key looks like an attempt to escape the allowed path | No byte is delivered | 400 |
| E3 | The requested byte range does not match the object size | The browser requests the whole file range again | 416 |
| E4 | Canvas cannot be created because memory is short | The system reports it and offers the original photo download instead | No HTTP call is made |
| E5 | The number of selected photos exceeds the in-browser ZIP ceiling | The system states the number that will actually work and asks for a smaller selection (RISK-ANALYSIS D-D) | No HTTP call is made |
| E6 | The network drops while the ZIP is being built | The system stops, asks the guest to retry, and saves no corrupted file | No status, because the request was cut mid-flight |

### UC-06 Create and download a thank-you card
| Item | Detail |
| --- | --- |
| Goal | Give the guest a thank-you card carrying their own name and a chosen greeting, as a file they can keep or print |
| Primary actor | Guest (SH-02) |
| Stakeholders | Host (SH-01) wants a keepsake tied to the event, invitation card designer (SH-04) owns the artwork used on the card |
| Preconditions | The page has loaded and the frame artwork files are available. No guest name is required |
| Trigger | The guest taps the card tab |
| Postconditions (success) | The card preview is drawn on the page, no text is clipped, and a PNG of 1240x1748 px is produced |
| Postconditions (failure) | The guest still sees the preview card or a message stating the cause, and no incomplete file is saved |
| Related FR | FR-11 |
| Related NFR | NFR-09, NFR-10 |
| TC verifying | TC-18 (cases C-01 to C-05) |

**Main flow**

1. The guest taps the card tab. The system reads the name from `localStorage` if one exists.
2. The guest chooses 1 frame out of 6.
3. The guest chooses 1 greeting out of 6 and picks Thai or English.
4. The system draws the card with Canvas 2D at 1240x1748 px and places the name in a region that can flex.
5. The system shows the card preview on the page with no text clipped.
6. The guest taps download and receives a PNG of 1240x1748 px.

**Alternative flows**
| ID | Condition | Behaviour |
| --- | --- | --- |
| A1 | No guest name on the device | The system still produces a complete card, because the name is optional rather than mandatory (FR-11 AC 3) |
| A2 | The guest name is 40 characters long | The system shrinks the type and wraps at word boundaries until the last row of ink stays above the bottom edge (FR-11 AC 2) |
| A3 | A greeting is longer than usual | The text box moves down and the image shrinks, and the card can still be downloaded (RISK-ANALYSIS item 5.5) |
| A4 | The guest switches language | The greeting list and the card text switch language immediately, with no page reload |
| A5 | The guest changes the frame after seeing the preview | The system redraws over the previous preview, with no extra download |

**Exception flows**
| ID | Condition | System response | HTTP status |
| --- | --- | --- | --- |
| E1 | Canvas cannot be created because memory is short | The system reports it and disables the download button until drawing succeeds | No HTTP call is made |
| E2 | The frame artwork files do not load completely | The system states that the preview is incomplete and asks for a page reload | 404 or no answer received |
| E3 | The browser blocks saving the file | The system offers a fallback by opening the image in a new tab | No HTTP call is made |
| E4 | Thai characters are split mid-syllable when wrapping | The system wraps at word boundaries with `Intl.Segmenter` instead of cutting by character count (RISK-ANALYSIS item 5.6) | No HTTP call is made |

### UC-07 Archive to Google Drive and the two clocks
| Item | Detail |
| --- | --- |
| Goal | Give the host a copy of the originals in their own folder without asking, and let the album close on a set date with nobody watching |
| Primary actor | System and cron |
| Stakeholders | Host (SH-01) owns the destination folder, Google (SH-06) provides the archive service, operator (SH-03) runs it by hand when needed, guest (SH-02) is affected by upload close |
| Preconditions | `SYNC_TOKEN` and the destination folder are configured, a working Google Drive token exists, and objects exist without the `synced/<id>` marker |
| Trigger | The cron trigger every 15 minutes, an operator running `POST /api/sync` by hand, or the time passing one of the two clocks |
| Postconditions (success) | Copied files carry complete markers, `pending` falls to 0, no file is missing, and after `EXPIRES_AT` the album is closed on every path |
| Postconditions (failure) | The run stops without writing a false marker, `pending` grows until the operator sees it, and no data is swapped or overwritten |
| Related FR | FR-14, FR-15, FR-17 |
| Related NFR | NFR-03, NFR-11 (cost and ceilings), NFR-12 |
| TC verifying | TC-09, TC-22 (cases sync test, lock test, E04, upload_closed) |

**Main flow**

1. The cron trigger calls the archive job every 15 minutes.
2. The Worker requests a lock from the Durable Object `SyncLock` with a TTL.
3. Once the lock is held, the system reads the object list and selects only those without the `synced/<id>` marker.
4. The system selects no more than 24 files per run, because one file costs 2 subrequests out of a ceiling of 50 per invocation.
5. The system uploads one file at a time into the host's Google Drive folder with scope `drive.file`.
6. The system writes a marker only after a successful upload.
7. The system releases the lock and records the status of the latest run.
8. When the time passes `UPLOAD_UNTIL`, the upload path answers `upload_closed`, while viewing, searching and downloading still work.
9. When the time passes `EXPIRES_AT`, every endpoint that returns data answers `expired` and the page shows the closed state.

**Alternative flows**
| ID | Condition | Behaviour |
| --- | --- | --- |
| A1 | The previous run has not finished when the next cron run arrives | The lock stops the two runs overlapping and the new run skips |
| A2 | The lock is unavailable | The system proceeds fail-open and accepts the chance of one duplicate file, which is better than leaving the copy stuck |
| A3 | The operator calls `GET /api/sync?dry=1` with a token | The system returns the `pending` count without copying any file |
| A4 | The operator calls `POST /api/sync?limit=24` | The system runs one pass by hand, which suits the period before deletion |
| A5 | `EXPIRES_AT` is set 2 minutes ahead | Both the API and the UI change state on their own with the time, with no new deploy (FR-14 AC 4) |
| A6 | The system copies the same file twice because the previous run failed | There is at most one duplicate set and no file is missing (FR-15 AC 5) |

**Exception flows**
| ID | Condition | System response | HTTP status |
| --- | --- | --- | --- |
| E1 | The Google token has expired or been revoked | The run stops without writing a marker, other parts keep working, and `pending` grows until the operator sees it (FR-15 AC 4) | 502 |
| E2 | Google Drive answers with an error or is slow enough to time out | The run stops, the next run retries, and the files stay in R2 | 502 |
| E3 | The token or destination folder is not configured | The sync endpoint rejects and says the configuration is incomplete | 503 |
| E4 | `/api/sync` is called with a wrong token | No file is copied | 403 |
| E5 | `/api/sync` is called with an unsupported method | No file is copied | 405 |
| E6 | The time has passed `EXPIRES_AT` | Every endpoint that returns data rejects, and the page states that viewing is closed | 410 `expired` |
| E7 | R2 storage is full during the event | New uploads are rejected, but archiving of existing objects continues | 507 `storage_full` |
| E8 | The operator deletes from R2 before `pending` reaches 0 | Files not yet copied are lost permanently, so the procedure requires checking `pending: 0` before every deletion ([RETENTION](../../../docs/RETENTION.md)) | Not related to HTTP |

### UC-08 Operator checks status and purges data
| Item | Detail |
| --- | --- |
| Goal | Let one person run the system during the event, know the current state before deciding, and purge data with a trail that can be checked |
| Primary actor | Event-day operator (SH-03) |
| Stakeholders | Host (SH-01) owns the data and approves deletion, Cloudflare (SH-05) holds the bytes |
| Preconditions | The operator holds the token on the device and has read the runbook, knows that event's code, and has backup storage ready |
| Trigger | The operator opens the runbook to check status before the event, during the event, or after the album closes |
| Postconditions (success) | The operator knows usage against the ceilings, knows the `pending` count, and after a purge has the real number deleted with evidence |
| Postconditions (failure) | No object is deleted, and the operator sees the reason for the refusal |
| Related FR | FR-16 (and uses FR-15 through the manual sync) |
| Related NFR | NFR-04 (fail-open of the guard), NFR-11 |
| TC verifying | TC-23 (cases S24 to S26, P34, purge) |

**Main flow**

1. The operator calls `GET /api/limits` with an `x-sync-token` header and reads the daily read ceiling, the video budget and current usage.
2. The operator calls `GET /api/sync?dry=1` with a token in the `x-sync-token` header and reads the `pending` count.
3. If `pending` is not 0, the operator calls `POST /api/sync?limit=24` repeatedly until it is 0, before deleting anything.
4. The operator backs up with a local script that writes a copy into `_backup/` before deletion ([RETENTION](../../../docs/RETENTION.md)).
5. The operator calls `POST /api/purge` with the `x-purge-token` header and the prefix `m/`.
6. The system returns the real number of objects deleted, and the markers remain until they are cleared separately.
7. The operator clears the markers with the `synced/` prefix and checks `/api/limits` again.

**Alternative flows**
| ID | Condition | Behaviour |
| --- | --- | --- |
| A1 | The operator runs the purge script without the confirmation flag | The script writes a copy to the device first and does not delete yet ([RETENTION](../../../docs/RETENTION.md)) |
| A2 | The operator only needs status before the event | Call `/api/limits` alone, with no job ordered |
| A3 | The operator needs to run the archive by hand during the event | Use `POST /api/sync` per UC-07 A4 |
| A4 | The operator needs to delete only test objects | Use a prefix narrower than `m/` and check the number deleted every time |

**Exception flows**
| ID | Condition | System response | HTTP status |
| --- | --- | --- | --- |
| E1 | `/api/purge` is called with GET | No object is deleted | 405 |
| E2 | `/api/purge` is called with POST but no token | No object is deleted | 403 |
| E3 | The token is sent in the query string | It is rejected, because the token has to stay in the header so that it cannot leak into logs or history | 403 |
| E4 | The token or destination folder is not configured | The purge endpoint rejects and says the configuration is incomplete | 503 |
| E5 | `/api/limits` is called without a token | No ceiling figure leaks | 403 |
| E6 | An internal error occurs during deletion | The answer is `server_error` with no internal detail, and the operator checks the real number deleted again | 500 |
| E7 | `/api/config` or `/api/limits` is called after `EXPIRES_AT` | The data endpoints reject per the two clocks | 410 |

## 7. include and extend relations
| Form | From | To | Reason |
| --- | --- | --- | --- |
| include | UC-02 | UC-01 | Capture only proceeds once a usable name exists, because the name gate blocks the capture buttons per BR-01 |
| include | UC-03 | UC-01 | Upload requires a usable name and an event code from UC-01 |
| include | UC-04 | UC-01 | Opening the album requires passing the event code check first |
| include | UC-05 | UC-01 | Download also requires passing the event code check first |
| extend | UC-04 | UC-05 | A guest may ask for a file as a continuation of a photo being viewed in the album |
| extend | UC-08 | UC-07 | An operator may order the archive to run by hand instead of waiting for cron |

Notes on reading the table

1. UC-06 has no include to UC-01, because the card runs entirely in the browser and uses the name only if one exists (FR-11 AC 3). Requiring a name first would contradict that acceptance criterion.
2. UC-02 and UC-03 show an include to UC-01 even though in practice the user has already passed the name gate, because capture and upload reject requests with no event code and no name.
3. UC-07 can be triggered two ways, by cron and by the operator, so the extend from UC-08 means "the operator orders the same job cron does", not that cron calls UC-08.

## 8. Functional requirement coverage tables

### 8.1 From UC to FR
| UC | FR covered | Number of FR (count) | Primary TC |
| --- | --- | --- | --- |
| UC-01 | FR-01, FR-02, FR-17 | 3 | TC-01, TC-06, TC-12 |
| UC-02 | FR-03, FR-04, FR-05 | 3 | TC-03, TC-04, TC-10 |
| UC-03 | FR-06, FR-07, FR-13, FR-17 | 4 | TC-03, TC-04, TC-05, TC-13, TC-15, TC-24 |
| UC-04 | FR-08, FR-09, FR-17 | 3 | TC-02, TC-16, TC-17 |
| UC-05 | FR-10, FR-12 | 2 | TC-19, TC-20 |
| UC-06 | FR-11 | 1 | TC-18 |
| UC-07 | FR-14, FR-15, FR-17 | 3 | TC-09, TC-22 |
| UC-08 | FR-16 | 1 | TC-23 |

The count column totals 20 rather than 17, because FR-17 is counted in UC-01, UC-03, UC-04 and UC-07 as explained in section 9 item 1.

### 8.2 From FR to UC
| FR | Requirement summary | UC | Alternative or exception flows that support it | TC verifying | Evidence |
| --- | --- | --- | --- | --- | --- |
| FR-01 | Access the album by link and event code, with no sign-up | UC-01 | A5, E1, E2 | TC-01, TC-06, TC-11 | E5, E7 |
| FR-02 | The guest states a name once and the system remembers it | UC-01 | A1 to A4, E4 to E6 | TC-12 | E16 |
| FR-03 | Take a photo with the camera in the browser | UC-02 | A5, E6 | TC-03 | E7, E16 |
| FR-04 | Choose a photo or clip from the device library | UC-02 | A1, A2, E2 | TC-03, TC-04 | E7, E13 |
| FR-05 | Record video in the page, with a fallback when permission is denied | UC-02 | A3, A4, E1, E3 | TC-04, TC-10 | E6, E12, E13 |
| FR-06 | Review files before sending and delete them | UC-03 | Steps 4 and 5, A6 | TC-03, TC-13 | E16 |
| FR-07 | Prepare files on the device (HEIC to JPEG, resize, strip EXIF, thumbnails) | UC-03 | Steps 2 and 3, A6 | TC-04, TC-14 | E10, E5 |
| FR-08 | The shared album shows newest photos first and loads more on demand | UC-04 | A5, E3, E6, E8 | TC-02, TC-16 | E15, E11 |
| FR-09 | Search by name and filter "mine", with an empty state | UC-04 | A1 to A3 | TC-17 | E16, E12 |
| FR-10 | Download a single photo with one of 7 frames | UC-05 | A1, A4, E1, E4 | TC-19 | E7, E6 |
| FR-11 | Thank-you card with the guest name, 6 frames, and one message set per language (Thai and English) | UC-06 | A1 to A5, E1 to E4 | TC-18 | E16 |
| FR-12 | Download a set of photos as a ZIP | UC-05 | A2, A3, A5, E5 | TC-20 | E6, E12 |
| FR-13 | Offline queue and resend | UC-03 | A1 to A4, E11, E12 | TC-15 | E12, E6 |
| FR-14 | Two clocks: upload close and view close | UC-07 | A5, E6 | TC-09 | E14, E5 |
| FR-15 | Archive photos to the host's Google Drive | UC-07 | A1 to A4, A6, E1 to E4 | TC-22 | E17, E14 |
| FR-16 | Operator tools: purge, sync, limits | UC-08 | A1 to A4, E1 to E6 | TC-23 | E5, E6, E17 |
| FR-17 | On-screen messages when the album is closed or storage is full | Shared by all UCs | E5, E6, E7 of UC-03, E2 of UC-04, E6 of UC-07 | TC-09, TC-24 | E16, E13, E5 |

Counting: all 17 FRs have UC support. No FR lacks a path, and no UC lacks an FR. Two points are worth reading further.

1. FR-17 has no UC of its own because it is a requirement about copy that occurs together with every UC, so it counts as shared coverage.
2. FR-05 has no TC whose name matches that capability in the central register. The 24 registered TCs contain no direct recorder case, so this document cites TC-10 for clip playback (Range 206) and TC-04 for file type rejection. Cases V01 to V06 sit in group V of [TEST-CASES](../../../docs/TEST-CASES.md) and have not been promoted to a TC in the central register.

## 9. Observations and limitations

1. **FR-17 is shared by every UC and should not be tested once.** Upload closed, storage full, video budget full and sending too fast appear in UC-03, UC-04 and UC-07, each with different wording and a different cause. Testing is therefore tied to the UC that produces that state, not to UC-01.
2. **UC-02 and UC-03 are separate on purpose.** UC-02 ends when the file enters the review tray. UC-03 starts at file preparation. The split makes it visible that no request leaves the device before the guest presses the main button, which is an acceptance criterion of FR-06.
3. **UC-07 is the only UC that a person does not trigger.** If only user UCs were written, the system would look unable to close the album by itself. UC-07 shows that cron and the Durable Object are the actors, and gives the 7-day token limitation a home.
4. **UC-06 makes no server call.** Every exception in this UC therefore has no HTTP status code and consumes no requests from the daily ceiling, which is why the card stayed in scope even at Should level.
5. **Protocol-level status codes are not tied to a UC.** These are 204 (preflight) and 206 (byte range of `/i/`, used in TC-10). The system answers them because the client asks, not because a user did something. Code 416 is used in UC-05 E3, because it is a read of a byte range beyond the object size.
6. **Open gaps that affect UCs.** Three items from SRS section 8.3: no matrix yet on every real device (affects UC-02 and UC-03), never run with 650 guests on real wifi (affects UC-04), and the Drive token expiring in 7 days (affects UC-07). None of the three is smoothed over by the wording of this document.

## 10. References
| Document | Relationship |
| --- | --- |
| [SRS](SRS.md) | Source of FR-01 to FR-17, NFR-01 to NFR-12 and the acceptance criteria the UCs cite |
| [USER-STORIES](USER-STORIES.md) | The user view matched to the UCs in this document |
| [BUSINESS-RULES](BUSINESS-RULES.md) | BR-01 to BR-08 cited in preconditions and exception flows |
| [TRACEABILITY-MATRIX](TRACEABILITY-MATRIX.md) | Table linking FRs to UC, US, TC and evidence |
| [PROCESS-FLOWS](../03-modeling/PROCESS-FLOWS.md) | PF-01 to PF-03 and the HTTP status code table in section 8 |
| [C4-ARCHITECTURE](../03-modeling/C4-ARCHITECTURE.md) | Components that UC-07 and UC-08 call |
| [DATA-MODEL](../03-modeling/DATA-MODEL.md) | Keys and metadata that UC-03 writes and UC-04 reads |
| [API-CONTRACT](../04-design/API-CONTRACT.md) | Contracts of the endpoints every UC cites |
| [UI-WIREFRAMES](../04-design/UI-WIREFRAMES.md) | Screens and states that the UCs describe in words |
| [TEST-PLAN](../05-quality/TEST-PLAN.md) | TC-01 to TC-24 and the test levels |
| [TEST-CASES](../../../docs/TEST-CASES.md) | Cases P, U, V, M, Q, E, R cited in the TC column |
| [QA-REPORT](../../../docs/QA-REPORT.md) | Verified on-screen messages and defects already fixed (E16) |
| [SECURITY](../../../docs/SECURITY.md) | File checks, limiters and the video budget (E5) |
| [RETENTION](../../../docs/RETENTION.md) | The two clocks and the deletion order (E14) |
| [RISK-ANALYSIS](../../../docs/RISK-ANALYSIS.md) | Behaviour under failure that the UCs cite (E12) |
| [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) | Central ID register and the figures every document must share |
