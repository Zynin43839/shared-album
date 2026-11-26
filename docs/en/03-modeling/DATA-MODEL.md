# Data Model: shared-album

> The data structure of a system with no relational database. R2 keys act as the schema, per-object
> metadata acts as the fields, and Durable Objects hold the counters. This document covers the key
> convention, how ids are built, grouping, invariants, access patterns and cost, and the accepted
> limitations.

## 1. Document Control
| Item | Detail |
| --- | --- |
| Document name | Data Model |
| Version | 1.0 |
| Date prepared | 25 November 2026 |
| Prepared by | Business Analyst / System Analyst (owner of the work) |
| Approved by | Host (Product Owner, SH-01), signature pending |
| Status | Complete 1.0 |
| Related documents | [C4-ARCHITECTURE](C4-ARCHITECTURE.md), [SRS](../02-requirements/SRS.md), [BUSINESS-RULES](../02-requirements/BUSINESS-RULES.md), [API-CONTRACT](../04-design/API-CONTRACT.md) |

## 2. Purpose and Scope

This document answers the question "how is the data stored, which fields exist, what shape do the
relationships take, and what does each read pattern cost" in a system with no tables, no joins and
no query language.

Scope: the whole key space of the bucket, the object fields, how ids are built, how items are
grouped, the invariants the code enforces, the Durable Object state, access patterns and cost, and
the limitations.

Out of scope: the full API contract (in [API-CONTRACT](../04-design/API-CONTRACT.md)), request
ordering (in [SEQUENCE-DIAGRAMS](SEQUENCE-DIAGRAMS.md)), and the reasoning behind having no
database, which is a decision record (in [ADR](../04-design/ADR.md)).

## 3. Principle: the key is the schema

The system uses `R2.list()` as the source of truth for the whole listing, because D1 caps blobs at
2 MB and the stored images are larger than that (E1, E17). The consequence is that the schema is
not in a DDL, it is embedded in three places:

1. The key name states the kind of object (original image, thumbnail, poster, video, or marker).
2. The object's `customMetadata` states the real time, the guest name, the kind and the frame the
   guest chose.
3. `httpMetadata` states the content type and the cache policy used when serving it back.

The trade-off is plain: the system cannot ask a question that needs a sweep of the whole bucket,
such as "how many photos does this guest have", without listing, and it cannot enforce relationships
between objects with a database constraint. The code therefore has to enforce the invariants itself
(section 8).

## 4. Key space

All media lives under a single prefix, `m/`, so that listing stays cheap and grouping works (E17).
| Key pattern | Content | Size | Written by | Evidence |
| --- | --- | --- | --- | --- |
| `m/<id>.<ext>` | Original image, already resized and stripped of EXIF (ext is normally jpg, png and webp are also accepted) | About 0.3 to 0.7 MB per photo | `POST /api/upload` with `kind=photo` | E1, E17 |
| `m/<id>-t.jpg` | 360 px thumbnail | About 40 to 60 KB | `POST /api/upload` with `kind=thumb` | E1, E17 |
| `m/<id>.<ext>` | Video (mp4 or webm) | Up to 80 MB per file | `POST /api/upload` with `kind=video` | E18, E17 |
| `m/<id>-p.jpg` | Poster frame of the video | Same as a thumbnail | `POST /api/upload` with `kind=poster` | E1, E17 |
| `synced/<key>` | 0 byte marker that the file has reached Drive | 0 bytes | cron or `/api/sync` | E17 |
| `failed/<key>` | 0 byte marker, written when `SYNC_ON_FAIL=skip` | 0 bytes | cron or `/api/sync` | E17 |
| `state/last-failed.json` | The failed files of the latest run (at most 24 entries) | A few KB | cron or `/api/sync` | E17 |

`<ext>` is filtered down to letters and digits, at most 5 of them, before use (E17), and the suffix
comes from a single `SUFFIX` table where `photo` is the empty string, `thumb` is `-t`, `video` is
the empty string, and `poster` is `-p` (E17).

A marker key is `synced/` followed by the whole media key, so the media `m/abc123.jpg` has the marker
`synced/m/abc123.jpg` (E17). The comparison is therefore a direct string match with no conversion.

