# Product Roadmap: shared-album

> Delivery plan for the shared event photo album, from the build used on the day of the event to the work still open after it
> Ordered with the same MoSCoW set as the SRS, with every milestone tied to a pass criterion that can be checked

## Document Control
| Item | Detail |
| --- | --- |
| Document name | Product Roadmap, shared-album shared event photo album |
| Document ID | D-22 |
| Version | 1.0 |
| Date prepared | 25 November 2026 |
| Prepared by | Business Analyst / System Analyst (owner of the work) |
| Approved by | Project host (Product Owner, SH-01) as named in [STAKEHOLDER-MATRIX](../01-discovery/STAKEHOLDER-MATRIX.md). Formal approval not specified |
| Status | Complete 1.0 |
| Related documents | [SRS](../02-requirements/SRS.md), [RISK-REGISTER](../05-quality/RISK-REGISTER.md), [ADR](../04-design/ADR.md), [CHANGE-REQUEST-LOG](CHANGE-REQUEST-LOG.md), [TEST-PLAN](../05-quality/TEST-PLAN.md), [UAT](../05-quality/UAT.md) |
| Central register | [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) |

## 1. Purpose and scope

### 1.1 Purpose

This document answers the three questions the host and the reader of the portfolio ask most often: where the system stands now, what will ship in the next release, and when that release counts as done. Each answer has to be traceable to evidence in the project, not to an intention floating in the air.

The goal is therefore not to sell a long-term plan but to pin down which problem each release solves, which pass criterion applies, and what was deliberately cut. A reader should be able to see what a one-person team chose to drop in order to be ready on the day, and where the consequence of that cut is recorded.

### 1.2 Scope
| In scope | Out of scope |
| --- | --- |
| Current status of the build used at the event | Item-by-item change requests (in [CHANGE-REQUEST-LOG](CHANGE-REQUEST-LOG.md)) |
| Release plan for v1.0, v1.1 and v1.2 with pass criteria | Architectural reasoning per item (in [ADR](../04-design/ADR.md)) |
| MoSCoW table that matches the SRS | Test case detail (in [TEST-PLAN](../05-quality/TEST-PLAN.md)) |
| Milestones M1 to M5 with dependencies and risks | Provider pricing and terms (in [QUOTA-OPTIONS](../../../docs/QUOTA-OPTIONS.md)) |
| What was deliberately cut, and who decided | Marketing plan or business expansion plan, which is outside the purpose of this piece of work |

### 1.3 Readers
| Reader | What they use from this document |
| --- | --- |
| Host (SH-01) | Decides which feature should close a gap first, and which risk to accept |
| Operator on the day (SH-03) | Knows which window accepts files, which window keeps copies, and which window deletes |
| Reader of the portfolio (SH-07) | Sees how priority was ordered and how scope was managed with a trail |

### 1.4 Writing conventions

1. Every number cites an evidence ID from E0 to E19 per [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) section 6, or names the source file in the table, and must match the key numbers in section 6 of the central register.
2. Where no data exists yet, the text says "not specified" and names who decides, without filling in a guessed date or result.
3. A milestone date is shown as a number of days relative to the event day (E), with the actual date shown only where there is evidence for that date.
4. Tables with numbers put the unit in the column header, for example `Requests (count)`, `Time (ms)`, `Count (files)`.

## 2. Current status

### 2.1 What has been delivered

The event-day build is delivered and actually deployed on the Cloudflare free tier. Most numbers are measured from production and the rest come from controlled tests, not from estimates on a development machine. The system still has no database, no login and no moderation, as agreed in section 7.
| Area | Status | Evidence |
| --- | --- | --- |
| Web app and API | Running in production, made up of `/api/config`, `/api/upload`, `/api/list`, `/api/page`, `/i/<key>`, `/api/sync`, `/api/purge`, `/api/limits` | E17, E18 |
| Guest path | Open the link, enter a name, shoot or pick a file, review before sending, upload, view the album, search, download a photo and a card | E16 |
| On-device file preparation | Convert HEIC to JPEG, resize, strip EXIF, build a 360 px thumbnail and a 480 px poster | E10, E13 |
| Offline queue | Stored in IndexedDB and resent after the network drops or the page is refreshed | E12, E15 |
| Two clocks | `UPLOAD_UNTIL` 28 November 2026 and `EXPIRES_AT` 29 December 2026, set as deploy vars | E14, E18 |
| Archive to Google Drive | Cron every 15 minutes, 24 files per round, with `SyncLock` preventing overlapping rounds | E17, E18 |
| Operator tools | purge, sync diag, limits use a token in the header rather than the event code | E5, E17 |
| BA/SA document set | In progress, original target 25 documents by 23 November 2026, now one day past that target as of writing | E0 |

