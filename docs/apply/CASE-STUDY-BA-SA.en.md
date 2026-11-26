---
title: "Case Study: A Shared Event Album on Cloudflare Workers"
subtitle: "A business analyst and solution architect view"
author: ""
version: "1.0"
date: "November 2026"
scope: "One project, 12 chapters, every figure traced"
---

> This document comes from a project that was built and used, not from an exercise. Every number carries an evidence ID (E1 to E18). Appendix A maps each ID to the file that holds it.

## How to read this document

It answers the three questions a BA or SA interview tends to circle around.

1. What was the business problem, and how did it become requirements that can be measured? (Chapters 2 to 4)
2. How were choices made when the constraints pulled against each other? (Chapters 5, 6 and 11)
3. How do I know the delivery works, and what is still unknown? (Chapters 8 to 10, and 12)

Each chapter is written as the artefact it produced. Where something is unproven, the text says so.

---

# 1. Executive summary

## 1.1 The problem

A celebration with roughly 650 guests needed one album that every guest could reach from a single link, with no app install and no account. Guests would shoot photos or short clips in the phone browser, see everyone else's shots in the same grid, and download a thank-you card carrying their own name. The hosts wanted a copy of every original in their own Google Drive and an album that closed on a date without anyone watching it.

The constraints, not the feature list, shaped the design.
| Constraint | Value faced | Consequence for design |
|---|---|---|
| Workers request allowance (free plan) | 100,000 per day [E10] | Reduce requests per album visit, not just image size |
| CPU per invocation | 10 ms [E10] | A multi-image response needs a byte ceiling, not an item ceiling |
| R2 storage | 10 GB-month [E10] | Video needs its own budget and a refusal path; photos stay open |
| Subrequests per invocation | 50 [E10] | The Drive archive is capped at 24 files per run [E17] |
| Venue network | Everyone behind one NAT address | The per-IP limiter must be loose and fail-open or it blocks the room |
| Devices | Old iPhones through Android 16, LINE in-app browser | Test 11 profiles; every camera path needs a fallback |

## 1.2 Role and deliverables

One person did the work, from eliciting the brief to deploying it. The table separates the roles so a reader can check the artefacts against them.
| Role | Activities | Artefacts | Evidence |
|---|---|---|---|
| Business analyst | Elicited the brief, mapped stakeholders, defined requirements and acceptance criteria, prioritised scope, managed change | FR/NFR tables, acceptance criteria, requirement-to-test links, decision log | Chapters 4, 9, 11; [E6] [E7] [E12] |
| Solution architect | Ran build/buy analysis, chose the architecture, defined quality attributes, designed the API and data model, managed technical risk | Context diagram, component table, API contract, key model, decision log, risk register | Chapters 5, 6, 8, 11; [E17] [E18] |
| Delivery and QA | Built the automated suites, measured at production, closed the defects they found | 43 security cases, 31 API contracts, 21 UI checks, 20 card checks, 11 device profiles | Chapter 9; [E6] [E7] [E8] |

## 1.3 Measured outcomes
| Metric | Target | Measured | Evidence |
|---|---|---|---|
| Requests, first album open | 5 or fewer | 5 (was 17) | [E11] [E8] |
| Requests, repeat open | 1 | 1 (service worker cache) | [E11] |
| Requests, 15-photo page | 5 or fewer | 4 (1 list + 3 bundles) | [E11] [E8] |
| `/api/page` CPU | p90 below 10 ms | median 4.0 ms, p90 8.0 ms | [E9] |
| CPU from 24-hour telemetry | no `exceededCpu` | 10,028 requests, mean 1.26 ms, 44 over 10 ms (0.44%), zero `exceededCpu` | [E9] |
| Uploads at scenario L | zero errors | 2,000 requests in 157 s (200 guests × 5 photos) | [E15] |
| Concurrent use | zero errors | 140 requests (120 views + 20 uploads) in 22.7 s | [E15] |
| Album consistency after load | no duplicates, no gaps | 1,299 items across 16 pages | [E15] |
| Accessibility | axe 0 violations | 0 on all three tabs | [E6] [E1] |
| First framed preview on 3G | under 1 s | 271 ms (was 16,691 ms) | [E6] |
| Cost | zero on the free tier | zero; estimated under 1 THB per month at 300 guests | [E0] [E12] |

## 1.4 What this document does not claim

Three things were never proven, and Chapter 12 returns to them.

1. **No complete real-device matrix.** The camera, iOS HEIC decoding and the iOS share sheet were exercised through an emulated browser and real files, not across physical handsets [E6].
2. **The album never ran in front of 650 guests on venue wifi.** Load numbers come from a production probe and a lab machine [E8].
3. **No load test from several clients at once.** Measured throughput plateaus around 16 requests per second at the tester's own link, not at the Worker [E8].

---

# 2. Context and stakeholders

## 2.1 Project context
| Dimension | Value |
|---|---|
| Event | A wedding celebration (names and dates replaced in the portfolio fork) |
| Guests | About 650 [E1] |
| Access | One link plus a code in the query string. No login, no cookies [E5] |
| Target devices | Phones, from older iPhones to Android 16; LINE's in-app browser is the highest-risk case [E6] [E13] |
| Lifecycle | From one day before the event to one month after, with separate cut-offs for uploads and viewing [E14] |
| Budget | Zero on the free tier. Paid options were analysed and not taken [E11] |
| Team | One person, acting as BA, SA and developer |

What made the project hard was not the technology. It was 650 people doing the same thing at the same time on infrastructure with published ceilings.

## 2.2 Stakeholders
| Stakeholder | Wants | Worries about | How the project handled it | Evidence |
|---|---|---|---|---|
| Hosts (product owner) | Every guest photo, visible during the event, originals kept | Lost photos, an album left open, runaway cost | Agreed metrics and closing dates up front; runbook and an approved decision list | [E14] [E12] |
| Guests (end users) | Shoot and be done, without reading instructions | Lost uploads, a camera that will not open, their photo missing | Name gate before capture, offline queue, plain-language reasons, native camera fallback | [E12] [E16] |
| Event operator | Know the system state and fix it quickly | Deleting the wrong photo, deploying mid-event, silent full storage | Purge has a dry run and a manifest, prod config is separate, storage checked before the event | [E12] [E14] |
| Invitation designer | Their artwork used within its licence | Work reused outside the agreed scope | No artwork lifted from the invitation; new art generated and its provenance logged | [E4] |
| Platform providers (Cloudflare, Google) | Usage inside each service's limits | Quota exhaustion, expired tokens | Designed inside the ceilings, measured, documented the seven-day token and the fallback plan | [E10] [E14] |

## 2.3 Goals that pull against each other
| Goal A | Goal B | Where they collide | Choice made | Cost accepted |
|---|---|---|---|---|
| High image quality | Quota and storage | A 4.74 MB original [E10] | Resize and re-encode on the device (0.73 MB, 15.3%) [E10] | Pixel detail and all EXIF lost |
| Easiest possible flow | Knowing who took what | Asking for a name adds a step | Require a name before the camera, remember it on the device | A hesitant first moment for hurried guests |
| Open to everyone | Privacy | The link is the only credential [E5] | Treat the album as semi-public and tell the hosts plainly | Anyone with the link can view and upload |
| Keep the photos | 10 GB free storage | 13,600 objects is about 12.6 GB [E12] | Archive to Google Drive, then delete R2 after closing | A checked manual deletion instead of a lifecycle rule |
| Complete feature set | Time before the event | Days, not weeks | No database, no moderation, no membership system | The gaps listed in Chapter 12 |

