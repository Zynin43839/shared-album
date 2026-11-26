# Product Brief (D-02): shared-album

> A short business requirements document, prepared before the SRS.
> It is the shared agreement on what problem this work solves, for whom, and when it counts as a success.
> Every number cites an evidence code E0 to E19 in [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) section 6, or names the source file in the evidence column.

## 1. Document Control
| Item | Detail |
| --- | --- |
| Document name | Product Brief (D-02) for shared-album |
| Version | 1.0 |
| Date prepared | 25 November 2026 |
| Prepared by | Business Analyst / Solution Architect (the author) |
| Approved by | Product Owner (the host) |
| Status | Complete 1.0 |
| Related documents | [STAKEHOLDER-MATRIX](STAKEHOLDER-MATRIX.md), [AS-IS-TO-BE](AS-IS-TO-BE.md), [SRS](../02-requirements/SRS.md), [RISK-REGISTER](../05-quality/RISK-REGISTER.md) |

## 2. Executive Summary

A party with about 650 guests [E1] needs a shared album of the event that every guest can reach from a single link,
with no app to install and no account to create. Guests take photos or record clips from the mobile browser,
see other people's pictures in the same album, and download a thank-you card printed with their own name.
The host wants a copy of every original kept in their own Google Drive,
and wants the album to stop accepting viewers on a set date without anyone watching it.

This is not a feature problem. It is a problem of constraints that collide. What shaped the solution was the
ceilings of the Cloudflare free tier and the real behaviour of guests, not a wish list of capabilities.
The ceilings that matter are 100,000 requests per day, 10 ms CPU per invocation, 10 GB of R2 storage,
50 subrequests per invocation, and the fact that the whole room sits behind a single IP on the venue wifi
[E10] [E8].

The results measured during the test round are summarised in the next table. These numbers are the evidence
that the constraints above were actually solved, not a promise.
| Metric | Measured value and unit | Evidence |
| --- | --- | --- |
| Requests per first album open | 5 (previously 17) | E11, E8 |
| Requests per page of 15 photos | 4 (previously 15) | E11, E8 |
| CPU of `/api/page`, median and p90 | 4.0 and 8.0 ms | E9 |
| Uploads in the level L test | 2,000 requests in 157 seconds (0 errors) | E15 |
| Concurrent usage | 140 requests in 22.7 seconds (0 errors) | E15 |
| First thumbnail on 3G | 271 ms (previously 16,691 ms) | E6 |
| Running cost | 0 baht per month (R2 overage about 5.6 baht per month at 13,600 objects) | E12 |

This document claims nothing about three things. First, it has not yet been run with 650 guests on the venue
wifi. Second, there is no full device matrix on real devices yet. Third, the guest participation rate has not
been measured. All three are recorded as gaps in [LIMITATIONS](../../LIMITATIONS.md) and will not be glossed over
with the phrase `น่าจะผ่าน` (it will probably pass).

## 3. Business Problem

The problem is not a missing photo upload site. It is collecting and distributing photos at an event with a
large crowd, a fixed time window and a single person running the system. The six problems below are what the
project has to solve, and they are the origin of the goals in section 4.
| Code | Problem today | Impact on the host | Impact on guests | Evidence |
| --- | --- | --- | --- | --- |
| P-01 | Photos from guests are scattered across each owner's phone | Collecting files is incomplete and too late to use | Cannot see other people's photos during the event | E1, E13 |
| P-02 | Guests must install an app or create an account, so participation is low | Gets fewer photos than the number of people actually seated | Has to go through many steps and hand over personal data | E13 |
| P-03 | Photos from iPhone (HEIC/HEVC) will not open on Android | Half the room's photos are broken and there is no time to fix them | Sees broken images, or taps a clip and gets silence | E13 |
| P-04 | The connection drops at the venue, so uploads are lost | Gets incomplete photos and has to chase them again | Thinks it was sent, but the photo never reached the system | E12 |
| P-05 | The burden of storing and caring for the photos after the event falls on the host | Has to collect, sort and back up alone after the event | Has nowhere to see the album once the event ends | E14 |
| P-06 | The album has to close on a date with nobody watching it | If closing is forgotten the album stays open past its limits | Has no clear window for how long the album is viewable | E14 |

The cost of doing nothing is not expressed as a number, but it shows up as rework. Photos from one event end up
across many phones; photos sent into a chat group become hard to find as time passes and file quality depends on
app settings the host cannot control; and when a guest's phone is lost or replaced, that batch of photos goes
with it. The host therefore has to ask for files one person at a time after the event, work that never ends and
that nobody else is accountable for.

## 4. Goals and Success Metrics