### 2.2 Confirmed numbers
| Measure | Value | Unit | Evidence |
| --- | --- | --- | --- |
| Target guests | 650 | people | E1 |
| Requests for the first album open | 5 (previously 17) | count | E11, E8 |
| Requests per page of 15 photos | 4 | count | E11, E8 |
| Requests when 650 guests open three pages each | 57,750 (58% of the ceiling) | requests per day | E11, E8 |
| CPU for `/api/page`, median and p90 | 4.0 and 8.0 | ms | E9 |
| Mean CPU from 24 hour telemetry | 1.26 | ms | E9 |
| Requests over 10 ms in 24 hours | 44 out of 10,028 (0.44%) | count | E9 |
| Scenario L | 2,000 succeeded in 157 | requests, seconds | E15 |
| Concurrent use | 140 in 22.7, 0 errors | requests, seconds | E15 |
| Image size after processing | 15.3 | % of original | E10 |
| Preview image on 3G | 271 (previously 16,691) | ms | E6 |
| axe violations | 0 | count | E6 |
| Request and CPU cost | 0 | baht per month | E12 |
| R2 storage at 13,600 objects | about 12.6 (about 2.6 over the 10 GB-month ceiling) | GB | E12 |
| Estimated R2 overage charge | about 5.6 | baht per month | E12 |

The storage figure and the overage charge are ESTIMATE values derived from unit pricing, not an actual invoice. The defensible conclusion is that requests and CPU stay inside the free tier while storage may exceed it, and the host has been told.

### 2.3 What has no evidence yet
| Item | Status | Effect on the plan | Who closes it |
| --- | --- | --- | --- |
| Actual use on the event day (guest count, file count, incidents that occurred) | Not specified. No post-event summary exists in the evidence store | v1.1 can only be adjusted by what the build revealed, not by real guest behaviour | Operator on the day (SH-03), host (SH-01) |
| Rehearsal on five real devices | Not done | A condition of M2 that is still open | Host (SH-01) |
| Formal acceptance (UAT sign-off) | Not specified | M5 cannot close without a signature | Host (SH-01) |
| Archive capability after the next token expiry | The token was renewed on 21 November 2026 and will expire around 28 November 2026 if the OAuth app stays in Testing status | A Blocking risk for M4 | Operator (SH-03) |

### 2.4 Status of the portfolio fork

This repository is a copy for showing the work, not the system the host actually used. Four things have been substituted: the host name is `Demo Couple`, the event date is 14 February 2027, the event codes are `demo-code` and `demo-2027`, and portraits are abstract silhouettes. The folder structure and the document IDs are the same in every respect [E3].

Because the date was substituted, some documents still carry the numbers and dates of the real event, such as 28 November 2026 and 29 December 2026, which are values actually measured and recorded rather than invented [E3]. The release plan in this document therefore stays on the real event timeline and states the substitution point in section 6.3, so a reader who clones this repository can adjust it in one place.

## 3. Release principles
| Principle | Reason | Consequence |
| --- | --- | --- |
| The event-day build is v1.0 and is frozen | A system guests are using must not change during the event. Deploying mid-event is the change with the lowest return for the risk taken | Every fix after the event goes into v1.1 or v1.2, never back into v1.0 |
| Every release uses the same pass criteria | If each release had its own criteria, people could argue about what done means | unit, UI, card, security, axe and the prod contract must pass before any release is deployed |
| No Must is added after the event | Adding a Must changes a promise already made to guests | Every new item is Should or Could until a new planning round exists |
| A slipped release does not move the event | The event date is fixed, so a one-person team cuts features rather than moving the event | Every cut item must be backed by an OS ID or a CR ID |
| Every deferred item has an owner and a closing condition | Work with no owner is silent debt | The tables in sections 4.2 and 4.3 name a decider and a closing criterion for every row |

