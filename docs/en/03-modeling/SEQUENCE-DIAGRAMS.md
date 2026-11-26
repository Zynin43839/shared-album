# Sequence Diagrams: shared-album

> Message ordering between the guest browser, the Worker, the storage and external providers, for
> the five main paths of the system. Both the success path and the failure paths are shown, with
> the measured request count for each path.

## 1. Document Control
| Item | Detail |
| --- | --- |
| Document name | Sequence Diagrams |
| Version | 1.0 |
| Date prepared | 25 November 2026 |
| Prepared by | Business Analyst / System Analyst (owner of the work) |
| Approved by | Host (Product Owner, SH-01), signature pending |
| Status | Complete 1.0 |
| Related documents | [PROCESS-FLOWS](PROCESS-FLOWS.md), [C4-ARCHITECTURE](C4-ARCHITECTURE.md), [DATA-MODEL](DATA-MODEL.md), [DFD-PRIVACY](DFD-PRIVACY.md), [API-CONTRACT](../04-design/API-CONTRACT.md), [SRS](../02-requirements/SRS.md) |

## 2. Purpose and Scope

This document answers the question "when a guest does something, how does the request flow from the
screen to the Worker to the storage, who answers, how many requests does it take, and what does the
guest see when it fails".

Scope: the message sequences of five paths, SEQ-01 to SEQ-05, covering every request that enters the
Worker on that path, including the failure paths with their status codes and the fallbacks the code
actually performs.

Out of scope: role-level process models (in [PROCESS-FLOWS](PROCESS-FLOWS.md)), the full API contract
(in [API-CONTRACT](../04-design/API-CONTRACT.md)), the key structure (in [DATA-MODEL](DATA-MODEL.md))
and the personal data analysis (in [DFD-PRIVACY](DFD-PRIVACY.md)).

## 3. How to Read This Document

### 3.1 Participants in the diagrams
| Short name | Real component | Role on the path | Evidence |
| --- | --- | --- | --- |
| GUEST | The guest's browser (app.js, queue.js, Canvas 2D, IndexedDB, service worker) | Prepares files, paints the screen and holds the offline queue. No account and no cookie | E17, E5 |
| WORKER | Cloudflare Worker `src/worker.js` | The single place that holds secrets, request ceilings and access rules | E17 |
| R2 | Bucket `shared-album-media`, binding `BUCKET` | Stores media, archive markers and the state of the latest run | E17, E18 |
| LOCK | Durable Object `SyncLock` | Mutex for archive work, with a 900 second TTL | E17, E18 |
| GUARD | Durable Object `UploadGuard` | Per-IP rate, daily read budget and per-album video budget | E17, E5 |
| CRON | Cloudflare cron trigger `*/15 * * * *` | Runs the archive with nobody pressing anything, and stays quiet while unconfigured | E18 |
| DRIVE | Google Drive API, scope `drive.file` | The destination of a copy, not a place the guest reads from | E17, E10 |

### 3.2 Notation and rules

- `->>` is a request or a call, and `-->>` is a response.
- `alt` and `else` are branches the code really takes, not hypothetical options, and `opt` is a
  conditional step.
- Static assets that fall through the Worker to the `ASSETS` binding are not counted as Worker
  requests (E11), so they are not counted in the request tables.
- The step numbers in the tables belong to the tables; they are not tied to the number of arrows in
  a diagram, because one table step can take several arrows.
- Evidence codes E1 to E19 follow [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) section 6, and the FR, NFR,
  UC and BR codes follow section 4 of the same file.
- Every number in this document cites a source file. Nothing is estimated on top.

### 3.3 Summary of the five paths
| ID | Path | UC | Main participants | Requests entering the Worker | Success path | Main failure paths |
| --- | --- | --- | --- | --- | --- | --- |
| SEQ-01 | First album open | UC-01 | GUEST, WORKER, R2 | 5 | config 1, list 1, bundle 3 | 403, 410, 429 |
| SEQ-02 | Upload one photo | UC-03 | GUEST, WORKER, GUARD, R2 | 2 | 200 with key and url | 412, 413, 415, 429, 507 |
| SEQ-03 | Open a page of 15 photos | UC-04 | GUEST, WORKER, R2 | 4 | 15 photos from 4 requests | 429, and a fallback to `/i/` per photo |
| SEQ-04 | Build and download the card | UC-06 | GUEST | 0 | PNG 1240x1748 | Font blocked, share denied |
| SEQ-05 | One archive run to Drive | UC-07 | CRON, WORKER, LOCK, R2, DRIVE | 24 files | `synced/` marker on every file | Lock busy, token expired, 24 file ceiling |