## 5. Object Fields
| Field | Where | Type | Constraint | Meaning | Evidence |
| --- | --- | --- | --- | --- | --- |
| key | The object name in R2 | string | Must pass `KEY_RE` when read through a bundle | Identifies the id, variant and file type | E17 |
| body | The object body | bytes | Type checked from the first 32 bytes | The bytes of the photo or video | E17, E5 |
| `httpMetadata.contentType` | Object | string | Starts with `image/` or `video/` | The type served back together with `nosniff` | E17, E5 |
| `httpMetadata.cacheControl` | Object | string | `public, max-age=31536000, immutable` | Media never changes after it is written, so it can be cached for a year | E17 |
| `customMetadata.ts` | Object | string of a number | epoch milliseconds | The real upload time, used for ordering | E17 |
| `customMetadata.guest` | Object | string | Cut at 40 characters, default `Guest` | The guest name used for search and the Mine filter | E17, E1 |
| `customMetadata.kind` | Object | string | One of `photo`, `thumb`, `video`, `poster` | The kind of variant | E17 |
| `customMetadata.frame` | Object | string | `v0` to `v6`, or empty | The frame the guest chose at upload time | E17 |
| `customMetadata.driveId` | `synced/` marker | string | The Google Drive file id | Traces which file went where | E17 |
| `customMetadata.at` | Marker | string of a number | epoch milliseconds | The time the marker was written | E17 |
| `customMetadata.error` | `failed/` marker | string | Cut at 120 characters | The cause of the failure | E17 |
| size | Object | number | Photo up to 12 MB, video up to 80 MB | Used to decide the per-part ceiling in a bundle | E18, E17 |

`ts` is the most important field, because the id is built from an inverted timestamp for ordering,
so the real time has to come from metadata and cannot be decoded from the id (E17). If `ts` is
missing, the code falls back to the R2 `uploaded` value, and then falls back to the numeric prefix
of the id (E17).

## 6. Id Format and Rationale

```text
id = (9999999999999 - Date.now()) followed by "-" followed by 6 random hex characters
example at 25 November 2026 12:00 UTC: 8204564799999-a3f19c
```
| Item | Value | Evidence |
| --- | --- | --- |
| Constant used to invert time | 9,999,999,999,999 | E17 |
| Random part | 6 hexadecimal characters | E17 |
| Server-side format rule | `^[a-z0-9-]{8,40}$` after lowercasing | E17 |
| Bundle-side format rule | `^m/[a-z0-9-]{3,40}` followed by an optional `-t` or `-p` suffix, then a dot and an ext of 1 to 5 characters | E17 |

**Rationale**: R2 sorts keys in ascending order. If an id started with a normal epoch, the first
page of the album would be the oldest photos, a bug actually found in testing, where guests were
shown the earliest photos of the event. Inverting the value gives a new photo the smallest key, so
it sits on the first page with no sort field and no index at all (E15, E17).

**Uniqueness**: a millisecond timestamp on its own can repeat when two requests land in the same
millisecond, so 6 random hex characters are appended, and if a collision does happen the write fails
with 412 instead of overwriting (NFR-06, E17).

**Accepted side effect**: the id does not reveal a time readable by eye, and it does not order by
real time when a guest's device clock is wrong. The time shown therefore comes from `ts` (E17).

## 7. Grouping into Items

`groupObjects()` and `parseKey()` in `src/lib.js` take one page of objects from `list` and work in
this order (E17).
| Step | What it does | Result when data is incomplete |
| --- | --- | --- |
| 1 | `parseKey()` splits id, variant and ext | A malformed key is skipped |
| 2 | Uses the first object of an id to start the item, reading `ts`, `guest`, `frame` | If `ts` is absent it uses `uploaded`, then the numeric prefix of the id |
| 3 | A `thumb` variant is stored as `thumb`, a `poster` variant as `poster`, anything else as the main file | If there are two main files, the later one wins by overwriting the earlier |
| 4 | Keeps only items that have a main file | Items with only a thumbnail or a poster are hidden |
| 5 | Sorts by `ts` descending | Newest photos always first (BR-07) |
| 6 | Adds URLs for `file`, `thumb` and poster | With no thumbnail, a still photo falls back to the full file, and a video with no poster gets an empty value |

