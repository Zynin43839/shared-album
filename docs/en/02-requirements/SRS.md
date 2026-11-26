# Software Requirements Specification (SRS): shared-album

> Software requirements specification for the shared-album shared event photo album, version 1.0
> Turns the business goals and the platform constraints into requirements that can be measured and tested
> This document is the source of record for IDs FR-01 to FR-17 and NFR-01 to NFR-12, as fixed by the central register

## Document Control
| Item | Detail |
| --- | --- |
| Document name | Software Requirements Specification (SRS), shared-album shared event photo album |
| Document ID | D-05 |
| Version | 1.0 |
| Date prepared | 25 November 2026 |
| Prepared by | Business Analyst / System Analyst (portfolio owner) |
| Approved by | Project host (Product Owner, SH-01) as named in [STAKEHOLDER-MATRIX](../01-discovery/STAKEHOLDER-MATRIX.md) |
| Status | Complete 1.0 |
| Related documents | [PRODUCT-BRIEF](../01-discovery/PRODUCT-BRIEF.md), [USER-STORIES](USER-STORIES.md), [USE-CASES](USE-CASES.md), [BUSINESS-RULES](BUSINESS-RULES.md), [TRACEABILITY-MATRIX](TRACEABILITY-MATRIX.md), [TEST-PLAN](../05-quality/TEST-PLAN.md) |
| Central register | [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) |

## 1. Introduction

### 1.1 Purpose

This document states what the shared event album must do (functional requirements), how well it must do it along measurable dimensions (non-functional requirements), and when the result will be accepted as correct. It is used jointly by the host as the requirements owner, the development team as the builder, and the tester as the prover. Every requirement carries a stable ID, Given/When/Then acceptance criteria, and test cases that point back to it.

The aim is not to describe a system that is already built, but to pin the agreement down before the real event, so that every party reads the same definition of "done" and the same list of "risks we have accepted".

### 1.2 Scope

The system is a single-page web application for a reception with approximately 650 guests [E1]. A guest opens one link, states a name, takes a photo or records a clip in the browser, reviews the items before sending, and then sees everyone's photos in the same album. The host receives a copy of the originals in their own Google Drive, and the album closes on a set date with nobody watching it.

Scope delivered in this round (ID references follow [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) section 4.2)
| ID | Scope |
| --- | --- |
| IS-01 | Access by link and event code, with no account |
| IS-02 | Take photos and record video in the browser |
| IS-03 | Prepare files on the device (HEIC to JPEG, resize, strip EXIF, thumbnails) |
| IS-04 | Shared album, pagination, search by name, and a "mine" filter |
| IS-05 | Download a single photo with one of 7 frames, and ZIP download |
| IS-06 | Thank-you card with the guest name, 6 frames, and one message set per language (Thai and English) |
| IS-07 | Offline queue and resend |
| IS-08 | Two clocks (upload close and view close) |
| IS-09 | Archive to the host's Google Drive |
| IS-10 | Operator tools (purge, sync, limits) |

Scope deliberately excluded is listed in section 7 together with the reasons.

### 1.3 Definitions and abbreviations
| Term | Meaning in this document |
| --- | --- |
| Worker request | A request that reaches the Cloudflare Worker code, counting cache hits but not static assets |
| Static asset | A file in `public/` served by Cloudflare itself without entering the Worker (HTML, CSS, JS, decorative images) |
| R2 | Cloudflare object storage; egress is not charged, storage is [E10] |
| Durable Object | A stateful object that processes one request at a time, used as a mutex and a counter |
| create-only | A write that fails when the key already exists, using `If-None-Match: *` |
| fail-open | When the guard fails, the next request is allowed through instead of blocked |
| bundle read | Combining several thumbnails into one HTTP response with `multipart/mixed` |
| cursor | The pointer to the next page of an R2 listing |
| poster frame | A still image shown in place of a video before playback |
| prep | Preparing a file on the device before sending (convert, resize, re-encode, strip EXIF, make thumbnails) |
| MoSCoW | Priority scheme of Must, Should, Could, Won't |
| AC | Acceptance Criteria for a requirement |
| p90 | The 90th percentile of the measured values |
| NFR | A measurable quality attribute such as timing, performance or security |

Evidence IDs E0 to E19 carry the meanings defined in [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) section 6. This document cites them in square brackets at the end of a sentence or in the evidence column.

### 1.4 Reference documents
| Document | Relationship |
| --- | --- |
| [PRODUCT-BRIEF](../01-discovery/PRODUCT-BRIEF.md) | Source of the problem, the goals and the indicators |
| [STAKEHOLDER-MATRIX](../01-discovery/STAKEHOLDER-MATRIX.md) | Source of the user types and stakeholders |
| [AS-IS-TO-BE](../01-discovery/AS-IS-TO-BE.md) | Source of gaps GAP-01 to GAP-06 |
| [USER-STORIES](USER-STORIES.md) | The user view and the acceptance criteria per story |
| [USE-CASES](USE-CASES.md) | Activity sequences for UC-01 to UC-08 |
| [BUSINESS-RULES](BUSINESS-RULES.md) | Rules BR-01 to BR-08 cited by these requirements |
| [TRACEABILITY-MATRIX](TRACEABILITY-MATRIX.md) | Table linking requirements to design and test cases |
| [API-CONTRACT](../04-design/API-CONTRACT.md) | Detailed API contract |
| [NFR-SPEC](../05-quality/NFR-SPEC.md) | Measurement method and tooling for each NFR |
| [TEST-PLAN](../05-quality/TEST-PLAN.md) | Test plan and test levels |
| [TEST-CASES](../../../docs/TEST-CASES.md) | Test cases P, U, V, M, Q, E, R cited in section 8 |
| [RISK-REGISTER](../05-quality/RISK-REGISTER.md) | Risks R-01 to R-12 |

### 1.5 Documentation conventions

1. Every ID is cited from [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) section 4. No new ID may be created in this document.
2. The wording of FR and NFR statements follows the central register character for character, so that the meaning cannot drift when they are copied into another document.
3. Every number carries an evidence ID E0 to E19 or names the source file. A number that has not been measured is written as "not measured".
4. Tables that contain numbers state the unit in the column header, for example `Requests (count)`, `Time (ms)`, `Size (MB)`, `Count (files)`.
5. Thai is the main prose language and technical terms stay in English. This English edition keeps the same technical terms.
6. Acceptance criteria are written as Given/When/Then and are numbered so they can be cited individually.
7. Links between documents use relative paths from the location of this file.

## 2. System overview

### 2.1 Product perspective

The system is new and self-initiated. It is not an extension of an existing product, and it runs entirely on Cloudflare. The structure has three layers.

```
static assets (public/): HTML, CSS, JS, service worker, decorative images
        not counted as Worker requests

650 guests using mobile browsers
            |
            v
Cloudflare Worker: /api/config, /api/upload, /api/list, /api/page, /i/<key>
                   /api/sync, /api/purge, /api/limits
            |
            +--> R2 bucket: m/<id>.jpg, m/<id>-t.jpg, m/<id>-p.jpg, video
            |
            +--> Durable Objects: SyncLock (prevents overlapping archives), UploadGuard (rate and budget)
            |
            +--> Host's Google Drive (cron every 15 minutes, scope drive.file)
```
| Component | Responsibility | Evidence |
| --- | --- | --- |
| Worker (ES module) | routing, event code check, upload, list, bundle, media proxy, purge, sync | E17 |
| Static assets | HTML, CSS, JS, decorative images, service worker | E11 |
| R2 bucket | stores resized photos, thumbnails, video poster frames and video | E10 |
| Durable Object `SyncLock` | mutex for one archive run at a time, with a TTL | E17 |
| Durable Object `UploadGuard` | per-IP rate counter, daily read ceiling, per-album video budget | E5, E17 |
| Cron trigger | calls archive every 15 minutes and stops by itself when no config exists | E18 |
| Browser | file preparation, offline queue, Canvas for frames and cards, service worker | E1 |

The system has no database by design. The album listing is built from `R2.list()` and grouped by key name [E1]. The consequence is that sorting and search can only work on data already loaded, and that limitation is stated on screen rather than hidden.

### 2.2 User types
| User type | ID | Can do | Cannot do |
| --- | --- | --- | --- |
| Guest | SH-02 | Open the album, state a name, take photos, record video, choose from the library, review before sending, upload, search, download photos and the card | Delete other people's photos, see operator data, edit a photo already sent |
| Host | SH-01 | Everything a guest can do, plus owning the Google Drive folder that holds the original copies and setting the two closing dates | No management screen in the web app; works through the runbook and the operator endpoints |
| Event-day operator | SH-03 | Check status with `/api/sync` and `/api/limits` and run the purge script as documented | Delete only with a token and only in the documented order |
| Portfolio reader | SH-07 | Read this document set and check the trail of decisions | Is not a technical user of the system |

Guests and the host use the same event code. There is no account and no separate role in the system. The difference is knowledge and the right to hold the operator token.