The five goals are each tied to a measurable metric. Target values come from platform ceilings or from agreement
with the host, not from a feeling that something is good enough. Each goal then states the measured value, or the
measurement method if it cannot be measured yet.
| Code | Goal | Metric and unit | Target | Measured value | Evidence |
| --- | --- | --- | --- | --- | --- |
| G-01 | Guests upload successfully with no app to install | Number of things to install or sign up for before uploading (count) | 0 | 0 | E5 |
| G-02 | The album opens within the request ceiling of the free tier | Requests per first album open (count) and requests per page of 15 photos (count) | At most 5 and at most 5 | 5 (previously 17) and 4 | E11, E8 |
| G-03 | Every photo opens on every target device | Profiles passing the device matrix (profiles) and real HEIC files converted successfully (files) | 11 and 1 | 11/11 and 1 (first bytes `ff d8 ff`) | E8, E13 |
| G-04 | A dropped connection loses no photos | Files lost when the network is cut mid-upload (files) | 0 | 0 (queue test 11/11) | E12 |
| G-05 | The host gets a copy of the originals and the album closes on schedule | Archive success rate (% of objects) | 100 | Not measured | E14 |

### 4.1 Metrics That Cannot Be Measured Yet, and How They Will Be

Saying a metric cannot be measured yet matters as much as reporting a number, because these metrics depend on
real guest behaviour, which can only be known by running with real people.
| Metric and unit | Why it cannot be measured yet | Measurement method to be used |
| --- | --- | --- |
| Guest participation rate (% of guests who upload at least 1 file) | Never yet run with real guests, so there is no behavioural data | Count distinct names in object metadata against the number of guests who scanned the QR code, which also requires counting link opens |
| Time from opening the link to the first upload (seconds) | No instrumentation in the page yet | Capture two timestamps and send them to the same log read with `wrangler tail` |
| Share of photos the host recovers out of what guests shot (%) | No way to know how many were actually shot without asking guests | Remains a gap, or a short post-event questionnaire is used as an estimate |
| Guest satisfaction (score 1 to 5) | No questionnaire yet, and the UAT round has not happened | A one page post-event questionnaire, or asking in the event chat group |

## 5. Scope

Scope follows one rule: what would break a goal if missing, rather than what is achievable and interesting.
Every in-scope item must answer at least one of P-01 to P-06 and must have an FR behind it.

### 5.1 In Scope (version 1.0)
| Code | Scope included | Business rationale | Supporting FR |
| --- | --- | --- | --- |
| IS-01 | Access with a link and event code, no account | Removes the sign-up step that is the main reason guests do not take part (P-02) | FR-01, FR-02, FR-17 |
| IS-02 | Take photos and record video in the browser | Keeps guests from leaving the page for another app | FR-03, FR-04, FR-05 |
| IS-03 | Prepare files on the device (HEIC to JPEG, resize, strip EXIF, thumbnails) | Solves P-03 and cuts both bytes and sending time | FR-06, FR-07 |
| IS-04 | Shared album, pagination, name search and a `ของฉัน` (Mine) filter | Puts everyone's photos in one place where they can be found (P-01) | FR-08, FR-09 |
| IS-05 | Download a single photo with 7 frames, and a ZIP | Gives guests something they can take away and reuse | FR-10, FR-12 |
| IS-06 | Thank-you card with the guest's name, 6 frames, 6 greetings, Thai and English | Something guests keep, which makes the album get shared onward | FR-11 |
| IS-07 | Offline queue and resend | Solves P-04 directly | FR-13 |
| IS-08 | Two clocks (close uploads and close viewing) | Stops accepting photos early while staying viewable as long as the host wants (P-06) | FR-14, FR-17 |
| IS-09 | Archive to the host's Google Drive | Lets the host hold the copy of the originals (P-05) | FR-15 |
| IS-10 | Admin tools (purge, sync, limits) | Makes the system operable by one person during the event | FR-16 |

### 5.2 Out of Scope (version 1.0)
| Code | What is not done | Reason | Recorded consequence |
| --- | --- | --- | --- |
| OS-01 | Accounts and login | The host chose simplicity for guests, and there is no data that needs binding to an account | The link is the only credential, so anyone with the link gets in |
| OS-02 | A central database | The gallery can be built from an R2 listing, and D1 caps blobs at 2 MB | Sorting and search happen on the client, so guests only see what is already loaded |
| OS-03 | Moderation and face blurring | No time before the event, and no consent flow | The host must delete inappropriate photos personally, and faces are not blurred |
| OS-04 | Editing photos after upload | Complex and unnecessary for the goals | A photo that has been sent cannot be changed |
| OS-05 | A native app | The goal is precisely to install nothing | Limited to what the browser can do |
| OS-06 | Public album sharing outside the event | Contradicts the closing window and privacy | The album closes permanently after the expiry date |

