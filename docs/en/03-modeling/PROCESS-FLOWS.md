# Core Processes (Swimlane): shared-album

> The three process models of the system, from the guest capturing a photo and uploading it,
> through opening the album and searching, to archiving to Google Drive and closing the album.
> Lanes are split by actor and by system, and every designed failure path is shown.

## 1. Document Control
| Item | Detail |
| --- | --- |
| Document name | Process Flows (Swimlane) |
| Version | 1.0 |
| Date prepared | 25 November 2026 |
| Prepared by | Business Analyst / System Analyst (owner of the work) |
| Approved by | Host (Product Owner, SH-01), signature pending |
| Status | Complete 1.0 |
| Related documents | [USE-CASES](../02-requirements/USE-CASES.md), [SRS](../02-requirements/SRS.md), [SEQUENCE-DIAGRAMS](SEQUENCE-DIAGRAMS.md), [C4-ARCHITECTURE](C4-ARCHITECTURE.md) |

## 2. Purpose and Scope

This document answers the question "on each line of work, which role does what, in what order,
where are the decision points, and when something fails, which way does the system go". It is used
to check that the measurable requirements in the SRS have a real path behind them, and that no
state leaves a guest stuck with no way out.

Scope: the three TO-BE processes, namely PF-01 capture and upload, PF-02 open the album and search,
and PF-03 archive and close the album, together with the request-count tables and the HTTP status
codes the system actually uses.

Out of scope: request-level message ordering (in [SEQUENCE-DIAGRAMS](SEQUENCE-DIAGRAMS.md)), the key
and metadata model (in [DATA-MODEL](DATA-MODEL.md)) and the full API contract (in
[API-CONTRACT](../04-design/API-CONTRACT.md)).

## 3. Selected Processes
| ID | Process | Use cases | Lanes used | Evidence |
| --- | --- | --- | --- | --- |
| PF-01 | Capture or choose a photo and upload | UC-01, UC-02, UC-03 | Guest, Browser, Worker, Durable Objects, R2 | E17, E5 |
| PF-02 | Open the album and search for photos | UC-04, UC-05 | Guest, Browser, Worker, R2 | E17, E11 |
| PF-03 | Archive to Google Drive and close the album | UC-07, UC-08 | Host and operator, Cron, Worker, SyncLock, R2, Google Drive | E14, E17, E18 |

Mermaid has no native swimlane form, so a lane is modelled as one `subgraph` per actor, and the
group name is used as the lane name. An arrow that crosses groups is work handed from one role to
another.

## 4. PF-01 Capture or Choose a Photo and Upload

### 4.1 Process diagram