### 2.3 Operating environment
| Dimension | Designed value | Evidence |
| --- | --- | --- |
| Primary device | Mobile, from older iPhone models to Android 16 | E6 |
| Browsers | WebKit and Chromium, including the in-app browser of LINE, which is the highest-risk case | E6, E13 |
| Screen width | 320 px to 1280 px | E6 |
| Network | 4G and venue wifi, where every guest shares one IP | E5, E8 |
| Server side | Cloudflare Workers, R2, Durable Objects, cron trigger | E18 |
| Client side | HTML, CSS, vanilla JS, Canvas 2D, IndexedDB, service worker | E1 |
| Event timeline | One day before the event to one month after it, with two separate clocks | E14 |

### 2.4 Design constraints
| ID | Constraint | Effect on the requirements |
| --- | --- | --- |
| C-01 | The free platform allows 100,000 Worker requests per day, 10 ms CPU per invocation, 50 subrequests per invocation and R2 10 GB-month [E10] | The number of requests per album open must come down (NFR-01, NFR-03), each response needs a byte ceiling (NFR-02), and video needs a budget (FR-17) |
| C-02 | No database, because D1 limits a blob to 2 MB per row and a photo is much larger [E1] | The album listing comes from the R2 listing; sorting and search happen on the client (FR-08, FR-09) |
| C-03 | The link and event code are the only credential. No account, no cookie, no session [E5] | The album must be accepted as semi-public, and the control must prevent overwriting rather than prevent access (FR-01, NFR-06) |
| C-04 | The whole room sits behind one public IP on the venue wifi [E5] | The rate limiter must be loose and fail-open, otherwise it blocks the entire room (NFR-04) |
| C-05 | Browser capability caps the feature set: HEIC decoding depends on the device, HEVC clips from iPhone do not play on Chromium, and there is no in-browser transcode [E13] | Files must be converted on the device (FR-07), and there must be a fallback when camera or microphone permission is denied (FR-05) |
| C-06 | One-person team, a fixed event date, and a Google OAuth app still in Testing status, so the refresh token expires in 7 days [E10] | Unnecessary features were cut instead of moving the date, and the resulting gap is recorded (FR-15) |

### 2.5 Assumptions and dependencies
| ID | Assumption | Effect if the assumption is wrong |
| --- | --- | --- |
| A-01 | Most guests use a mobile phone and open the link from a chat app rather than a browser directly [E1] | The download fallbacks and the service worker have to work harder (FR-12, FR-13) |
| A-02 | Guests are willing to type their real name so that they can find their own photos [E1] | Participation drops and many photos have no owner (FR-02) |
| A-03 | Photos already uploaded do not need to be deleted during the event, except in a serious error [E1] | A mid-event deletion procedure that is not in the runbook is required, with risk to other people's data (FR-16) |
| A-04 | The host is responsible for keeping a copy outside the system, and the album can be closed for viewing on a set date [E14] | Data stays in R2 beyond the deadline and the promise on the privacy page becomes false (FR-14, FR-15) |
| A-05 | The Cloudflare and Google ceilings and prices checked on 15 and 16 November 2026 stay valid for the whole event [E10] | Every quota and cost figure in this document has to be measured again (NFR-03, NFR-11) |

### 2.6 Capabilities in and out of scope

Capabilities in scope are expressed as FR-01 to FR-17 in section 3. Capabilities out of scope are expressed as OS-01 to OS-06 with reasons in section 7.2, so that scope cannot grow without a record.

## 3. Functional requirements

The statements in this section follow [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) section 4.6 character for character. Priority uses MoSCoW: Must means indispensable to go live, Should means desirable and deferrable if necessary, Could means added value, and Won't means agreed as not done in this round.

### 3.1 Summary table
| ID | Requirement | Use case | MoSCoW | Primary test cases |
| --- | --- | --- | --- | --- |
| FR-01 | Access the album by link and event code, with no sign-up | UC-01 | Must | P10 to P13, Q04, S01 to S03 |
| FR-02 | The guest states a name once and the system remembers it | UC-01 | Must | N-01 to N-06, U03 |
| FR-03 | Take a photo with the camera in the browser | UC-02 | Must | U01, U04, M01, M02 |
| FR-04 | Choose a photo or clip from the device library | UC-02 | Must | U17, U03, M03 |
| FR-05 | Record video in the page, with a fallback when permission is denied | UC-02 | Must | V01 to V06, rec_permission |
| FR-06 | Review files before sending and delete them | UC-03 | Must | U04 to U07, U-01, U-05 |
| FR-07 | Prepare files on the device (HEIC to JPEG, resize, strip EXIF, thumbnails) | UC-03 | Must | HEIC-REAL, exif, prep |
| FR-08 | The shared album shows newest photos first and loads more on demand | UC-04 | Must | U09, E02, E05, scenario L |
| FR-09 | Search by name and filter "mine", with an empty state | UC-04 | Should | A-01 to A-06 |
| FR-10 | Download a single photo with one of 7 frames | UC-05 | Should | U18, U20, frame_download |
| FR-11 | Thank-you card with the guest name, 6 frames, and one message set per language (Thai and English) | UC-06 | Should | C-01 to C-05 |
| FR-12 | Download a set of photos as a ZIP | UC-05 | Could | U12, E03, zip test |
| FR-13 | Offline queue and resend | UC-03 | Must | M08, queue test, ABORT-VIDEO |
| FR-14 | Two clocks: upload close and view close | UC-07 | Must | E04, upload_closed |
| FR-15 | Archive photos to the host's Google Drive | UC-07 | Should | sync test, lock test |
| FR-16 | Operator tools: purge, sync, limits | UC-08 | Should | S24 to S26, purge |
| FR-17 | On-screen messages when the album is closed or storage is full | Shared by all UCs | Must | E04, storage_full, error copy |

### FR-01 Access the album by link and event code, with no sign-up
| Item | Detail |
| --- | --- |
| Priority | Must |
| Involved parties | Guest (SH-02), system |
| Use case | UC-01 |
| Related business rules | BR-08 (after upload close, reading still works; after album close, everything is closed) |

**Input, processing and output**
| Dimension | Detail |
| --- | --- |
| Input | A URL carrying the query string `e=<event code>` and requests to `/api/*` or `/i/*` |
| Processing | The Worker compares the event code with the environment value `EVENT_CODE` before doing anything. If it does not match, it answers 403 immediately without touching R2 |
| Output | A cover page with short instructions, and `/api/config` carrying `title`, `names`, `date`, `maxPhotoMb`, `maxVideoMb` |

**Acceptance criteria**

1. Given a link with a valid code is opened, When the page finishes loading, Then the cover page, the event title and all three tabs are visible with no console error.
2. Given a link with no code or a wrong code is opened, When `/api/config` is called, Then the answer is 403 `bad_code` and no album data or guest name leaks.
3. Given someone forwards the link in a chat group after deleting the code, When the link is opened, Then the message `"ลิงก์ไม่ถูกต้อง"` ("Invalid link") is shown and no photo appears at all.
4. Given a valid code, When any endpoint that writes data is called, Then every request still has to carry the event code. No endpoint is left open.

**Verification:** Method Test (contract and security), cases P10 to P13, P15, Q04, S01 to S03, evidence E5, E7, E16

### FR-02 The guest states a name once and the system remembers it
| Item | Detail |
| --- | --- |
| Priority | Must |
| Involved parties | Guest (SH-02) |
| Use case | UC-01 |
| Related business rules | BR-01 (the name must contain letters, must not be all digits, must have no symbols), BR-02 (a duplicate name must offer a chip for the guest to choose; never change it silently) |

**Input, processing and output**
| Dimension | Detail |
| --- | --- |
| Input | Text typed in the name field, at most 40 characters long |
| Processing | `nameIssue()` checks whether the value contains letters, whether it contains forbidden characters, and whether it is all digits. The name is then stored in `localStorage.guest_name` together with `my_names`, so the guest is not warned about their own name twice |
| Output | The photo, video and library buttons unlock, or a rejection message that matches the cause |

**Acceptance criteria**

1. Given an empty name field, When the photo or video button is tapped, Then the camera does not open and the message `"ใส่ชื่อก่อนนะ แล้วถ่ายรูปได้เลย"` ("Enter your name first, then you can start taking photos") is shown.
2. Given a name that is all digits, When the camera is requested, Then the camera does not open and the message `"ชื่อต้องมีตัวอักษร ไม่ใช่ตัวเลขล้วน"` ("The name must contain letters, not only digits") is shown.
3. Given a name containing an HTML tag or symbols, When the camera is requested, Then the camera does not open and the message `"ชื่อไม่ต้องมีสัญลักษณ์พิเศษ ใช้ตัวอักษรเท่านั้น"` ("No special symbols in the name, letters only") is shown.
4. Given one usable name, When the page is reloaded, Then the name is still there and the buttons stay unlocked without retyping.
5. Given another guest already uses the same name, When that name is typed, Then a warning with a chip to tap appears, and the system does not change the name by itself.
6. Given a name of 300 characters, When the value is submitted, Then the system truncates it to 40 characters and the photo still uploads.