The shared definition of done has three layers: the code is merged, the tests pass for the named cases, and the evidence is recorded in a file that can be cited. If any one layer is missing, the item does not count as done. In this project the third layer is the one that fails most often, which is why every row in section 4 has an evidence or closing criterion column.

## 4. Plan by release

### 4.1 Release v1.0, the event-day build

v1.0 is the build used at the real event. Its opening criterion is that all 11 Must requirements are met. All 5 Should items shipped in the same release because they were finished before the event, but they were never a condition for opening the album, and the event could open without them.
| Level | IDs | What ships in v1.0 | Check status |
| --- | --- | --- | --- |
| Must (11) | FR-01, FR-02, FR-03, FR-04, FR-05, FR-06, FR-07, FR-08, FR-13, FR-14, FR-17 | Access by link, one-time name, shoot, record, pick from the camera roll, review before sending, file preparation, shared album, offline queue, two clocks, and the message when the album is closed or full | 8 pass, 3 partially pass (FR-03, FR-05, FR-13 still need confirming on real devices) per SRS section 8.1 |
| Should (5) | FR-09, FR-10, FR-11, FR-15, FR-16 | Search and the my photos filter, download with 7 frame styles, thank-you card with 6 frames, archive, and operator tools | 3 pass, 2 partially pass (FR-09 empty state not re-tested against real data, FR-15 tested against a mock Drive) |
| Could (1) | FR-12 | Download a set of photos as a ZIP | The writer exists in `public/zip.js` and passes the zip test, but the portfolio build has no button in the UI |

The point that has to be said plainly is that partially pass is not pass. All five of those items depend on real devices or real data, which a one-person team does not have to hand. Writing pass to make the table look better would lead the reader to trust the numbers wrongly, so the status wording here follows SRS section 8.1.

### 4.2 Release v1.1, closing the gaps that can be measured

v1.1 collects four items that come from measurement or testing, not from personal preference. Every item has evidence that the problem is real, and every item has a closing criterion that can be checked.
| # | Item | FR/NFR | Source | Closing criterion | Decider | Status |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Search scope: load more while searching, or rename the button and state the scope in the empty state | FR-09 | R-11, E16 section 7 | A guest can tell "not found" apart from "not loaded yet", and the behaviour is re-tested against an album that has data | Host (SH-01) | Awaiting decision |
| 2 | Announce a new version: add `APP_VERSION` to `/api/config` and show the message "A new version is available, tap to reload" (`มีเวอร์ชันใหม่ แตะเพื่อโหลดใหม่`) | FR-17, NFR-12 | E16 section 3.1 | The message appears when the version differs, and adds no requests | Host (SH-01) | Not done |
| 3 | Rehearse on five real devices across the M group (older iPhone, newer iPhone, mid-range Android, Android 16, LINE) | FR-03, FR-05, NFR-10 | SRS section 8.3, E13 | All 5 devices can shoot, upload and download, or have a fallback that genuinely works | Host (SH-01) | Not done |
| 4 | Renew the Drive token and close the cause of the repeat expiry | FR-15, NFR-11 | R-10, E14 | `/api/sync?diag=1` answers `hasAccessToken: true` and `pending: 0` after the event window | Operator (SH-03) | Partly done (renewed 21 Nov 2026, app not published) |

Item 4 is an example of work that was done but is not closed, because the renewal only fixes this round. The cause is that the OAuth app is still in Testing status, which makes the token expire in 7 days. Publishing the app takes a minute and needs no verification because `drive.file` is not a sensitive scope [DRIVE-TOKEN]. Leaving it undone means the token has to be renewed throughout the archive window, which costs the host time for no reason.

### 4.3 Release v1.2, Should and Could work still open