SEQ-04 has no request entering the Worker, because the card is painted on a Canvas 2D on the device,
and the decorative files for the card are static assets loaded through `ASSETS` (E17). The 0 in the
table therefore means "after the shell has been loaded".

## 4. SEQ-01 First Album Open

### 4.1 Diagram

```mermaid
sequenceDiagram
  participant G as Guest browser
  participant W as Worker
  participant R as R2

  G->>G: paintCachedCover reads cover_cache from localStorage
  G->>W: GET /api/config?e=CODE
  alt Event code valid and EXPIRES_AT not yet reached
    W-->>G: 200 JSON title, names, date, canUpload, maxPhotoMb, maxVideoMb
    G->>G: name gate checks the name and unlocks the button
    G->>G: write cover_cache to localStorage
    G->>W: GET /api/list?e=CODE
    W->>R: list prefix m/ limit 180 include customMetadata
    R-->>W: objects, cursor, truncated
    W->>W: groupObjects folds original, thumbnail and poster into a single item
    alt Daily read budget exhausted
      W-->>G: 429 too_busy with retry-after 60
    else Normal
      W-->>G: 200 items, cursor, count
    end
    loop Every bundle of 8 keys until the first page is complete
      G->>W: GET /api/page?e=CODE&k=key1,...,key8
      W->>R: get several keys at once
      R-->>W: thumbnail bytes
      W-->>G: 200 multipart/mixed within the 620 KB budget
    end
    G->>G: splitParts splits blobs by x-key and then paints the tiles
    opt Some thumbnails do not come back in the bundle
      G->>W: GET /i/key for the ones still missing
      W->>R: get a single object
      W-->>G: 200 image bytes, or 404
    end
  else Event code wrong or not sent
    W-->>G: 403 bad_code
  else EXPIRES_AT reached
    W-->>G: 410 expired
  end
```

### 4.2 Steps and failure paths
| Step | Request or action | Failure path | Status code or behaviour | Evidence |
| --- | --- | --- | --- | --- |
| 1 | Read `cover_cache` from localStorage before any request | No cache, or running in private mode | No request, the title is painted when config arrives | E17 |
| 2 | `GET /api/config` | Wrong event code, closing date reached, Worker throws | 403 `bad_code`, 410 `expired`, 500 `server_error` | E17, E5 |
| 3 | The name gate checks the name before unlocking | Name empty, all digits, or containing symbols | The button stays disabled and gives the reason, no request | E16, BR-01 |
| 4 | Write `cover_cache` | localStorage unavailable | Skips the write, the page works normally | E17 |
| 5 | `GET /api/list` | Daily read budget exhausted, cursor no longer usable | 429 `too_busy` with `retry-after`, or restart at the first page when the cursor fails | E17, E5 |
| 6 | `groupObjects` on the Worker side | Variants arrive incomplete | That item is hidden, no broken tile is shown | E17, E1 |
| 7 | `GET /api/page`, 8 keys per bundle | No keys, keys longer than 1,400 characters, read budget gone | 400 `no_keys`, 413 `too_many`, 429 `too_busy` | E17 |
| 8 | `splitParts` in the browser | Boundary unreadable or the bundle empty | Counted as a failure, and after two failures the bundle is switched off and the page falls back to `/i/` per photo | E17 |
| 9 | `GET /i/<key>` for a missing photo | The key really does not exist | 404 and that tile is empty, the page does not break | E17 |

### 4.3 Request counts
| Action | Requests | Components | Evidence |
| --- | --- | --- | --- |
| First album open | 5 | config 1, list 1, bundle 3 | E11, E8 |
| Re-open from the same device | 1 | list only, because the bundle is cached as immutable for one year | E11, E17 |

Three bundles for 15 photos rather than 2, because `BUNDLE_MAX` is 8 but the Worker also cuts a bundle
at the 620 KB per-response budget, and the client re-requests only the photos that have not arrived
yet (E17). The third bundle is therefore small.

## 5. SEQ-02 Upload One Photo

### 5.1 Diagram