**Verification:** Method Test (UI and unit test of `nameIssue`), cases N-01 to N-06, U03, S12, evidence E16, E1

### FR-03 Take a photo with the camera in the browser
| Item | Detail |
| --- | --- |
| Priority | Must |
| Involved parties | Guest (SH-02) |
| Use case | UC-02 |
| Related business rules | BR-01 (a name is required first), BR-04 (photo not larger than 12 MB) |

**Input, processing and output**
| Dimension | Detail |
| --- | --- |
| Input | A tap on the `"ถ่ายรูป"` ("Take photo") button while a usable name is present |
| Processing | Opens the file input that requests the device Capture API, takes the resulting image into the preparation step, and places it in the review tray. Nothing is sent at this point |
| Output | One photo with a preview in the review tray, and a counter reading `"อัปโหลด (n)"` ("Upload (n)") |

**Acceptance criteria**

1. Given a usable name and a tap on `"ถ่ายรูป"`, When the camera or the device file picker opens, Then the resulting photo enters the review tray and no request has left the device.
2. Given two photos have been taken or chosen, When the review tray is inspected, Then two rows, the file counter, the total size in MB and the `"อัปโหลด (2)"` ("Upload (2)") button are visible.
3. Given a device that cannot open the camera from the browser, When `"ถ่ายรูป"` is tapped, Then the guest can still choose a file from the library and the screen explains that option.
4. Given a photo larger than the 12 MB ceiling, When it reaches the review tray, Then the system rejects it with a size message and does not send that file.

**Verification:** Method Test (UI, browser end to end) and Demonstration (real devices), cases U01, U04, U-04, M01, M02, evidence E7, E16

### FR-04 Choose a photo or clip from the device library
| Item | Detail |
| --- | --- |
| Priority | Must |
| Involved parties | Guest (SH-02) |
| Use case | UC-02 |
| Related business rules | BR-03 (the file must be a photo or video verified from its bytes), BR-04 (photo 12 MB, video 80 MB) |

**Input, processing and output**
| Dimension | Detail |
| --- | --- |
| Input | One or more files from the system file picker, mixing photos and videos in a single selection |
| Processing | Separates types with `kindOf()` from the bytes readable in the file, rejects anything that is not a photo or video immediately in the review tray, and passes accepted files into the preparation step |
| Output | Rows in the review tray with the correct type, size and status for each file |

**Acceptance criteria**

1. Given the file picker is open, When one photo and one video are chosen in a single action, Then both enter the review tray and each file keeps its own type.
2. Given the file `note.md` is chosen, When the review tray processes it, Then the file is rejected with `"ไฟล์นี้ไม่ใช่รูปหรือวิดีโอ เลือกไฟล์อื่นนะ"` ("This file is not a photo or a video, please choose another file") and no upload request is made.
3. Given an image file is chosen through the video button, When the system classifies it, Then it counts the file as a photo and reports `"ไฟล์นี้เป็นรูปภาพ"` ("This file is a photo").
4. Given a MOV video file from the iPhone library is chosen, When the system checks the type, Then the file is rejected with a message telling the guest to record again in the app or to send a photo instead.

**Verification:** Method Test (UI) and Demonstration (real devices with real files), cases U17, U15, U03, M03, MOV format, evidence E7, E13, E5

### FR-05 Record video in the page, with a fallback when permission is denied
| Item | Detail |
| --- | --- |
| Priority | Must |
| Involved parties | Guest (SH-02), system |
| Use case | UC-02 |
| Related business rules | BR-04 (video not larger than 80 MB), BR-05 (total video budget 4,000 MB) |

**Input, processing and output**
| Dimension | Detail |
| --- | --- |
| Input | A tap on `"อัดวิดีโอ"` ("Record video") while a usable name is present, and the grant or denial of camera and microphone permission |
| Processing | Requests the camera alone first, so that a blocked microphone does not fail the whole request, then records with MediaRecorder, preferring MP4/H.264 when the browser supports it. If both camera and microphone are denied, it hands over to the device camera app |
| Output | A clip in the review tray with its poster frame, or a message describing a fallback that actually exists |

**Acceptance criteria**

1. Given the microphone is blocked but the camera is allowed, When `"อัดวิดีโอ"` is tapped, Then the recording screen opens and the preview is moving, without requesting both permissions again.
2. Given recording starts and stops after 2 seconds, When the main screen returns, Then the clip is in the review tray as a video with a poster, not a still image.
3. Given a browser that supports several containers, When recording starts, Then the system picks MP4/H.264 first so that Android devices can play it.
4. Given both camera and microphone are denied, When `"อัดวิดีโอ"` is tapped, Then a message tells the guest to use the device camera instead, and the clip can still be uploaded through the library path.
5. Given a clip is recorded and uploaded successfully, When the clip is opened in the album, Then the video plays and a `loadedmetadata` event fires with no error.
6. Given a MOV clip from the iPhone library is chosen, When the system checks the type, Then it is rejected with a message saying that iPhone clips do not play on Android phones and that the guest should record again in the app or send a photo instead.

**Verification:** Method Test (recorder suite) and Demonstration (real Android and iPhone devices), cases V01 to V06, rec_permission, M02, M05, evidence E6, E12, E13

### FR-06 Review files before sending and delete them
| Item | Detail |
| --- | --- |
| Priority | Must |
| Involved parties | Guest (SH-02) |
| Use case | UC-03 |
| Related business rules | BR-06 (an upload cannot be overwritten) |

**Input, processing and output**
| Dimension | Detail |
| --- | --- |
| Input | Prepared files still held in the memory of the page |
| Processing | Shows the `"ตรวจก่อนส่ง"` ("Review before sending") tray with the file count, the total size, a per-file delete button and an upload button that stays disabled when there are no files. No request leaves the device until the main button is pressed |
| Output | The list the guest has confirmed, plus a reassurance that nothing has left the device yet |

**Acceptance criteria**

1. Given two photos are chosen and upload has not been pressed, When the queue rows and the network log are inspected, Then no upload request exists and the button reads `"อัปโหลด (2)"` ("Upload (2)").
2. Given two photos sit in the review tray, When one is deleted, Then one row remains and the counter reads `"1 ไฟล์ · x.x MB"` ("1 file · x.x MB").
3. Given there are no files, When the review tray is inspected, Then the upload button is disabled and there is no way to trigger a send.
4. Given upload is pressed and succeeds, When the queue row is inspected, Then that row shows `"ส่งแล้ว"` ("Sent") and the review tray disappears.
5. Given a 12.1 MB file is chosen, When it reaches the review tray, Then it is rejected with a size message before it ever reaches the server.

**Verification:** Method Test (UI end to end), cases U04 to U07, U-01, U-04, U-05, evidence E16, E7

### FR-07 Prepare files on the device (HEIC to JPEG, resize, strip EXIF, thumbnails)
| Item | Detail |
| --- | --- |
| Priority | Must |
| Involved parties | System (runs on the client), guest (SH-02) |
| Use case | UC-03 |
| Related business rules | BR-03 (type verified from the real bytes), BR-04 (size ceilings) |

**Input, processing and output**
| Dimension | Detail |
| --- | --- |
| Input | An original image file from the camera or the library, which may be HEIC, a JPEG carrying a rotation EXIF tag, or a high-resolution image |
| Processing | Decodes HEIC when the browser cannot, converts to JPEG, resizes the long edge to at most 2048 px, re-encodes, strips APP1 and comment segments where the GPS data lives, then produces a 360 px thumbnail and a poster for video |
| Output | A JPEG file starting with the bytes `ff d8 ff`, with no GPS, plus a thumbnail and a poster ready to upload |

**Acceptance criteria**

1. Given a real HEIC photo from an iPhone, When it passes the preparation step, Then the first bytes of the stored file are `ff d8 ff` and a guest on Android can open that photo.
2. Given a JPEG carrying GPS coordinates in APP1, When it passes the preparation step, Then the sent file contains no APP1 and no GPS.
3. Given a 3200x2400 photo of 4.74 MB, When it passes the preparation step, Then the result is about 0.73 MB, or 15.3 percent of the original.
4. Given a smooth 6000x4000 photo of 4.84 MB, When it passes the preparation step, Then the result is a 2048x1365 image of about 0.13 MB with measured quality of PSNR 42.6 dB and SSIM 0.991.
5. Given a photo that must be rotated according to EXIF orientation, When it passes the preparation step, Then the result is rotated correctly and no orientation tag remains.
6. Given a file with no thumbnail, When bundle read runs, Then the system does not pull the full file into the bundle, because that would exceed the byte ceiling.

**Verification:** Method Test (prep, format, EXIF) and Analysis (size and quality against the original), cases HEIC-REAL, MOV format, exif, prep_test, evidence E10, E5, E13

### FR-08 The shared album shows newest photos first and loads more on demand
| Item | Detail |
| --- | --- |
| Priority | Must |
| Involved parties | Guest (SH-02) |
| Use case | UC-04 |
| Related business rules | BR-07 (new photos are shown before older ones) |