## 2.4 Assumptions agreed with the hosts

1. Most guests use a phone and open the link from a chat app, not a desktop browser.
2. Guests will type a real name so they can find their own photos.
3. Uploaded photos do not need deleting during the event, except in an emergency.
4. The album closes on an agreed date, and the hosts keep a copy outside the system.

These are agreements, not empirical facts. Writing them down means a new fact can change one, instead of a silent assumption living inside the code.

---

# 3. Business problem and success metrics

## 3.1 The problem behind the feature request

The problem was not "we need an upload page". It was collecting and distributing photographs at an event with many people and a fixed amount of time.
| Problem | Cost if left alone | Measure designed |
|---|---|---|
| Photos scattered across guests' phones | Hosts chase them for weeks and never get them all | One shared album, visible immediately, archived to Drive |
| Guests must install an app or create an account | Low participation, especially among older guests | A single web page opened from a link, camera in the browser |
| iPhone photos do not open on Android | Half the room sees broken tiles | HEIC converted to JPEG on the device before upload |
| Venue wifi drops | Uploads lost mid-flight | Local queue with automatic retry |
| Aftercare falls on the hosts | Photos stranded in a system nobody maintains | Timed closure plus an archive the hosts own |

## 3.2 Targets against measurements
| Dimension | Metric | Target | Measured | Method | Evidence |
|---|---|---|---|---|---|
| Request efficiency | Requests, first album open | ≤ 5 | 5 | Counted in Chromium 390×844 | [E11] |
| Request efficiency | Requests, 15-photo page | ≤ 5 | 4 | Counted in the browser | [E11] [E8] |
| CPU | `/api/page` p90 (ms) | < 10 | 8.0 | `wrangler tail` reading `cpuTime` | [E9] |
| Reliability | Uploads in scenario L | 2,000/2,000 | 2,000/2,000 | Scenario test on production | [E15] |
| Reliability | Errors at 140 concurrent requests | 0 | 0 | Scenario test | [E15] |
| Consistency | Items after the load run | complete, no duplicates | 1,299 items, 16 pages | Compared against R2 | [E15] |
| Image quality | File size after processing (% of original) | ≤ 25% | 15.3% | Prep test on a 3200×2400 photo | [E10] |
| Image quality | PSNR / SSIM on a smooth photo | PSNR > 40 dB, SSIM > 0.99 | 42.6 dB / 0.991 | Comparison script | [E10] |
| Accessibility | axe violations | 0 | 0 | A11y test, three tabs | [E6] |
| Accessibility | Minimum tap target (px) | ≥ 40 | passes every profile | Device matrix, 11 profiles | [E6] |
| Experience | First framed preview on 3G (ms) | < 1,000 | 271 | Network matrix | [E6] |
| Cost | Monthly cost at 300 guests (THB) | < 1 | < 1 | Estimated from free-tier ceilings | [E0] |

## 3.3 Explicitly out of scope

Saying what is not built protects the scope as much as the backlog does.
| Not built | Reason | Consequence recorded |
|---|---|---|
| Accounts and login | The hosts chose the shortest path for guests | The link is the only credential [E5] |
| A central database | The gallery can be derived from R2 listing; D1 caps a blob at 2 MB [E1] | Ordering and search happen on the client |
| Moderation | No time before the event, and not requested | The host deletes an unsuitable photo by hand [E13] |
| Face blurring | Needs a consent flow and extra processing | An open risk the hosts decide on [E13] |
| Post-hoc editing | Complexity without serving the goal | An uploaded photo cannot be changed |
| A native app | The goal is no install | Limited to browser capability [E13] |

---

# 4. Requirements

## 4.1 Users and the journey
| Step | What the guest does | What the system must do | Measurable criterion | Evidence |
|---|---|---|---|---|
| 1 | Scans the QR code or opens the link | Validate the code, show the cover and how-to | Loads within 3 s on 4G | [E6] |
| 2 | Types a name | Unlock capture once the name is usable | Blocked when empty, digits only, or symbols | [E16] |
| 3 | Shoots or picks a file | Prepare it and show a review before sending | HEIC becomes JPEG before it reaches the server | [E1] [E13] |
| 4 | Reviews and taps upload | Send only on confirmation, recover on failure | Nothing leaves the device before the tap | [E6] |
| 5 | Opens the album | Newest first, paged, searchable | 5 requests for the first page; search by name and "mine" | [E11] |
| 6 | Downloads a photo or card | Produce a correct file at the right size | PNG 1240×1748, guest name not clipped | [E6] |

## 4.2 Functional requirements

Priorities follow MoSCoW. C marks Could, agreed out of this round.
| ID | Requirement | Priority | Acceptance criterion | Test evidence |
|---|---|---|---|---|
| FR-01 | Reach the album with a link and event code, no signup | Must | A wrong code returns 403 and leaks nothing | S01–S03 [E6] |
| FR-02 | Guest enters a name once and it is remembered | Must | Stored in localStorage and unlocks capture | N-01, N-05 [E16] |
| FR-03 | Shoot from the browser camera | Must | File enters the review strip, not the queue | U-01, U-02 [E16] |
| FR-04 | Pick a photo or clip from the device library | Must | One pick can carry both kinds | U-17 [E7] |
| FR-05 | Record video in the page with fallbacks | Must | Camera-only path works when the microphone is blocked | rec_permission [E6] [E12] |
| FR-06 | Review files and delete before sending | Must | Count and size shown; nothing sent before confirmation | U-01, U-05 [E16] |
| FR-07 | Prepare files on the device (HEIC, resize, EXIF, thumbnail) | Must | Stored bytes start `ff d8 ff` and carry no GPS | HEIC-REAL [E13] [E5] |
| FR-08 | Shared album, newest first, with paging | Must | First page is the latest, next page loads | scenario [E15] |
| FR-09 | Search by name and filter "mine" | Should | Filters correctly and distinguishes empty from loading | A-02, A-03 [E16] |
| FR-10 | Download a single photo with one of seven frames | Should | Preview before download; plain is the default | U-20 [E7] |
| FR-11 | Thank-you card with guest name, six frames, six blessings, TH/EN | Should | PNG 1240×1748, text never clipped | C-01 to C-05 [E16] |
| FR-12 | Download a set as a ZIP | Could | Archive opens in a standard unzipper | zip test [E6] |
| FR-13 | Offline queue with resume | Must | A refresh mid-upload continues later | queue test 11/11 [E12] |
| FR-14 | Two clocks: stop accepting, stop viewing | Must | After the cut-off reads work, writes return 410 | U01–U05 [E6] |
| FR-15 | Archive originals to the hosts' Google Drive | Should | 24 files per run, guarded by a lock | SYNC_MAX_PER_RUN [E17] |
| FR-16 | Operator tools: purge, sync, limits | Should | Purge needs a token and POST only | S24–S26 [E6] |
| FR-17 | Clear screens when the album closes or storage is full | Must | The guest knows what to do next | E04, storage_full [E7] [E13] |