```mermaid
sequenceDiagram
  participant G as Guest browser
  participant W as Worker
  participant U as UploadGuard
  participant R as R2

  G->>G: prepPhoto decodes HEIC to JPEG when the browser cannot read it
  G->>G: resize the long edge to 2048 or 1600 px and re-encode
  G->>G: strip EXIF and GPS with stripJpegMeta or by re-encoding
  G->>G: build a 360 px thumbnail
  G->>G: guest reviews in the pre-send strip, nothing has been sent yet
  G->>W: POST /api/upload?e&id&kind=photo&ext=jpg&name
  W->>W: expired, authOk, uploadClosed, kind, id, ext, content-type, content-length
  alt Declared type is not a photo or video
    W-->>G: 415 bad_type
  else No content-length
    W-->>G: 411 length_required
  else Larger than the ceiling for that kind
    W-->>G: 413 too_large with limitBytes
  else Passes the header checks
    W->>W: sniffBody reads the first 32 bytes with tee and does not buffer the whole file
    alt Actual type does not match kind
      W-->>G: 415 bad_type with sniffed
    else Actual type correct
      W->>U: POST /check ip, max 2000, windowS 300
      alt Over the rate
        U-->>W: 429
        W-->>G: 429 too_fast with retry-after 60
      else Within the rate
        W->>U: POST /check op videoRoom size when kind is video
        alt kind is video and the budget is short
          U-->>W: 507
          W-->>G: 507 video_full with limitMb 4000
        else Budget is enough or the file is a photo
          W->>R: put m/id.ext with onlyIf if-none-match *
          alt Key already present
            R-->>W: null
            W-->>G: 412 precondition_failed
          else Write succeeded
            R-->>W: object with etag
            W-->>G: 200 ok, key, url
            opt kind is video
              W->>U: POST /check op addVideo size
            end
          end
        end
      end
    end
  end
  G->>W: POST /api/upload kind=thumb or kind=poster
  W-->>G: 200 ok, or the same error codes as the original
```

### 5.2 Steps and failure paths
| Step | Request or action | Failure path | Status code or behaviour | Evidence |
| --- | --- | --- | --- | --- |
| 1 | `prepPhoto` decodes the file | A HEIC that cannot be converted, or a file the browser cannot read | Rejected on the device with a message, no request | E17, E1 |
| 2 | Resize and re-encode | A re-encoded file larger than the original | The original file is kept because of a safety net in the code | E17 |
| 3 | Strip EXIF and GPS | A file whose metadata cannot be extracted | Uses the re-encoded file, which carries no metadata with it | E5, NFR-08 |
| 4 | `POST /api/upload` for the original | Expired, wrong event code, uploads closed, wrong kind or id or ext | 410 `expired`, 403 `bad_code`, 410 `upload_closed`, 400 `bad_kind` or `bad_id` or `bad_ext` | E17 |
| 5 | Check the request headers | content-type is not image or video, no content-length | 415 `bad_type`, 411 `length_required` | E5, E17 |
| 6 | Check the size from content-length | Photo above 12 MB or video above 80 MB | 413 `too_large` with `limitBytes` | E18 |
| 7 | `sniffBody` on the first 32 bytes | The real bytes do not match the kind, for example a txt renamed | 415 `bad_type` with `sniffed`, and nothing is written to R2 | E5, NFR-07 |
| 8 | `allowUpload` through GUARD | Over 2,000 per 5 minutes per IP, or GUARD down | 429 `too_fast` with `retry-after` 60, or fail-open when GUARD is down | E5, E8 |
| 9 | `BUCKET.put` create-only | Duplicate key because another guest holds the same id | 412 `precondition_failed`, and the client treats it as already present and does not resend | E17, NFR-06 |
| 10 | `BUCKET.put` when the account is full | R2 refuses because there is no space | 507 `storage_full`, not 412, because it is not a duplicate id | E17 |
| 11 | `POST /api/upload` for the thumbnail or poster | Type does not match the list for `kind=thumb` or `kind=poster` | 415 `bad_type` | E17 |
| 12 | `videoRoom` budget before writing | The 4,000 MB budget is not enough for this file | 507 `video_full`, and photos still upload as normal | E5, E8 |
| 13 | Network drops mid upload | The request does not finish, or times out | The file stays in the IndexedDB queue and is resent under the same id, so no duplicate photo appears | E12, FR-13 |

### 5.3 Request counts
| Action | Requests | Components | Evidence |
| --- | --- | --- | --- |
| Upload 1 photo | 2 | 1 original and 1 thumbnail | E11 |
| Upload 1 clip | 2 | 1 clip and 1 poster | E11 |

Two requests rather than one, because the thumbnail is sent separately so that a tile in the album
page does not have to download the original (E17). If the second request fails, the original is
still there, and `groupObjects` hides the item until it is complete (E1).