**Input, processing and output**
| Dimension | Detail |
| --- | --- |
| Input | A request `GET /api/list?e=<code>` and `GET /api/page` for thumbnails in batches |
| Processing | Builds the id from inverted timestamps so that a new photo has the smallest key, reads the real time from `customMetadata.ts`, groups the original photo, the thumbnail and the poster into one row, and hides rows that are not yet complete |
| Output | An album page starting with the latest photo, at most 8 thumbnails per request, and a cursor for the next page |

**Acceptance criteria**

1. Given the album holds morning photos and evening photos, When the album tab is opened, Then the first page shows the latest photos, not the first photos of the day.
2. Given there is more than one page, When `"โหลดเพิ่ม"` ("Load more") is pressed, Then the next page is appended with no duplicate rows and no broken image.
3. Given the cursor has expired or cannot be used, When the next page is requested, Then the system returns the first page again instead of answering 500.
4. Given a thumbnail and its original arrive at different times, When the row is built, Then the system hides the row until both have arrived.
5. Given a page of 15 photos, When the requests reaching the Worker are counted, Then there are no more than 5 requests.

**Verification:** Method Test (contract, scenario) and Analysis (request counting), cases U09, E02, E05, scenario L, req_count, evidence E15, E11, E17

### FR-09 Search by name and filter "mine", with an empty state
| Item | Detail |
| --- | --- |
| Priority | Should |
| Involved parties | Guest (SH-02) |
| Use case | UC-04 |
| Related business rules | BR-07 (ordering) |

**Input, processing and output**
| Dimension | Detail |
| --- | --- |
| Input | Text typed in the search field, or a tap on the `"ของฉัน"` ("Mine") filter |
| Processing | Filters on the client from rows already loaded, using string comparison and rendering through `textContent` only, and separates three states: loading, empty because of the filter, and empty because there are no photos yet |
| Output | Rows that match, a photo counter, or an empty message that states the scope and the next option |

**Acceptance criteria**

1. Given photos from several guests, When one guest's full name is typed, Then only that name's photos are shown.
2. Given a name that is not in the album, When the result arrives, Then the message `"ไม่พบภาพของ ..."` ("No photos found for ...") appears with the counter `0 รูป` ("0 photos"), and the screen is not blank.
3. Given `"ของฉัน"` is tapped and the guest has no photos yet, When the result arrives, Then the same empty message as a failed search appears, and the screen does not stay on the loading state.
4. Given text containing an HTML tag is typed in the search field, When the result renders, Then no script runs and the filter still matches on the literal string.
5. Given search only finds photos already loaded, When the on-screen message is read, Then it states the scope of the result and offers the load-more action.

**Verification:** Method Test (UI), cases A-01 to A-06, U09, evidence E16, E12

### FR-10 Download a single photo with one of 7 frames
| Item | Detail |
| --- | --- |
| Priority | Should |
| Involved parties | Guest (SH-02) |
| Use case | UC-05 |
| Related business rules | No additional business rules |

**Input, processing and output**
| Dimension | Detail |
| --- | --- |
| Input | Opening a photo in the lightbox and tapping download, then choosing a frame swatch |
| Processing | Draws the frame again with Canvas 2D onto the original photo, because CSS styles do not travel with a downloaded file. The default is no frame, and a framed preview is shown in place before download |
| Output | A PNG file of the single photo, with or without the chosen frame, whose filename refers to the photo id |

**Acceptance criteria**

1. Given a photo is open in the lightbox, When download is tapped, Then 7 swatches appear centred in the bar and the default is no frame.
2. Given one swatch is chosen, When the preview is inspected, Then the framed preview is shown in place without downloading first.
3. Given a photo is downloaded, When the file is inspected, Then it is a PNG carrying the chosen frame and the filename contains that photo's id.
4. Given a set of photos is downloaded as a ZIP, When the files inside the ZIP are inspected, Then they are the original photos with no frame applied.

**Verification:** Method Test (frame download suite and UI), cases U18, U20, frame_download, evidence E7, E6

### FR-11 Thank-you card with the guest name, 6 frames, and one message set per language (Thai and English)
| Item | Detail |
| --- | --- |
| Priority | Should |
| Involved parties | Guest (SH-02), invitation card designer (SH-04, artwork rights only) |
| Use case | UC-06 |
| Related business rules | No additional business rules |

**Input, processing and output**
| Dimension | Detail |
| --- | --- |
| Input | The guest name from `localStorage`, a choice of 1 frame out of 6, a choice of 1 greeting out of 6, and a choice of Thai or English |
| Processing | Draws the card with Canvas 2D at 1240x1748 px, places the name in a region that can flex, and switches the greeting set with the language without reloading the page |
| Output | An on-page preview and a 1240x1748 PNG in which no text is clipped |

**Acceptance criteria**

1. Given the card tab is open, When a frame and a greeting are chosen and a guest name exists, Then the preview is drawn on the page and no text is clipped at the edge.
2. Given a guest name of 40 characters, When the card is downloaded, Then the last row of ink stays above the bottom edge (below 1730 px) and no character is cut.
3. Given there is no guest name, When the card is downloaded, Then a complete card is still produced, because the name is optional rather than mandatory.
4. Given the language is switched at the greeting selector, When the list is inspected, Then the greeting list and the card text change to the chosen language.
5. Given the card is downloaded, When the file is inspected, Then it is a PNG of 1240x1748 px.

**Verification:** Method Test (card suite) and Inspection (text bounds on the rendered image), cases C-01 to C-05, evidence E16, E0

### FR-12 Download a set of photos as a ZIP
| Item | Detail |
| --- | --- |
| Priority | Could |
| Involved parties | Guest (SH-02), host (SH-01) |
| Use case | UC-05 |
| Related business rules | No additional business rules |

**Input, processing and output**
| Dimension | Detail |
| --- | --- |
| Input | Selecting photos in the album and asking for a ZIP download |
| Processing | Builds the ZIP on the client from the photos loaded at that moment, names the file with the event date, and stores the original photos with no frame |
| Output | A ZIP file that opens with standard unzip tools, with Thai filenames encoded in UTF-8 |

**Acceptance criteria**

1. Given several photos are selected, When a ZIP download is requested, Then the ZIP opens with standard unzip and the CRC of every file is correct.
2. Given a ZIP is downloaded on a laptop with an album of 100 photos, When the file is opened, Then the number of photos matches the number shown on the button.
3. Given the album has not loaded every page, When the ZIP button is pressed, Then the button label states that it covers the photos already loaded, so the guest does not assume the whole album is included.
4. Given the photo filenames are Thai, When the ZIP is opened with a standard tool, Then the names display correctly with no mojibake.

**Verification:** Method Test (zip suite and `verify_zip.py`), cases U12, E03, evidence E6, E12

### FR-13 Offline queue and resend
| Item | Detail |
| --- | --- |
| Priority | Must |
| Involved parties | Guest (SH-02) |
| Use case | UC-03 |
| Related business rules | BR-06 (an upload cannot be overwritten, which makes resending safe) |

**Input, processing and output**
| Dimension | Detail |
| --- | --- |
| Input | Files the guest has confirmed, and a network state that may drop mid-request |
| Processing | Stores files and metadata in IndexedDB (maximum 20 files, 50 MB, lifetime 24 hours), retries 3 times with backoff and then stops with a message, and resends with the same id so that no duplicate photo appears |
| Output | Queue rows with a clear status, a retry button, and files that survive a tab close |

**Acceptance criteria**

1. Given the network drops mid-upload, When all three retries have failed, Then the row stays in the queue with a message and a `"ลองอีกครั้ง"` ("Try again") button, and the file does not disappear from the device.
2. Given files are chosen and the tab is closed or refreshed before upload, When the page is opened again, Then the system restores the queue and reports how many files are waiting.
3. Given the network returns, When retry-all is pressed, Then the waiting files upload successfully and the rows read `"ส่งแล้ว"` ("Sent").
4. Given the same request is repeated with the same id, When the server answers, Then there is one object in the album and no duplicate photo.
5. Given a clip is cut mid-request because the screen locked, When the guest returns and inspects the queue, Then no broken object is left in R2 and a retry path exists.

**Verification:** Method Test (queue persistence, chaos, blindspots) and Demonstration (cut the network on real devices), cases M08, U-05, ABORT-VIDEO, DROP, evidence E12, E6

### FR-14 Two clocks: upload close and view close
| Item | Detail |
| --- | --- |
| Priority | Must |
| Involved parties | Host (SH-01), guest (SH-02), system |
| Use case | UC-07 |
| Related business rules | BR-08 (after `UPLOAD_UNTIL` sending stops but reading continues; after `EXPIRES_AT` everything is closed) |

**Input, processing and output**
| Dimension | Detail |
| --- | --- |
| Input | The values `UPLOAD_UNTIL` and `EXPIRES_AT` from the Worker environment, and the current time |
| Processing | Checks `UPLOAD_UNTIL` on the upload path only, and checks `EXPIRES_AT` on every endpoint that returns data. Both values are sent with `/api/config` so the UI can show the dates |
| Output | 410 `upload_closed` once the upload time has passed, 410 `expired` once the album close time has passed, and an on-screen message that matches the state |