v1.2 does not add new features. It closes the status of work that was left half finished and closes the quality-level gaps that have already been accepted.
| # | Item | FR/OS | Source | Options to decide between | Decider | Status |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Restore the ZIP button or remove the writer | FR-12 | E0, E11 | Restore the button with an honest label "Download the photos already loaded (n files)", or remove `public/zip.js` so no code exists with no way to call it | Host (SH-01) | Awaiting decision |
| 2 | Moderation policy and consent notice | OS-03 | SRS section 7.2, E13 | Write the policy down and tell guests before upload, or accept the risk in writing | Host (SH-01) | Awaiting decision |
| 3 | R2 custom domain or presigned URL to cut requests | NFR-01, NFR-11 | E11 | A custom domain at roughly 350 to 450 baht per year (ESTIMATE), which needs a zone in the same account, or a presigned URL that is free but has no CDN cache | Host (SH-01) | Not done |
| 4 | One external alerting point | R-12, NFR-12 | SRS section 8.3 | One external uptime check that hits `/api/config` every 5 minutes | Operator (SH-03) | Not done |
| 5 | Re-test FR-09 and FR-12 against an album with real data | FR-09, FR-12 | E16, E15 | Load sample photos, then rerun A-02 to A-05 and the zip test | Tester | Not done |

Priority inside v1.2 follows the effect on guests. Items 1 and 2 affect how guests understand the album and whether they trust it. Item 3 reduces requests, which widens the safety margin below the ceiling, but it is less urgent than the first two because the ceiling has never actually been hit. Item 4 is detection rather than prevention, and it means learning the system is down before guests say so.

### 4.4 What is in no release at all

Accounts, a central database, built-in moderation, retroactive image editing, a native app, and public album sharing outside the event are deliberately excluded and are not scheduled into v1.1 or v1.2. The detail and the consequences are in section 7. These are not deferrals: they are decisions not to build in the context of this event.

## 5. MoSCoW priority

### 5.1 Summary by level

This table keeps the wording and the counts of [SRS](../02-requirements/SRS.md) section 7.1 so that the two documents cannot count differently.
| Level | Number of requirements | IDs | Decision test in this project |
| --- | --- | --- | --- |
| Must | 11 | FR-01, FR-02, FR-03, FR-04, FR-05, FR-06, FR-07, FR-08, FR-13, FR-14, FR-17 | Without it the guest cannot complete the main job, or the host does not get the photos back |
| Should | 5 | FR-09, FR-10, FR-11, FR-15, FR-16 | Improves the experience or the care of the album and can slip if time runs out, but stays in the real plan |
| Could | 1 | FR-12 | Adds value, works, but is not a condition for opening |
| Won't | 6 | OS-01 to OS-06 | Agreed not to build this round, with reasons and consequences recorded |

The counts must add up to 17 (11 plus 5 plus 1), which matches the full FR set in SRS section 3. The six Won't items are excluded scope and are not counted in the 17.

### 5.2 Why each level sits where it does
| Decision question | Answer for Must | Answer for Should and Could |
| --- | --- | --- |
| Without this item, can the guest complete the main job | No, for example they cannot send a photo or cannot see other people's photos | Yes, they can still send and view |
| Without this item, does the host get the photos back | No, because there is no archive and no tool to pull photos back | Yes, because single download or a pull from R2 exists |
| If this item fails mid-event, does it affect the whole room | Yes, for example the queue is lost or the upload window does not close | No, the room is unaffected |
| If it slips, is there a workaround | No, it has to be fixed in the system | Yes, for example the host downloads photos one at a time |

### 5.3 Mapping levels to releases
| Release | Levels included | Condition |
| --- | --- | --- |
| v1.0 | All Must, plus Should items finished before the event | The event can open only when all Must items are met |
| v1.1 | Work closing the gaps in Must and Should items that still only partially pass | Must add no Must and change no API contract guests are using |
| v1.2 | The remaining Should and Could work | Done when there is time or a reason, not tied to the event |

## 6. Milestones

### 6.1 Timeline and pass criteria