## 6. SEQ-03 Open a Page of 15 Photos

### 6.1 Diagram

```mermaid
sequenceDiagram
  participant G as Guest browser
  participant W as Worker
  participant R as R2

  G->>W: GET /api/list?e=CODE or with a cursor
  W->>R: list prefix m/ limit 180 include customMetadata
  R-->>W: one page of objects, about 60 photos
  W->>W: groupObjects
  alt Daily read budget exhausted
    W-->>G: 429 too_busy
  else Normal
    W-->>G: 200 items, cursor, count
  end
  G->>G: keep items as a buffer and display the first 15 photos
  loop Request thumbnails 8 keys at a time
    G->>W: GET /api/page?e=CODE&k=key1,...,key8
    W->>R: get several keys at once
    R-->>W: thumbnail bytes for each key
    W->>W: drop any part over 200 KB and stop when the total passes 620 KB
    W-->>G: 200 multipart/mixed, one response
    G->>G: splitParts then create a blob URL per tile
  end
  opt Some thumbnails still missing after four rounds
    G->>W: GET /i/key one photo at a time
    W-->>G: 200 or 404
  end
  alt The bundle fails twice
    G->>G: turn the bundle off and use /i/ per photo for the whole page
  else Normal
    G->>G: render the tiles with guest name and time
  end
  G->>G: press load more when the buffer runs out, which issues one more list
```

### 6.2 Steps and failure paths
| Step | Request or action | Failure path | Status code or behaviour | Evidence |
| --- | --- | --- | --- | --- |
| 1 | `GET /api/list`, once per buffer | Read budget gone, stale cursor, Worker down | 429 `too_busy`, restart at the first page, 500 `server_error` | E17, E5 |
| 2 | `groupObjects` | The original arrived but the thumbnail has not | The item is hidden until complete, no broken tile is shown | E17, E1 |
| 3 | Pick the first 15 photos from the buffer | The buffer is empty | An empty state is shown instead | E17 |
| 4 | `GET /api/page`, 8 keys per bundle | No keys, keys over 1,400 characters, read budget gone | 400 `no_keys`, 413 `too_many`, 429 `too_busy` | E17 |
| 5 | Worker trims the bundle to the byte budget | Any part over 200 KB, or the total over 620 KB | That part is not sent, and the client re-requests only what is missing in the next round | E17 |
| 6 | `splitParts` in the browser | Boundary missing or the bundle empty | It throws, and after two failures the bundle is switched off and `/i/` is used per photo for the whole page | E17 |
| 7 | `GET /i/<key>` for a missing photo | The key really does not exist | 404 and that tile is empty | E17 |
| 8 | Render the tiles | The thumbnail is late | The guest name and time are painted first and the image is filled in when the blob is ready | E9, E6 |

### 6.3 Request counts
| Action | Requests | Components | Evidence |
| --- | --- | --- | --- |
| A page of 15 photos | 4 | list 1 and bundle 3 | E11, E8 |
| Re-open from the same device | 1 | list only, because `/api/page` is immutable for one year | E11, E17 |

A page of 15 photos takes 4 requests instead of 15, because `<img>` cannot fetch several files at
once, while `/api/page` packs the thumbnails into one response (E11). The 4 was measured in
production and is the same number [PROCESS-FLOWS](PROCESS-FLOWS.md) section 7 uses, so the two can be
cited together.

## 7. SEQ-04 Build and Download the Thank-you Card

### 7.1 Diagram

```mermaid
sequenceDiagram
  participant G as Guest browser

  G->>G: open the card tab, ensureCard
  G->>G: load the card frames and couple images from static assets through ASSETS
  G->>G: document.fonts.load for the four Sarabun weights
  alt The font cannot load
    G->>G: paint with a fallback font, the card does not fail
  else Font ready
    G->>G: measure the text lines with the real font
  end
  G->>G: measureFrame finds the image area of the chosen frame
  G->>G: paintCard on a 1240x1748 canvas
  G->>G: the guest picks one of six frames and Thai or English
  G->>G: downloadCard calls toBlob as image/png
  alt iOS and navigator.canShare present
    G->>G: navigator.share opens the share sheet
    opt The user cancels or share fails
      G->>G: open the blob URL in a new tab and ask for a long press to save
    end
  else No navigator.share or not iOS
    G->>G: create an anchor with download and click it
    opt The in-app chat browser refuses the click
      G->>G: no file is saved and no failure message comes from the system
    end
  end
```