## 6. Users and Personas

The four personas come from behaviour observed in the project and from measured constraints, not from invented
demographics. Every one of them has to finish the task within a couple of minutes, on a phone, on an unreliable
connection.
| Persona | Role and context | Main need | Obstacle | Effect on the design | Evidence |
| --- | --- | --- | --- | --- | --- |
| Host (the couple) | Decides about the event and carries the cost, cares for the photos afterwards | Complete photos, visibility during the event, and the originals in hand | No time to run the system during the event, and afraid costs will balloon | Agree metrics and the closing date in advance, a runbook, and cost held at 0 baht | E14, E12 |
| Frequent photo taker | Uses a recent phone, shoots and shares a lot, expects file quality | Fast sending, instant visibility, and files usable elsewhere | Impatient with repeated steps, and will not install another app | Enter the name once, newest photos first, download with frames | E16 |
| Guest with low technical confidence or poor eyesight | Uses a small screen, opens the link from a chat app, cannot read small type | Can follow it without reading a manual | 11 px text is hard to read, and afraid a wrong tap loses the photo | Tap targets of at least 40 px, messages that offer a fix in every case, and a fallback to the device camera | E6, E13 |
| Event operator | The host or a helper, watches the system and handles incidents | Knows the current state and can fix things fast | Deleting the wrong photo, deploying over the live system, or not knowing storage is full | Purge has a dry run and a manifest, config is split per environment, and storage is checked before the event | E12, E14 |

## 7. Stakeholders

The seven stakeholder groups have very different roles. The host can decide, but the platform provider sets
ceilings the host cannot change. Detail on power, interest and the communication plan is in
[STAKEHOLDER-MATRIX](STAKEHOLDER-MATRIX.md).
| Code | Stakeholder | Main interest | Power over the project | Stance |
| --- | --- | --- | --- | --- |
| SH-01 | Host (Product Owner) | Complete photos, zero cost, and an album that closes on schedule | High | Supportive |
| SH-02 | Guest, the end user | Easy sending, seeing the photos, and something to take home | Low | Neutral |
| SH-03 | Event operator | The system stays up and can be fixed quickly | High | Supportive |
| SH-04 | Invitation card designer | Artwork used within the licence | Low | Neutral |
| SH-05 | Platform provider (Cloudflare) | Usage inside the service ceilings | High | Neutral |
| SH-06 | Archive provider (Google) | A valid token and correct scopes | High | Neutral |
| SH-07 | Reader of the work (interviewer or client) | Sees the thinking and evidence that can be checked | Low | Neutral |

## 8. Assumptions and Constraints

### 8.1 Assumptions
| Code | Assumption | What happens if it is wrong | How to check or adjust |
| --- | --- | --- | --- |
| A-01 | Most guests open the link from a chat app on a phone, not a browser directly | The service worker and downloads may behave differently from the tested path | Tested in the LINE in-app browser, and a download fallback is already in place |
| A-02 | Guests are willing to type their real name so they can find their own photos | Participation drops, and photos have no owner | Measure participation after the event, and cut the steps down to one field |
| A-03 | Uploaded photos do not need deleting during the event, except in serious error cases | Someone has to delete mid-event, which risks deleting the wrong thing | The runbook states that deletion needs a manifest and approval |
| A-04 | The host is responsible for keeping a copy outside the system after the album closes | The host may assume the system keeps it forever | Stated on the page and in the handover documents, with a link to the Drive folder |
| A-05 | The host accepts that the album is semi-public, because the link is the only credential | A leaked link becomes an incident nobody prepared for | Stated in writing, and the code is rotated after the poster is printed |
| A-06 | The host will not deploy while guests are uploading | Requests may fail mid-flight and guests have to try again | A no-deploy window is written into the runbook, and the case is rehearsed once |

### 8.2 Constraints
| Code | Constraint | Value and limit | Effect on the design | Evidence |
| --- | --- | --- | --- | --- |
| C-01 | Workers request quota (free plan) | 100,000 requests per day | Reduced requests per album open through bundle read | E10, E11 |
| C-02 | CPU per invocation | 10 ms | Capped response size at 620 KB and 8 photos per batch | E10, E9 |
| C-03 | R2 storage | 10 GB-month | Set a 4,000 MB video budget and reject clips when full | E10, E5 |
| C-04 | Subrequests per invocation | 50 | Capped the archive at 24 files per run | E10, E17 |
| C-05 | Network at the venue | The whole room sits behind a single IP on the venue wifi | Rate limit of 2,000 per 5 minutes per IP, with fail-open | E8, E5 |
| C-06 | Budget | 0 baht on the free tier | Paid options were analysed but not used in this round | E11, E12 |
| C-07 | Time before the event and team size | A team of one, with the work finished days before the event | Dropped accounts, a central database and moderation | E1 |
| C-08 | Personal data and photos of faces | No consent flow and no face blurring | The host must decide the policy before the event or accept the risk in writing | E13 |