```mermaid
flowchart TD
  subgraph LANE_GUEST["Guest"]
    G1["Scan the QR code or open the link"]
    G2["Type a real name"]
    G3["Take a photo, record a clip, or pick from the library"]
    G4["Review the items in the pre-send check strip"]
    G5["Press the upload button"]
    G6["Read the on-screen message and follow it"]
    G7["Press retry when the network returns"]
  end
  subgraph LANE_BROWSER["Browser"]
    B1["GET /api/config"]
    B2["Validate the name format against BR-01"]
    B3["Prepare the file: HEIC to JPEG, resize, strip EXIF"]
    B4["Build a 480 px thumbnail or poster"]
    B5["Build the id from the inverted timestamp"]
    B6["POST /api/upload with content-length"]
    B7["Keep the file in the IndexedDB queue"]
    B8["Retry with backoff"]
    B9["Remove the item from the queue"]
  end
  subgraph LANE_WORKER["Worker"]
    W1{"Event code correct and album still open?"}
    W2["Check kind, id, ext and content-length"]
    W3["Sniff the first 32 bytes of the body"]
    W4{"Do the bytes match the declared type?"}
    W5{"Rate limiter and video budget passed?"}
    W6["put with If-None-Match: *"]
    W7{"Is the key already present?"}
    W8["Respond 200 with key and url"]
  end
  subgraph LANE_DO["Durable Objects"]
    D1["UploadGuard: count requests per IP"]
    D2["UploadGuard: add videoBytes"]
  end
  subgraph LANE_R2["R2"]
    R1[("m/id.ext, m/id-t.jpg, m/id-p.jpg")]
  end

  G1 --> B1 --> W1
  W1 -->|"fail"| W9["Respond 403 bad_code or 410 expired"]
  W1 -->|"pass"| G2 --> B2
  B2 -->|"name accepted"| G3
  B2 -->|"name empty, all digits, or has symbols"| G6
  G3 --> B3 --> B4 --> G4 --> G5 --> B5 --> B6 --> W2
  W2 -->|"declared size or type wrong"| W10["Respond 411, 413 or 415"]
  W2 -->|"pass"| W3 --> W4
  W4 -->|"no match"| W11["Respond 415 bad_type"]
  W4 -->|"match"| D1
  D1 --> W5
  W5 -->|"fail"| W12["Respond 429 too_fast or 507 video_full"]
  W5 -->|"pass"| W6 --> R1 --> W7
  W7 -->|"duplicate"| W13["Respond 412 precondition_failed"]
  W7 -->|"new"| W8 --> D2 --> B9
  W13 --> B9
  W10 --> G6
  W11 --> G6
  W12 --> G6
  W9 --> G6
  B6 -.->|"network drops or body cut midway"| B7 --> B8
  B8 -->|"fewer than 3 attempts"| B6
  B8 -->|"3 attempts reached"| G7 --> B6
```

### 4.2 Decision points and failure paths
| Situation | What the system does | What the guest sees | HTTP code | Evidence |
| --- | --- | --- | --- | --- |
| Name empty, all digits, or containing symbols | Does not open the camera and does not create a file | A message naming exactly what to fix in that case | No request | BR-01, E16 |
| Event code wrong | Returns no data at all | A message to go back to the link on the poster | 403 `bad_code` | E17, E5 |
| After `EXPIRES_AT` | Closes every endpoint | A screen stating the album is closed | 410 `expired` | E14, E17 |
| After `UPLOAD_UNTIL` | Accepts reads only | Cannot send, but can read and download | 410 `upload_closed` | E14, FR-14 |
| File larger than 12 MB or 80 MB | Writes nothing to R2 | States the size it accepts | 413 `too_large` | BR-04, E18 |
| No `content-length` | Rejects before reading the body | Asks to try again | 411 `length_required` | E17 |
| File is not really a photo or video | Sniffs 32 bytes then rejects | `ไฟล์นี้ไม่ใช่รูปหรือวิดีโอ เลือกไฟล์อื่นนะ` ("This file is not a photo or video, please choose another") | 415 `bad_type` | NFR-07, E5 |
| More than 2,000 sends per 5 minutes per IP | Stops accepting temporarily | `ตอนนี้มีคนส่งพร้อมกันเยอะ รอสักครู่แล้วลองอีกครั้งนะ` ("Many people are sending at once right now, please wait a moment and try again") | 429 `too_fast` | E5, E8 |
| 4,000 MB video budget full | Rejects clips only, still accepts photos | `อัลบั้มรับวิดีโอครบแล้ว ส่งเป็นรูปแทนได้เลย` ("The album has received all its videos, please send photos instead") | 507 `video_full` | E5, BR-05 |
| R2 storage full | Rejects the write | `อัลบั้มเต็มพื้นที่แล้ว แจ้งเจ้าภาพ` ("The album is out of space, please tell the host") | 507 `storage_full` | E17, FR-17 |
| Duplicate id from the guest's own retry | Treats it as success, does not overwrite | No noisy message, the item leaves the queue | 412 `precondition_failed` | NFR-06, E17 |
| Network drops mid upload | Tries 3 times, then keeps it in IndexedDB | Says it is kept on the device and can be retried | None from the server side | FR-13, E12 |
| Durable Object down | Lets the request through (fail-open) | No message, the guest uploads as normal | 200 | NFR-04, E5 |
| Camera or microphone permission denied | Falls back to the device camera | Explains how to shoot with the device camera | No request | FR-05, E12 |

