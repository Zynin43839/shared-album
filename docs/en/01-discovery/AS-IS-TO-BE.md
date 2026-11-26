# AS-IS / TO-BE and Gap Analysis (D-04): shared-album

> Describes how an event's photos are collected and distributed today, the problems that arise, how shared-album
> closes each gap, and the results expected, tying every gap to a functional requirement in the SRS.
> This document is the justification behind the version 1.0 scope, not a user manual.

## 1. Document Control
| Item | Detail |
| --- | --- |
| Document name | AS-IS / TO-BE and Gap Analysis (D-04) |
| Version | 1.0 |
| Date prepared | 25 November 2026 |
| Prepared by | Business Analyst / Solution Architect (the author) |
| Approved by | Product Owner (the host) |
| Status | Complete 1.0 |
| Related documents | [PRODUCT-BRIEF](PRODUCT-BRIEF.md), [STAKEHOLDER-MATRIX](STAKEHOLDER-MATRIX.md), [SRS](../02-requirements/SRS.md), [PROCESS-FLOWS](../03-modeling/PROCESS-FLOWS.md) |

## 2. Purpose and Scope

This document answers how photos were collected and distributed before shared-album existed, where that broke
down, what the new system changes, and which gaps remain open after delivery.

Scope: the process of collecting and distributing photos for a single event, from before the event to after the
album closes, with the table of six gaps tied to FRs and the table of measured results.

Out of scope: the formal process model, which is in [PROCESS-FLOWS](../03-modeling/PROCESS-FLOWS.md);
functional requirement detail, which is in [SRS](../02-requirements/SRS.md);
and architectural detail, which is in [C4-ARCHITECTURE](../03-modeling/C4-ARCHITECTURE.md).

## 3. AS-IS: How It Works Today

### 3.1 Three channels in overview

Before this system, a single event used three channels side by side. Each solved part of the problem and created
a new one. The absence of a single channel is the root of most of the problems, not the quality of any one channel.
| Channel | What it is for | What it does well | What it cannot do, or does incompletely |
| --- | --- | --- | --- |
| The event chat group (LINE or whichever chat app guests use) | Guests send photos and talk during the event | Photos are seen quickly and you can tell who is at the event | Photos mix with messages, old posts are hard to search, people outside the group see nothing, and there is no organised set of files |
| Each guest's camera roll | Stores the originals they shot themselves | Full quality original files | Photos are spread across many devices, you have to ask one person at a time, and they vanish with the phone when it is replaced or broken |
| The host's shared drive folder | Collects whatever files the host managed to gather | Files in one place, shareable by link | Someone has to upload by hand, file names are inconsistent, there is no gallery page for guests, and nothing closes on a date |

### 3.2 Current step order

1. The host posts in the event chat group asking guests to send photos into the group or directly to the host.
2. Guests shoot with the phone's camera app, and the photos sit in each person's camera roll.
3. Guests pick the photos they are happy with and send them to the chat group, or to the host individually.
4. The host or a helper saves the received photos into the shared drive folder.
5. After the event the host chases guests who have not sent anything, and removes duplicates and bad shots.
6. The host shares the folder link with whoever wants it, and keeps a second copy.

### 3.3 Pain Points
| Code | Symptom seen in the current state | Occurs at step | Effect on the host | Effect on guests | Evidence |
| --- | --- | --- | --- | --- | --- |
| P-01 | Photos from guests are scattered across each owner's phone and across the chat group | 2, 3 | Collecting is incomplete and too late to use | Cannot see other people's photos during the event | E1, E13 |
| P-02 | Guests must install an app or create an account to use an off-the-shelf album service | 1, 3 | Gets fewer photos than the number of people actually seated | Has to go through many steps and hand over personal data | E13 |
| P-03 | Photos from iPhone (HEIC/HEVC) will not open on Android | 3, 6 | Half the room's photos are broken and there is no time to fix them | Sees broken images, or taps a clip and gets silence | E13 |
| P-04 | The connection drops at the venue, so sending dies mid-flight | 3 | Gets incomplete photos and has to chase them again | Thinks it was sent, but the photo never reached anyone | E12 |
| P-05 | The burden of storing and caring for the photos after the event falls on the host | 4, 5, 6 | Has to collect, sort and back up alone after the event | Has nowhere to see the album once the event ends | E14 |