### 7.2 Steps and failure paths
| Step | Request or action | Failure path | Status code or behaviour | Evidence |
| --- | --- | --- | --- | --- |
| 1 | Open the card tab and load the decorative files | The decorative files cannot load | The card is painted without a frame, but still yields a PNG | E17 |
| 2 | `document.fonts.load` for four weights | The font is blocked or the network drops | Painted with a fallback font, so lines may wrap differently from the design | E17 |
| 3 | `measureFrame` | The image area cannot be read from the frame | Falls back to the values measured from the template | E17 |
| 4 | `paintCard` on a 1240x1748 canvas | `getContext` returns null | Nothing is painted and the download button does nothing | E17 |
| 5 | Pick one of six frames and one of two languages | localStorage unavailable | Uses the defaults, frame f1 and Thai | E17, FR-11 |
| 6 | `toBlob` as `image/png` | The blob is empty | No file is downloaded | E17 |
| 7 | `navigator.share` on iOS | The user cancels, or canShare refuses | The blob URL opens in a new tab with a message to long press to save | E17 |
| 8 | anchor `download` when there is no `navigator.share` | The in-app chat browser does not accept the click | No file, and no notification from the system | E17, E16 |

### 7.3 Observations

- The card produces no request that enters the Worker at all, because everything is painted on the
  device from static assets (E17). There are therefore no status codes in this table.
- The 1240x1748 size, the six frames and the six sets of greeting text are constants in the code,
  not values the user sets (E17, FR-11).
- The three-layer fallback is, in order, the share sheet, the blob URL in a new tab, and the
  `download` anchor (E17). Three layers exist because each in-app chat browser accepts a different
  method (E16).

## 8. SEQ-05 One Archive Run to Google Drive

### 8.1 Diagram

```mermaid
sequenceDiagram
  participant C as Cron trigger
  participant W as Worker
  participant L as SyncLock
  participant R as R2
  participant D as Google Drive

  C->>W: scheduled every 15 minutes
  alt No DRIVE_FOLDER_ID or refresh token
    W->>W: run ends, no external request
  else Configuration complete
    W->>L: acquire ttl 900
    alt The previous run still holds the lock
      L-->>W: acquired false with remaining
      W->>W: skipped locked, no overlapping work
    else Lock obtained
      L-->>W: acquired true
      W->>R: list synced/ and failed/ to find markers
      R-->>W: the set of keys that already have a marker
      W->>R: list m/ 180 objects at a time
      R-->>W: objects and cursor
      W->>W: skip keys that already have a marker and skip -t and -p
      W->>W: take at most 24 keys
      opt Fewer than SYNC_MIN_BATCH
        W->>W: skipped below_threshold
      end
      loop Once per file, at most 24 files
        W->>D: POST token with the refresh token when the cache has expired
        D-->>W: access token
        W->>R: get the object bytes
        R-->>W: body as a stream
        W->>D: POST resumable start with name and folder id
        D-->>W: upload location
        W->>D: PUT the bytes to that location
        alt Drive confirms
          D-->>W: 200 with file id
          W->>R: put synced/key, 0 bytes, with driveId
        else Drive refuses or times out
          D-->>W: 4xx or 5xx
          W->>R: put failed/key when SYNC_ON_FAIL is skip
        end
      end
      W->>R: put state/last-failed.json when any file failed
      W->>L: release
      W-->>C: pushed, bytes, failed, pending, left
    end
  end
```

### 8.2 Steps and failure paths
| Step | Request or action | Failure path | Status code or behaviour | Evidence |
| --- | --- | --- | --- | --- |
| 1 | `scheduled` every 15 minutes | `DRIVE_FOLDER_ID` or the secret not yet set | The run ends with no external request | E18, E17 |
| 2 | Ask `SyncLock` for the lock | The previous run still holds the lock | `skipped: locked` with the seconds remaining | E17 |
| 3 | Ask `SyncLock` for the lock | The Durable Object is down or unreadable | Continues fail-open, archiving does not stop | E17, NFR-04 |
| 4 | `list m/` 180 objects at a time | A very long listing | Loops on the cursor until enough candidates are collected | E17 |
| 5 | Drop keys that have a marker and variants that are derived | `SYNC_MIN_BATCH` not yet reached | `skipped: below_threshold` | E17 |
| 6 | Request an access token | The refresh token expired or was revoked | Every file in the run fails and no marker is written, so `pending` grows | E14 |
| 7 | Upload 24 files as resumable | Drive answers 503 or drops the connection | `failed/<key>` is written when `SYNC_ON_FAIL=skip` and `state/last-failed.json` is recorded | E17 |
| 8 | Write the `synced/<key>` marker | The marker cannot be written | The file stays in `pending` and the next run uploads it again. The worst case is a duplicate, never a loss | E17 |
| 9 | Release the lock | The release fails | The 900 second TTL releases it | E17 |
| 10 | Set `limit` above the ceiling | The caller sends a value above 24 | Clamped at `SYNC_MAX_PER_RUN`, which is 24 | E17 |