### 4.3 Requests per upload

One photo is two requests, because the original image and the thumbnail are sent separately under
different `kind` values. One video file is two requests in the same way (clip and poster).
| Step | Requests per 1 photo | Requests per 1 clip | Evidence |
| --- | --- | --- | --- |
| Open the page and read config | 1 | 1 | E11 |
| Send the main file with `kind=photo` or `kind=video` | 1 | 1 | E11 |
| Send the thumbnail `kind=thumb` or poster `kind=poster` | 1 | 1 | E11 |
| Total per item | 2 | 2 | E11 |

## 5. PF-02 Open the Album and Search for Photos

### 5.1 Process diagram

```mermaid
flowchart TD
  subgraph LANE_GUEST["Guest"]
    G1["Tap the album tab"]
    G2["Sees the newest photos first"]
    G3["Types a search term or presses the Mine button"]
    G4["Presses load more"]
    G5["Taps a photo or video to view it full size"]
    G6["Sees an empty state or an explanatory message"]
  end
  subgraph LANE_BROWSER["Browser"]
    B1["GET /api/list with cursor when present"]
    B2["GET /api/page with up to 8 thumbnails"]
    B3["Split the multipart response back into blobs"]
    B4["Filter and search within the items already loaded"]
    B5["Request photo or video bytes with Range"]
    B6["Cache the shell and the thumbnail bundle for one year"]
    B7["Hit /i/ per photo for the missing part"]
  end
  subgraph LANE_WORKER["Worker"]
    W1{"Event code correct and not yet closed?"}
    W2{"Read budget left today?"}
    W3["list 180 objects with customMetadata"]
    W4["groupObjects folds variants into one item"]
    W5["Validate keys with KEY_RE, at most 8 keys"]
    W6["Read the objects and assemble multipart"]
    W7["head the object then respond with the byte range"]
  end
  subgraph LANE_R2["R2"]
    R1[("m/ listing with metadata")]
    R2[("Bytes of thumbnails and full-size images")]
  end

  G1 --> B1 --> W1
  W1 -->|"fail"| W9["Respond 403 bad_code or 410 expired"]
  W1 -->|"pass"| W2
  W2 -->|"none left"| W10["Respond 429 too_busy with retry-after"]
  W2 -->|"left"| W3 --> R1 --> W4 --> B4
  B4 --> B2 --> W5
  W5 -->|"no usable key"| W11["Respond 400 no_keys or 413 too_many"]
  W5 -->|"keys accepted"| W6 --> R2 --> B3 --> G2
  B3 --> B6
  G3 --> B4
  G4 --> B1
  B4 -->|"no matching item"| G6
  B2 -->|"any part missing or the bundle fails"| B7 --> B5 --> W7 --> R2
  W7 -->|"byte range invalid or beyond size"| W12["Respond 400 or 416"]
  B5 -->|"404"| G6
  G5 --> B5
  W9 --> G6
  W10 --> G6
  W11 --> G6
  G6 --> G4
```

### 5.2 Decision points and failure paths
| Situation | What the system does | What the guest sees | HTTP code | Evidence |
| --- | --- | --- | --- | --- |
| Event code wrong | Returns no listing | A message to use the link from the poster | 403 `bad_code` | E5, E17 |
| Album closed | Every endpoint stops answering | A screen stating the album is closed | 410 `expired` | E14, FR-14 |
| 40,000 reads per day exhausted | Stops accepting reads until midnight UTC | A message to wait and try again, with `retry-after` | 429 `too_busy` | E5, E17 |
| Cursor stale or expired | Re-issues the list without the cursor | The first page comes back, no error | No 500 | E15 |
| Some thumbnails missing | Those parts drop out of the bundle | The remaining photos display as normal | 200 | E17 |
| The whole thumbnail bundle fails | The client falls back to `/i/` per photo | Photos arrive slower but arrive complete | 200 | E11, E17 |
| No search results | Shows an empty state distinct from loading | `ไม่พบภาพของชื่อนั้น ลองพิมพ์ให้สั้นลง หรือกดโหลดเพิ่ม` ("No photos found for that name, try a shorter search or press load more") | 200 | FR-09, E16 |
| Video on Safari | Answers with byte ranges | Plays and can be scrubbed | 206 | E12, E15 |
| Requested byte range beyond the file size | Rejects and states the real size | That range of the photo or clip cannot play | 416 | E17 |
| Requested key does not exist | Returns no bytes | An empty tile instead of a broken page | 404 | E17 |