> P-06 (the album must close on a date with nobody watching it) does not appear in this table, because the current
> state has no album that needs closing. There is only a folder left open until someone closes it. That is a
> structural gap rather than an existing problem, and it is why GAP-05 needs FR-14 behind it.

### 3.4 The Cost of the Old Way

The heaviest cost is not money but repeated work and mistakes that cannot be undone.
Photos sitting in a chat group become hard to find as time passes, and file quality depends on app settings the
host cannot control. When a guest's phone is lost or replaced, that batch of photos goes with it, and the host has
no way of knowing whose photos are missing because there is no list of who has sent already. Chasing files
therefore means asking everyone again, work that never ends.

## 4. TO-BE: The New Process

### 4.1 Five Principles

1. Nothing leaves the device until the guest confirms. The review strip before sending is a mandatory gate, not an option.
2. Every failure states the cause and the way out, not an error code.
3. Recovery takes one action. A stalled queue needs a single button that takes the guest back to sending.
4. Use Thai that a guest understands immediately, with no technical vocabulary on screen.
5. Reduce the number of decisions. Defaults must be safe: no frame applied, no photo deleted, nothing sent automatically.

### 4.2 New Step Order

Link, name, shoot, review, upload, album, card or ZIP, then archive and closing.
| Step | Actor | What the system does | Measurable criterion | FR |
| --- | --- | --- | --- | --- |
| 1 Link | Guest | Checks the event code, shows the cover and how to use it | Opens within 3 seconds on 4G, and a wrong code gets 403 | FR-01, FR-17 |
| 2 Name | Guest | Remembers the name on the device and unlocks the camera | Blocked when the name is empty, all digits, or contains symbols | FR-02 |
| 3 Shoot | Guest | Take a photo or record a clip, or pick from the camera roll | Photos and clips can be picked in one go, and there is a fallback when permission is denied | FR-03, FR-04, FR-05 |
| 4 Review | Guest | Prepares the file on the device and shows the review strip before sending | No byte leaves the device before the upload button is pressed, and HEIC is converted to JPEG | FR-06, FR-07 |
| 5 Upload | Guest | Creates new objects only, and queues when sending fails | Overwriting gets 412, and a refresh mid-flight still resumes sending | FR-13 |
| 6 Album | Guest | Shows newest photos first, paginates and searches | 5 requests on the first open, and 4 requests for a page of 15 photos | FR-08, FR-09 |
| 7 Card or ZIP | Guest | Renders the framed photo, the thank-you card and the ZIP file | PNG at 1240×1748 with no clipped text, and the ZIP opens with a standard unzip | FR-10, FR-11, FR-12 |
| 8 Archive and close | System and operator | Archives to Drive on a schedule, closes uploads and closes viewing on the clocks | 24 files per run, and `pending: 0` before R2 is deleted | FR-14, FR-15, FR-16 |

### 4.3 What Changes From the Current State
| Aspect | AS-IS | TO-BE | Mechanism that causes the change | Evidence |
| --- | --- | --- | --- | --- |
| Where photos live | Scattered across phones, chat groups and folders | One album everyone sees, plus a copy in the host's Drive | R2 as the central store plus the cron archive | E11, E14 |
| Participation | Must install an app, or send to the host personally | Open the link and enter a name once | No accounts, no cookies, and a name gate | E5, E16 |
| Files across devices | HEIC or MOV will not open on Android | Photos are converted and stored as JPEG before they reach the server | Preparation on the device | E13 |
| Dropped connection | Photos vanish and nobody knows | A queue on the device that resends with the same id | IndexedDB and 3 retries | E12 |
| Work after the event | The host asks for files one person at a time | An automatic archive with a checkable status | SyncLock and `/api/sync` | E14 |
| Closing the album | A folder left open until someone closes it | Uploads close and viewing closes on the dates set | `UPLOAD_UNTIL` and `EXPIRES_AT` | E14 |

