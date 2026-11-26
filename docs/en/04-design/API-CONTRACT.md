# API Contract: shared-album

> The contract of all eight Worker endpoints, with the authentication model, the status codes actually
> used, the caps enforced in code, and the header table every response must carry.

## 1. Document Control
| Item | Detail |
| --- | --- |
| Document code | D-16 |
| Document name | API Contract |
| Version | 1.0 |
| Date prepared | 25 November 2026 |
| Prepared by | Business Analyst / System Analyst (owner of the work) |
| Approved by | Host (Product Owner, SH-01), signature pending |
| Status | Complete 1.0 |
| Related documents | [UI-WIREFRAMES](UI-WIREFRAMES.md), [ADR](ADR.md), [DATA-MODEL](../03-modeling/DATA-MODEL.md), [C4-ARCHITECTURE](../03-modeling/C4-ARCHITECTURE.md), [SECURITY](../../SECURITY.md) |

## 2. Purpose and Scope

This document answers the question "what does each endpoint accept, what does it return, how can it
fail, and which cap is attached to it", so that the screen side, the test side and whoever maintains
the system next use one set of agreements.

Scope: the eight endpoints declared in `route()` in `src/worker.js`, the authentication model, the
shared error envelope, the status codes the code actually uses, the cap table and the header table.

Out of scope: the key structure and metadata on R2 (in [DATA-MODEL](../03-modeling/DATA-MODEL.md)),
the call order step by step (in SEQUENCE-DIAGRAMS), the reasoning behind the decisions (in
[ADR](ADR.md)), and Google's external endpoints (Drive and token), which this document mentions only
as a side effect of `/api/sync`.

The principle for reading this document: every row in the status tables comes from code or from a
test, and no code was added because it "ought to exist". If the code never returns a code, this
document does not list it.

## 3. Base URL and Authentication Model
| Item | Value | Evidence |
| --- | --- | --- |
| Base URL (development) | `http://127.0.0.1:8787` from `npx wrangler dev --port 8787` | E3 |
| URL the guest opens | `/?e=<event code>` | E3 |
| Base URL (production) | Not set yet, because the worker name and the bucket are placeholders in this fork | E3 |
| Data format | JSON (`content-type: application/json; charset=utf-8`), except `/api/upload`, which takes raw bytes, and `/api/page`, which answers `multipart/mixed` | E17 |
| Secret storage | `wrangler secret put` and a gitignored `wrangler.prod.toml` | E18 |
| Cookies | None | E5 |
| Session | None | E5 |

The model has three kinds of credential holder.
| Holder | What it holds | Sent in | Used on | Evidence |
| --- | --- | --- | --- | --- |
| Guest | The event code in the query string `?e=` | Every guest request | `/api/config`, `/api/upload`, `/api/list`, `/api/page`, `/i/<key>` | E17 `authOk()` |
| Archive operator | `SYNC_TOKEN` in the `x-sync-token` header | Header | `/api/sync`, `/api/limits` | E5, E17 |
| Purge operator | The same `SYNC_TOKEN` value, sent in the `x-purge-token` header | Header | `/api/purge` | E17 `handlePurge()` |

Details that matter

- `authOk()` compares the event code at equal length and walks it character by character with XOR
  (constant-time-ish). If `EVENT_CODE` is not set, the system is open to everyone, which is the
  behaviour used on the development machine (E17).
- The operator token travels in a header rather than the query string, because a query string lands in
  logs and history (E5). The move from query to header happened in the audit of 2026-11-20 (E5).
- There is no CSRF token because there are no cookies and no session; every write request must carry
  the event code in the query string (E5).
- `/i/<key>` does not check the event code, because it reads media bytes and the check would add work
  to every thumbnail (a known gap, recorded in [SECURITY](../../SECURITY.md)) (E5).

## 4. Shared Error Envelope and the Status Codes Actually Used

### 4.1 Error Envelope

The main shape is `{ "error": "<code>" }`, where `<code>` is a short string the screen uses to pick a
message (`errorInfo()` in `public/app.js`). Some cases carry an extra field that states the way out.

```json
{ "error": "too_large", "limitBytes": 12582912 }
```

Two exceptions matter.

1. `/api/config`, `/api/list` and `/api/page` answer **410** with `{ "expired": true }` and no `error`
   key, because this state is not a fault of the request but a condition of the album.
2. `/i/<key>` answers with short text (`Bad key`, `Not found`, `Method not allowed`, `Bad range`),
   because it is a binary path the browser calls directly and the app code never sees.

A 5xx never exposes internal text: `route()` catches every exception and answers
`{ "error": "server_error" }`, while the stack goes to `console.error` for the operator to read with
`wrangler tail` (E5, E17).

