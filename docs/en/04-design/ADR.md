# Architecture Decision Records (ADR): shared-album

> The ten decisions that shape the system, written in Michael Nygard's format
> (Title, Status, Context, Decision, Consequences), each with the alternatives considered and the
> evidence. This document answers "why is the system like this", not "how does the system work".

## 1. Document Control
| Item | Detail |
| --- | --- |
| Document code | D-17 |
| Document name | Architecture Decision Records (ADR) |
| Version | 1.0 |
| Date prepared | 25 November 2026 |
| Prepared by | Business Analyst / System Analyst (owner of the work) |
| Approved by | Host (Product Owner, SH-01), signature pending |
| Status | Complete 1.0 |
| Related documents | [C4-ARCHITECTURE](../03-modeling/C4-ARCHITECTURE.md), [DATA-MODEL](../03-modeling/DATA-MODEL.md), [API-CONTRACT](API-CONTRACT.md), [UI-WIREFRAMES](UI-WIREFRAMES.md), [RISK-ANALYSIS](../../RISK-ANALYSIS.md) |

## 2. Purpose

This document answers the question "what did we decide, why, and what did it cost", so that whoever
maintains the system next does not dismantle a deliberate constraint without knowing it, and so that
the portfolio reader can see how the limits of a platform became requirements of a system.

Scope: the ten decisions at the root of the architecture, from having no database to choosing Google
Drive as the destination of the copy.

Out of scope: the detail of the API contract (in [API-CONTRACT](API-CONTRACT.md)), the key structure
and metadata (in [DATA-MODEL](../03-modeling/DATA-MODEL.md)), and the risks that remain open (in
[RISK-ANALYSIS](../../RISK-ANALYSIS.md)).

How to read this document: "Consequences" always lists both the good and the bad. An entry with only
advantages has not been analysed far enough. Every entry is Accepted as of the date prepared, with a
note where one decision was partly superseded by another.

## 3. Decision Index
| ID | Subject | Status | Requirements supported | Evidence |
| --- | --- | --- | --- | --- |
| ADR-01 | No database, build the gallery from the R2 listing | Accepted | FR-08, NFR-11 | E17, E12 |
| ADR-02 | Keep all media under a single `m/` prefix | Accepted | FR-08, NFR-01 | E17 |
| ADR-03 | Bundle thumbnails with byte caps | Accepted (the delivery method was superseded by ADR-04) | NFR-01, NFR-02 | E11, E17 |
| ADR-04 | Assemble a Blob instead of streaming chunk by chunk | Accepted | NFR-02 | E9 |
| ADR-05 | Create-only uploads | Accepted | NFR-06, BR-06 | E5 |
| ADR-06 | A fail-open rate limiter | Accepted | NFR-04, NFR-03 | E5, E8 |
| ADR-07 | Separate the upload deadline from the album close date | Accepted | FR-14, BR-08 | E1, E14 |
| ADR-08 | Prepare the file on the device before sending | Accepted | FR-07, NFR-08 | E10, E5 |
| ADR-09 | No login, the link is the credential | Accepted | FR-01, IS-01 | E5 |
| ADR-10 | Archive to Google Drive instead of Google Photos | Accepted | FR-15, NFR-11 | E10, E14 |

Relations between the decisions
| Relation | Detail |
| --- | --- |
| ADR-01 makes ADR-02 necessary | With no database, the order and the kind of each item have to be readable from the key name, so a single prefix becomes a condition for grouping |
| ADR-04 supersedes the delivery method of ADR-03 | ADR-03 still sets the count and the byte caps as before, but delivery changed from a stream to a Blob because CPU went over the cap |
| ADR-06 supersedes the original default | The first default (300 requests per window) refused a whole room sharing one IP |
| ADR-09 is a condition for ADR-05 and ADR-06 | With no accounts, anyone holding the link can write, so the overwrite guard and the rate limiter have to work at key level and IP level |
| ADR-10 supersedes the Google Photos approach | Google Photos no longer has a usable sharing API, and it caps at 10,000 requests per day |

## 4. ADR-01 No Database

Status: Accepted

Context: the gallery must order images newest first and paginate, while the goal is zero cost on the
free tier. The obvious option is D1 with a table holding `sheet_no`, but D1 caps a blob at 2 MB and
the real images are larger, so the system would need both a database and a file store, which adds cost
and adds state that has to be kept in sync.

Decision: there is no database in this system at all. The album list is built from
`R2.list({ prefix: 'm/' })` and grouped by key with `groupObjects()`. The real upload time is read
from `customMetadata.ts`, and archive state is stored as a `synced/<key>` marker in R2.