**Acceptance criteria**

1. Given the time has passed `UPLOAD_UNTIL`, When a new file is sent, Then the answer is 410 `upload_closed`, while viewing, searching and downloading still work.
2. Given the time has passed `EXPIRES_AT`, When `/api/config`, `/api/list` or `/api/upload` is called, Then every path answers 410 `expired`.
3. Given the album is closed, When a guest opens the link, Then the message `"ปิดรับชมแล้ว"` ("Viewing is closed") appears and no photo or guest name leaks.
4. Given `EXPIRES_AT` is set 2 minutes ahead, When the time passes and the page is reopened, Then both the API and the UI show the closed state without a new deploy.
5. Given `/api/config` is opened, When the answer is read, Then it carries both times and the UI shows both dates separately and clearly.

**Verification:** Method Test (contract and upload closed), cases E04, upload_closed, evidence E14, E5

### FR-15 Archive photos to the host's Google Drive
| Item | Detail |
| --- | --- |
| Priority | Should |
| Involved parties | Host (SH-01), archive provider (SH-06), system |
| Use case | UC-07 |
| Related business rules | BR-08 (order of closing the album before deletion) |

**Input, processing and output**
| Dimension | Detail |
| --- | --- |
| Input | The cron trigger every 15 minutes, the list of objects with no marker yet, and the Google Drive token |
| Processing | Runs one archive job at a time, at most 24 files per run and never past the plan's subrequest budget, because one file costs 4 subrequests (R2 get, Drive session, Drive PUT, marker): 10 files on Free (ceiling 50) and 24 on Paid. Runs are kept from overlapping with the Durable Object `SyncLock` and its TTL, and a marker is written only after a successful upload |
| Output | Files in the host's Google Drive folder, a `pending` count that a dry run can check, and the status of the latest run |

**Acceptance criteria**

1. Given files that are not yet in Drive, When cron runs, Then that run copies no more than 24 files and writes a marker only after success.
2. Given the previous run has not finished, When the next cron run arrives, Then the lock stops the two runs overlapping; if the lock cannot be used, the system proceeds and accepts the chance of a duplicate file.
3. Given `GET /api/sync?dry=1` is called with a token, When the answer is read, Then the `pending` count is visible and nothing is copied.
4. Given the token has expired, When cron runs, Then the job stops without breaking anything else, and `pending` grows until the operator sees it.
5. Given the system copies the same file twice because the previous run failed, When the Drive folder is opened, Then there is at most one duplicate set and no file is missing.

**Verification:** Method Test (sync and lock) and Inspection (the constant `SYNC_MAX_PER_RUN` in the code), cases sync test, lock test, S25, evidence E17, E14, E10

### FR-16 Operator tools: purge, sync, limits
| Item | Detail |
| --- | --- |
| Priority | Should |
| Involved parties | Event-day operator (SH-03), host (SH-01) |
| Use case | UC-08 |
| Related business rules | BR-06 (deletion is an operator right only) |

**Input, processing and output**
| Dimension | Detail |
| --- | --- |
| Input | Requests `GET /api/limits` with an `x-sync-token` header, `GET` or `POST /api/sync`, and `POST /api/purge`, each with a token in the header |
| Processing | Reads the token from the `x-sync-token` or `x-purge-token` header only, rejects any method other than POST for purge, and returns the ceilings together with the actual usage |
| Output | The number of objects deleted, the archive status, and the set of ceilings and usage figures for that day |

**Acceptance criteria**

1. Given `/api/purge` is called with the GET method, When the system checks the request, Then the answer is 405 and nothing is deleted.
2. Given `/api/purge` is called with POST but no token, When the system checks the request, Then the answer is 403 and nothing is deleted.
3. Given `/api/purge` is called with POST, a valid token and the prefix `m/`, When the action runs, Then the real number deleted is returned and the markers remain until they are cleared separately.
4. Given a token is sent in the query string, When the system checks the request, Then it is rejected, because the token has to stay in the header so that it cannot leak into logs or history.
5. Given `/api/limits` is called, When the answer is read, Then the daily read ceiling, the video budget and current usage are visible, so the operator can decide before the event.

**Verification:** Method Test (security and API contract), cases S24 to S26, P34, evidence E5, E6, E17

### FR-17 On-screen messages when the album is closed or storage is full
| Item | Detail |
| --- | --- |
| Priority | Must |
| Involved parties | Guest (SH-02), host (SH-01) |
| Use case | Shared by all UCs |
| Related business rules | BR-05 (photos are never rejected because of the video budget), BR-08 (two clocks) |

**Input, processing and output**
| Dimension | Detail |
| --- | --- |
| Input | Error codes from the Worker: 410, 429 `too_fast`, 507 `storage_full` and 507 `video_full` |
| Processing | Maps each code to a Thai message that states the cause and the next step, keeps "album full" distinct from "sending too fast", and never reuses the daily-quota wording |
| Output | One sentence on screen that tells the guest what to do next, with a button that actually works |

**Acceptance criteria**

1. Given storage is full (tested with a simulated switch), When the guest taps upload, Then the answer is 507 and the message `"ตอนนี้อัลบั้มเต็ม ส่งเพิ่มไม่ได้ชั่วคราว รูปยังอยู่ในเครื่องคุณ ลองอีกครั้งภายหลังนะ"` ("The album is full right now, you cannot send more for the moment. Your photo is still on your device, please try again later") appears, and no file is stored.
2. Given the 4,000 MB video budget is used up, When a new clip is sent, Then the answer is 507 `video_full` and the message `"อัลบั้มรับวิดีโอครบแล้ว ส่งเป็นรูปแทนได้เลย"` ("The album has reached its video limit, you can send a photo instead") appears, while photos still upload normally.
3. Given the request is rate limited, When upload is attempted, Then the message `"ตอนนี้มีคนส่งพร้อมกันเยอะ รอสักครู่แล้วลองอีกครั้งนะ"` ("Many people are sending right now, please wait a moment and try again") appears with a retry button, and it is not the album-full message.
4. Given the album is closed, When the page is opened, Then the closed-for-viewing message appears, not an error code and not a blank screen.
5. Given every designed failure, When the message set is checked in the UI test, Then each case has a message and a remedy, and none is silent.

**Verification:** Method Test (storage full, rate limit, expiry) and Inspection (the message table), cases E04, storage_full, error copy, evidence E16, E13, E5

## 4. Quality attributes

A good NFR is measurable and has a proof method; an adjective is not enough. Every item in this section has a numeric or checkable condition, a stated measurement method, and the value actually measured where one exists. An item with no measured value is written as "not measured" together with the method that will measure it.

### 4.1 Summary table
| ID | Aspect | Measurable requirement | Measured value | Status | Evidence |
| --- | --- | --- | --- | --- | --- |
| NFR-01 | Request performance | First album open uses no more than 5 requests | 5 requests (previously 17) | Pass | E11 |
| NFR-02 | CPU performance | `/api/page` p90 below 10 ms | 8.0 ms (median 4.0) | Pass | E9 |
| NFR-03 | Capacity | 650 guests opening 3 pages each stay inside the quota | 57,750 requests (58 percent of the ceiling) | Partial pass (calculated) | E11, E8 |
| NFR-04 | Availability | Uploads still work when the Durable Object fails | Uploads still work (fail-open) | Partial pass | E5 |
| NFR-05 | Resilience | Recovery after the network drops mid-upload | Queue survives and resend works | Partial pass (Chromium) | E12 |
| NFR-06 | Write safety | Uploads are create-only; overwriting returns 412 | 412 and the original bytes unchanged | Pass | E5, E6 |
| NFR-07 | File safety | Type verified from real bytes; a wrong type returns 415 | 415 before anything is stored | Pass | E5, E6 |
| NFR-08 | Privacy | No GPS stored in sent photos | The system strips APP1 or re-encodes | Pass | E5 |
| NFR-09 | Accessibility | axe 0 violations, tap targets 40 px, text 11 px | 0 violations and 11 profiles passed | Pass | E6 |
| NFR-10 | Compatibility | WebKit and Chromium from 320 px to 1280 px | 11 venue simulation cases passed | Partial pass (simulated) | E6, E8 |
| NFR-11 | Cost | Stays inside the free tier throughout the event | Requests and CPU inside the ceiling, R2 storage estimated above | Partial pass | E8, E9, E12 |
| NFR-12 | Operability | Every failure has a guest-facing message and a remedy | Passes per the message table | Pass | E16 |

### NFR-01 Request performance
| Item | Detail |
| --- | --- |
| Requirement | First album open uses no more than 5 requests (measured 5) |
| Pass criterion | Worker requests per first open are less than or equal to 5, and a 15-photo album page uses no more than 5 requests |
| Measurement method | Count requests reaching the Worker in Chromium at 390x844 with `scripts/req_count.mjs`, and confirm with scenario-level test results |
| Measured value | 5 requests per first open (config 1, list 1, bundle 3), previously 17; a 15-photo page is down to 4 requests; a repeat open is down to 1 request |
| Status | Pass |
| Evidence | E11, E8 |