## 4.3 Non-functional requirements
| ID | Area | Requirement | How it is proven | Current result | Evidence |
|---|---|---|---|---|---|
| NFR-01 | Performance | First album open costs at most 5 requests | Count requests in the browser | 5 | [E11] |
| NFR-02 | Performance | p90 CPU of the heaviest endpoint stays under 10 ms | `wrangler tail` | 8.0 ms | [E9] |
| NFR-03 | Capacity | 650 guests, three pages each, inside the daily quota | Arithmetic on measured request counts | 57,750 requests (58% of 100,000) | [E11] |
| NFR-04 | Availability | A Durable Object failure must not block guests | Exercise the fail-open path | Uploads still proceed | [E5] |
| NFR-05 | Resilience | Recover from a dropped upload | Cut the network in a test | Queue survives and retries | [E12] |
| NFR-06 | Security | Uploads create only; no overwriting another guest | Reuse an existing id | 412, original bytes unchanged | [E6] |
| NFR-07 | Security | Trust the bytes, not the declared header | Upload HTML named .jpg | 415 | [E6] |
| NFR-08 | Privacy | Stored photos carry no GPS | Inspect bytes after processing | APP1 stripped or re-encoded | [E5] |
| NFR-09 | Accessibility | axe 0 violations, tap targets ≥ 40 px | A11y test and device matrix | 0 violations, 11 profiles pass | [E6] |
| NFR-10 | Compatibility | Works on WebKit and Chromium from 320 px to 1280 px | Venue simulation and device matrix | pass | [E6] |
| NFR-11 | Cost | Stay on the free tier through the event | Measure requests and storage | 11,000 to 20,000 requests per day | [E8] |
| NFR-12 | Operability | Every failure tells the guest what to do | Read the copy in UI tests | pass per the copy table | [E16] |

## 4.4 Acceptance criteria as scenarios

**AC-01 Nothing is sent before confirmation**

- Given a guest has picked two files and has not tapped upload
- When the queue and the network log are inspected
- Then no upload request exists and the button reads "upload (2)"

**AC-02 An unusable name is refused with a specific reason**

- Given the name field is empty, digits only, or contains HTML
- When the guest tries to open the camera
- Then the camera does not open and a Thai message states the exact reason

**AC-03 A duplicate id cannot damage an existing photo**

- Given an object exists at a key
- When an upload arrives with the same id
- Then the server answers 412 and the stored bytes are unchanged

## 4.5 Linking requirements to design and tests

The full matrix is in Appendix C. A sample shows how gaps between what was asked, what was built and what was proven are kept visible.
| Requirement | Architectural decision | Test case | Status |
|---|---|---|---|
| FR-08 newest first | Invert the clock in the id, read the time from metadata | scenario L | closed |
| FR-10 framed download | Redraw the frame in Canvas, because CSS never enters the file | U-20 | closed |
| FR-13 offline queue | IndexedDB, 20 files / 50 MB, 24-hour TTL | queue test 11/11 | closed |
| NFR-02 CPU | Concatenate into a Blob instead of streaming chunks | CPU measurement | closed |
| NFR-06 no overwrite | Conditional put with `If-None-Match: *` | S05, S06 | closed |

---

# 5. Options analysis

## 5.1 Build or buy: the real candidates

Before designing, the question "why not use something that already exists" needs an answer. The table records verified limits, not impressions.
| Option | Limiting fact | Consequence | Evidence |
|---|---|---|---|
| Google Photos Library API as the store | 10,000 requests per project per day; sharing APIs removed after 31 March 2025; service accounts unsupported; OAuth verification required (unverified apps cap at 100 new users); `batchCreate` limited to 50 items | Cannot hold the album and cannot share it with guests | [E10] |
| rclone to Google Photos | Uploads only to albums it created; the shared client_id is being retired during 2026 | Requires a private OAuth client, and still cannot share | [E10] |
| Vercel Hobby | 4.5 MB request/response body; over-quota waits 30 days | Phone photos exceed the body limit, and one mistake stops the month | [E10] |
| Supabase free | 500 MB database, 1 GB storage, project pauses after a week idle | Cannot hold 13,600 objects and pauses before the event | [E10] |
| Self-hosted open source (Guestroll, PicPeak) | Guestroll works but has a small community; PicPeak is photographer-oriented with a CRM and no QR designer | Server to operate, and feature removal would not finish in time | [E10] |
| Immich | AGPL; needs 6 GB RAM and 2 cores | Beyond the machine and the timeline, with a monthly cost | [E10] |
| Commercial products (Guestpix, Wedbox, PhotoCircle) | Guestpix free tier holds 50 photos for 30 days, paid packs 59 to 119 USD; Wedbox free for 2 months then 2.50 USD per month; PhotoCircle needs an app | Fails "one link, no app", and costs money | [E10] |
| Custom on Cloudflare Workers + R2 | Fits the free tier if request count is controlled; R2 egress is free; Durable Objects provide a lock | Chosen | [E11] [E10] |

The reason to build was not a preference for writing code. Three core requirements collided with every alternative: phone photos exceed a 4.5 MB body limit, guests must not install anything, and the hosts must get their originals back. Workers plus R2 was the only option that satisfied all three with no monthly bill.

## 5.2 Solving the request ceiling

Choosing the platform did not solve the quota. At 650 guests opening three pages each the event costs 57,750 requests, or 58% of the daily allowance before a single upload [E11].
| Option | Event-day requests | Share of 100,000 | Cost | Time | Event-day risk | Note |
|---|---|---|---|---|---|---|
| Do nothing | 57,750 | 58% | 0 | 0 | medium | Leaves 42% for uploads |
| A1 Workers Paid for one month | 57,750 but no daily cap | uncapped | about 180 THB | 5 minutes | very low | Also gives 30 s CPU and 1,000 subrequests |
| A2 R2 custom domain | 28,500 | 29% | about 350 to 450 THB per year | 30 minutes | low | Domain must sit in the same account |
| A3 r2.dev | 28,500 | 29% | 0 | 5 minutes | high | Documented as rate-limited and not for production |
| B1 Presigned URLs | 28,500 | 29% | 0 | 3 to 4 hours | medium | No CDN cache, long URLs |
| B2 Batch upload | 32,550 | 33% | 0 | 4 to 6 hours | medium | Loses per-file retry |
| B3 Bundle read (built) | 30,450 | 30% | 0 | 4 to 6 hours | medium to high | Measured, worked |
| B1 + B2 | about 3,300 | 3% | 0 | 8 to 10 hours | medium | Both changes together |

**B3 was built** because it could be measured immediately and depended on neither DNS nor a payment. A1 stayed as the cheapest fallback (5 minutes, about 180 THB) if event-day traffic crossed 70% of the ceiling [E11].

Two verified facts eliminated most attractive-sounding options. Cloudflare counts every request that enters the Worker even on a cache hit, and static assets are free but cannot hold media created after deploy and do not support Range, which breaks video on Safari [E11]. That left only "keep requests out of the Worker" or "pay".

## 5.3 Options rejected, with reasons
| Option | Why rejected | Saving given up |
|---|---|---|
| Shrink the page from 15 photos to 8 | Cuts about 7% of requests but forces noticeably more paging | Not worth the worse experience |
| Service worker plus guest-side cache | Does not help the first visit, which dominates | Helps only the week after the event |
| "Mine" filter as the main quota measure | Depends on behaviour that was unknown | Kept as a feature, not a quota measure |
| Move media to static assets | Cannot hold post-deploy media and has no Range support | Ruled out early |

---

# 6. Solution architecture

## 6.1 Context

