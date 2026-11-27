# System Architecture (C4): shared-album

> A three-level architecture model, namely Context, Container and the Components of the Worker,
> together with the technology actually in use, a table of components and responsibilities, and
> architectural observations whose numbers come from the evidence files.

## 1. Document Control
| Item | Detail |
| --- | --- |
| Document name | System Architecture (C4) |
| Version | 1.0 |
| Date prepared | 25 November 2026 |
| Prepared by | Business Analyst / System Analyst (owner of the work) |
| Approved by | Host (Product Owner, SH-01), signature pending |
| Status | Complete 1.0 |
| Related documents | [DATA-MODEL](DATA-MODEL.md), [SEQUENCE-DIAGRAMS](SEQUENCE-DIAGRAMS.md), [ADR](../04-design/ADR.md), [NFR-SPEC](../05-quality/NFR-SPEC.md) |

## 2. Purpose and Scope

This document answers the question "which parts make up this system, which part talks to which,
and where does each part's boundary sit", so that a reader gets the whole picture before going into
detail in the other documents.

Scope: the Context, Container and Worker Component levels of the architecture, plus the technology
actually used and the limits that were measured.

Out of scope: the key and metadata model (in [DATA-MODEL](DATA-MODEL.md)), request-level message
ordering (in [SEQUENCE-DIAGRAMS](SEQUENCE-DIAGRAMS.md)), and the rationale for each individual
decision (in [ADR](../04-design/ADR.md)).

## 3. Technology Actually in Use
| Layer | Technology | Role in the system | Evidence |
| --- | --- | --- | --- |
| Runtime | Cloudflare Workers (ES module, `compatibility_date = 2026-11-01`) | Serves every API and serves the static assets that fall through | E18, E17 |
| Static assets | Cloudflare Workers static assets, binding `ASSETS`, folder `./public` | HTML, CSS, JS, decorative images, service worker | E18, E11 |
| Object storage | Cloudflare R2 bucket `shared-album-media`, binding `BUCKET` | Stores original images, thumbnails, posters and the archive markers | E18, E17 |
| Serializable state | Durable Objects `SyncLock` and `UploadGuard`, SQLite-backed | The archive mutex and race-free counters | E18, E17 |
| Scheduler | Cron trigger `*/15 * * * *` | Calls `scheduled()` to archive | E18 |
| Archive destination | Google Drive API, scope `drive.file`, resumable upload | Keeps a copy of the originals in the host's folder | E17, E10 |
| Secrets | Three `wrangler secret put` values (client id, client secret, refresh token) | Never appear in a config file or a log | E18 |
| Browser | MediaRecorder, File API, Canvas 2D, IndexedDB, service worker | Shoot, record, prepare files, build the card, hold the queue, cache the shell | E1, E17 |
| Tooling | Wrangler 4.162.0 | dev, deploy, tail and bucket management | E11 |
| Observability | Workers observability enabled, read with `wrangler tail` | Measures CPU and errors in production | E18, E9 |

Both Durable Objects are declared with `new_sqlite_classes` because the free plan supports only the
SQLite backend (E18). No D1 or external database is used in this system (E17).

## 4. Level 1: Context

```mermaid
flowchart LR
  G["650 guests (SH-02)"]
  H["Host and operator (SH-01, SH-03)"]
  SYS["shared-album: Worker, static assets, R2, Durable Objects"]
  DR["Google Drive (SH-06)"]
  CF["Cloudflare platform (SH-05)"]

  G -->|"open the link, shoot, upload, view photos"| SYS
  H -->|"configure, check the archive, purge data"| SYS
  SYS -->|"copy of originals with drive.file"| DR
  H -->|"holds the destination folder"| DR
  CF -->|"runtime, R2, Durable Objects, cron"| SYS
```

- A guest has no account, no cookie, and nothing to install. The only thing they hold is the link
  together with the event code (E5).