The event day is reference point E0 and is 22 November 2026 as recorded in the project evidence [E1]. The actual dates in the table are calculated from E0 and shown only where there is evidence for that date.
| ID | Milestone | Time relative to the event | Date | Outcome | Pass criterion | Status |
| --- | --- | --- | --- | --- | --- | --- |
| M1 | Requirements and test criteria ready before deploy | E-7 | 15 November 2026 | 17 FRs, 12 NFRs, test cases in groups P, U, V, M, Q, E, R, and platform ceilings that were checked | P group passes 31 of 31 on the real host, and no Must is without an acceptance criterion | Met [E7, E10] |
| M2 | Event-day build ready (v1.0) | E-5 | 17 November 2026 | A build that passes every gate, and an empty album ready to receive photos | unit 22 of 22, UI 21 of 21, card 20 of 20, security 43 cases (as of 17 Nov 2026; 42 today), axe 0, prod smoke passes, and the token has not expired | Met [E0, E6] |
| M3 | Event day | E0 | 22 November 2026 | The album is open for real photos and guests can use it | No 5xx from the build in use, guests can upload and see photos, and `/api/upload` stays open until `UPLOAD_UNTIL` | Build delivered, event-day usage not specified |
| M4 | Uploads closed and copies complete | E+6 to E+7 | 28 to 29 November 2026 | Photos are no longer accepted, but viewing and downloading still work, and the archive has caught up | `/api/sync?dry=1` answers `pending: 0` and the host has the Drive folder link | Open (window to 28 Nov) |
| M5 | Document set and album closed | E+2 to E+37 | 24 November to 29 December 2026 | All 25 documents complete, and the album closes on schedule | Files complete in Thai and English, all links resolve, numbers match the central register, UAT signed by all three roles, and `/api/config` answers 410 after `EXPIRES_AT` | In progress |

M5 runs all the way to 29 December because closing the album does not happen when the documents are delivered. It happens when `EXPIRES_AT` fires, and deleting bytes in R2 must wait for `pending: 0` first. Deleting before the archive catches up would remove that photo from both places, which is a permanent loss [E14].

### 6.2 Dependencies and risk per milestone
| Milestone | Depends on | Risk that could block it | Mitigation | Owner |
| --- | --- | --- | --- | --- |
| M1 | Checked platform ceilings still applying | A price or ceiling changes mid-event, forcing the whole quota and cost model to be re-measured | Re-check before M2 and record the check date | BA/SA |
| M2 | Real devices and real files for the rehearsal | A rehearsal short of 5 devices leaves a camera or HEIC failure on some models undiscovered | Rehearse by M group and record the result per device | Host (SH-01) |
| M2 | A Drive token that has not expired | The token expires before the event and the archive stops silently | Renew before E-2 and check `diag=1` | Operator (SH-03) |
| M3 | Venue wifi and one IP for the whole room | The rate limit rejects the whole room if it is set too low | Set 2,000 per 5 minutes per IP and fail open | Operator (SH-03) |
| M3 | R2 storage remaining | Video consumes space quickly and causes photos to be rejected | A 4,000 MB video budget and a 507 message that separates the cause | Host (SH-01) |
| M4 | Cron and a token that still works | A token expiring mid-archive makes `pending` grow without end | Publish the OAuth app, or renew every 7 days with a reminder | Operator (SH-03) |
| M4 | The correct deletion order | Someone deletes from R2 before `pending: 0`, losing the copy permanently | Check `pending: 0` before every delete and keep a manifest | Operator (SH-03) |
| M5 | Time available to a one-person team | Documents fall short of 25, or numbers diverge from the central register | Check with a script and report per document | BA/SA |

### 6.3 Assumption about dates

This plan stays on the real event timeline at 22 November 2026 because every number in this document set was measured during that period. Anyone using this repository as a portfolio should know that this copy sets the event date to 14 February 2027 [E3], and should shift all five milestones by the same offset, keeping the order E-7, E-5, E0, E+6 to E+7 and E+2 to E+37.

Shifting the date requires at least three values to be changed together: `UPLOAD_UNTIL` and `EXPIRES_AT` in `wrangler.prod.toml`, and the date shown on screen, which is read from `/api/config` [E18]. If they are not all changed, the screen will state one date while the system closes on another, which is a mistake guests notice immediately.