```
                    ┌─────────────────────────────┐
   650 guests  ───▶ │  Cloudflare Worker          │
   (browser)        │  /api/config /api/upload    │
        ▲           │  /api/list  /api/page       │
        │           │  /i/<key>   (media proxy)   │
        │           └───────┬─────────────┬───────┘
        │                   │             │
        │             ┌─────▼─────┐  ┌────▼─────────────┐
        └─────────────│  R2 bucket │  │ Durable Objects  │
          static      │  m/<id>... │  │ SyncLock         │
          assets      └─────┬──────┘  │ UploadGuard      │
                            │         └──────────────────┘
                      cron every 15 min
                            │
                      ┌─────▼──────────────┐
                      │ Google Drive folder │
                      │ (drive.file scope)  │
                      └────────────────────┘
```

## 6.2 Components and responsibilities
| Component | Responsible for | Why separate | Evidence |
|---|---|---|---|
| Worker (ES module) | Routing, code auth, upload, list, bundle, media proxy, purge, sync | The only place that holds secrets and ceilings | [E17] |
| Static assets (`public/`) | HTML, CSS, JS, art, service worker | Not counted as Worker requests and cached freely | [E11] |
| R2 bucket | Originals, thumbnails, video posters | Free egress, no database fee | [E10] |
| `SyncLock` Durable Object | One archive run at a time, with a TTL | The one place reads and writes are serialised | [E17] |
| `UploadGuard` Durable Object | Per-IP rate window, daily read budget, video budget | A shared counter must be race-free | [E5] [E17] |
| Cron trigger | Start the archive every 15 minutes | No human trigger, and it no-ops without config | [E18] |
| Google Drive (`drive.file`) | Off-site copy in the hosts' folder | Narrow scope, no sensitive-scope verification | [E10] |
| Browser: app, queue, canvas, service worker | Prepare files, queue offline, draw cards, cache the shell | Removes bytes and requests from the server path | [E1] |

## 6.3 Storage model

No database, by design. The gallery comes from `R2.list()` and the grouping comes from key naming.
| Key | Content | Target size |
|---|---|---|
| `m/<id>.jpg` | Resized original | about 0.3 to 0.7 MB |
| `m/<id>-t.jpg` | 480 px thumbnail | about 40 to 60 KB |
| `m/<id>.<ext>` | Video | up to 80 MB |
| `m/<id>-p.jpg` | Video poster frame | same as a thumbnail |

**Ordering.** R2 lists keys ascending, and an epoch-based id made the first page the oldest photo. The id now inverts the clock (`9999999999999 - now`), so the newest key sorts first, and the real time is read from `customMetadata.ts` [E15].

**Grouping.** `groupObjects` folds the original, thumbnail and poster into one item and hides items whose parts have not arrived, so a guest never sees a broken tile [E1] [E17].

## 6.4 API contract
| Endpoint | Method | Auth | Success | Designed failures |
|---|---|---|---|---|
| `/api/config` | GET | event code | event details and limits | 403 `bad_code`, 410 `expired` |
| `/api/upload` | POST | event code | 200 `{ok, key, url}` | 400 `bad_id`/`bad_kind`/`bad_ext`, 412 `precondition_failed`, 410 `upload_closed`, 411, 413 `too_large`, 415 `bad_type`, 429 `too_fast`, 507 `storage_full`/`video_full` |
| `/api/list` | GET | event code | items and cursor | 403, 410, 429 `too_busy` |
| `/api/page` | GET | event code | `multipart/mixed`, up to 8 thumbnails | 400 `no_keys`, 403, 410, 413, 429 |
| `/api/sync` | GET/POST | header token | archive status | 403, 405 |
| `/api/purge` | POST | header token | count deleted | 403, 405 |
| `/api/limits` | GET | event code | ceilings and usage | 403 |
| `/i/<key>` | GET | event code | object bytes, Range supported | 400, 404 |

## 6.5 Upload of one photo

1. The guest picks a file. The browser checks the bytes and converts HEIC to JPEG when it cannot decode it [E1].
2. The page resizes, re-encodes and strips EXIF, including GPS [E5].
3. It builds a 480 px thumbnail and holds everything in page memory. Nothing has been sent.
4. The guest reviews the strip and taps upload.
5. The client mints an id from the inverted clock and posts it with `content-length`.
6. The Worker checks size, the declared type and the real type from the first 32 bytes, then writes with `If-None-Match: *`.
7. A duplicate key returns 412, which the client treats as "already stored" and does not resend.
8. The Worker returns the key; the image is read through `/i/<key>` or a custom domain when configured.
9. If the network drops, the file stays in IndexedDB and retries with the same id, so no duplicate appears [E12].

## 6.6 Quality attributes and the tactics used
| Attribute | Tactic | Verified number |
|---|---|---|
| Request efficiency | Bundle thumbnails into one `multipart/mixed` answer | 15 photos drop from 15 requests to 4 [E11] |
| CPU efficiency | Build one Blob and let the runtime send it, instead of streaming chunks | 14.6 ms falls to a 5.6 ms mean [E9] |
| Predictability | 620 KB per response and 200 KB per part | Full-size photos cannot slip into a bundle [E17] |
| Availability | Fail open when the Durable Object errors | A broken counter cannot stop the room [E5] |
| Resilience | Three retries with backoff, then keep the file locally | No proven file loss [E12] |
| Security | Create-only, 32-byte sniff, CSP, header token | 42 cases pass [E6] |
| Privacy | Strip EXIF and never store location | Tested with a GPS-tagged JPEG [E5] |
| Cost | Free static assets, free R2 egress, byte budget | zero [E0] |

## 6.7 Deployment and environment
| Item | Decision | Reason |
|---|---|---|
| Config files | `wrangler.toml` is the public sample; `wrangler.prod.toml` is gitignored | Event code and secrets stay out of git [E18] |
| Google secrets | Three values via `wrangler secret put` | Never in files or logs [E18] |
| Domain | `*.workers.dev` with Cloudflare TLS | No cost, automatic certificates |
| Static assets | One-year immutable cache | Fewer requests, but a change needs a new filename [E13] |
| Observability | Enabled, read through `wrangler tail` | CPU and errors are visible [E18] [E9] |
| Event code | Query string, separate prod config | Must be rotated after the poster is printed [E5] |

---

# 7. Experience design and accessibility

## 7.1 Five principles

1. **Nothing leaves the device until the guest says so.** The review strip is a gate, not an option.
2. **Every failure names a cause and an exit.** No error codes on screen.
3. **One action to recover.** A stuck queue has one button that resumes it.
4. **Thai that a guest understands instantly.** No technical vocabulary.
5. **Fewer decisions.** Safe defaults: plain frame, no deletion, no auto-send.

## 7.2 The name gate
| Rule | Reason | Evidence |
|---|---|---|
| A name is required before capture | Makes a guest's photos findable and gives every photo an owner | N-01 [E16] |
| A single name is enough | Many Thai guests type one name, and requiring two stalled them | N-02 [E16] |
| Digits-only names are refused | A name that cannot be searched is useless | N-03 [E16] |
| Markup and symbols are refused | Prevents injection and unreadable names | N-04 [E16] |
| A duplicate name is offered, never applied | The owner of the name decides | N-06 [E16] |

**A defect this testing found.** The first duplicate-name helper filtered out every name equal to the one being checked, so an exact duplicate could never be detected; only "same first name, different surname" ever matched. The fix counts names instead of filtering, and keeps `my_names` in localStorage so a guest is not warned about themselves [E1].