### 5.3 Requests per album open
| Action | Requests | Where the number comes from | Evidence |
| --- | --- | --- | --- |
| First album open on one device | 5 | config 1 + list 1 + bundle 3 | E11, E8, NFR-01 |
| Re-open within a few seconds | 1 | list only, the thumbnail bundle is cached for one year | E11, E17 |
| A page of 15 photos | 4 | list 1 + bundle 3 | E11, E8 |
| A single photo not in any bundle | 1 | `/i/<key>` | E17 |
| One byte range of a clip | 1 | `/i/<key>` with Range | E17 |

The thumbnail bundle is served with `cache-control: public, max-age=31536000, immutable` because the
URL already carries the photo key, so the same bundle never changes. Re-opening from the same device
therefore costs no new request (E17). `/api/config` is cached for 600 seconds, so it counts as one
request per device per fifteen minutes (E17).

## 6. PF-03 Archive to Google Drive and Close the Album

### 6.1 Process diagram

```mermaid
flowchart TD
  subgraph LANE_HOST["Host / Operator"]
    H1["Set UPLOAD_UNTIL and EXPIRES_AT"]
    H2["GET /api/sync?dry=1 to check pending"]
    H6["Call /api/sync?limit=24 repeatedly until done"]
    H3["POST /api/purge with dryRun"]
    H4["Delete m/ then delete synced/"]
    H5["Receive the Drive folder link"]
  end
  subgraph LANE_CRON["Cron trigger"]
    C1["Every 15 minutes"]
  end
  subgraph LANE_WORKER["Worker"]
    W1{"DRIVE_FOLDER_ID and refresh token present?"}
    W2["Ask SyncLock for the lock"]
    W3["scanPending: list m/ 180 objects at a time"]
    W4["Drop keys that already have a marker and skip derived variants"]
    W5["Take at most 24 keys per run"]
    W6["Exchange the refresh token for an access token"]
    W7["Upload to Drive as resumable"]
    W8["Write the marker synced/key"]
    W9["Write failed/key and state/last-failed.json"]
    W10["Release the lock"]
  end
  subgraph LANE_DO["Durable Object SyncLock"]
    L1["Read the until value"]
    L2["Write until = now + 900 seconds"]
  end
  subgraph LANE_R2["R2"]
    R1[("synced/key and failed/key")]
    R2[("state/last-failed.json")]
    R3[("Bytes of m/")]
  end
  subgraph LANE_DRIVE["Google Drive"]
    DR1["The host's folder"]
  end

  C1 --> W1
  W1 -->|"incomplete"| X1["Run ends, nothing done"]
  W1 -->|"complete"| W2 --> L1
  L1 -->|"cannot read"| W3
  L1 --> L2
  L2 -->|"lock not obtained"| X2["Skip this run"]
  L2 -->|"lock obtained"| W3 --> R3 --> W4 --> W5 --> W6 --> W7
  W7 --> DR1
  W7 -->|"success"| W8 --> R1
  W7 -->|"failure"| W9 --> R2
  W8 --> W10
  W9 --> W10
  W10 --> X3["Run ends"]
  W6 -->|"token expired or revoked"| X4["Stops silently, pending grows"]
  H1 --> H2 --> W3
  H2 -->|"pending not yet zero"| H6 --> H2
  H2 -->|"pending is zero"| H3 --> H4 --> H5
  X4 --> H2
```