### 4.4 The Two Clock Lifecycle
| Clock | What it controls | Value at the real event | Behaviour when it is reached | Evidence |
| --- | --- | --- | --- | --- |
| `UPLOAD_UNTIL` | Acceptance of new files | 28 November 2026 | `/api/upload` returns 410, but viewing and downloading still work | E14 |
| `EXPIRES_AT` | Access to the album as a whole | 29 December 2026 | Every API returns 410 and the page states that the album is closed | E14 |
| Deletion of objects in R2 | The bytes actually stored | After the album closes | Done by a person following a procedure, not by a lifecycle rule | E14 |

The split into two clocks came from the host wanting to stop accepting photos early while leaving the album
viewable for longer. This one small-sounding requirement touches configuration in several places and every
screen that has to show a date.

## 5. Gap Analysis
| Code | Gap | Current state | What TO-BE does | FR that closes it | Test evidence | Status |
| --- | --- | --- | --- | --- | --- | --- |
| GAP-01 | No shared album everyone can see during the event | Photos sit on phones and in separate chat groups | A shared album showing newest photos first, archived to Drive | FR-01, FR-08, FR-15 | scenario L, SYNC_MAX_PER_RUN | Closed |
| GAP-02 | Joining takes many steps and demands personal data | Must install an app or create an account | Open the link and enter a name once, no account | FR-01, FR-02, FR-03, FR-04 | N-01 to N-06, U-01 | Closed |
| GAP-03 | iPhone files will not open on other devices | HEIC and MOV will not open on Android | Convert HEIC to JPEG and reject MOV with a message | FR-05, FR-07, FR-17 | HEIC-REAL, format test MOV | Closed |
| GAP-04 | A dropped connection loses photos silently | Sending dies and nothing is announced | Review before sending, a queue on the device, and resend with the same id | FR-06, FR-13, FR-17 | queue test 11/11, drop scenario | Closed |
| GAP-05 | Work after the event, and incomplete copies | The host chases files and backs up alone | An automatic archive, two clocks, and a checkable deletion procedure | FR-14, FR-15, FR-16 | lock test, sync dry run | Partially closed |
| GAP-06 | Nothing guests can take away and reuse | Only files in a chat or a folder | Search and a `ของฉัน` (Mine) filter, framed photos, a thank-you card and a ZIP | FR-09, FR-10, FR-11, FR-12 | U-20, C-01 to C-05, zip test | Closed |

GAP-05 is marked partially closed because the mechanism is ready and tested, but no real event's photos have yet
been archived all the way to `pending: 0`. That number can only be measured when uploads close at a real event.

### 5.1 Gaps Still Open After Delivery
| Gap | Layer | Effect if not closed | How to close | Evidence |
| --- | --- | --- | --- | --- |
| No full device matrix on real devices yet | Material | One group of guests may be unable to use it | Rehearse on 5 devices across group M before the event | E13 |
| 650 people not yet tested on the venue wifi | Blocking if not rehearsed | May hit the ceiling sooner than calculated | Load test from several clients on site | E8 |
| Drive token expires in 7 days (status: Testing) | Blocking if the archive is the primary store | No off-site copy after the event | Renew and set a reminder, or publish the app | E14 |
| Search and ZIP limited to what is loaded | Material | Guests mistakenly believe photos are missing | Load more during search, and rename the ZIP button | E12 |
| No moderation and no face blurring | Material | Reputational and privacy risk | Agree a policy with the host before the event | E13 |

## 6. Expected Results

### 6.1 Measured Results Against the Pre-improvement Baseline

This set of numbers compares the same system before and after the measures, not the old process and the new one,
because the old process kept no measurements.
| Metric and unit | Before | Target | Measured | Evidence |
| --- | --- | --- | --- | --- |
| Requests per first album open (count) | 17 | At most 5 | 5 | E11, E8 |
| Requests per page of 15 photos (count) | 15 | At most 5 | 4 | E11, E8 |
| First thumbnail on 3G (ms) | 16,691 | Under 1,000 | 271 | E6 |
| File size after processing (% of original) | 100 | At most 25 | 15.3 | E10 |
| Average CPU of `/api/page` (ms) | 14.6 | Under 10 | 5.6 (p90 8.0) | E9 |
| Size of card ornaments loaded on open (KB) | 194 | At most 20 | 12 | E6 |