Alternatives considered: (a) D1 with an index table, (b) an external database such as Supabase or
Postgres, (c) the R2 listing as chosen.

Consequences: on the good side there is no database cost, no schema to migrate and no second copy of
state that can drift. On the bad side, search and ordering can only cover data already loaded (R-11),
an exact count means walking every page, and a change to the metadata structure happens with no schema
check at all. That gap is the reason the screen has to state the search scope to the guest (see
[UI-WIREFRAMES](UI-WIREFRAMES.md) section 6.3).

Evidence: E17 (`route()`, `handleList()`, `groupObjects()`), E12 (D1 limits and cost).

## 5. ADR-02 Keep All Media Under a Single `m/` Prefix

Status: Accepted

Context: once the gallery comes from a listing, one list call has to return original images, thumbnails
and video posters for the same page. If folders were split by kind, the number of list calls would
multiply by the number of kinds, and grouping would have to match across several result sets.

Decision: every object sits under the single `m/` prefix, with a suffix stating the kind:
`m/<id>.<ext>` is the original, `m/<id>-t.<ext>` is the thumbnail, `m/<id>-p.<ext>` is the video
poster. One strict regex (`KEY_RE = /^m\/[a-z0-9-]{3,40}(-t|-p)?\.[a-z0-9]{1,5}$/`) governs the keys
`/api/page` accepts, and `parseKey()` splits id, variant and ext for every path to share.

Alternatives considered: (a) a prefix per kind (`photos/`, `thumbs/`, `videos/`), (b) storing the
metadata as one JSON file per album and reading that file, (c) the single prefix as chosen.

Consequences: on the good side, grouping is a string cut and one page costs a single R2 operation. On
the bad side, a strict regex is needed to keep out foreign keys, and an id must carry no characters
that collide with a suffix (`-t`, `-p`), which is why ids are limited to `[a-z0-9-]{8,40}` from
`/api/upload` onward.

Evidence: E17 (`handleUpload()` builds the key, `parseKey()`, `KEY_RE`), E11 (requests per page).

## 6. ADR-03 Bundle Thumbnails with Byte Caps

Status: Accepted (the delivery method was superseded by ADR-04)

Context: the album screen shows 15 images per page, and originally each image was one `<img>`
request, so opening the album once fired 15 requests, and 650 guests doing the same meant about
10,000 requests per day for thumbnails alone. Requests per day are the first bottleneck of the free
tier (100,000).

Decision: add `GET /api/page`, which takes up to 8 keys and answers with a single `multipart/mixed`
response under two caps: 200 KB per part (anything larger is not a thumbnail, so it is skipped) and
620 KB for the whole answer (the CPU cap of the free plan). Every part carries an `x-key` header so
the screen can reassemble it, and a missing part falls back to a per-image request.

Alternatives considered: (a) dropping from 15 images per screen to 8, which saves about 7 percent but
forces noticeably more "load more" taps, (b) a CDN or a custom domain on R2, (c) bundling as chosen.

Consequences: on the good side, 15 images go from 15 requests to 4 (E11, E8) and the first album open
uses 5 requests. On the bad side, the first image arrives later than with per-image requests because
it waits for the whole bundle, and a fallback to `/i/<key>` is required when the bundle fails or a part
is skipped. That fallback is not a bonus; it is part of the decision.

Evidence: E11 (request model), E17 (`handlePage()`, `BUNDLE_MAX`, `MAX_PART_BYTES`, `MAX_TOTAL_BYTES`),
E8 (real load results).

## 7. ADR-04 Assemble a Blob Instead of Streaming Chunk by Chunk

Status: Accepted

Context: the first version of `/api/page` passed the R2 body into a `ReadableStream` and re-enqueued
every chunk. Measured in production with `wrangler tail`, average CPU was 14.6 ms, over the 10 ms per
invocation cap of the free plan, with a direct effect on guests: an invocation that gets cut is an
image that goes missing.

Decision: assemble every part into a `Blob` first
(`new Blob(parts, { type: 'multipart/mixed; boundary=...' })`) and let the runtime send the body
itself.

Alternatives considered: (a) make the stream leaner, (b) cut the images per bundle further,
(c) assemble a Blob as chosen.

Consequences: on the good side, average CPU fell from 14.6 ms to 5.6 ms and p90 sits at 8.0 ms (E9).
On the bad side, memory per request is higher than with streaming, because every part sits in memory
at once. The 620 KB cap is what makes this method safe; it is not an arbitrary number.