- The operator on the day is the host or a helper, and uses a token separate from the guest event
  code (E17, E1).
- Google Drive is the destination of a copy, not a place the guest reads from. A guest never touches
  Drive (E14).
- Cloudflare is the platform provider, so the platform ceilings are requirements of the system
  (E10).

## 5. Level 2: Container

```mermaid
flowchart LR
  subgraph BR["The guest's browser"]
    APP["app.js + lib/: name gate, queue, album, card, photo prep"]
    SW["service worker: shell cache"]
    IDB[("IndexedDB: upload queue")]
  end
  subgraph EDGE["Cloudflare edge"]
    AS["static assets (binding ASSETS)"]
    WK["Worker (src/worker.js)"]
    CRON["cron trigger every 15 minutes"]
    LK["Durable Object SyncLock"]
    UG["Durable Object UploadGuard"]
    BUCKET[("R2 bucket shared-album-media")]
  end
  GD["Google Drive API"]

  APP -->|"GET /api/config, /api/list, /api/page"| WK
  APP -->|"POST /api/upload"| WK
  APP -->|"GET /i/key with Range"| WK
  APP -->|"load HTML, CSS, JS"| AS
  SW -->|"cache the shell"| AS
  APP -->|"keep files not yet sent"| IDB
  WK -->|"list, get, put, delete"| BUCKET
  WK -->|"count rate, read budget, video budget"| UG
  WK -->|"acquire and release"| LK
  CRON -->|"call scheduled()"| WK
  WK -->|"resumable upload"| GD
```
| Container | Responsibility | Why it is separated | Evidence |
| --- | --- | --- | --- |
| Static assets | Serve HTML, CSS, JS, decorative images and the service worker | Not counted as a Worker request and cached for free | E11 |
| Worker | routing, auth, upload, list, bundle, media proxy, sync, purge, limits | The single place that holds every secret and every ceiling | E17 |
| R2 bucket | Store media bytes and archive markers | Free egress and no database cost | E10, E17 |
| Durable Object `SyncLock` | Mutex for one archive run at a time, with a 900 second TTL | The one place where reads and writes are truly serialized | E17 |
| Durable Object `UploadGuard` | Per-IP rate counter, daily read budget, video budget | Aggregate counters must be race-free | E5, E17 |
| Cron trigger | Calls the archive every 15 minutes | Needs no one to press anything, and stops itself when unconfigured | E18 |
| Browser | File preparation, offline queue, card and cache | Cuts both the bytes and the requests that reach the server | E1, E17 |

## 6. Level 3: Components of the Worker