### NFR-02 CPU performance
| Item | Detail |
| --- | --- |
| Requirement | `/api/page` p90 below 10 ms (measured 8.0) |
| Pass criterion | The p90 of `cpuTime` is below 10 ms and no request is rejected with status `exceededCpu` |
| Measurement method | Read `cpuTime` from `wrangler tail --format json` while firing real requests, then confirm with 24-hour telemetry from the account dataset |
| Measured value | median 4.0 ms, p90 8.0 ms, max 16.0 ms from a cold start; 24-hour telemetry holds 10,028 requests, average 1.26 ms, 44 over 10 ms (0.44 percent) and no `exceededCpu` at all |
| Status | Pass |
| Evidence | E9 |

### NFR-03 Capacity
| Item | Detail |
| --- | --- |
| Requirement | 650 guests opening 3 pages each stay inside the quota (57,750 requests = 58 percent) |
| Pass criterion | The calculated request count stays below 100,000 requests per day and leaves room for uploads |
| Measurement method | Analysis from the request model in E11 (counting only requests that reach the Worker) against the free tier ceiling in E10, then checking the assumption with scenario-level tests |
| Measured value | 57,750 requests, or 58 percent of the ceiling; uploads across the event add 27,200 requests (27 percent); the ceiling is reached at approximately 3,000 guests, or 650 guests opening 15 times |
| Status | Partial pass (calculated) |
| Evidence | E11, E8 |

### NFR-04 Availability
| Item | Detail |
| --- | --- |
| Requirement | Uploads still work when the Durable Object fails (fail-open) |
| Pass criterion | When `UploadGuard` answers with an error, the upload request must still pass through, not be rejected because the counter broke |
| Measurement method | Inspection of the guard call path in the code together with guard tests (rate limiting and counting), plus reading the recorded values |
| Measured value | Uploads still work when the guard fails; not measured |
| Status | Partial pass |
| Evidence | E5, E17 |

### NFR-05 Resilience
| Item | Detail |
| --- | --- |
| Requirement | Recovery after the network drops mid-upload |
| Pass criterion | A file cut mid-transfer must not disappear from the device, and resending succeeds when the network returns, without creating a duplicate photo |
| Measurement method | Tests that cut the network mid-request (chaos and blindspots) together with queue persistence tests and rehearsal on real devices |
| Measured value | queue test passes 11 of 11 cases; a clip cut mid-request still has a retry path; the network-cut rehearsal on real devices is not measured |
| Status | Partial pass (Chromium) |
| Evidence | E12, E6 |

### NFR-06 Write safety
| Item | Detail |
| --- | --- |
| Requirement | Uploads are create-only; overwriting returns 412 |
| Pass criterion | A write request using an existing key must return 412 and the bytes of the existing object must not change |
| Measurement method | Test overwriting an id known from `/api/list` and compare the bytes before and after |
| Measured value | 412 and the original bytes unchanged; uploading the same id twice leaves a single row |
| Status | Pass |
| Evidence | E5, E6, E15 |

### NFR-07 File safety
| Item | Detail |
| --- | --- |
| Requirement | Type verified from real bytes; a wrong type returns 415 |
| Pass criterion | A file whose leading bytes do not match the declared type must get 415 before anything is written to R2 |
| Measurement method | Test uploading HTML or text named `.jpg` and verify that no new object appears |
| Measured value | 415 in every tested case; accepted types are JPEG, PNG, WebP, HEIC/HEIF, MP4/MOV and WebM, read from the first 32 bytes |
| Status | Pass |
| Evidence | E5, E6 |

### NFR-08 Privacy
| Item | Detail |
| --- | --- |
| Requirement | No GPS stored in sent photos |
| Pass criterion | A stored image must contain no APP1 and no section carrying location coordinates |
| Measurement method | Test with a JPEG carrying GPS coordinates, then inspect the bytes of the stored file; check that the `Permissions-Policy` header sets `geolocation=()` |
| Measured value | The system strips APP1, or re-encodes the whole image until the tags are gone (including photos that must be rotated per EXIF) |
| Status | Pass |
| Evidence | E5 |

### NFR-09 Accessibility
| Item | Detail |
| --- | --- |
| Requirement | axe 0 violations, tap targets 40 px, text 11 px |
| Pass criterion | 0 violations from axe across all three tabs, every tap target at least 40 px wide or high, and the smallest text at 11 px |
| Measurement method | `a11y_test.mjs` on Chromium, `device_matrix.mjs` across 11 profiles, `font_control_test.mjs` at 0.9 to 1.25 times, and a contrast check of every colour pair |
| Measured value | 0 violations on all three tabs; every profile passed; content contrast 6.8:1 and button contrast 4.5:1; the 4 text-size levels do not overflow |
| Status | Pass |
| Evidence | E6, E4 |

### NFR-10 Compatibility
| Item | Detail |
| --- | --- |
| Requirement | WebKit and Chromium from 320 px to 1280 px |
| Pass criterion | No horizontal scroll, no console error, and every core function works at each width in that range |
| Measurement method | `venue_sim_test.mjs` (WebKit, LINE user agent, 3G, dead requests, offline, 320 px, CSP), `device_matrix.mjs` and `narrow_screen_test.mjs` |
| Measured value | venue simulation passes 11 of 11 cases; device matrix passes 11 of 11 profiles; a 1280x860 desktop screen does not break the layout |
| Status | Partial pass (simulated) |
| Evidence | E6, E8, E13 |

### NFR-11 Cost
| Item | Detail |
| --- | --- |
| Requirement | Stays inside the free tier throughout the event |
| Pass criterion | Requests, CPU and R2 operations stay inside the free ceilings, and the actual cost is 0 baht |
| Measurement method | Analysis of real usage figures against the ceilings in E10, reading the dashboard and telemetry; the excess cost is estimated from the R2 unit price |
| Measured value | about 20,000 requests per day against a ceiling of 100,000; average CPU 1.26 ms against a ceiling of 10 ms; about 6,000 R2 operations per day; cost 0 baht |
| Status | Partial pass |
| Evidence | E8, E9, E12, E0 |

### NFR-12 Operability
| Item | Detail |
| --- | --- |
| Requirement | Every failure has a guest-facing message and a remedy |
| Pass criterion | Every case in the message table of E16 must have a Thai message that states the cause and what to do next; there must be no case where the screen is silent or shows an error code |
| Measurement method | Inspection of the message table against the codes the Worker answers, and Test of the paths that produce those messages |
| Measured value | Passes per the message table across 7 main cases (malformed name, wrong file type, no search result, sending too fast, storage full, video budget full, album closed) |
| Status | Pass |
| Evidence | E16, E13 |

## 5. External interfaces

### 5.1 User interface

The screen has three tabs: Capture (name gate, the take and record buttons, the review tray, the queue), Album (photo grid, search field, `"ของฉัน"` ("Mine") filter, load-more button, lightbox) and Card (frame and greeting choice, preview, download). Screen detail and states are in [UI-WIREFRAMES](../04-design/UI-WIREFRAMES.md).

### 5.2 Programmatic interface (HTTP API)

Every endpoint that returns data requires the event code `e`, except `/api/sync`, `/api/purge` and `/api/limits`, which use a token in the header. The current code does not check the method on `/api/sync`, so it never answers 405.
| Endpoint | Method | Authorisation | Success answer | Designed errors |
| --- | --- | --- | --- | --- |
| `/api/config` | GET | Event code | Event data and file ceilings | 403 `bad_code`, 410 `expired` |
| `/api/upload` | POST | Event code | 200 `{ok, key, url}` | 400 `bad_id` `bad_kind` `bad_ext`, 412 `precondition_failed`, 410 `upload_closed`, 411, 413 `too_large`, 415 `bad_type`, 429 `too_fast`, 507 `storage_full` `video_full` |
| `/api/list` | GET | Event code | Rows and a cursor | 403, 410, 429 `too_busy` |
| `/api/page` | GET | Event code | `multipart/mixed` with at most 8 thumbnails | 400 `no_keys`, 403, 410, 413, 429 |
| `/api/sync` | GET, POST | Token in header | Archive status and `pending` count | 403 |
| `/api/purge` | POST | Token in header | Number deleted | 403, 405 |
| `/api/limits` | GET | `x-sync-token` header | Ceilings and usage | 403 |
| `/i/<key>` | GET | Event code | Object bytes, Range supported (206) | 400, 404 |

The detailed contract (payload, headers, example answers) is in [API-CONTRACT](../04-design/API-CONTRACT.md). The related constants are a 12 MB photo ceiling, an 80 MB video ceiling, a daily read ceiling of 40,000 requests, an upload limiter of 2,000 uploads per 5 minutes per IP, a video budget of 4,000 MB and 24 archive files per run [E18, E17, E5].

### 5.3 Data interface (R2)