### 6.2 Decision points and failure paths
| Situation | What the system does | What the operator sees | HTTP code | Evidence |
| --- | --- | --- | --- | --- |
| Drive folder or secret not yet set | The cron run ends immediately, no external request | Nothing happens | No request | E17, E18 |
| The previous run still holds the lock | Skips this run, no overlapping work | `skipped: locked` with the seconds remaining | 200 | E17 |
| Lock cannot be read | Continues fail-open | Archiving proceeds as normal | 200 | E17, NFR-04 |
| More files per run than the ceiling | Takes at most 24 files and never past the subrequest budget (Free: 10, because one file uses 4 subrequests of the 50 ceiling) | `pushed` and `left` report the outstanding work | 200 | E17 |
| Token expires mid run | Cannot get a token, every file in the run fails and no marker is written | `pending` grows and `failed` climbs until the token is renewed | 200 with a `failed` count | E14, E17 |
| One file upload fails | Writes `failed/<key>` when `SYNC_ON_FAIL=skip` and records `state/last-failed.json` | `failed` and `errors` with the first five entries | 200 | E17 |
| Operator token not sent | Does nothing at all | `forbidden` | 403 | E5, E17 |
| Purge called with GET | Refuses it, because deletion must be POST | `method` | 405 | E17, FR-16 |
| Purge with no server-side token configured | Refuses | `purge_not_configured` | 503 | E17 |
| Deleting more than 900 keys in one call | Splits into batches of 900 | `deleted` matching the number requested | 200 | E17 |
| Deleting from R2 before archiving has caught up | The procedure requires seeing `pending: 0` first | If it is not zero, re-issue sync | 200 | E14 |

### 6.3 The two clocks and the closing sequence
| Step | Time or condition | What the system does | What the user sees | Evidence |
| --- | --- | --- | --- | --- |
| 1 | `UPLOAD_UNTIL` reached | `/api/upload` answers 410 but reads keep working | Cannot send more, the album is still open | E14 |
| 2 | `EXPIRES_AT` reached | Every API answers 410 | A screen stating the album is closed | E14 |
| 3 | After the album closes | Check `GET /api/sync?dry=1` must return `pending: 0` | The number confirms archiving has caught up | E14, E17 |
| 4 | Before deleting | Back up the listing to the device as a manifest | A manifest file in `_backup/` | E14 |
| 5 | Delete the bytes | `POST /api/purge` deletes `m/` then deletes `synced/` | The number deleted | E14, E17 |
| 6 | Hand over the copy | Send the host the Drive folder link | A folder the host holds themselves | E14 |

The values used as reference in this document are `UPLOAD_UNTIL = 2026-11-28` and
`EXPIRES_AT = 2026-12-29` per E14, while the public `wrangler.toml` of the portfolio fork carries
placeholder values (2027-02-21 and 2027-03-31) so that the real event dates are not published
(E18, L-07).

## 7. Request Summary for All Three Processes
| Process | Action | Requests | Note | Evidence |
| --- | --- | --- | --- | --- |
| PF-01 | Upload 1 photo | 2 | Original and thumbnail | E11 |
| PF-01 | Upload 1 clip | 2 | Clip and poster | E11 |
| PF-02 | First album open | 5 | config 1, list 1, bundle 3 | E11, E8 |
| PF-02 | Re-open | 1 | list only | E11 |
| PF-02 | A page of 15 photos | 4 | list 1, bundle 3 | E11, E8 |
| PF-03 | One day of cron | 96 | Every 15 minutes | E11, E18 |
| PF-03 | Files archived per day | 960 (Free) / 2,304 (Paid) | 10 or 24 files times 96 runs | E17 |

The locked capacity figures shared with the other documents are 650 guests opening 3 pages each,
which is 57,750 requests or 58% of the 100,000 requests per day, per NFR-03 (E11, E8).