### 8.3 Request budget per run
| Item | Value | Source |
| --- | --- | --- |
| Files per run (files) | 24 | E17 |
| Subrequests per file | 2 | One R2 read and one Drive upload |
| Subrequests for the whole run | About 49 | 24 times 2 plus one token request |
| Subrequest ceiling per invocation | 50 | C-03, E17 |
| Runs per day (runs) | 96 | cron every 15 minutes |
| Maximum files per day (files) | 960 (Free) / 2,304 (Paid) | 10 or 24 files times 96 |
| Measured time for 24 files (seconds) | 20.4 | `docs/DRIVE-TOKEN.md` section Timing, measured |

The number 24 does not come from an arbitrary choice. It comes from the free plan's 50 subrequest
ceiling and the fact that one file takes two subrequests (E17). Raising that ceiling therefore
requires buying a Paid plan first; it is not a config change.

## 9. Request Summary for All Five Paths
| Path | Action | Requests | Components | Evidence |
| --- | --- | --- | --- | --- |
| SEQ-01 | First album open | 5 | config 1, list 1, bundle 3 | E11, E8 |
| SEQ-01 | Re-open | 1 | list 1 | E11 |
| SEQ-02 | Upload a photo | 2 | original 1, thumbnail 1 | E11 |
| SEQ-03 | A page of 15 photos | 4 | list 1, bundle 3 | E11, E8 |
| SEQ-04 | Build and download the card | 0 | All painted on the device | E17 |
| SEQ-05 | One archive run | 10 (Free) / 24 (Paid) files | 4 subrequests per file out of 50 | E17 |

This set of numbers must agree with [PROCESS-FLOWS](PROCESS-FLOWS.md) section 7 and with NFR-01 to
NFR-03 in [SRS](../02-requirements/SRS.md). Whenever one of these documents is edited, the other must
be edited at the same time.

## 10. Limitations of the Diagrams

- The service worker and shell cache that make a re-open faster are not shown, because they do not
  change the number of requests entering the Worker.
- The three retries with backoff of the offline queue are not shown, because they are already in
  [PROCESS-FLOWS](PROCESS-FLOWS.md).
- The access token cache inside the isolate, which means a token request does not happen for every
  file, is not shown.
- Static assets of every kind are not shown, because they are not counted as Worker requests (E11).
- The request numbers belong to the normal path and exclude retries when the network drops, which are
  measured separately in E12 and E15.

## 11. References
| Document | Relationship |
| --- | --- |
| [PROCESS-FLOWS](PROCESS-FLOWS.md) | The role-level processes these diagrams break down into requests |
| [C4-ARCHITECTURE](C4-ARCHITECTURE.md) | The components that appear as participants in the diagrams |
| [DATA-MODEL](DATA-MODEL.md) | The keys and metadata each request reads or writes |
| [DFD-PRIVACY](DFD-PRIVACY.md) | The personal data that flows on each path |
| [API-CONTRACT](../04-design/API-CONTRACT.md) | The contract of every endpoint that is called |
| [SRS](../02-requirements/SRS.md) | The FR and NFR these paths have to satisfy |
| [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) | Canonical IDs and the locked key numbers |
| E5 `docs/SECURITY.md` | Headers, file checks, limiters, video budget |
| E8 `docs/CAPACITY-RESULTS.md` | Load results and the real ceilings |
| E11 `docs/QUOTA-OPTIONS.md` | The request model and where 5, 4 and 1 requests come from |
| E14 `docs/RETENTION.md` | The two clocks and the deletion sequence |
| E17 `src/worker.js` | route, guard, bundle, sync lock and sync batch |
| E18 `wrangler.toml` | bindings, cron and file ceilings |
| `docs/DRIVE-TOKEN.md` | The measured time to archive 24 files and the symptom when the token expires |
| `docs/GOOGLE-DRIVE.md` | Archive principles, markers and Drive setup |