### 4.2 Status Code Table
| Code | Meaning in this system | Raised at | Example body | Evidence |
| --- | --- | --- | --- | --- |
| 200 | Success, with a body | Every path | `{ "ok": true }` | E17 |
| 204 | Success, no body | `OPTIONS` on every path (preflight) | No body | E17 `fetch()` |
| 206 | Partial success | `/i/<key>` when a usable `Range` is present | No JSON body | E17 `handleMedia()` |
| 400 | A parameter or the body is invalid | upload, page, sync, purge, media | `bad_id`, `bad_kind`, `bad_ext`, `no_keys`, `bad_json`, `delete_needs_confirm`, `no_ids`, `cleanup_needs_prefix_and_confirm` | E17 |
| 403 | The event code or the token did not pass | config, upload, list, page, sync, purge, limits | `bad_code`, `forbidden` | E17 |
| 404 | The object or the path was not found | `/i/<key>`, an unknown path | `Not found` | E17 |
| 405 | The method is not one of those supported | purge (not POST), `/i/<key>` (not GET/HEAD) | `method`, `Method not allowed` | E17 |
| 409 | The bucket is too empty to have a key to measure | limits | `empty_bucket` | E17 |
| 412 | The key already exists (the `If-None-Match` precondition failed) | upload | `precondition_failed` | E17, E5 |
| 410 | The album is closed, or upload has closed | config, list, page, upload, `/i/<key>` | config, list, page: `{ "expired": true }`; upload and `/i/`: `{ "error": "expired" }`; upload after `UPLOAD_UNTIL`: `upload_closed` | E17 |
| 411 | No `content-length` | upload | `length_required` | E17 |
| 413 | The file or the request exceeds a cap | upload, page | `too_large`, `too_many` | E17 |
| 415 | The declared type does not match, or the real bytes are not an image | upload | `bad_type` | E17, E5 |
| 416 | The byte range falls outside the object | `/i/<key>` | `content-range: bytes */<size>` | E17 |
| 429 | A temporary cap was exceeded | upload, list, page | `too_fast`, `too_busy`, `guest_limit`, `too_many_attempts` with `retry-after` | E17, E5 |
| 500 | An unexpected error | Any path that throws | `server_error` | E17 |
| 502 | The external endpoint (Google) did not answer successfully | sync | `list_failed`, `delete_failed`, `cleanup_failed`, `folder_failed`, `sync_failed` | E17 |
| 503 | A required secret is not configured | sync, purge | `sync_not_configured`, `drive_folder_missing`, `purge_not_configured` | E17 |
| 507 | Storage or budget is exhausted | upload | `storage_full`, `video_full` | E17, E5 |

Codes this system never uses, and which should not be tested for: 201, 202, 301, 302, 304, 401,
418, 422, 451, 501, 504 (none appear in `src/worker.js`).

## 5. Endpoint Summary
| # | Method | Path | Credential holder | Job | Requirements |
| --- | --- | --- | --- | --- | --- |
| 1 | GET | `/api/config` | Event code | Event details and file caps | FR-01, FR-14, FR-17 |
| 2 | POST | `/api/upload` | Event code | Store one file in R2 | FR-03, FR-04, FR-06, FR-13 |
| 3 | GET | `/api/list` | Event code | Media list with a pagination cursor | FR-08, FR-09, BR-07 |
| 4 | GET | `/api/page` | Event code | Bundle several thumbnails into one answer | NFR-01, NFR-02 |
| 5 | GET, POST | `/api/sync` | `x-sync-token` | Trigger and inspect the archive to Google Drive | FR-15 |
| 6 | POST | `/api/purge` | `x-purge-token` | Delete objects in batches | FR-16 |
| 7 | GET | `/api/limits` | `x-sync-token` | Measure the real subrequest cap of the account | FR-16 |
| 8 | GET, HEAD | `/i/<key>` | None (byte reads) | Serve object bytes, with Range support | FR-08, FR-10 |

## 6. Endpoint Detail

### 6.1 GET /api/config

Returns the event details and the file caps, so the screen knows whether upload is open, how large a
file may be, and when the album closes.
| Item | Value |
| --- | --- |
| Query | `e` (event code) |
| Cache | `public, max-age=600`, because the values change only on deploy |
| Checked first | Expiry (`EXPIRES_AT`), event code |

Request

```text
GET /api/config?e=demo-code
```

Response 200

```json
{
  "title": "The Shared Album",
  "names": "Demo Couple",
  "date": "2027-02-14",
  "expiresAt": "2027-03-31T23:59:59+07:00",
  "uploadUntil": "2027-02-21T23:59:59+07:00",
  "canUpload": true,
  "maxPhotoMb": 12,
  "maxVideoMb": 80,
  "allowMov": false
}
```
| Status | Condition | Body |
| --- | --- | --- |
| 200 | Normal | As in the example |
| 403 | `e` does not match `EVENT_CODE` | `{ "error": "bad_code" }` |
| 410 | Past `EXPIRES_AT` | `{ "expired": true }` |
| 500 | An unexpected exception | `{ "error": "server_error" }` |