```mermaid
flowchart TD
  REQ["HTTP request"]
  ROUTE["route(): the route table"]
  SEC["withSecurity(): headers on every response"]
  AUTH["authOk, expired, uploadClosed"]
  CFG["handleConfig"]
  UPL["handleUpload"]
  SNIFF["sniffBody: first 32 bytes"]
  LST["handleList and groupObjects"]
  PGE["handlePage: multipart bundle"]
  MED["handleMedia and parseRange"]
  SYN["handleSync, scanPending, syncBatch"]
  PUR["handlePurge"]
  LIM["handleLimits"]
  SLK["SyncLock"]
  GRD["UploadGuard"]
  BUCKET[("R2 BUCKET")]
  DR["Google Drive"]

  REQ --> ROUTE --> SEC
  ROUTE --> CFG
  ROUTE --> AUTH
  ROUTE --> UPL
  ROUTE --> LST
  ROUTE --> PGE
  ROUTE --> MED
  ROUTE --> SYN
  ROUTE --> PUR
  ROUTE --> LIM
  CFG --> AUTH
  UPL --> AUTH
  UPL --> SNIFF
  UPL --> GRD
  UPL --> BUCKET
  LST --> AUTH
  LST --> GRD
  LST --> BUCKET
  PGE --> AUTH
  PGE --> GRD
  PGE --> BUCKET
  MED --> BUCKET
  SYN --> AUTH
  SYN --> BUCKET
  SYN --> SLK
  SYN --> DR
  PUR --> BUCKET
  CRON["scheduled() from cron"] --> SYN
```
| Component | File and route | Responsibility | Ceiling or rule enforced in the code | Evidence |
| --- | --- | --- | --- | --- |
| route and config | `route()` in `src/worker.js`, `/api/config` | Picks the handler by path, then returns the event data, file ceilings and the two-clock state | cache 600 seconds, 403 on a wrong code, 410 when closed | E17 |
| Security wrapper | `withSecurity()` and `SECURITY` | Adds CSP, nosniff, referrer policy, frame deny, permissions policy, HSTS to every response | Also applies to static assets through `public/_headers` | E5, E17 |
| Auth and clocks | `authOk()`, `expired()`, `uploadClosed()` | Compares the event code in a constant-time-ish way and decides whether the album is closed or uploads are closed | No cookie, no session | E17, E5 |
| Upload | `handleUpload()`, `/api/upload` | Checks the parameters, the size and the actual type, then writes to R2 create-only | 12 MB photo, 80 MB clip, `If-None-Match: *`, 412 on a duplicate | E17, E18 |
| Type sniffing | `sniffBody()`, `sniffType()` | Reads the first 32 bytes with `tee()` without buffering the whole body | JPEG, PNG, WebP, HEIC, MP4, WebM only | E17, E5 |
| List and grouping | `handleList()`, `groupObjects()` (in `src/lib.js`), `/api/list` | Lists 180 objects with customMetadata then folds variants into one item | 1 list page per request, a single cursor, hides items whose main file is not there yet | E17 |
| Bundle | `handlePage()`, `/api/page` | Packs up to 8 thumbnails into one `multipart/mixed` response | 200 KB per part, 620 KB per response, keys must pass `KEY_RE` | E17 |
| Media proxy | `handleMedia()`, `parseRange()`, `/i/<key>` | Streams object bytes and supports Range | 206, 416, 400, 404, `accept-ranges: bytes` | E17, E12 |
| Sync | `handleSync()`, `scanPending()`, `syncBatch()`, `pushToDrive()`, `/api/sync` | Finds files with no marker yet, uploads them to Drive and writes the marker | At most 24 files per run (10 on Free), 4 subrequests per file, concurrency 4 | E17 |
| Purge | `handlePurge()`, `/api/purge` | Deletes objects in batches with array delete | POST only, token in the header, 900 keys per call | E17, FR-16 |
| Limits | `handleLimits()`, `/api/limits` | Measures the account's real subrequest ceiling | Requires a token, destination URL restricted to cloudflare.com | E17, E5 |
| Guard | `UploadGuard` | Counts rate per IP, daily read budget, adds and checks the video budget | 2,000 per 5 minutes, 40,000 per day, 4,000 MB | E5, E17 |
| Sync lock | `SyncLock` | Grants one archive run at a time with a TTL | TTL 900 seconds, released automatically when it expires | E17 |