**What follows when variants land on different pages**: one list page is 180 objects, roughly 60
photos (E17). If a main file sits at the end of a page and its thumbnail at the start of the next
page, the photo is displayed with the full file on this page, and the thumbnail is hidden on the
next page because that page has no main file. No duplicate item appears, but one thumbnail is lost
once. The system accepts this, because fixing it would mean reading across pages and adding
requests (E17).

## 8. Invariants the Code Enforces
| Invariant | How it is enforced | Symptom when violated | Evidence |
| --- | --- | --- | --- |
| Create-only writes | `put` with `If-None-Match: *` | The second writer gets 412 and the existing bytes are unchanged | E17, NFR-06 |
| One main file per id | The id has a random part and writes never overwrite | A duplicate request gets 412 and the client treats it as success | E17 |
| Thumbnail is optional | Falls back to the full file when absent | Photos arrive later but do not break | E17 |
| Poster is optional | A video still with no poster gets an empty value | The video tile has no still frame | E17 |
| File type must match the bytes | Sniffs the first 32 bytes against the allow list for that kind | 415 before anything is written to R2 | E17, NFR-07 |
| Size must be within the ceiling | Checks `content-length` before reading the body | 413 or 411 | E17, BR-04 |
| Media never changes after writing | One year immutable `cache-control` | An edit needs a new key, edits in place do not happen | E17 |
| Marker written after a successful upload | `synced/<key>` is written after Drive confirms | The worst case is a duplicate upload, never a lost file | E17 |
| Video budget is a single counter | `UploadGuard` reads and writes `videoBytes` once per request | The counter can drift when the object dies, but guests are never blocked | E5, E17 |

## 9. Logical Entity Diagram and Mapping to Real Storage

```mermaid
erDiagram
  MEDIAITEM ||--o{ VARIANT : has
  VARIANT ||--o| ARCHIVEMARKER : archived
  UPLOADGUARD ||--o{ COUNTER : holds
  MEDIAITEM {
    string id PK
    number ts
    string guest
    string kind
    string frame
  }
  VARIANT {
    string key PK
    string suffix
    string ext
    number size
  }
  ARCHIVEMARKER {
    string key PK
    string driveId
    number at
  }
  COUNTER {
    string name PK
    number value
  }
```
| Logical entity | Where it really lives | Example | Note |
| --- | --- | --- | --- |
| MediaItem | Has no object of its own, it is a product of grouping keys | id `8204564799999-a3f19c` | Rebuilt on every list, never persisted |
| Variant | An object in R2 | `m/8204564799999-a3f19c.jpg`, `-t.jpg`, `-p.jpg` | One id has one main file and at most two extra variants |
| ArchiveMarker | A 0 byte object in R2 | `synced/m/8204564799999-a3f19c.jpg` | Lives beside the data, so nothing needs syncing in two places |
| Counter named `reads` | The `UploadGuard` storage | `{ day: "2026-11-23", n: 1204 }` | Resets when the UTC day changes |
| Counter named `videoBytes` | The `UploadGuard` storage | `3221225472` | The 4,000 MB budget times 1024 times 1024 |
| Counter named `until` | The `SyncLock` storage | epoch milliseconds | The lock TTL of 900 seconds |
| In-memory counter | A `Map` inside `UploadGuard` | The key is the IP | Does not survive an object eviction |

The per-IP rate counter lives in an in-memory `Map`, not in storage (E17). This is why the count can
restart when the object is evicted, and it is a further reason the limiter has to fail-open (E5).

## 10. Access Patterns and Cost