`canUpload` is `false` once `UPLOAD_UNTIL` has passed, and the screen uses that value to lock the
buttons without comparing dates itself. `allowMov` stays off because HEVC clips from an iPhone do not
play on Chromium (E17, P-03). Status evidence: TC-01 (P10 to P13).

### 6.2 POST /api/upload

Takes the raw bytes of a single file and stores them in R2, create-only.
| Item | Value |
| --- | --- |
| Query | `e`, `id`, `kind`, `ext`, `name`, `frame` |
| Required headers | `content-type: image/*` or `video/*`, `content-length` |
| Body | The file bytes, not multipart |
| Cache | `no-store` |

Parameters
| Name | Rule | Default | Evidence |
| --- | --- | --- | --- |
| `id` | `^[a-z0-9-]{8,40}$`, lowercase only | None, required | E17 |
| `kind` | One of `photo`, `thumb`, `video`, `poster` (the keys of `SUFFIX`) | None, required | E17 `lib.js` |
| `ext` | 1 to 5 letters or digits | `jpg` | E17 |
| `name` | Guest name, truncated at 40 characters | `Guest` | E17, BR-01 |
| `frame` | `v0` to `v6`, anything else is treated as an empty string | Empty | E4, E17 |

Byte types accepted per `kind` (checked from the first 32 bytes, never from the header)
| kind | Types that pass | Types that get 415 |
| --- | --- | --- |
| `photo` | jpeg, png, webp, heic | Everything else |
| `thumb` | jpeg, png, webp | heic, mp4, webm |
| `poster` | jpeg, png | webp, mp4 |
| `video` | mp4, webm | heic, jpeg, png |

Request

```text
POST /api/upload?e=demo-code&id=1730000000000-a1b2c3d4&kind=photo&ext=jpg&name=Guest
content-type: image/jpeg
content-length: 512000

<409,345 bytes of JPEG>
```

Response 200

```json
{ "ok": true, "key": "m/1730000000000-a1b2c3d4.jpg", "url": "/i/m/1730000000000-a1b2c3d4.jpg" }
```
| Status | Condition | Body |
| --- | --- | --- |
| 200 | Write succeeded | `{ ok, key, url }` |
| 400 | `kind` is not in the list | `{ "error": "bad_kind" }` |
| 400 | `id` does not match the pattern | `{ "error": "bad_id" }` |
| 400 | `ext` is empty or longer than 5 | `{ "error": "bad_ext" }` |
| 403 | The event code did not pass | `{ "error": "bad_code" }` |
| 405 | Not a POST | `{ "error": "method" }` |
| 412 | The key already exists (`if-none-match: *` did not pass) | `{ "error": "precondition_failed" }` |
| 410 | Past `EXPIRES_AT` | `{ "error": "expired" }` |
| 410 | Past `UPLOAD_UNTIL` | `{ "error": "upload_closed", "uploadUntil": "..." }` |
| 411 | No `content-length` | `{ "error": "length_required" }` |
| 413 | `content-length` exceeds 12 MB (image) or 80 MB (video) | `{ "error": "too_large", "limitBytes": 12582912 }` |
| 415 | `content-type` does not start with `image/` or `video/` | `{ "error": "bad_type" }` |
| 415 | The real bytes do not match an allowed type | `{ "error": "bad_type", "sniffed": "unknown" }` |
| 429 | Over 2,000 requests per 5 minutes per IP | `{ "error": "too_fast", "retryAfter": 60 }` |
| 507 | The 4,000 MB video budget is full | `{ "error": "video_full", "limitMb": 4000 }` |
| 507 | R2 has no space, or `SIMULATE_STORAGE_FULL=1` is set | `{ "error": "storage_full" }` |
| 500 | An unexpected exception | `{ "error": "server_error" }` |

The check order in the code is method, expiry, event code, upload closed, kind, id, ext, declared
type, length, size, real bytes, rate limit, video budget, and only then the object write (E17). The
order matters for testing, because a request that is wrong in two ways gets the code of the check that
runs first.

`url` comes from `mediaUrl()`: `/i/<key>` when `PUBLIC_MEDIA_BASE` is not set, and another domain when
it is (E17 `lib.js`). The client must therefore use the value it is given and must not build the URL
itself. Status evidence: TC-03, TC-04, TC-05, TC-08, TC-24.

### 6.3 GET /api/list

Returns the grouped media list, newest first, with a cursor for the next page.
| Item | Value |
| --- | --- |
| Query | `e`, `cursor` (optional) |
| Objects per page | 180 (`PAGE_OBJECTS`), which works out at roughly 60 to 90 entries |
| Cache | `no-store`, because the list changes every time someone uploads |

Request

```text
GET /api/list?e=demo-code
GET /api/list?e=demo-code&cursor=<cursor from the previous answer>
```

Response 200