## 7. Deliberately excluded
| ID | Not built | Reason | Recorded consequence | Decider |
| --- | --- | --- | --- | --- |
| OS-01 | Accounts and login | The host chose simplicity for guests, who have to be usable within seconds | The link is the only credential, so anyone with the link gets in | Host (SH-01) |
| OS-02 | Central database | D1 caps blobs at 2 MB, and the gallery can be built from an R2 listing | Sorting and search only reach data already loaded | Host (SH-01) |
| OS-03 | Moderation and face blurring | It needs a consent flow and extra processing, which did not fit before the event | Inappropriate photos have to be deleted by the host, which is an open risk | Host (SH-01) |
| OS-04 | Retroactive image editing | Complex and not needed for the goal | A photo that has been sent cannot be edited | Host (SH-01) |
| OS-05 | Native app | The goal is not having to install anything | Limited to what the browser can do | Host (SH-01) |
| OS-06 | Public album sharing outside the event | It conflicts with guests' privacy expectations | The album closes on a date, and there is no way to share it outside the event | Host (SH-01) |

All six cuts carry a cost that has to be stated clearly: OS-01 makes the album semi-public, OS-02 makes search incomplete, OS-03 leaves nobody screening content before it appears, and OS-06 stops guests sharing the album onward. Those costs do not disappear because the feature was not built. They transfer into risks the host has accepted, which are recorded in [RISK-REGISTER](../05-quality/RISK-REGISTER.md).

## 8. Plan-level risks
| Risk | ID | Effect on the plan | Measure | Status |
| --- | --- | --- | --- | --- |
| The 100,000 requests per day run out | R-01 | The album is down for the whole day and every milestone after E0 slips | The 650 guests opening three pages each works out at 58% of the ceiling, plus 27% for uploads, about 85% in total (DERIVED). The measure is the bundle read that cuts requests per open from 17 to 5, plus a one-month Workers Paid plan prepared in advance | Acknowledged and measured [E8] |
| R2 storage fills with photos and video | R-02 | Files stop being accepted mid-event | A 4,000 MB video budget and a 507 message kept separate from the rate message | Closed for video, open for photos [E5] |
| The Drive token expires | R-10 | M4 cannot close because copies are incomplete | Renew and check `diag=1` before E-2, and publish the app as the permanent fix | Open [DRIVE-TOKEN] |
| Search and ZIP limited to loaded data | R-11 | Guests believe photos are missing and ask for them | Copy that states the scope, decided in v1.1 item 1 | Open, awaiting decision [E12] |
| No alerting | R-12 | The system is found to be down when a guest says so, leaving M3 and M4 short of data | One external uptime check in v1.2 item 4 | Open [E13] |
| A one-person team and a fixed day | C-06 per SRS section 2.4 | Any work beyond capacity has to be cut, not deferred | The MoSCoW table and the exclusion list in section 7 | Controlled by cutting scope |

## 9. References
| Document | Relationship |
| --- | --- |
| [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) | Central register, document IDs and the numbers every document must share (E0) |
| [SRS](../02-requirements/SRS.md) | Requirements FR-01 to FR-17, NFR-01 to NFR-12, and the MoSCoW table this plan cites |
| [TRACEABILITY-MATRIX](../02-requirements/TRACEABILITY-MATRIX.md) | Linking requirements to design and test cases |
| [RISK-REGISTER](../05-quality/RISK-REGISTER.md) | Risks R-01 to R-12 with the decider for each |
| [TEST-PLAN](../05-quality/TEST-PLAN.md) | The pass criteria used at every milestone |
| [UAT](../05-quality/UAT.md) | Acceptance by the host and co-testers, which is a closing condition for M5 |
| [ADR](../04-design/ADR.md) | The reasoning behind the architecture choices this plan treats as constraints |
| [CHANGE-REQUEST-LOG](CHANGE-REQUEST-LOG.md) | Requests that changed scope along the way, and their impact |
| [GLOSSARY](GLOSSARY.md) | What the IDs and terms in this document mean |
| [RETENTION](../../../docs/RETENTION.md) | Two clocks and the deletion order (E14) |
| [QUOTA-OPTIONS](../../../docs/QUOTA-OPTIONS.md) | Options for cutting requests, and the cost of each (E11) |
| [DRIVE-TOKEN](../../../docs/DRIVE-TOKEN.md) | Drive token lifetime and the renewal steps |
| [LIMITATIONS](../../../docs/LIMITATIONS.md) | Gaps still open and blind spots (E13) |