Every request that enters the Worker counts as a Worker request, while reads and writes of R2 count
as R2 operations, which is a different measure from Worker requests (E11).
| Access pattern | Worker requests | R2 operations | Data obtained | Evidence |
| --- | --- | --- | --- | --- |
| Open the first page of the album | 5 | list 1, get at most 15 | config, one page of items, 15 thumbnails | E11, E17 |
| Re-open from the same device | 1 | list 1 | One page of items, thumbnails come from cache | E11 |
| A page of 15 photos | 4 | list 1, get at most 15 | The items and thumbnails of that page | E11 |
| View the next page of items | 1 | list 1 | The next page of items, thumbnails of the previous items come from cache | E17 |
| One thumbnail bundle | 1 | get at most 8 | Up to 8 thumbnails in one response | E17 |
| One photo or video | 1 | head 1, get 1 | All bytes, or one byte range | E17 |
| Upload one photo | 2 | put 2 | The main file and the thumbnail | E11, E17 |
| Upload one clip | 2 | put 2 | The clip and the poster | E11, E17 |
| Check archive status as a dry run | 1 | list 1 per 180 objects plus markers | The number pending and the number done | E17 |
| Delete objects once | 1 | delete 1 call per 900 keys | The number deleted | E17 |

The significant cost is listing, because one page consumes 180 objects, and reading markers during
archiving consumes one page per 1,000 markers (E17). The system therefore never lists more often
than the screen needs.

## 11. Limitations of This Model
| Limitation | Cause | Effect on the user or the operator | How it is closed or reduced | Evidence |
| --- | --- | --- | --- | --- |
| No join | No database | Data can only be combined across objects in Worker memory | Accepted, because there is one item per id | E17 |
| Search covers only loaded items | Search runs on the client | A guest may not find a photo that sits on a later page | A message states the scope and a load more button is offered | E12, E16 |
| No counters or aggregates | No aggregate | The total photo count is unknown without listing | Count from the pages loaded, or from a manifest script | E17 |
| Cursor is valid for a while only | R2 cursors are not permanent | The next page can fail if the bucket changed | Retry without the cursor | E15 |
| One list page is capped at 180 objects | Request and CPU ceilings | A group split across pages can lose one thumbnail | Accepted, no duplicate items appear | E17 |
| No cross-object transaction | R2 has no multi-object transaction | The main file can succeed while the thumbnail fails | The photo still displays with the full file | E17 |
| Marker is not atomic with the upload | Two separate writes | A small number of duplicate files on Drive | Accepted, because a file can never be lost | E17 |
| No content deduplication | Only ids guard against duplicates | The same photo can be sent twice under two ids | Accepted, it is guest behaviour | E17 |
| No TTL or versioning | No lifecycle rule is set | Bytes stay until deleted by hand | The purge procedure after the album closes | E14 |
| `frame` is stored as a string on the object | It has to survive across page loads | An invalid value cannot slip through because `v0` to `v6` is checked | Checked at the input | E17 |

## 12. Tracing Data to Requirements
| Entity or field | Requirement | Business rule | Evidence |
| --- | --- | --- | --- |
| key `m/<id>.*` and `groupObjects` | FR-08 newest first and load more | BR-07 | E17 |
| `customMetadata.guest` | FR-09 search by name and Mine filter | BR-02 | E17, E16 |
| Create-only writes | FR-06, NFR-06 | BR-06 | E17, E5 |
| Type check from bytes | FR-07, NFR-07 | BR-03 | E17, E5 |
| Size ceiling per kind | FR-04 | BR-04 | E18, E17 |
| `customMetadata.frame` | FR-10 download with a frame | None | E17 |
| `synced/` marker | FR-15 archive to Drive | BR-08 | E17, E14 |
| `videoBytes` budget | FR-17 message when storage is full | BR-05 | E5, E17 |
| The two clocks in config | FR-14 | BR-08 | E14, E17 |

## 13. References
| Document | Relationship |
| --- | --- |
| [C4-ARCHITECTURE](C4-ARCHITECTURE.md) | The containers that store this data |
| [PROCESS-FLOWS](PROCESS-FLOWS.md) | The processes that write and read the keys |
| [SRS](../02-requirements/SRS.md) | The data requirements |
| [BUSINESS-RULES](../02-requirements/BUSINESS-RULES.md) | The rules the data structure has to enforce |
| [API-CONTRACT](../04-design/API-CONTRACT.md) | The endpoints that read and write this data |
| [ADR](../04-design/ADR.md) | Rationale for having no database |
| [SECURITY](../../SECURITY.md) | The file checks and limiters cited in section 8 (E5) |
| [RETENTION](../../RETENTION.md) | The deletion sequence and markers (E14) |
| [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) | Canonical IDs and locked numbers |