```json
{
  "items": [
    {
      "id": "1730000000000-a1b2c3d4",
      "ts": 1730000004210,
      "guest": "Guest",
      "type": "photo",
      "size": 409345,
      "frame": "",
      "url": "/i/m/1730000000000-a1b2c3d4.jpg",
      "thumb": "/i/m/1730000000000-a1b2c3d4-t.jpg"
    }
  ],
  "cursor": "AbC123...",
  "count": 1
}
```
| Field | Type | Unit | Meaning |
| --- | --- | --- | --- |
| `id` | string | None | The id the client created (reversed timestamp) |
| `ts` | number | ms (epoch) | The real upload time, read from `customMetadata.ts` |
| `guest` | string | None | The guest name, or `Guest` |
| `type` | string | None | `photo` or `video` |
| `size` | number | bytes | Size of the original file |
| `frame` | string | None | `v0` to `v6`, or an empty string |
| `url` | string | None | Where to read the original file |
| `thumb` | string | None | Where to read the thumbnail, or the video poster |
| Status | Condition | Body |
| --- | --- | --- |
| 200 | Normal | As in the example |
| 403 | The event code did not pass | `{ "error": "bad_code" }` |
| 410 | Past `EXPIRES_AT` | `{ "expired": true }` |
| 429 | Over the budget of 40,000 reads per day (UTC) | `{ "error": "too_busy" }` with `retry-after` |
| 500 | An unexpected exception | `{ "error": "server_error" }` |

A deliberate behaviour: if an old cursor no longer works after the bucket changed (error 10023), the
system fetches the first page again instead of answering 500, because the guest wants a list and not
an error code (E17). `cursor` is `null` when the pages run out, so the screen can stop asking at once.
Status evidence: TC-02, TC-07.

### 6.4 GET /api/page

Bundles several thumbnails into one answer, to cut the number of requests per album open.
| Item | Value |
| --- | --- |
| Query | `e`, `k` (keys separated by commas) |
| Maximum keys | 8 (`BUNDLE_MAX`) |
| Maximum length of `k` | 1,400 characters |
| Cap per part | 200 KB (`MAX_PART_BYTES`) |
| Cap for the whole answer | 620 KB (`MAX_TOTAL_BYTES`) |
| Cache | `public, max-age=31536000, immutable`, because the URL carries the keys |

Request

```text
GET /api/page?e=demo-code&k=m/1730000000000-a1b2c3d4-t.jpg,m/1730000000005-b2c3d4e5-t.jpg
```

Response 200 (`multipart/mixed`), each part with its own `x-key`

```text
--album9f2c1d4e5a6b7c8d
content-type: image/jpeg
x-key: m/1730000000000-a1b2c3d4-t.jpg

<JPEG bytes>
--album9f2c1d4e5a6b7c8d
content-type: image/jpeg
x-key: m/1730000000005-b2c3d4e5-t.jpg

<JPEG bytes>
--album9f2c1d4e5a6b7c8d--
```
| Status | Condition | Body |
| --- | --- | --- |
| 200 | At least one usable part | `multipart/mixed` |
| 400 | No key passed the pattern | `{ "error": "no_keys" }` |
| 403 | The event code did not pass | `{ "error": "bad_code" }` |
| 410 | Past `EXPIRES_AT` | `{ "expired": true }` |
| 413 | `k` is longer than 1,400 characters | `{ "error": "too_many" }` |
| 429 | Over the daily read budget | `{ "error": "too_busy" }` |
| 500 | An unexpected exception | `{ "error": "server_error" }` |

A skipped part disappears quietly and does not fail the whole answer: a key that is not in the
bucket, a file larger than 200 KB (which means it is not a thumbnail), and any part that would push
the total past 620 KB. The screen side must therefore keep a fallback to `/i/<key>` per image when a
part is missing (E17). This rule is what makes "15 images from 15 requests down to 4" true (E11).
Status evidence: TC-10.

### 6.5 GET and POST /api/sync

Triggers one archive round or reads archive state. The code does not check the method, so it accepts
both GET and POST. The case study table in section 6.4 says 405, but `handleSync()` has no path that
answers 405, so this document does not list one.
| Item | Value |
| --- | --- |
| Required header | `x-sync-token: <SYNC_TOKEN>` |
| Modes | See the mode table below |
| Cache | `no-store` |
| Budget per round | At most 24 files (`SYNC_MAX_PER_RUN`), further limited by the plan's subrequest budget: 10 files on Free (ceiling 50) or 24 on Paid (`SYNC_SUBREQUEST_BUDGET=10000`), which is 960 or 2,304 files per day |