There is no database. The album listing is built from `R2.list()` and grouped by key name.
| Key | Content | Target size |
| --- | --- | --- |
| `m/<id>.jpg` | The resized and re-encoded photo | about 0.3 to 0.7 MB per photo |
| `m/<id>-t.jpg` | 360 px thumbnail | about 40 to 60 KB |
| `m/<id>-p.jpg` | Poster frame for video | Same as the thumbnail |
| `m/<id>.<ext>` | Video | up to 80 MB per file |
| `synced/<id>` | Empty marker for the archive job | No content |

The detailed data model is in [DATA-MODEL](../03-modeling/DATA-MODEL.md).

### 5.4 Google Drive interface
| Item | Value | Evidence |
| --- | --- | --- |
| Scope | `drive.file`, which is classed as non-sensitive and needs no heavy review | E10 |
| Frequency | Every 15 minutes through a cron trigger | E18 |
| Files per run | At most 24, and never past the subrequest budget: 10 on Free (4 subrequests per file out of 50), 24 on Paid | E17 |
| Maximum volume per day | 960 files on Free or 2,304 on Paid (files per run times 96) | E17 |
| Overlap protection | Durable Object `SyncLock` with a TTL | E17 |
| Token lifetime | A refresh token in Testing status expires in 7 days | E10 |

### 5.5 Browser capability interface
| Capability | Used for | Condition and fallback |
| --- | --- | --- |
| Capture API through a file input | Taking a photo with the device camera | If unsupported, choosing from the library still works |
| `getUserMedia` and MediaRecorder | Recording video in the page | Requests the camera alone first; if denied, hands over to the device camera app |
| IndexedDB | Holding the offline queue | Maximum 20 files, 50 MB, 24-hour lifetime; if the write fails, the guest is told and nothing is overwritten |
| Canvas 2D | Drawing photo frames and the card | Needs enough memory for a 1240x1748 px image |
| Service worker | Caching the shell and albums already opened | Not registered in chat app browsers, because it breaks them |
| `localStorage` | Remembering the guest name and the guest's own names | Private mode cannot remember it, so the guest types the name again |

### 5.6 Fonts, decorative images and headers
| Item | Value | Evidence |
| --- | --- | --- |
| Fonts | Self-hosted at `/fonts/fonts.css` (Fraunces, Noto Serif Thai, IBM Plex Sans Thai), with no request to Google | E5, E17 |
| Decorative images loaded at open | 56 KB across four WebP files | E10 |
| Static asset cache | One year, immutable, so a file must be renamed when it changes | E13 |
| CSP | `default-src 'self'`, no inline script, `frame-ancestors 'none'`, `connect-src 'self'` | E5 |
| Other headers | `nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Permissions-Policy: camera=(self), microphone=(self), geolocation=()`, HSTS for one year | E5 |

## 6. Further constraints and assumptions

### 6.1 Platform ceilings that shape the solution
| Ceiling | Value | Unit | Effect on the requirements | Evidence |
| --- | --- | --- | --- | --- |
| Worker requests | 100,000 | per day | Thumbnails must be batched (NFR-01, NFR-03) | E10 |
| CPU per invocation | 10 | ms | The limit has to be bytes per response, not files per response (NFR-02) | E10 |
| Subrequests per invocation | 50 | count | The archive job therefore moves 10 files per run on Free (FR-15) | E10 |
| R2 storage | 10 | GB-month | A 4,000 MB video budget and a full-storage message are required (FR-17) | E10 |
| R2 egress | 0 | baht | There is no incentive to move media out of R2 | E10 |
| Request body (free zone) | 100 | MB | A 12 MB photo and an 80 MB video both fit | E10 |
| Daily read ceiling | 40,000 | per day | Prevents reading beyond budget without blocking normal use (NFR-03) | E5 |
| Upload limiter | 2,000 | per 5 minutes per IP | Loose enough for a whole room behind one NAT (NFR-04) | E5, E8 |
| Video budget per album | 4,000 | MB | Photos are never rejected because of this budget (FR-17) | E5 |
| Maximum photo | 12 | MB | Checked at `content-length` and again on the real bytes (FR-06, NFR-07) | E18 |
| Maximum video | 80 | MB | Checked the same way (FR-05) | E18 |
| Google Photos Library API | 10,000 | requests per project per day | Ruled out as the primary store | E10 |
| Google refresh token in Testing status | 7 | days | An open risk of FR-15 | E10 |
| D1 blob per row | 2 | MB | Rules out a central database (C-02) | E10 |

### 6.2 Every guest sits behind one IP

The venue wifi sends the whole room to the internet through a single public IP. A per-IP rate limiter built on the assumption of one person per IP rejects the entire room when it is set low. The value actually used is 2,000 uploads per 5 minutes per IP, and requests pass when the counter fails. A test at 600 requests produced 0 errors after the value was adjusted [E8].

The effect on requirements is that NFR-04 must be fail-open, and FR-17 must keep "sending too fast" distinct from "album full", because a wrong message makes guests stop taking photos.

### 6.3 No database

The system has no central database because of ceiling and size constraints. One photo is several times larger than the blob D1 accepts per row [E10]. The album listing is therefore built from paged R2 reads, and sorting and search happen on the client.

Accepted consequences: search only sees photos already loaded, and the screen has to state that scope (FR-09); the ZIP only contains photos already loaded (FR-12). Both are limitations recorded in [LIMITATIONS](../../../docs/LIMITATIONS.md), not defects that were hidden.

### 6.4 Storage and cost

At 13,600 objects, R2 storage is estimated at about 12.6 GB against a ceiling of 10 GB-month, so an overrun of about 2.6 GB is expected, with an estimated excess charge of about 5.6 baht per month [E12]. This figure is an ESTIMATE from unit pricing, not an actual invoice. NFR-11 therefore states that requests and CPU stay inside the free tier, while storage is the part that overruns and has been acknowledged by the host.

### 6.5 Further assumptions that affect acceptance
| ID | Assumption | Effect on acceptance |
| --- | --- | --- |
| A-06 | The image and video files used in testing represent files from guest devices | If not, FR-05 and FR-07 may fail on some device models without appearing in testing |
| A-07 | The host will not delete objects in R2 during the event | If they do, FR-08 shows missing rows and FR-15 cannot archive in time |
| A-08 | The host will rotate the event code after printing physical media | If not rotated, the album stays open wider than agreed (C-03) |

## 7. MoSCoW priorities

### 7.1 Summary by level
| Level | Number of requirements | IDs | Decision rule in this project |
| --- | --- | --- | --- |
| Must | 11 | FR-01, FR-02, FR-03, FR-04, FR-05, FR-06, FR-07, FR-08, FR-13, FR-14, FR-17 | Without any one of these, guests cannot complete the core task or the host does not get the photos back |
| Should | 5 | FR-09, FR-10, FR-11, FR-15, FR-16 | Improves the experience or operability and can be deferred if time collides, but stays in the real plan |
| Could | 1 | FR-12 | Added value; it works but is not a condition for go-live |
| Won't | 6 | OS-01 to OS-06 | Agreed as not done in this round, with reasons and consequences |

The counts must add up to 17 requirements (11 plus 5 plus 1), which matches the full FR set in section 3.

### 7.2 What is not done in this round
| ID | Not done | Reason | Recorded consequence | Evidence |
| --- | --- | --- | --- | --- |
| OS-01 | Account system and login | The host chose simplicity for guests, who need to be working within a few seconds | The link is the only credential, so anyone holding it gets in | E5 |
| OS-02 | Central database | D1 limits a blob to 2 MB and the gallery can be built from the R2 listing | Sorting and search only cover data already loaded | E1, E10 |
| OS-03 | Moderation and face blurring | It needs a consent flow and extra processing, which did not fit before the event date | Inappropriate photos have to be deleted by the host; this is an open risk | E13 |
| OS-04 | Retroactive photo editing | Complex and unnecessary for the goal | A photo already sent cannot be edited | E1 |
| OS-05 | Native app | The goal is to avoid installing anything | Limited to browser capability | E13 |
| OS-06 | Public album sharing outside the event | Conflicts with the privacy expectations of guests | The album closes on a set date and cannot be shared outside the event | E14 |

## 8. Verification

This section states how each requirement will be proven, whether it has been proven yet, and where the evidence sits. Verification uses four methods following ISO/IEC/IEEE 29148: Test, Analysis (from numbers), Inspection (of documents or code) and Demonstration (on real devices).