## 7.3 The review strip
| Element | Rule |
|---|---|
| Counter | Files and total size in MB |
| Per-file delete | Allowed before sending; confirm when clearing all |
| Primary button | Disabled at zero and carries the count |
| Explanatory line | States that nothing has been sent until the button is pressed |

The point is that "not sent yet" is visible, not merely explained.

## 7.4 Screen copy for failure states
| Situation | Copy used | Design reason |
|---|---|---|
| Name has symbols | ชื่อไม่ต้องมีสัญลักษณ์พิเศษ ใช้ตัวอักษรเท่านั้น | Says what to fix without blame |
| Name is digits only | ชื่อต้องมีตัวอักษร ไม่ใช่ตัวเลขล้วน | Names the exact case |
| Wrong file kind | ไฟล์นี้ไม่ใช่รูปหรือวิดีโอ เลือกไฟล์อื่นนะ | Immediate exit |
| Search finds nothing | ไม่พบภาพของ "..." ในภาพที่โหลดมา ลองพิมพ์ให้สั้นลง หรือกดโหลดเพิ่ม | Explains the system boundary instead of implying loss |
| Too many requests | ตอนนี้มีคนส่งพร้อมกันเยอะ รอสักครู่แล้วลองอีกครั้งนะ | Separated from "album full", which made guests stop shooting |
| Storage full | อัลบั้มเต็มพื้นที่แล้ว แจ้งเจ้าภาพ | The guest is not at fault |
| Video budget spent | อัลบั้มรับวิดีโอครบแล้ว ส่งเป็นรูปแทนได้เลย | Offers what still works |

## 7.5 Measured accessibility
| Requirement | Value | Proof |
|---|---|---|
| axe violations | 0 | A11y test on three tabs [E6] |
| Minimum tap target | 40 px | Device matrix, 11 profiles [E6] |
| Minimum text size | 11 px | Device matrix [E6] |
| Text-size control | 0.9, 1, 1.12, 1.25 of root | Font control test; the largest step does not overflow [E6] |
| Guest names in the DOM | `textContent` only | Stored XSS test [E6] |
| Contrast | 6.8:1 body, 4.5:1 buttons | Every token pair checked [E4] |
| Colours banned from text | gold (2.3:1) and green (4.4:1, display only) | Design spec rule [E4] |

## 7.6 Behaviour on a weak network
| Situation | Behaviour | Evidence |
|---|---|---|
| Upload drops | Three retries with backoff, then keep it locally with a message | [E12] |
| Tab closed or refreshed | IndexedDB queue restores and reports how many files | queue test 11/11 [E12] |
| Offline reopen | The service worker serves the shell and the cached album | Venue simulation [E6] |
| Opened inside LINE | The service worker is not registered, because LINE's browser breaks it | [E12] |
| Device storage nearly full | Warn at 80% of quota and refuse to corrupt the queue | [E12] |

## 7.7 What the experience work bought
| Path | Before | After | Method |
|---|---|---|---|
| Framed preview on 3G | 16,691 ms | 271 ms | Network matrix [E6] |
| Framed preview on slow 4G | 2,756 ms | 258 ms | Network matrix [E6] |
| Card ornaments loaded at boot | 194 KB | 12 KB | Network matrix [E6] |
| Requests when the album tab opens | 15 | 4 | Request count [E11] |

---

# 8. Risk and how it was managed

## 8.1 Method

Before deployment, failure was simulated dimension by dimension rather than listed from imagination.
| Dimension | Values exercised |
|---|---|
| Guests | 1 to 650 |
| Files per guest | 1 to 20 |
| File size | 8 KB to 80 MB |
| Network | good, slow uplink, dropped mid-body, offline |
| Concurrency | 1 to 200 parallel uploads |
| State | fresh, refresh mid-upload, two devices one name, expired link, full storage |
| Operator | wrong code, stale cursor, deploy mid-event, two dev servers |

Each risk records its cause as **O** (our logic, fixable) or **P** (a published platform limit that code cannot remove). The distinction mattered: trying to code around a P burns the time the O risks need.

## 8.2 Principal risks and controls
| Risk | Cause | Likelihood | Impact | Control | Status |
|---|---|---|---|---|---|
| Daily request allowance exhausted | P | low (about 20,000 per day) | site down for the day | Bundle read, daily measurement, Workers Paid fallback | accepted, measured [E8] |
| R2 10 GB full | P | medium with video | everything stops accepting | 4,000 MB video budget and a 507 path | closed for video, open for photos [E5] |
| CPU over 10 ms | P | low | that request fails | 620 KB and 8 photos per bundle | measured, p90 8 ms [E9] |
| Rate limiter blocks the room | O | high if set low | guests cannot upload | 2,000 per 5 minutes per IP, fail-open | fixed and tested [E8] |
| Guest overwrites another photo | O | medium without a guard | lost photo | create-only with `If-None-Match` | closed [E5] |
| iPhone HEIC unreadable elsewhere | P+O | medium | half the room sees broken tiles | Convert on the device | closed with a real HEIC [E13] |
| iPhone HEVC clip will not play on Android | P | medium | dead clip | Refuse MOV with an explanation, ask for in-app recording | closed by policy [E13] |
| Camera or microphone denied | O | medium | cannot record | Camera-only attempt, then the phone camera | closed [E12] |
| Stale cursor returns 500 | O | low | page fails to load | Retry without the cursor | closed [E15] |
| Drive token expires in seven days | P | high | no off-site copy | Documented renewal and a reminder | open [E14] |
| Search covers only loaded photos | O | medium | a guest thinks a photo is lost | State the boundary; optionally load three pages | open, awaiting decision [E12] |
| ZIP packs only loaded photos | O | medium | the count does not match expectation | Rename the button to match reality | open, awaiting decision [E12] |

## 8.3 Open risks and who decides
| Risk | Severity | Owner | How to close |
|---|---|---|---|
| No moderation and no face blurring | Material | hosts | Agree a policy and consent before the event, or accept it in writing |
| Drive token expires during the event | Blocking if the archive is the primary copy | operator | Renew before the event and set a reminder |
| R2 deleted before the archive catches up | Blocking | operator | Check `pending: 0` before every deletion |
| No alerting when the site is down | Material | hosts | One external uptime check |
| Real-device matrix incomplete | Material | hosts | Rehearse five handsets per group M |
| The link escapes the event | Material | hosts | Rotate the code after printing and accept semi-public use |

## 8.4 Incidents that changed the design
| Incident | Actual cause | Fix | Evidence |
|---|---|---|---|
| The limiter shipped at 300 per 5 minutes and would refuse the room | Configured on the assumption of one person per IP | Raised to 2,000 and re-ran 600 requests with zero errors | [E8] |
| Video would not play on iPhone | `/i/` answered 200 to every request; Safari needs 206 | Added `parseRange`, answers `206 bytes 0-99/692` | [E12] |
| The first album page showed the morning's photos | R2 lists ascending and ids started with the epoch | Inverted the clock in the id | [E15] |
| Tapping record did nothing on Android 16 | Asked for camera and microphone together, then gave up when either was denied | Try camera only, then hand over to the phone camera | [E1] |
| The duplicate-name helper could never fire | Filtered out equal names before comparing | Count names instead | [E1] |

---

# 9. Test strategy and quality evidence