Modes of `/api/sync`
| Query | What it does | Success answer |
| --- | --- | --- |
| None | One archive round, capped by `limit`, with a mutex | `{ pushed, bytes, concurrency, failed, errors, mode, minBatch, pending, scanned, marked, left }` |
| `limit=1..24` | Sets the number of files per round | Same as above |
| `force=1` | Skips the `SYNC_MIN_BATCH` threshold | Same as above |
| `dry=1` | Counts the backlog without sending | `{ dry: true, marked, pending, scanned, minBatch, wouldPush }` |
| `failed=1` | Reads the most recent failure list | The file `state/last-failed.json`, or `{ failed: [], note }` |
| `list=1` | Reads the file names in the Drive folder | `{ ok: true, count, files }` |
| `deleteIds=<ids>&confirm=yes` | Deletes Drive files by id | `{ deleted, errors }` |
| `cleanup=1&prefix=<p>&confirm=yes&limit=1..25` | Deletes Drive files whose names start with the prefix | `{ deleted, found, errors }` |
| `folder=1&name=<name>` | Creates the destination folder | `{ ok: true, id, name, link }` |
| `diag=1` | Checks the credential wiring with masked values | Masked fields plus the token exchange result |

Request

```text
GET /api/sync?dry=1
x-sync-token: <SYNC_TOKEN>
```

Response 200 (dry run)

```json
{ "dry": true, "marked": 1200, "pending": 96, "scanned": 180, "minBatch": 1, "wouldPush": true }
```
| Status | Condition | Body |
| --- | --- | --- |
| 200 | Success, or skipped because another round holds the lock | The result, or `{ skipped: "locked", remaining }`, `{ skipped: "below_threshold", ... }` |
| 400 | `deleteIds` without `confirm=yes` | `{ "error": "delete_needs_confirm" }` |
| 400 | `deleteIds` leaves no id that passes the pattern | `{ "error": "no_ids" }` |
| 400 | `cleanup=1` but the prefix is shorter than 4 characters, or there is no confirm | `{ "error": "cleanup_needs_prefix_and_confirm" }` |
| 403 | The token does not match | `{ "error": "forbidden" }` |
| 502 | Google did not answer successfully | `{ "error": "list_failed" }`, with the paired codes `delete_failed`, `cleanup_failed`, `folder_failed`, `sync_failed` |
| 503 | `SYNC_TOKEN` is not set | `{ "error": "sync_not_configured" }` |
| 503 | `DRIVE_FOLDER_ID` is not set and `dry=1` was not asked for | `{ "error": "drive_folder_missing" }` |
| 500 | An unexpected exception | `{ "error": "server_error" }` |

`diag=1` never prints a full secret: it shows the first 6 characters, the last 4 and the length
(`mask()`), which is enough to see that a value was truncated or is the wrong type without leaking the
token (E17). `deleteIds` accepts at most 100 ids per call, and `cleanup` at most 25 files per call.
Status evidence: TC-22.

### 6.6 POST /api/purge

Deletes objects in batches, so an album can be cleared with one request per roughly 900 objects
instead of one process per file.
| Item | Value |
| --- | --- |
| Required header | `x-purge-token: <SYNC_TOKEN>` |
| Body | JSON: `keys[]`, or `prefix` + `limit` + `dryRun` |
| Cap per call | 900 keys (`Math.min(900, body.limit)`) |
| Cache | `no-store` |

Request

```json
{ "prefix": "m/1730000000", "limit": 900, "dryRun": true }
```

Response 200 (dry run)

```json
{ "dryRun": true, "wouldDelete": 12, "keys": ["m/1730000000000-a1b2c3d4.jpg", "..."] }
```

Response 200 (real delete)

```json
{ "deleted": 12, "keys": 12 }
```
| Status | Condition | Body |
| --- | --- | --- |
| 200 | Success (deleting zero items still answers 200) | `{ deleted, keys }` |
| 400 | The body is not JSON | `{ "error": "bad_json" }` |
| 400 | Neither `keys` nor `prefix` is present | `{ "error": "keys_or_prefix_required" }` |
| 403 | The token does not match | `{ "error": "forbidden" }` |
| 405 | Not a POST | `{ "error": "method" }` |
| 503 | `SYNC_TOKEN` is not set | `{ "error": "purge_not_configured" }` |
| 500 | An unexpected exception | `{ "error": "server_error" }` |

Deletion runs in batches of 900 keys per `BUCKET.delete()` call, which is the cheapest path on R2
(E17). One caution about the response shape: in `dryRun` mode the `keys` field is a list of keys, but
in real-delete mode the same field is a number, so a script must read the right type.
Status evidence: TC-23.

### 6.7 GET /api/limits

Measures how many subrequests one invocation can actually make on this account, instead of trusting a
figure from the documentation.
| Item | Value |
| --- | --- |
| Required header | `x-sync-token` |
| Query | `n` (1 to 1000, default 60), `mode` (`r2` or `fetch`), `url` (fetch mode only) |
| Cache | `no-store` |

Request

```text
GET /api/limits?n=60
x-sync-token: <SYNC_TOKEN>
```

Response 200 (r2 mode)

```json
{ "attempted": 60, "budget": 60, "error": "", "ms": 412, "key": "m/1730000000000-a1b2c3d4.jpg" }
```