## 7. Architectural Observations
| Point | Measured state | Effect on the design | Evidence |
| --- | --- | --- | --- |
| No database | The gallery is built from `R2.list()` and grouped from key names alone | No state to sync, but search and sorting only cover the items already loaded | E17, E1 |
| Bundle byte budget | 8 images per response, 200 KB per part, 620 KB per response | Makes CPU predictable even when guests upload files of different sizes | E17 |
| CPU of `/api/page` | median 4.0 ms, p90 8.0 ms, cold start 16 ms | Inside the 10 ms ceiling with margin left | E9 |
| How the response is assembled | Streaming per chunk 14.6 ms average, Blob assembly 5.6 ms average | Blob is chosen even though it uses more memory per request | E9 |
| Upload limiter | 2,000 per 5 minutes per IP, fail-open | Stops a client that has run away without blocking the whole room behind one IP | E5, E17, E8 |
| Daily read budget | 40,000 per day, counted only for `/api/list` and `/api/page` | `/i/` is not counted, because a Durable Object call per image would add latency to every byte | E5 |
| Video budget | 4,000 MB per album, photos are never rejected because of it | Keeps the 10 GB bucket from filling with clips without cutting the guest's core ability | E5, E17 |
| Archive per run | At most 24 files, further limited by the subrequest budget: 10 on Free | 960 files per day on Free, 2,304 on Paid | E17 |
| Number of Durable Objects | Two (SyncLock, UploadGuard), SQLite-backed | A new counter can be added without a new binding, by reusing the existing one | E18 |
| static assets | Not counted as a Worker request, but cannot hold images created after deploy and does not support Range | Used only for the shell and decorative images, guest media must go through R2 | E11 |
| Platform ceilings | 100,000 requests per day, 10 ms CPU per invocation, R2 10 GB-month, 50 subrequests | Requirements that shape the whole system, not limits that code can remove | E10 |
| Monitoring | Observability is on and read with `wrangler tail`, but there is no alert | The system is known to be down when a guest says so, a recorded gap | E5, E9 |
| Deleting bytes | Deleted by hand after the album closes, no lifecycle rule | Deletion follows the date the host sets, not the age of the upload | E14 |

## 8. Deployment and Operations View
| Point | Value in use | Effect on the architecture | Evidence |
| --- | --- | --- | --- |
| Number of Workers | One per event (`shared-album`) | The event config lives in the `vars` of a single Worker | E18 |
| Config file | `wrangler.toml` is a public example, `wrangler.prod.toml` is gitignored | Event codes and secrets never enter git | E18 |
| Secrets | Three for Google Drive | The Worker fetches the access token itself, no local script holds a secret | E17, E18 |
| Domain | `*.workers.dev` and Cloudflare TLS | No cost, and the certificate renews itself | E18 |
| Prepared alternative | `PUBLIC_MEDIA_BASE` left empty | If an R2 custom domain is enabled later, media stops consuming Worker requests | E18, E11 |
| Cron | `*/15 * * * *` | 96 runs per day, counted as 0.1% of the quota in Worker requests | E18, E11 |

## 9. What This System Deliberately Does Not Have
| Absent | Reason | Accepted effect | Evidence |
| --- | --- | --- | --- |
| Central database | D1 caps blobs at 2 MB and R2 listing is enough for display | Search and sorting only cover the pages already loaded | E1, E17 |
| Account system and login | The host chose simplicity for guests | The link is the only credential and must be rotated after the poster is printed | E5 |
| CDN or media domain | No domain yet | Every media byte passes through the Worker and counts as a request | E11 |
| Image moderation | No time before the event and not a host requirement | An inappropriate photo must be deleted by the host personally | E13 |
| Alerting | No external system watches | Problems are learned later than they should be | E5 |

## 10. References
| Document | Relationship |
| --- | --- |
| [DATA-MODEL](DATA-MODEL.md) | Key structure and the state the containers manage |
| [SEQUENCE-DIAGRAMS](SEQUENCE-DIAGRAMS.md) | Message ordering between components |
| [PROCESS-FLOWS](PROCESS-FLOWS.md) | The processes each container takes part in |
| [ADR](../04-design/ADR.md) | Rationale for the technology choices and the alternatives rejected |
| [NFR-SPEC](../05-quality/NFR-SPEC.md) | The measures the architecture has to support |
| [API-CONTRACT](../04-design/API-CONTRACT.md) | The contract of each endpoint |
| [SECURITY](../../SECURITY.md) | Headers, file checks, limiters and what is not yet covered (E5) |
| [CPU-MEASUREMENTS](../../CPU-MEASUREMENTS.md) | CPU per endpoint and the 24 hour telemetry (E9) |
| [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) | Canonical IDs and locked numbers |