## 9.1 Shape of the strategy

Testing followed risk, not symmetry. The camera path and the quota path carry the event, so they carry most of the checks.
| Tier | Suite | What it proves | Needs |
|---|---|---|---|
| 1 | 24 unit cases | Pure logic: key parsing, range, URLs, Thai dates, the guard counter | nothing |
| 2 | ZIP plus a real unzip | The archive opens, CRCs match, names are UTF-8 | nothing |
| 3 | A11y test | axe finds no violation on three tabs | Chromium |
| 4 | Device matrix, 11 profiles | No sideways scroll, taps ≥ 40 px, text ≥ 11 px | Chromium |
| 5 | Venue simulation | WebKit, LINE UA, 3G, a dead request, offline, 320 px, CSP | WebKit and Chromium |
| 6 | 31 production contracts | Headers, 400/403/410/413/415/429, CORS, Range, traversal | live network |
| 7 | 43 security cases, four phases | Trust boundaries: auth, create-only, sniffing, read ceiling, upload window, XSS | throwaway servers |
| 8 | Journey and explore | A guest completes the whole path, with a screenshot per step | Chromium |

## 9.2 Numbers from the recorded runs
| Suite | Count | Result | Evidence |
|---|---|---|---|
| Unit | 29 cases | all pass | [E6] |
| UI end to end | 22 checks | 22/22 | [E0] |
| Thank-you card | 20 checks | 20/20 | [E0] |
| Security | 42 cases, 4 phases | all pass | [E6] |
| Production contracts | 31 cases | 31/31 | [E6] [E10] |
| Production browser | 14 cases | 14/14 | [E10] |
| Device matrix | 11 profiles | 11/11 | [E8] |
| axe | three tabs | 0 violations | [E6] |
| Scenarios | 11 situations | 11/11 | [E15] |
| Stability | 15 cases | 13 pass, 2 warnings, 0 bugs | [E8] |
| Chaos | 41 cases | 40 pass, 1 skip, 0 fail | [E8] |
| Venue simulation | 11 cases | 11/11 | [E8] |

Counts differ between documents because suites grew between runs. This table uses the latest figures recorded in `docs/TESTING.md`.

## 9.3 Defects the tests found, and what changed
| Defect | Symptom | Cause | Fix | Evidence |
|---|---|---|---|---|
| Rate limit set far too low | 600 requests produced 24 rejections | Assumed one person per IP | 2,000 per 5 minutes; rerun with zero errors | [E8] |
| Safari could not play video | Player stalled | `/i/` ignored Range | Added `parseRange`, returns 206 | [E12] [E15] |
| First page showed old photos | Morning photos appeared first | R2 lists ascending | Inverted the clock in the id | [E15] |
| Stale cursor caused a 500 | Next page failed | Cursor had expired | Retry without it | [E15] |
| Concurrent identical id caused a 500 | Duplicate upload errored | No conflict handling | Answer 412 so the client can retry | [E15] |
| Duplicate names never detected | No warning appeared | Equal names filtered before comparison | Count instead | [E1] |
| HEIC unreadable on Android | Broken tiles | Android cannot decode HEIC | Convert on the device, store JPEG | [E13] |
| Recording did nothing on Android 16 | Tap produced silence | Combined camera and microphone request | Three-step fallback and the native camera | [E1] |
| Framed preview took 16.7 s on 3G | Guests waited | Used the full image and warmed every ornament | Render from the decoded thumbnail, warm one ornament | [E6] |

## 9.4 What the tests cannot prove

1. **A real camera on a real handset.** Chromium can fake a camera; Safari and LINE cannot be assumed to behave the same.
2. **HEIC decoding on every iPhone model.** A real HEIC was converted, but the file came from one device.
3. **The iOS share sheet and downloads inside LINE.** The fallback path is tested; LINE's own save dialog has not been seen.

All three are recorded as risks rather than smoothed over with "should work" [E13].

## 9.5 The gate before deploy
| Order | Gate | Criterion |
|---|---|---|
| 1 | Unit | 29/29 |
| 2 | UI | 22/22, no console error |
| 3 | Card | 20/20 |
| 4 | Narrow screen | passes at 320 px |
| 5 | Thai scan | no mojibake |
| 6 | Human check | name gate, duplicates, search, footer dates |
| 7 | One forced failure | cut the network mid-upload; the file stays queued and retries |

---

# 10. Operations and lifecycle

## 10.1 Two clocks
| Clock | Controls | Value at the event | Behaviour when reached |
|---|---|---|---|
| `UPLOAD_UNTIL` | Accepting new files | 28 Nov 2026 [E14] | Upload answers 410; viewing and downloads still work |
| `EXPIRES_AT` | Access to the album | 29 Dec 2026 [E14] | Every API answers 410 and the UI shows a closing screen |
| R2 deletion | Stored bytes | after closing | Done by hand from a checked procedure, not a lifecycle rule |

Two clocks exist because the hosts wanted to stop new photos quickly but keep the album readable for a month. That one small requirement touched ten files and every date printed on screen [E1].

## 10.2 The Drive archive
| Element | Value | Reason |
|---|---|---|
| Frequency | every 15 minutes [E18] | Keeps up during the event without spending requests |
| Files per run | 24 [E17] | One file costs two subrequests and the ceiling is 50 |
| Maximum per day | 2,304 files | 24 × 96 runs |
| Overlap protection | `SyncLock` Durable Object with a TTL | An isolate killed mid-run must release the lock |
| Marker write | after a successful upload | Prevents double counting; tolerates rare duplicates |
| Token expiry | stops silently, `pending` grows | A gap that must be watched [E14] |

## 10.3 Retention and deletion

The order exists so the privacy page's promise is true rather than decorative.

1. After the closing date the API answers 410 by itself, so nothing can be added or read through the site.
2. Confirm the archive caught up with `GET /api/sync?dry=1`, which must report `pending: 0`.
3. Write a local manifest of what is about to be deleted.
4. Delete media with `POST /api/purge` (or the script that calls it), then clear the archive markers.
5. Send the hosts the Drive folder link. That copy is theirs.

**Decision not taken:** no lifecycle rule. A rule deletes by upload age, not "days after the event", and it cannot be undone [E14].

## 10.4 Operator runbook
| Task | Command or method | Risk to watch |
|---|---|---|
| Start local dev | `npm run dev` | Check that no old dev server still owns port 8787 |
| Run every local suite | `npm run test:all:local` | Slow, needs a browser |
| Security suite | `npm run test:security` | Uses throwaway servers and cleans up |
| Inspect the album | `python scripts/clean_album.py --list` | Read-only |
| Plan a test cleanup | `python scripts/clean_album.py --guest TEST --dry-run` | Review before deleting |
| Clear the album before the event | `python scripts/clean_album.py --all --yes` | Destructive; needs a manifest and approval |
| Deploy | `npx wrangler deploy -c wrangler.prod.toml` | Never while guests are uploading |
| Post-deploy smoke | `node scripts/prod_smoke.mjs` | Needs the URL and code |
| Watch CPU and errors | `npx wrangler tail --format json` | Read `cpuTime`, do not guess |