Response 200 (fetch mode)

```json
{ "mode": "fetch", "attempted": 50, "budget": 60, "error": "Too many subrequests", "ms": 3800, "target": "https://www.cloudflare.com/cdn-cgi/trace" }
```
| Status | Condition | Body |
| --- | --- | --- |
| 200 | Measurement finished (either the cap was reached or the requested count was done) | As in the examples |
| 403 | The token does not match, or `SYNC_TOKEN` is not set | `{ "error": "forbidden" }` |
| 409 | The bucket is too empty to have a key to measure | `{ "error": "empty_bucket" }` |
| 500 | An unexpected exception | `{ "error": "server_error" }` |

`fetch` mode accepts only `cloudflare.com` URLs and replaces anything else with the default, because
an endpoint that fetches a caller-supplied URL is an SSRF hole (E5, E17).

### 6.8 GET and HEAD /i/<key>

Serves the bytes of an object from R2 with Range support, so that Safari can play video.
| Item | Value |
| --- | --- |
| Path | `/i/m/<id>.<ext>`, `/i/m/<id>-t.<ext>`, `/i/m/<id>-p.<ext>` |
| Method | GET, HEAD (anything else gets 405 with `allow: GET, HEAD`) |
| Response headers | `etag`, `cache-control: immutable`, `accept-ranges: bytes`, `content-length` |
| Cache | `public, max-age=31536000, immutable` |

Request

```text
GET /i/m/1730000000000-a1b2c3d4-t.jpg
Range: bytes=0-1023
```

Response 206

```text
content-range: bytes 0-1023/48213
content-length: 1024
accept-ranges: bytes
```
| Status | Condition | Body |
| --- | --- | --- |
| 200 | No Range (or a HEAD request) | All bytes, or headers only |
| 206 | A usable Range | The requested byte range |
| 400 | The key does not start with `m/`, or contains `..` | `Bad key` |
| 400 | The Range is malformed | `Bad range` |
| 404 | No such object | `Not found` |
| 405 | Another method | `Method not allowed` with `allow` |
| 410 | Past `EXPIRES_AT` | `{ "error": "expired" }` |
| 416 | The Range falls outside the object | No body, with `content-range: bytes */<size>` |
| 500 | An unexpected exception | `{ "error": "server_error" }` |

Cutting `..` and forcing the `m/` prefix is the path traversal guard on this path (E17).
Status evidence: TC-10.

## 7. Caps Enforced in Code
| Cap | Value | Unit | Enforced at | Result when exceeded | Evidence |
| --- | --- | --- | --- | --- | --- |
| Maximum photo size | 12 | MB | `handleUpload` | 413 `too_large` | E18, BR-04 |
| Maximum video size | 80 | MB | `handleUpload` | 413 `too_large` | E18, BR-04 |
| Maximum pixels per image | 50,000,000 | pixels | `handleUpload` (`imageSize`) | 413 `too_many_pixels` | E17, ASVS 5.2.6 |
| Main uploads per name per day | 300 | files | `UploadGuard` (`guestRoom` reserve, `guestRelease` on failure) | 429 `guest_limit` | E17, ASVS 5.2.4 |
| Wrong code or token per IP | 30 | attempts / 5 minutes | isolate counter (`AUTH_FAIL_MAX`) | 429 `too_many_attempts`, blocked 300 s | E17, ASVS 2.4.1 |
| Video budget for the whole album | 4,000 | MB | `UploadGuard` (`videoRoom`) | 507 `video_full` | E5, BR-05 |
| Thumbnails per `/api/page` answer | 8 | files | `BUNDLE_MAX` | Extra parts are dropped | E17, NFR-02 |
| Size per part in `/api/page` | 200 | KB | `MAX_PART_BYTES` | That part is skipped | E17 |
| Total size of `/api/page` | 620 | KB | `MAX_TOTAL_BYTES` | The part that overflows is dropped | E17 |
| Length of the `k` query | 1,400 | characters | `handlePage` | 413 `too_many` | E17 |
| Reads per day (whole album) | 40,000 | requests | `UploadGuard` (`readRoom`) | 429 `too_busy` | E5 |
| Uploads per IP | 2,000 | requests / 5 minutes | `UploadGuard` | 429 `too_fast` | E5, E8 |
| Files per archive run | 10 (Free) / 24 (Paid) | files | `syncBatchLimit()` | Truncated at the subrequest budget | E17 |
| Archive per day | 960 (Free) / 2,304 (Paid) | files | 10 or 24 files x 96 rounds (cron every 15 minutes) | No side effect | E17 |
| Deletes per purge request | 900 | keys | `handlePurge` | Truncated at 900 | E17 |
| Drive deletes per request | 100 for `deleteIds`, 25 for `cleanup` | ids / files | `handleSync` | Truncated at the cap | E17 |
| Subrequest budget per invocation | 50 | requests | Platform (measured with `/api/limits`) | Google refuses | E10, E17 |
| CPU per invocation | 10 | ms | Platform, free plan | The invocation is cut | C-01, E9 |
| Requests per day for the account | 100,000 | requests | Platform, free plan | The system stops accepting | C-01, E11 |