> The A and C codes are used inside this document to refer to assumptions and constraints. They are not yet
> registered in [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) section 4, which is the central code register. If another
> document needs to cite them, register them in that section first.

## 9. Business Risks (Summary)

The risks in this section are business risks, meaning reasons the goals of the work would not be met.
They are not business rules, and they are not the item by item technical risks recorded in
[RISK-REGISTER](../05-quality/RISK-REGISTER.md).

> Note on codes: business risks in this document use `RISK-B-01` to `RISK-B-05` so that they do not collide with
> `BR-01` to `BR-08`, which are the business rules in [BUSINESS-RULES](../02-requirements/BUSINESS-RULES.md)
> per [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) section 4.7.
| Code | Business risk | Level | Impact if it happens | Existing treatment | Evidence |
| --- | --- | --- | --- | --- | --- |
| RISK-B-01 | Guests do not take part because the name step or the camera is fiddly | Medium | The album stays empty and goal P-01 fails | A short name gate, a fallback to the device camera, and messages that offer a fix | E16, E12 |
| RISK-B-02 | Photos will not open or uploads fail, so guests give up | Medium | Incomplete photos and lost confidence | On-device preparation, create-only writes, and 3 retries with a local queue | E13, E12 |
| RISK-B-03 | Requests or storage run out mid-event | High | The album stops accepting for the whole day, which cannot be recovered during the event | Bundle read, a 4,000 MB video budget, daily measurement of real requests, and a Workers Paid fallback plan | E8, E11 |
| RISK-B-04 | Photos or personal data leak outside the event | Medium | Lost confidence, and possibly legal liability | Event code in the link, create-only writes, EXIF stripped and GPS not stored | E5 |
| RISK-B-05 | Copies are incomplete, or R2 is deleted before the archive catches up | High | Permanent loss of photos because there is no second store | Check `pending: 0` before every delete, two clocks, and a runbook | E14 |

## 10. Definition of Done

This work is done when every item below is true and verifiable, not when the deploy succeeds.

1. IS-01 to IS-10 all work and meet every acceptance criterion in [SRS](../02-requirements/SRS.md)
2. A guest opens the link and uploads with nothing to install and no account (0 install steps)
3. The first album open takes at most 5 requests, and a page of 15 photos takes at most 5 requests
4. Every HEIC photo from an iPhone is converted and stored as JPEG, and the first bytes are `ff d8 ff`
5. Cutting the network mid-upload loses no file, and the upload recovers after a refresh
6. There is no case where a guest can overwrite another guest's photo (conflicting requests get 412)
7. After `UPLOAD_UNTIL` uploads are closed but reading still works, and after `EXPIRES_AT` every API returns 410
8. The host gets a Drive folder with every file, with `GET /api/sync?dry=1` showing `pending: 0` before R2 is deleted
9. axe finds no violations, and the 11 profile device matrix passes
10. The cost across the whole event is 0 baht on the free tier, with a document stating the possible overage (about 5.6 baht per month at 13,600 objects)

## 11. References
| Document | Relationship |
| --- | --- |
| [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) | Document register, central codes, and the key numbers every document must use identically |
| [CASE-STUDY](../00-case-study/CASE-STUDY.md) | Main narrative and evidence E1, the origin of problems P-01 to P-06 |
| [STAKEHOLDER-MATRIX](STAKEHOLDER-MATRIX.md) | Stakeholder detail, power, interest and the communication plan |
| [AS-IS-TO-BE](AS-IS-TO-BE.md) | Current state, the new process, and gaps GAP-01 to GAP-06 |
| [SRS](../02-requirements/SRS.md) | Turns the goals and scope in this document into testable requirements |
| [BUSINESS-RULES](../02-requirements/BUSINESS-RULES.md) | Business rules BR-01 to BR-08, a different set from the risks in section 9 |
| [RISK-REGISTER](../05-quality/RISK-REGISTER.md) | Technical risks and full treatments |
| [LIMITATIONS](../../LIMITATIONS.md) | Gaps and blind spots that remain open |
| [QUOTA-OPTIONS](../../QUOTA-OPTIONS.md) | Request model, quota options, and the cost of each option |