## 10.5 Cost model
| Item | Actual use | Free-tier ceiling | Status |
|---|---|---|---|
| Worker requests | about 20,000 per day | 100,000 per day | about 80% headroom [E8] |
| R2 storage | about 12.6 GB at 13,600 objects | 10 GB-month | 2.6 GB over, about 5.6 THB per month [E12] |
| R2 operations | about 6,000 per day | 1M Class A, 10M Class B per month | far from the ceiling [E8] |
| CPU | 1.26 ms mean | 10 ms per invocation | no `exceededCpu` [E9] |
| Paid option | Workers Paid for one month | no daily cap | about 180 THB if needed [E11] |
| Media domain | not bought | optional | about 350 to 450 THB per year for a permanent request cut [E11] |

The project cost zero. The only unavoidable marginal cost is R2 storage over the free tier, which was estimated in advance and accepted by the hosts [E12].

## 10.6 Observability
| Watched | Method | Expected | Missing |
|---|---|---|---|
| Daily requests | dashboard or telemetry | about 20,000 | no automatic alert |
| CPU per request | `wrangler tail`, Analytics SQL | 1.26 ms mean | no alert |
| 5xx | tail | zero | 12 and 2 events came from older builds, not the evaluated one [E9] |
| R2 space | dashboard before the event | under 10 GB | checked by hand |
| Archive state | `/api/sync?dry=1` | `pending: 0` | silent token expiry |

---

# 11. Decision log

Each entry follows the ADR shape: context, options, decision, consequence. Every decision has evidence in the repository.

**D-01 No database**

- Context: the gallery needs ordering and paging, but D1 caps a blob at 2 MB and photos are larger.
- Options: D1 with a `sheet_no` table, an external database, or R2 listing.
- Decision: derive the gallery from `R2.list()` and group by key name.
- Consequence: no database fee and no state to synchronise, but search and ordering only cover what is loaded [E1] [E12].

**D-02 One R2 prefix**

- Context: listing must stay cheap and grouping must be deterministic.
- Decision: one `m/` prefix, with `-t` and `-p` suffixes marking thumbnails and posters.
- Consequence: grouping is string work, and a strict regex is needed to keep foreign keys out [E17].

**D-03 Bundle thumbnails under a byte budget**

- Context: 15 photos meant 15 requests, and the daily quota was the first wall.
- Options: fewer photos per page, a CDN, or one bundled response.
- Decision: `/api/page` carries up to 8 thumbs, 200 KB per part, 620 KB total.
- Consequence: 15 photos become 4 requests, but the first image waits for the bundle, with a per-image fallback when a bundle fails [E11] [E17].

**D-04 Build a Blob instead of streaming chunks**

- Context: the streaming version averaged 14.6 ms, over the 10 ms ceiling.
- Decision: concatenate parts into one Blob and let the runtime send it.
- Consequence: 5.6 ms mean and 8 ms p90, at the cost of more memory per request [E9].

**D-05 Create-only uploads**

- Context: ids appear in `/api/list`, and `put` overwrites by default.
- Decision: `If-None-Match: *`, with 412 for a second writer.
- Consequence: guests cannot replace each other's photos, and retries stay safe [E5].

**D-06 Fail-open rate limiter**

- Context: the whole room shares one public address, and the counter lives in a Durable Object.
- Decision: 2,000 per 5 minutes per IP, and allow the request when the counter fails.
- Consequence: a runaway client is contained, the room is not, and a broken counter can over-book [E5] [E8].

**D-07 Separate the upload cut-off from the album expiry**

- Context: the hosts wanted to stop new photos early and keep viewing for a month.
- Decision: `UPLOAD_UNTIL` is checked in the upload handler only, and `/api/config` exposes both dates.
- Consequence: more files and every date printed, but behaviour that matches the request [E1] [E14].

**D-08 Prepare files on the device**

- Context: a 4.74 MB original strains both storage and venue bandwidth.
- Decision: convert HEIC, resize, re-encode, strip EXIF and build a thumbnail before upload.
- Consequence: 15.3% of the original size and no GPS, at the cost of pixel-level detail [E10] [E5].

**D-09 No login, the link is the credential**

- Context: a guest must be shooting within seconds and the hosts did not want accounts.
- Decision: the event code in the query string is the only gate.
- Consequence: the simplest possible entry, but anyone with the link is in, so the code must rotate [E5].

**D-10 Archive to Google Drive, not Google Photos**

- Context: Google Photos removed sharing APIs and caps projects at 10,000 daily requests.
- Decision: use Drive with the `drive.file` scope, which is non-sensitive and avoids heavy verification.
- Consequence: the hosts get a folder they own, but a Testing-mode refresh token expires in seven days [E10] [E14].

---

# 12. Lessons, gaps and competency mapping

## 12.1 Lessons worth reusing

1. **A platform ceiling is a requirement.** Knowing the limits before designing produced the right architecture without a rewrite.
2. **Measure at production.** The version that looked light (streaming) was nearly three times heavier than the one that looked memory-hungry (Blob) [E9].
3. **Test with real files and simulated handset profiles.** The defects that mattered came from a real HEIC and a simulated Android profile, not from mocks [E1].
4. **Screen copy is a feature.** Telling guests the album was "full for today" stopped them shooting; naming the real cause kept them going [E5].
5. **Write down every accepted limit.** A recorded gap becomes a decision; an unrecorded one becomes silent debt.
6. **A wrong default is the worst kind of bug.** A 300-per-5-minute limiter would have refused the room, and no unit test could see it until the test ran at room scale [E8].

## 12.2 Open gaps
| Gap | Why it is a gap | Consequence if left open | How to close | Class |
|---|---|---|---|---|
| No complete real-device matrix | Camera, HEIC and share sheet can only be proven on hardware | Some guests cannot take part | Rehearse five handsets per group M | Material |
| No 650-guest run on venue wifi | Numbers come from a probe and a lab | The ceiling may arrive sooner than calculated | Load test from several clients on site | Blocking if unproven |
| Drive token expires in seven days | The OAuth app is still in Testing | No off-site copy after the event | Renew and set a reminder, or publish the app | Blocking |
| Search and ZIP cover loaded data only | A deliberate trade against request count | Guests may believe photos are lost | Load more while searching; rename the ZIP button | Material |
| No moderation, no face blurring | Needs consent and extra processing | Reputational and privacy risk | Agree a policy with the hosts | Material |
| No alerting | Nothing external watches the site | An outage is discovered by a guest | One external uptime check | Cosmetic to Material |

## 12.3 What I would do differently

1. Put both clocks in configuration on day one; adding them later touched ten files.
2. Test the camera on a real Android before writing fallbacks; the simulation found both the logic bug and that the request itself was the problem, but no handset has confirmed it.
3. Keep the card message as a single data object; six blessing variants turned into copy debt within a week.
4. Treat byte and request budgets as measured configuration, not constants in someone's head.
5. Define the search scope before building the UI, because it is the easiest place to mislead a guest.

## 12.4 BA competency mapping
| BABOK knowledge area | What this project did | Evidence |
|---|---|---|
| Business analysis planning and monitoring | Identified stakeholders, communication approach and success measures before starting | Chapters 2, 3 |
| Elicitation and collaboration | Turned the hosts' brief into FRs and NFRs, confirmed with acceptance criteria | Chapter 4 |
| Requirements life cycle management | MoSCoW prioritisation, scope change control, requirement-to-test links | Chapters 4, 9, Appendix C |
| Strategy analysis | Build/buy analysis and quota options with cost and risk | Chapter 5 |
| Requirements analysis and design definition | Scenario-style acceptance criteria checked against the architecture | Chapters 4, 6 |
| Solution evaluation | Production measurements against targets, with gaps recorded | Chapters 3, 9, 12 |