### 6.2 The New System Against Acceptance Criteria
| Metric and unit | Criterion | Measured | Evidence |
| --- | --- | --- | --- |
| Requests per first album open (count) | At most 5 | 5 | E11 |
| Requests per page of 15 photos (count) | At most 5 | 4 | E11 |
| CPU of `/api/page`, median and p90 (ms) | p90 under 10 | 4.0 and 8.0 | E9 |
| Average CPU from 24 hour telemetry (ms) | No `exceededCpu` | 1.26, with 44 of 10,028 requests over 10 ms (0.44%) | E9 |
| Uploads in the level L test (requests) | 2,000 of 2,000 | 2,000 of 2,000 in 157 seconds | E15 |
| Concurrent usage (requests) | 0 errors | 140 requests in 22.7 seconds (0 errors) | E15 |
| Items in the album after the test (items) | Complete and without duplicates | 1,299 items across 16 pages | E15 |
| axe violations (count) | 0 | 0 | E6 |
| Device profiles passing the device matrix (profiles) | 11 | 11 | E8 |
| Capacity for 650 guests opening 3 pages each (requests) | At most 100,000 | 57,750 (58%) | E11 |
| Cost (baht per month) | 0 | 0 (R2 overage about 5.6 at 13,600 objects) | E12 |

### 6.3 Business Results Expected But Not Yet Measurable
| Metric and unit | Current state | Target | Status | Measurement method |
| --- | --- | --- | --- | --- |
| Guest participation rate (% of guests who upload at least 1 file) | No data | Not yet set from real data | Not measured | Count distinct names in metadata against the number of guests who opened the link |
| Time from opening the link to the first upload (seconds) | No data | Not yet set | Not measured | Capture two timestamps and read them from the log |
| Number of times the host has to chase files after the event (count) | No data | Lower than the old process | Not measured | Record the number of times a guest has to be contacted individually |
| Share of photos that open on the guest's device (% of all photos) | Some will not open (HEIC, MOV) | 100 | Not measured at a real event | Check the real file types stored, and open them on test devices |
| Guest satisfaction (score 1 to 5) | No data | Not yet set | Not measured | A one page post-event questionnaire |

## 7. Assumptions

- The AS-IS description was built from interviews with the host and from behaviour observed during development.
  It does not come from field observation or systematic measurement, so the old process has no baseline numbers,
  and none have been invented.
- The old process refers to one event with many guests and a single person running the system. For a small event
  where everybody knows each other, the cost of chasing files would be lower and the case for the new system
  might be weaker.
- The comparison in section 6.1 compares the same system before and after the measures, not the old process
  against the new system, because no measurements exist for the old process.
- The gaps in section 5.1 have not been closed with the words `น่าจะผ่าน` (it will probably pass). They are
  recorded with a severity layer and a closure plan, following the principle in [LIMITATIONS](../../LIMITATIONS.md).
- If the host chooses the archive as the only primary store, the Drive token gap is promoted from Material to
  Blocking immediately, because there would be no second copy.

## 8. References
| Document | Relationship |
| --- | --- |
| [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) | Code register (P, GAP, FR) and the key numbers every document must use identically |
| [PRODUCT-BRIEF](PRODUCT-BRIEF.md) | Problems P-01 to P-06, goals G-01 to G-05, and the IS/OS scope |
| [STAKEHOLDER-MATRIX](STAKEHOLDER-MATRIX.md) | The stakeholders affected by the new process, and the owners of each decision |
| [SRS](../02-requirements/SRS.md) | Functional requirements FR-01 to FR-17 that each gap refers to |
| [PROCESS-FLOWS](../03-modeling/PROCESS-FLOWS.md) | The formal process model of the TO-BE |
| [RETENTION](../../RETENTION.md) | The two clocks and the deletion order in section 4.4 |
| [LIMITATIONS](../../LIMITATIONS.md) | All gaps and blind spots that remain open |
| [SCENARIOS](../../SCENARIOS.md) | The S, M, L, E and V test results cited in section 6.2 |