The numbers tied to this design: the first album open uses 5 requests (originally 17) and a page of
15 images uses 4 (E11, E8). The CPU of `/api/page` measures a median of 4.0 ms and a p90 of 8.0 ms
(E9), which is still below the 10 ms cap but not by much, which is why the byte caps stay in place.

## 8. CORS and Security Headers

### 8.1 CORS

`cors()` in `src/worker.js` adds the same set to every JSON answer and every `/api/page` answer, while
`/i/<key>` gets `access-control-allow-origin` only.
| Header | Value | Note |
| --- | --- | --- |
| `access-control-allow-origin` | `*` | The album is semi-public and uses no cookies, so no credential is sent |
| `access-control-allow-methods` | `GET,POST,OPTIONS` | No PUT, PATCH or DELETE in this contract |
| `access-control-allow-headers` | `content-type` | The operator headers (`x-sync-token`, `x-purge-token`) are not in the list |

A consequence to be aware of: operator tooling must call these endpoints with curl or a script, not
from a browser page, because a preflight that tries to send `x-sync-token` will not pass the
allow-headers list (E17). This is an acceptable side effect, because the product has no operator
screen (see [UI-WIREFRAMES](UI-WIREFRAMES.md) section 3).

### 8.2 Security Headers

`withSecurity()` wraps every Worker response, including errors and 404s. Static assets use
`public/_headers` because they do not pass through the Worker.
| Header | Value | Reason | Evidence |
| --- | --- | --- | --- |
| `content-security-policy` | `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob: https:; media-src 'self' blob: https:; connect-src 'self'; worker-src 'self' blob:; manifest-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'` | The document has no inline script, so `script-src 'self'` is possible; `img-src https:` is open because `PUBLIC_MEDIA_BASE` may point at a custom domain on R2 | E17, E5 |
| `x-content-type-options` | `nosniff` | Uploaded files are served as the type recorded at upload, so the browser must not guess | E5 |
| `referrer-policy` | `strict-origin-when-cross-origin` | The event code sits in the query string, so a full URL must never leave the domain | E5 |
| `x-frame-options` | `DENY` | The same intent as `frame-ancestors 'none'`, for older browsers | E5 |
| `permissions-policy` | `camera=(self), microphone=(self), geolocation=()` | The camera and microphone are needed, the location is not | E5 |
| `strict-transport-security` | `max-age=31536000; includeSubDomains` | The album is HTTPS only | E5 |

A side effect that was checked: the CSP causes no `securitypolicyviolation` while all three tabs are
used, and the fonts still load (the `CSP` scenario in `scripts/venue_sim_test.mjs`, E5).
Status evidence: TC-11.

### 8.3 Cache Policy per Response

Stating the cache on every response is a lesson from production: when it was left unstated, the
browser guessed that it could cache, and a guest who had just uploaded saw the old list come back
(E17).
| Endpoint | Cache-Control | Reason |
| --- | --- | --- |
| `/api/config` | `public, max-age=600` | Changes only on deploy |
| `/api/upload` | `no-store` | The result of a write must never be reused |
| `/api/list` | `no-store` | The list changes every time someone uploads |
| `/api/page` | `public, max-age=31536000, immutable` | The URL carries the keys and thumbnails do not change |
| `/api/sync`, `/api/purge`, `/api/limits` | `no-store` | Operator commands |
| `/i/<key>` | `public, max-age=31536000, immutable` | Objects are never overwritten (create-only) |

### 8.4 HTTP standards and deliberate deviations

This table checks the contract against RFC 9110 (HTTP semantics), RFC 9111 (caching), RFC 4918 (WebDAV) and the Fetch Standard, not against framework habit.