A lesson recorded: the version that "looks light" (streaming) was almost three times heavier than the
version that "looks memory hungry" (Blob). The decision had to come from a measurement in production,
not from a guess (E19 section 12.1).

Evidence: E9 (CPU per endpoint and 24 hour telemetry), E17 (`handlePage()`).

## 8. ADR-05 Create-Only Uploads

Status: Accepted

Context: the id of every image appears in `/api/list`, which anyone holding the link can read, and
`BUCKET.put()` overwrites an existing key by default. Any guest could therefore take someone else's id
and overwrite their image, and a retry after a dropped connection also risked overwriting an image
that had already been sent successfully.

Decision: every write uses `onlyIf: new Headers({ 'if-none-match': '*' })`, which R2 evaluates against
the key that actually exists. If the key is already there the call returns `null` and the system
answers 412 `precondition_failed`; the client reads that as "already there" and does not send again.

Alternatives considered: (a) make ids long and random enough to be unguessable, then allow overwrites,
(b) add a per-person permission check before writing, (c) create-only as chosen.

Consequences: on the good side, a guest cannot change someone else's image (NFR-06, BR-06) and a retry
is safe, because resending with the same id gets 412, which means it already succeeded. On the bad
side, ids really must be unique, so the client builds them from a reversed timestamp plus a random
value, and an image sent by mistake cannot be corrected (OS-04 was cut from scope).

Evidence: E5 (the table "What the 2026-11-20 audit changed"), E17 (`handleUpload()`), TC-05.

## 9. ADR-06 A Fail-Open Rate Limiter

Status: Accepted

Context: the limiter exists to stop a runaway client from burning the whole album's budget, but the
venue context is that every guest in the room shares the single IP of the venue (C-04). The first
default was 300 requests per window, which refused the whole room, and no test caught it until testing
happened at room level (E8, E19 section 12.1).

Decision: use the `UploadGuard` Durable Object, counting per IP at 2,000 requests per 5 minutes, and
let requests through when the counter fails (fail-open). The same object holds three counters (upload
count, 40,000 reads per day, 4,000 MB video budget), because it is the one place where reads and
writes are genuinely serialised.

Alternatives considered: (a) a strict per-IP limit, (b) no limiter at all and rely on the dashboard,
(c) fail-open as chosen.

Consequences: on the good side, a runaway client is stopped without closing the door on the whole
room, and a failed DO does not stop guests uploading (NFR-04). On the bad side, the design accepts the
risk that a broken counter lets the system overspend with nobody noticing (R-05), and the limiter does
not stop a determined attacker, because the caps are deliberately high.

Evidence: E5 (rate limit and video budget), E8 (why the value is 2,000), E17 (`UploadGuard`).

## 10. ADR-07 Separate the Upload Deadline from the Album Close Date

Status: Accepted

Context: the host wants to stop taking photos soon after the event but still let guests browse and
download for several weeks. A single value would force a choice and would always be wrong for the
other requirement.

Decision: two variables, `UPLOAD_UNTIL` (checked on write paths only) and `EXPIRES_AT` (checked on
every path). `/api/config` sends both to the screen, which shows them as two lines under the capture
tab and uses `canUpload` to lock the buttons.

Alternatives considered: (a) one value, with the host choosing a single date, (b) letting the host
close the album by hand from an operator screen, (c) two clocks as chosen.

Consequences: on the good side, the behaviour matches the real requirement, and guests still keep
their images after upload closes (BR-08). On the bad side, a policy change means editing several
files, and every write-related screen has to check the second clock. The mistake of "forgetting to
check `UPLOAD_UNTIL` on a new path" can happen every time a write endpoint is added, which is why
TC-09 exists to hold it.

Evidence: E14 (the two clocks and the deletion order), E17 (`uploadClosed()`, `handleConfig()`), E1.

## 11. ADR-08 Prepare the File on the Device Before Sending

Status: Accepted

Context: photos from a phone are large (a measured average of about 4.74 MB per image) and arrive as
HEIC from an iPhone, which Chromium cannot open. Sending originals is therefore expensive in time and
space, and produces images that some devices cannot display (P-03).

Decision: prepare every file in the browser before upload: convert HEIC to JPEG when the browser
cannot read it, downscale, re-encode, strip EXIF including GPS, and build a 360 px thumbnail. Only the
prepared files are then sent.

Alternatives considered: (a) send originals and convert on the Worker, (b) use an external conversion
service, (c) prepare on the device as chosen.