## 12.5 SA competency mapping
| Competency | What this project did | Evidence |
|---|---|---|
| Architecture driven by quality attributes | Chose bundle read, Blob, fail-open and byte budgets from measurements | Chapter 6 |
| Service contracts and boundaries | Defined endpoints, error codes, auth and response shapes | Chapter 6.4 |
| Data modelling without a database | Made key naming and metadata the source of truth | Chapter 6.3 |
| Technical risk management | Split O from P, simulated failures, recorded residual risk | Chapter 8 |
| Design for operations | Runbook, retention, archive, observability | Chapter 10 |
| Communicating decisions | A decision log with context, options and consequences | Chapter 11 |

## 12.6 Questions an interviewer may ask

**Why not Google Photos or an off-the-shelf service?**

Three constraints collide. Google Photos removed sharing APIs and caps projects at 10,000 requests per day; consumer services cap free photos and several require an app; phone photos exceed the body limit of some platforms. Only Workers plus R2 satisfied all three without a monthly bill [E10].

**How do you know it handles 650 guests?**

I do not claim 650 concurrent guests were proven. The measured cost is 11 requests per visit, which puts the ceiling near 3,000 guests, or 650 guests opening the album 15 times. I tested 200 guests and 2,000 requests in 157 seconds, plus 140 concurrent requests with zero errors [E8] [E15]. The venue run remains a recorded gap.

**What happens if CPU exceeds 10 ms?**

Measurement says the request still succeeds: in 24 hours, 44 requests exceeded 10 ms and none reported `exceededCpu`. The byte budget stays anyway, because cold starts reached 16 ms and a byte budget makes behaviour predictable when guests upload very different image sizes [E9].

**How is an album without login secure?**

I state plainly that it is semi-public: the link is the only credential. Within that, uploads cannot overwrite another guest, file types are checked from bytes, reads have a daily ceiling, the operator token is header-only, and 42 cases cover the boundaries including stored XSS [E5] [E6].

**What was the biggest mistake?**

Setting the rate limiter from the assumption of one person per IP. At 300 per 5 minutes it would have refused the whole room behind a single NAT. I found it at room-scale testing and fixed it to 2,000 with fail-open [E8].

**With one more week, what would you do?**

Close the gaps that change the outcome: rehearse five handsets, renew the OAuth token, and run a multi-client load test on site. Then fix the search scope, the one place a guest can reasonably think a photo was lost [E13] [E12].

---

# Appendix A: Evidence index
| ID | File | Holds | Date |
|---|---|---|---|
| E0 | `AGENTS_HUB.md`, `.qa/checklist.json` | Project status, commands, test gate and acceptance numbers | 2026-11-18 |
| E1 | `CASE-STUDY.md` | Ten real incidents with cause and fix | 2026-11-23 |
| E2 | `README.md` | Overview, images and a short architecture description | 2026-11-23 |
| E3 | `SESSION_HANDOFF.md` | What changed in the portfolio fork and current state | 2026-11-23 |
| E4 | `docs/DESIGN.md` | Colour tokens, contrast, typography, prohibited patterns | 2026-11-15 |
| E5 | `docs/SECURITY.md` | Headers, file validation, limits, video budget, uncovered areas | 2026-11-19 |
| E6 | `docs/TESTING.md` | Nineteen test groups, how to run them, network matrix results | 2026-11-20 |
| E7 | `docs/TEST-CASES.md` | P/U/V/M/Q/E/R cases with criteria and result log | 2026-11-15 |
| E8 | `docs/CAPACITY-RESULTS.md` | Load results, the real ceiling and the defect found | 2026-11-19 |
| E9 | `docs/CPU-MEASUREMENTS.md` | CPU per endpoint and 24-hour telemetry | 2026-11-16 |
| E10 | `docs/EVIDENCE.md` | Verified platform limits with sources | 2026-11-15 |
| E11 | `docs/QUOTA-OPTIONS.md` | Request model, option table and cost per option | 2026-11-16 |
| E12 | `docs/RISK-ANALYSIS.md` | Failure simulation, risk register and trade-offs | 2026-11-18 |
| E13 | `docs/LIMITATIONS.md` | Every open case and untested blind spot | 2026-11-19 |
| E14 | `docs/RETENTION.md` | Two clocks, deletion order and why no lifecycle rule | 2026-11-20 |
| E15 | `docs/SCENARIOS.md` | S/M/L/E/V scenario results and the defects found | 2026-11-16 |
| E16 | `docs/QA-REPORT.md` | Guest journey, abuse cases, screen copy and open items | 2026-11-18 |
| E17 | `src/worker.js` | Real code: routes, headers, guard, bundle, sync, constants | 2026-11-23 |
| E18 | `wrangler.toml` | Bindings, cron, configuration and secret shape | 2026-11-23 |

Dates mark the last write of each file. A number cited in the text is the value recorded in that file.

# Appendix B: Glossary
| Term | Meaning here |
|---|---|
| bundle read | Several thumbnails returned in one `multipart/mixed` response |
| create-only | A write that fails when the key exists, using `If-None-Match: *` |
| fail-open | When a guard fails, let the request through instead of blocking |
| Durable Object | A stateful, single-threaded Cloudflare object used as a mutex and counter |
| R2 | Cloudflare object storage: storage is billed, egress is free |
| Worker request | A request that reaches Worker code, counted even on a cache hit; static assets are not |
| Range request | A byte-range request, required for video playback on Safari |
| cursor | The position marker for the next page of an R2 listing |
| poster frame | The still image shown before a video plays |
| residual risk | What remains after a control is applied |
| MoSCoW | Prioritisation into Must, Should, Could, Won't |
| NFR | A measurable quality attribute such as time, throughput or security |

# Appendix C: Requirement traceability
| Requirement | Design | Test case | Status |
|---|---|---|---|
| FR-01 link and code access | Validate `e` on every endpoint | S01–S03, P11–P12 | closed |
| FR-02 name once | Name gate plus localStorage | N-01 to N-06 | closed |
| FR-03 in-browser capture | `<input capture>` and MediaRecorder | U-01, V01–V06 | closed |
| FR-06 review before send | Review strip | U-01, U-05 | closed |
| FR-07 prepare on device | Prep pipeline and EXIF strip | HEIC-REAL, exif test | closed |
| FR-08 newest first, paging | Inverted clock id and cursor | scenario L, S | closed |
| FR-09 search and mine | Client filter with empty state | A-02, A-03 | closed |
| FR-10 framed download | Canvas 2D and seven swatches | U-20 | closed |
| FR-11 thank-you card | Canvas, six frames, six blessings | C-01 to C-05 | closed |
| FR-12 ZIP | ZIP writer plus verification | zip test | closed |
| FR-13 offline queue | IndexedDB and retry | queue test 11/11 | closed |
| FR-14 two clocks | Config and 410 responses | U01–U05 | closed |
| FR-15 archive | Cron and SyncLock | lock test, sync dry run | closed |
| FR-16 operator tools | Header token and purge | S24–S26 | closed |
| NFR-01 request efficiency | Bundle read | request count | closed |
| NFR-02 CPU | Blob and byte budget | CPU measurement | closed |
| NFR-06 write safety | Create-only | S05, S06 | closed |
| NFR-09 accessibility | Design tokens and ARIA | a11y, device matrix | closed |