| Topic | Standard | What the standard says | What this system does | Status |
| --- | --- | --- | --- | --- |
| `206` and `416` | RFC 9110 §14, §15.3.7 | A server may ignore Range and return `200`, or answer `206` for a single range, and `416` with `Content-Range: bytes */size` when the range is outside the object | Single range on `/i/<key>` returns `206` with `Content-Range` and `Accept-Ranges: bytes`; an out-of-range request returns `416` with `bytes */size` | Conforms |
| Multiple ranges | RFC 9110 §14.2 | A server may ignore a complex `Range` and return the whole file with `200` | A complex or malformed `Range` is ignored and the whole file is returned with `200` | Conforms (changed 25 November 2026) |
| Failed `If-None-Match: *` | RFC 9110 §13.1.1, §15.5.10 | A failed precondition on a state-changing method should return `412 Precondition Failed` | Returns `412 Precondition Failed`, and the client treats it as "already stored" | Conforms (changed 25 November 2026) |
| `411` | RFC 9110 §15.5.4 | A request without `Content-Length` that is not chunked should be refused | An upload without `content-length` gets `411` | Conforms |
| `413` | RFC 9110 §15.5.5 | The request content exceeds the configured ceiling | Over 12 MB (photo), 80 MB (video) or 50 MP gets `413` | Conforms |
| `415` | RFC 9110 §15.5.6 | The media type is unsupported | Bytes that do not match the declared type get `415` | Conforms |
| `429` | RFC 9110 §15.5.30 | A rate-limited client should receive `Retry-After` | `429` with `retry-after: 60`; repeated wrong secrets return `429 too_many_attempts` | Conforms |
| `507` | RFC 4918 §11.5 (WebDAV) | The server has insufficient storage | Used for a full photo store and an exhausted video budget | Outside core HTTP but registered and widely used (F-03) |
| `204` preflight | Fetch Standard | `OPTIONS` returns `204` with `Access-Control-Allow-Methods` and `Allow-Headers` | Returns `204` and `allow-headers: content-type` only | Deliberate limit (F-04) |
| `Cache-Control` | RFC 9111 §5.2 | `immutable` and `no-store` have specific meanings | `/i/` and `/api/page` use `immutable`; time-varying APIs use `no-store` | Conforms |
| Static assets | RFC 9111 | A precise cache lifetime needs an explicit `Cache-Control` | `public/_headers`: JS/CSS/`sw.js` revalidate; `/art/*` and `/fonts/*` immutable | Conforms (F-05 closed) |

### 8.5 Gaps found by the standards review

| Finding | Issue | Severity | Impact | Recommendation |
| --- | --- | --- | --- | --- |
| F-01 (closed) | The server used to return `409` when `If-None-Match` failed, where RFC 9110 defines `412` | Material | A standards-aware client may read the status differently | Changed to `412` with `precondition_failed`, client updated, S05 expects 412 (25 November 2026) |
| F-02 (closed) | A multi-range request used to get `400` | Cosmetic | Browsers and video players send a single range in practice | Now ignored and answered with the full file and `200` (25 November 2026) |
| F-03 | `507` is a WebDAV code | Cosmetic | No browser impact, but a reviewer may question it | Keep it, because it states "storage full" more precisely than `503` |
| F-04 | `Allow-Headers` omits operator tokens | Cosmetic | Operator tools must use curl, not a web page | Keep by design and document it in the runbook |
| F-05 (closed) | Static assets set no `Cache-Control` | Material | The documents may claim a one-year cache that the header does not deliver | `Cache-Control` added to `_headers` (25 November 2026) |

The full review and its sources are in `.qa/reports/web_fundamentals_review_20261124.md`.

## 9. Observations and Mismatches Found
| Point | Detail | Level | Proposal |
| --- | --- | --- | --- |
| `/api/limits` in the case study | Section 6.4 states the credential is the "event code", while `handleLimits()` requires `x-sync-token` | Cosmetic | Fix the case study table; this document follows the code |
| `/api/sync` and 405 | Section 6.4 states 405, while `handleSync()` does not check the method | Cosmetic | If a 405 is wanted, add the method check to the code first and then to the document |
| CORS and the operator headers | `x-sync-token` and `x-purge-token` are not in allow-headers | Cosmetic | Keep it as intended (there is no operator screen), but write in the runbook that curl is the way in |
| The read budget does not cover `/i/<key>` | Media bytes are not counted against the 40,000 per day | Material | Closing it needs a per-image counter, which adds latency to every thumbnail (recorded in SECURITY.md) |
| `content-length` is required | A chunked request has no `content-length` and therefore gets 411 | Cosmetic | Keep it, because the client is a browser that always sends a length |

## 10. References
| Document or file | Relationship |
| --- | --- |
| [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) | Document IDs, the numbers that must agree, and the evidence code definitions |
| [UI-WIREFRAMES](UI-WIREFRAMES.md) | The screens that call these endpoints and the messages they show on failure |
| [ADR](ADR.md) | The reasoning behind the caps and the behaviour this contract sets |
| [SECURITY](../../SECURITY.md) | Headers, file checks, limiters and the accepted gaps |
| [DATA-MODEL](../03-modeling/DATA-MODEL.md) | Keys and metadata these endpoints read and write |
| [C4-ARCHITECTURE](../03-modeling/C4-ARCHITECTURE.md) | The components that hold secrets and caps |
| [RETENTION](../../RETENTION.md) | The two clocks that produce the two kinds of 410 |
| `src/worker.js` | The source of truth for every status, parameter and cap (E17) |
| `src/lib.js` | `SUFFIX`, `parseKey`, `mediaUrl`, `parseRange`, `groupObjects` (E17) |
| `wrangler.toml` | Bindings, cron and the default caps (E18) |
| `docs/postman/wedding-album.postman_collection.json` | The request collection used to call these endpoints by hand |