Consequences: on the good side, the processed size is 15.3 percent of the original (E10), there is no
GPS in the files sent (NFR-08), and the CPU load never reaches the Worker, which has a 10 ms cap. On
the bad side, pixel-level quality is lost, the guest's battery and time are spent, and there are cases
where a browser genuinely cannot convert HEIC, which need a message and a fallback (P-03, R-07).

Evidence: E10 (processed size and platform limits), E5 (`stripJpegMeta`, the EXIF tests), E17
(`prepPhoto()`).

## 12. ADR-09 No Login, the Link Is the Credential

Status: Accepted

Context: a guest has to be working within 10 seconds of scanning the QR code on the table, and the
host does not want to run an account system. Sign-up would make some guests give up (P-02), while the
data being protected is of moderate sensitivity (party photos), not financial or health data.

Decision: no accounts, no cookies, no session. The only thing held is the link carrying the event code
in the query string (`?e=<EVENT_CODE>`). The code is compared constant-time-ish in `authOk()`. The
operator holds a separate token, apart from the event code, sent in a header (a different header name
for archive and purge, but the same value).

Alternatives considered: (a) login with a phone number and OTP, (b) a link with no code, where anyone
with the URL gets in, (c) an event code in the query string as chosen.

Consequences: on the good side, this is the simplest thing for the guest, and there is no account data
to store or leak (minimal PII). On the bad side, anyone who gets the link gets in, including the
ability to write photos under any name (see [SECURITY](../../SECURITY.md), section "What is not
covered"), and the code has to be rotated after a poster is printed, because a printed code is a
leaked code (A-05, R-06).

Evidence: E5 (the access model and residual risk), E17 (`authOk()`), E1 (the time guests will invest).

## 13. ADR-10 Archive to Google Drive Instead of Google Photos

Status: Accepted

Context: the host must end up with a copy of the originals, and the album has to close by itself with
nobody watching (G-05). Google Photos is where the host is most at home, but the usable sharing API
has been withdrawn and the quota is 10,000 requests per day, which is not enough for continuous
archiving.

Decision: use the Google Drive API with the `drive.file` scope, which counts as non-sensitive and
therefore needs no strict OAuth verification, and which sees only files the app itself created.
Uploads use resumable upload, streamed per file, so an 80 MB clip never sits in memory whole. State
is kept as a `synced/<key>` marker in R2, so it survives a redeploy, and the marker is written only
after Drive confirms. Each round moves at most 24 files (10 on Free) every 15 minutes (960 or 2,304 files per day), and
`SyncLock` prevents overlapping rounds.

Alternatives considered: (a) Google Photos, which the host knows best, (b) let the host download a ZIP
and be done, (c) Drive with `drive.file` as chosen.

Consequences: on the good side, the host gets a folder they can reach with their own account, at no
extra cost, and the scope is narrow enough to need no verification. On the bad side, a refresh token
in Testing status expires in 7 days (R-10), so "archiving quietly every 15 minutes" can stop with
nobody knowing unless an alert is set, and Drive is the destination of the copy, not the guest's
reading path; guests never touch Drive at all.

Supersession note: this ADR supersedes the Google Photos approach entirely; no Photos code remains in
the system.

Evidence: E10 (Google scopes and quotas), E14 (archive and deletion order), E17 (`syncBatch()`,
`withSyncLock()`, `SYNC_MAX_PER_RUN = 24`), R-10.

## 14. References
| Document or file | Relationship |
| --- | --- |
| [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) | The ADR-01 to ADR-10 IDs and the numbers that must agree |
| [C4-ARCHITECTURE](../03-modeling/C4-ARCHITECTURE.md) | The components these decisions create |
| [DATA-MODEL](../03-modeling/DATA-MODEL.md) | The keys and metadata that ADR-01, ADR-02 and ADR-10 define |
| [API-CONTRACT](API-CONTRACT.md) | The behaviour that follows from ADR-03 to ADR-07 |
| [UI-WIREFRAMES](UI-WIREFRAMES.md) | The screens that reflect ADR-07, ADR-08 and ADR-09 |
| [SECURITY](../../SECURITY.md) | The effect of ADR-05, ADR-06 and ADR-09, and the gaps accepted |
| [RETENTION](../../RETENTION.md) | The two clocks of ADR-07 and the deletion order |
| [RISK-ANALYSIS](../../RISK-ANALYSIS.md) | The risk each decision traded for |
| `src/worker.js`, `src/lib.js`, `wrangler.toml` | The code that enforces these decisions (E17, E18) |
| `docs/apply/CASE-STUDY-BA-SA.th.md` section 11 | The origin of all ten ADRs in summary form (E19) |