### 8.1 Verification of functional requirements
| ID | Verification method | Test cases | Evidence | Status |
| --- | --- | --- | --- | --- |
| FR-01 | Test (contract, security) | P10 to P13, P15, Q04, S01 to S03 | E5, E7, E16 | Pass |
| FR-02 | Test (UI, unit) | N-01 to N-06, U03, S12 | E16, E1 | Pass |
| FR-03 | Test and Demonstration | U01, U04, U-04, M01, M02 | E7, E16, E6 | Partial pass (real devices incomplete) |
| FR-04 | Test and Demonstration | U17, U15, U03, M03 | E7, E13 | Pass |
| FR-05 | Test and Demonstration | V01 to V06, rec_permission, M02, M05 | E6, E12, E13 | Partial pass (real devices incomplete) |
| FR-06 | Test (UI) | U04 to U07, U-01, U-05 | E16 | Pass |
| FR-07 | Test and Analysis | HEIC-REAL, exif, prep_test | E10, E5, E13 | Pass |
| FR-08 | Test and Analysis | U09, E02, E05, scenario L | E15, E11 | Pass |
| FR-09 | Test (UI) | A-01 to A-06 | E16, E12 | Partial pass (empty state fixed in code, not re-tested with real data) |
| FR-10 | Test (frame download) | U18, U20 | E7, E6 | Pass |
| FR-11 | Test and Inspection | C-01 to C-05 | E16 | Pass |
| FR-12 | Test (zip) | U12, zip test, E03 | E6 | Partial pass (E03 is an event-day rehearsal that has not been run) |
| FR-13 | Test and Demonstration | M08, queue test, ABORT-VIDEO, DROP | E12, E6 | Partial pass (real devices incomplete) |
| FR-14 | Test (contract) | E04, upload_closed | E14, E5 | Pass |
| FR-15 | Test and Inspection | sync test, lock test | E17, E14 | Partial pass (tested against a mock Drive, token remains an open risk) |
| FR-16 | Test (security) | S24 to S26, P34 | E5, E6 | Pass |
| FR-17 | Test and Inspection | E04, storage_full, message table | E16, E13, E5 | Pass |

Summary: 11 fully passed, 6 partially passed, none where verification has not started.

### 8.2 Verification of quality attributes
| ID | Verification method | Evidence | Status |
| --- | --- | --- | --- |
| NFR-01 | Analysis and request counting | E11 | Pass (5 requests) |
| NFR-02 | Analysis from telemetry | E9 | Pass (p90 8.0 ms) |
| NFR-03 | Analysis | E11, E8 | Partial pass (calculated, not tested on site) |
| NFR-04 | Inspection and guard tests | E5, E17 | Partial pass (the Durable Object has never been forced to fail) |
| NFR-05 | Test (chaos, queue) | E12, E6 | Partial pass (Chromium only) |
| NFR-06 | Test (security) | E5, E6 | Pass |
| NFR-07 | Test (security) | E5, E6 | Pass |
| NFR-08 | Test (EXIF) and header Inspection | E5 | Pass |
| NFR-09 | Test (axe, device matrix) | E6, E4 | Pass |
| NFR-10 | Test (venue simulation, device matrix) | E6, E8 | Partial pass (simulated browsers) |
| NFR-11 | Analysis | E8, E9, E12 | Partial pass (R2 storage estimated above the ceiling) |
| NFR-12 | Inspection and Test | E16 | Pass |

Summary: 7 fully passed, namely NFR-01, NFR-02, NFR-06, NFR-07, NFR-08, NFR-09 and NFR-12. 5 partially passed, namely NFR-03 (calculation only), NFR-04 (never forced to fail), NFR-05 (tested on Chromium only), NFR-10 (simulated browsers) and NFR-11 (R2 storage estimated above the ceiling).

### 8.3 Open items and severity
| Gap | Why it is a gap | Class | Who decides | How to close |
| --- | --- | --- | --- | --- |
| No matrix yet on every real device | Real cameras, HEIC decoding and the share sheet can only be tested on real devices | Material | Host | Rehearse on 5 devices across the M groups before the event |
| Never run with 650 guests on real venue wifi | The load figures come from production probes and test machines, not from the venue | Blocking if not rehearsed | Host | Load test from several clients at the real venue |
| Drive token expires in 7 days | The project is still in Testing status and there is no alerting | Blocking if archive is the primary store | Operator | Renew and set a reminder, or publish the app |
| R2 storage estimated about 2.6 GB above the free tier | Unit pricing estimate, not an actual invoice | Material | Host | Accept the excess charge, or lower the video limit |
| NFR-04 not fully proven | Tests confirm the guard logic but do not simulate the Durable Object failing | Material | Operator | Make the guard answer with an error and confirm uploads pass |
| Search and ZIP limited to loaded data | A trade-off for the reduced request count | Material | Host | Align button labels and copy with the truth, or load more during search |
| No moderation and no face blurring | Requires consent and extra processing | Material | Host | Agree a written policy before the event |
| No alerting | No external system watches the service | Cosmetic to Material | Host | Set one external uptime check |

This table is carried over from [LIMITATIONS](../../../docs/LIMITATIONS.md) and [RISK-ANALYSIS](../../../docs/RISK-ANALYSIS.md) without changing the factual wording, so that an SRS reader sees the gaps in the same place as the requirements.

## 9. References

### 9.1 Documents in this set
| Document | Relationship |
| --- | --- |
| [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) | Central register, IDs and the figures every document must share (E0) |
| [PRODUCT-BRIEF](../01-discovery/PRODUCT-BRIEF.md) | Problems, goals and indicators |
| [STAKEHOLDER-MATRIX](../01-discovery/STAKEHOLDER-MATRIX.md) | Stakeholders and user types |
| [AS-IS-TO-BE](../01-discovery/AS-IS-TO-BE.md) | Gaps GAP-01 to GAP-06 |
| [USER-STORIES](USER-STORIES.md) | The user view and the acceptance criteria per story |
| [USE-CASES](USE-CASES.md) | UC-01 to UC-08 |
| [BUSINESS-RULES](BUSINESS-RULES.md) | BR-01 to BR-08 |
| [TRACEABILITY-MATRIX](TRACEABILITY-MATRIX.md) | Table linking requirements, design and tests |
| [C4-ARCHITECTURE](../03-modeling/C4-ARCHITECTURE.md) | Context and components |
| [DATA-MODEL](../03-modeling/DATA-MODEL.md) | Key model on R2 |
| [API-CONTRACT](../04-design/API-CONTRACT.md) | Detailed API contract |
| [NFR-SPEC](../05-quality/NFR-SPEC.md) | Measurement method for each NFR |
| [TEST-PLAN](../05-quality/TEST-PLAN.md) | Test plan and test levels |
| [RISK-REGISTER](../05-quality/RISK-REGISTER.md) | Risks R-01 to R-12 |
| [GLOSSARY](../06-delivery/GLOSSARY.md) | Glossary |

### 9.2 Project evidence
| ID | File | Used in section |
| --- | --- | --- |
| E1 | [CASE-STUDY](../00-case-study/CASE-STUDY.md) | 2.1, 2.5, 7.2 |
| E4 | [DESIGN](../../../docs/DESIGN.md) | NFR-09, 5.6 |
| E5 | [SECURITY](../../../docs/SECURITY.md) | 2.4, 5.2, NFR-04 to NFR-08, FR-16 |
| E6 | [TESTING](../../../docs/TESTING.md) | 8.1, 8.2 |
| E7 | [TEST-CASES](../../../docs/TEST-CASES.md) | 3.1, 8.1 |
| E8 | [CAPACITY-RESULTS](../../../docs/CAPACITY-RESULTS.md) | 6.2, NFR-03, NFR-11 |
| E9 | [CPU-MEASUREMENTS](../../../docs/CPU-MEASUREMENTS.md) | NFR-02, NFR-11 |
| E10 | [EVIDENCE](../../../docs/EVIDENCE.md) | 2.4, 5.4, 6.1, 6.4 |
| E11 | [QUOTA-OPTIONS](../../../docs/QUOTA-OPTIONS.md) | NFR-01, NFR-03 |
| E12 | [RISK-ANALYSIS](../../../docs/RISK-ANALYSIS.md) | 6.4, 8.3 |
| E13 | [LIMITATIONS](../../../docs/LIMITATIONS.md) | 8.3, FR-05, FR-07 |
| E14 | [RETENTION](../../../docs/RETENTION.md) | FR-14, FR-15 |
| E15 | [SCENARIOS](../../../docs/SCENARIOS.md) | FR-08, FR-13 |
| E16 | [QA-REPORT](../../../docs/QA-REPORT.md) | FR-02, FR-06, FR-09, FR-11, FR-17 |
| E17 | `src/worker.js` | 5.2, FR-15, NFR-04 |
| E18 | `wrangler.toml` | 5.2, 6.1, FR-14 |

### 9.3 External sources
| Topic | Source | Checked on |
| --- | --- | --- |
| Workers ceilings and pricing | developers.cloudflare.com/workers/platform/limits, /pricing | 15 November 2026 |
| R2 ceilings and pricing | developers.cloudflare.com/r2/pricing, /r2/platform/limits | 15 November 2026 |
| Static assets and request counting | developers.cloudflare.com/workers/static-assets/billing-and-limitations | 16 November 2026 |
| Google Photos quota and removal of the sharing API | developers.google.com/photos/library/guides/api-limits-quotas | 15 November 2026 |
| Google OAuth refresh token in Testing status | developers.google.com/identity/protocols/oauth2 | 15 November 2026 |
| Drive scope `drive.file` | developers.google.com/workspace/drive/api/guides/api-specific-auth | 15 November 2026 |

Platform prices and ceilings change, so they must be read again before being cited to a client, following the rule in [EVIDENCE](../../../docs/EVIDENCE.md) section 10.