## 8. HTTP Status Codes the System Uses
| Code | Used at | Meaning in this context | Evidence |
| --- | --- | --- | --- |
| 200 | `/api/config`, `/api/upload`, `/api/list`, `/api/page`, `/api/sync`, `/api/purge`, `/api/limits`, `/i/` | Success | E17 |
| 204 | `OPTIONS` preflight | No body | E17 |
| 206 | `/i/<key>` when a Range is present | Serves only the requested byte range | E17 |
| 400 | `/api/upload`, `/api/page`, `/api/purge`, `/api/sync`, `/i/` | Malformed parameter or key | E17 |
| 403 | Every endpoint that requires an event code or token | Wrong code or token | E17, E5 |
| 404 | `/i/<key>` and unknown paths | Object or route not found | E17 |
| 405 | `/api/upload`, `/api/purge`, `/i/` | Method not accepted | E17 |
| 409 | `/api/limits` | An empty bucket for the limit test | E17 |
| 412 | `/api/upload` | The key already exists (precondition failed) | E17 |
| 410 | `/api/config`, `/api/upload`, `/api/list`, `/api/page` | Upload closed or album closed | E14, E17 |
| 411 | `/api/upload` | No `content-length` | E17 |
| 413 | `/api/upload`, `/api/page` | File above the ceiling, or a key longer than 1,400 characters | E17 |
| 415 | `/api/upload` | Actual file type does not match the declared type | E17, NFR-07 |
| 416 | `/i/<key>` | Byte range beyond the object size | E17 |
| 429 | `/api/upload`, `/api/list`, `/api/page` | Rate or read budget exceeded, with `retry-after` | E5, E17 |
| 500 | Every path that throws | The internal message is masked as `server_error` | E5, E17 |
| 502 | `/api/sync` | The Google Drive call failed | E17 |
| 503 | `/api/sync`, `/api/purge` | Token or destination folder not yet configured | E17 |
| 507 | `/api/upload` | Out of storage or out of video budget | E5, E17 |

This set matches the statuses actually seen in the 24 hour telemetry, namely 200, 400, 403, 404,
405, 411, 413, 415, 500, 503, 204 and 206 (E9).

## 9. Observations

1. Every path has an exit when it fails; no state leaves the guest with only an error code
   (NFR-12).
2. Failure paths caused by platform ceilings (413, 429, 507) carry separate messages, because they
   lead the guest to different decisions. Saying "the album is full" when the real cause is sending
   too fast makes the guest stop shooting (E5).
3. Upload is create-only, which makes retries safe, so photos are neither duplicated nor
   overwritten (NFR-06).
4. The archive process has no state that must be synced in two places, because the marker lives in
   R2 alone (E17).
5. Gaps still open: when the Drive token expires the system stops silently with no alert (E14), and
   search is limited to the items already loaded (E12). Both are in the risk register.

## 10. References
| Document | Relationship |
| --- | --- |
| [SRS](../02-requirements/SRS.md) | Requirements FR-01 to FR-17 and NFR-01 to NFR-12 that each step supports |
| [USE-CASES](../02-requirements/USE-CASES.md) | The use cases each PF is derived from |
| [BUSINESS-RULES](../02-requirements/BUSINESS-RULES.md) | BR-01 to BR-08 that appear as decision points in the diagrams |
| [SEQUENCE-DIAGRAMS](SEQUENCE-DIAGRAMS.md) | Request-level message ordering for the same paths |
| [C4-ARCHITECTURE](C4-ARCHITECTURE.md) | Where each component that takes part in the processes sits |
| [DATA-MODEL](DATA-MODEL.md) | The keys and metadata the processes write and read |
| [API-CONTRACT](../04-design/API-CONTRACT.md) | Endpoint contracts and the full error code set |
| [RETENTION](../../RETENTION.md) | The two clocks and the deletion sequence (E14) |
| [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) | Canonical IDs and locked numbers |
