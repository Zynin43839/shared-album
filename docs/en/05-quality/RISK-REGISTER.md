# Risk Register: shared-album

> Risk register for the shared-album shared event photo album, assessed by likelihood and impact
> Separating causes that are platform limits from limits of our own logic
> With mitigations, residual risk, owners, and evidence

## 1. Document Control
| Item | Detail |
| --- | --- |
| Document name | Risk Register, shared-album shared event photo album |
| Document ID | D-19 |
| Version | 1.0 |
| Date prepared | 25 November 2026 |
| Prepared by | Business Analyst / System Analyst (portfolio owner) |
| Approved by | Project host (Product Owner, SH-01) as named in [STAKEHOLDER-MATRIX](../01-discovery/STAKEHOLDER-MATRIX.md) |
| Status | Complete 1.0 |
| Related documents | [NFR-SPEC](NFR-SPEC.md), [SRS](../02-requirements/SRS.md), [TRACEABILITY-MATRIX](../02-requirements/TRACEABILITY-MATRIX.md), [TEST-PLAN](TEST-PLAN.md), [ADR](../04-design/ADR.md) |
| Central register | [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) |

## 2. Purpose and Scope

### 2.1 Purpose

This document answers "what could make this event fail, or make one guest miss their own photos, and what have we prepared". A risk that is not written down gets discovered when it happens, which is too late for an event with a single fixed date.

The register is not a defect list. A defect is something already broken and being repaired; a risk is something that has not happened yet but could. Every row therefore carries a likelihood, an impact, a mitigation, and the residual risk that remains even after the mitigation.

### 2.2 Scope

In scope

1. Risks R-01 to R-12 as coded in [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) section 4.10
2. Likelihood and impact assessment, grading, and a 5x5 heat map
3. Residual risk, status, owner and evidence for each item
4. Early warning signals, review cadence, and the decisions still open

Out of scope

1. Measurable quality and how to measure it, which sits in [NFR-SPEC](NFR-SPEC.md)
2. Test cases and test results, which sit in [TEST-PLAN](TEST-PLAN.md) and [TEST-CASES](../../../docs/TEST-CASES.md)
3. A record of what has already changed, which sits in [CHANGE-REQUEST-LOG](../06-delivery/CHANGE-REQUEST-LOG.md)
4. Technical detail of each mechanism, which sits in [SECURITY](../../../docs/SECURITY.md), [RISK-ANALYSIS](../../../docs/RISK-ANALYSIS.md) and [LIMITATIONS](../../../docs/LIMITATIONS.md)

## 3. Method and assessment

### 3.1 Principles used

This register follows the Design for Failure principles in [AGENTS_HUB](../../../AGENTS_HUB.md), specifically the four that are used most often in practice.

1. Name the failures before writing the happy path. If the failure list is empty, the design is not finished.
2. Fail safe, not silently. The user must not lose what they already produced, and must know what to do next.
3. Separate our own mistake from a platform ceiling, because the two are fixed in completely different ways.
4. Write the trade-off down every time. Every mitigation has a cost, and the owner must be the one who chooses.

Principle 3 is the core of this document, because a register that mixes the two makes the team chase things that cannot be fixed and overlook things that can.

### 3.2 Causes O and P
| Code | Meaning | How to test which group it belongs to | Correct way to handle it |
| --- | --- | --- | --- |
| O (our logic) | Our own logic or design | If fixing code or configuration makes it go away, it is O | Fix the cause, then prove it with a test that makes it happen |
| P (platform limit) | A ceiling of the tool or provider, written in their documentation | If no code change helps and the provider's documentation confirms the number, it is P | Measure the ceiling, reduce usage below it, design a fallback, and write it down for the next person |
| P+O | A platform ceiling combined with a choice we did not finish | Comes from both sides | Separate which part is fixable, then fix that part |

An example that makes the difference visible: the upload limiter was set to 300 per 5 minutes per IP and rejected the whole room because everyone sat behind one IP. That is O, because 300 was our own choice, unlike the 100,000 requests per day ceiling that Cloudflare sets, which is P and can only be fixed by reducing requests or paying [E5, E8].

### 3.3 Scoring

A risk score is likelihood times impact, with both axes taking values from 1 to 5.
| Value | Likelihood (1-5) | Impact (1-5) |
| --- | --- | --- |
| 1 | Very unlikely, several conditions would have to coincide | Barely noticed, no effect on the mission |
| 2 | Unlikely, but possible for an event of this kind | Annoying, one task has to be redone |
| 3 | Possible, roughly even odds | Some guests cannot complete the main activity |
| 4 | Likely, with evidence of it happening in similar conditions | Most guests cannot complete the main activity, or data is damaged |
| 5 | Almost certain, or already happening | The whole event fails, or data is permanently lost |
| Score range (1-25) | Level | What must be done |
| --- | --- | --- |
| 1-4 | Low | Watch on the normal cadence |
| 5-9 | Medium | Have a mitigation plan and track it |
| 10-15 | High | Requires an explicit mitigation plan and an accountable owner |
| 16-25 | Critical | Must be handled before the event, or the owner decides in writing to accept it |

A limitation that must be stated plainly: likelihood and impact values are team judgement (ASSUMED), not measured values like the NFRs. What is measurable is the evidence under each row, such as a calculated request count, the share of requests above 10 ms, or an error count from an experiment. The reader must keep these two layers apart. If the evidence changes, the score must be reviewed in the next round rather than kept because it was once written that way.

### 3.4 Status
| Status | Meaning | Condition |
| --- | --- | --- |
| closed | A control exists and a test proved it works | Evidence that the event is actually prevented, not just that code exists |
| accepted | A ceiling or trade-off the owner has acknowledged | The reasoning is recorded and no fix is planned in this round |
| open | No adequate control yet, or a decision is still pending | Must have an owner and a warning signal |

"Closed" here does not mean the event can never happen again. It means a tested layer of protection exists and the residual risk is at an acceptable level.

## 4. Risk register R-01 to R-12
| ID | Risk | Cause O/P | Likelihood (1-5) | Impact (1-5) | Score (1-25) | Level | Mitigation | Residual risk | Status | Owner | Evidence |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| R-01 | The 100,000 requests per day ceiling is used up and the album stops for the whole day | P | 3 | 5 | 15 | High | Bundle thumbnails (5 requests on first open), daily read ceiling of 40,000 requests, watch the request count during the event, and keep a Workers Paid or R2 custom domain option ready | The model of 650 guests opening 3 pages is 58 percent, plus 27 percent for uploads, about 85 percent together (DERIVED), which leaves little safety margin. If guests open more than estimated the system hits the real ceiling and no code can prevent it | open | Host | E11, E8, E10 |
| R-02 | R2 storage fills with photos, so new files cannot be accepted | P | 4 | 4 | 16 | Critical | 4,000 MB video budget, a 507 `storage_full` message that tells guests plainly, storage checked before the event, and test data purged before the doors open | Photos have no per-person limit and no total limit, only a video budget. At 13,600 objects storage is estimated at 12.6 GB against a 10 GB-month ceiling (ESTIMATE), so it is already over | open | Host | E12, E5, E13 |
| R-03 | The video budget fills or is genuinely overused | P | 3 | 3 | 9 | Medium | A `videoBytes` counter in the Durable Object, a 4,000 MB budget, a 507 `video_full` reply, and an offer to send photos instead, with photos never rejected because of this budget | The counter is fail-open, so if the Durable Object fails the budget can be overrun without anyone knowing, but the impact is limited to storage and does not close the album | closed | Day-of-event operator | E5, E17 |
| R-04 | CPU per invocation exceeds 10 ms and requests fail | P | 2 | 3 | 6 | Medium | Replaced per-chunk streaming with Blob assembly, kept a per-response byte ceiling, and did not increase the number of images per bundle | p90 sits at 8.0 ms, so the margin is small. If bundles grow or per-request work increases the value may move, but a 13 ms experiment still returned 200 and telemetry shows no `exceededCpu` | accepted | Day-of-event operator | E9 |
| R-05 | The rate limiter blocks the whole room because everyone is behind one IP | O | 2 | 4 | 8 | Medium | Repeated the experiment at 600 requests, found the old 300 per 5 minutes value really did block the room, so raised it to 2,000 per 5 minutes per IP with fail-open behaviour kept, and a `too_fast` message that does not claim the album is full | The whole room still shares a quota under one IP, so a single out-of-control client can consume the room's quota, but it cannot block everyone permanently | closed | Day-of-event operator | E5, E8 |
| R-06 | A guest overwrites another guest's photo | O | 1 | 4 | 4 | Low | create-only writes with `onlyIf: if-none-match *`, and the client generates a new id when it receives 412 | A link holder can still see other people's keys from `/api/list` but cannot overwrite, because R2 refuses at the object layer rather than the permission layer | closed | Day-of-event operator | E5, E6, E15 |
| R-07 | A HEIC from an iPhone will not open in some browsers | P+O | 2 | 3 | 6 | Medium | Converts HEIC to JPEG on the client with a build that works without `unsafe-eval`, resizes and re-encodes, and checks the first bytes are `ff d8 ff` | Some HEIC files still cannot be converted, and Safari cannot decode them either, which blindspot testing confirms is reported without breaking the screen | closed | Day-of-event operator | E13, E6 |
| R-08 | An HEVC clip from an iPhone will not play on Android | P | 3 | 3 | 9 | Medium | Rejects HEVC `.mov` at the source with a message telling the guest to record again in the app or send a photo instead, and provides an `ALLOW_MOV` switch so the host can choose to accept the risk | Clips from the iPhone library, which is the path guests use most, are still rejected by default, and no browser-side transcode is available | accepted | Host | E13, E6 |
| R-09 | Camera or microphone permission is refused, so the guest cannot shoot | O | 4 | 2 | 8 | Medium | Requests the camera alone first so a combined request cannot fail because of the microphone, provides a message naming the alternative, and forwards to the device camera app | A guest who denies both must leave the page, use the camera app, then come back and choose from the library, which adds steps but still works | closed | Day-of-event operator | E13, E6 |
| R-10 | The Google Drive token expires after 7 days and archiving stops silently | P | 5 | 4 | 20 | Critical | Renew the token before the event following `docs/DRIVE-TOKEN.md`, watch `pending` with `/api/sync?dry=1`, and consider publishing the app so tokens live longer | There is no automatic alert. When it expires, `pending` grows and is only noticed when someone looks. Data stays in R2 but no copy exists off the system | open | Host | E10, E17, E14 |
| R-11 | Search and ZIP cover only data already loaded | O | 5 | 3 | 15 | High | Wrote an on-screen note stating the scope, renamed the ZIP button so the label is truthful, and left the decision on loading more during search pending | A guest whose photos are on a later page can still believe they are missing, because the note only partly helps. The real fix is a choice between more requests or accepting the scope | open | Host | E12, E16, E13 |
| R-12 | There is no alert when the system goes down | O | 4 | 3 | 12 | High | Set one external uptime check, use `wrangler tail` manually, and check `/api/limits` before the event | Nobody watches a screen continuously during the event, so a failure may be found by a guest before the team | open | Day-of-event operator | E13, E5 |

### 4.1 Counts by status and level
| Dimension | Count (items) | IDs |
| --- | --- | --- |
| Critical (16-25) | 2 | R-02, R-10 |
| High (10-15) | 3 | R-01, R-11, R-12 |
| Medium (5-9) | 6 | R-03, R-04, R-05, R-07, R-08, R-09 |
| Low (1-4) | 1 | R-06 |
| Status closed | 5 | R-03, R-05, R-06, R-07, R-09 |
| Status accepted | 2 | R-04, R-08 |
| Status open | 5 | R-01, R-02, R-10, R-11, R-12 |
| Total | 12 | R-01 to R-12 |

### 4.2 Observations from reading the table

1. The two Critical risks (R-02, R-10) do not come from badly written code but from a storage ceiling and a token lifetime. Both therefore have to be resolved by an owner decision, not by writing more code.
2. All five closed risks are O, except R-03 and R-07 which include a platform ceiling. This is the expected pattern: what we control was closed first, what the platform dictates remains open.
3. R-01 and R-02 are related but not the same. R-01 is a request-count ceiling and R-02 a storage ceiling. Fixing one does not help the other, and watching them means watching different numbers.

## 5. 5x5 heat map

The entries in each cell are the risk IDs in that cell. The horizontal axis is likelihood and the vertical axis is impact.
| Impact \ Likelihood | 1 | 2 | 3 | 4 | 5 |
| --- | --- | --- | --- | --- | --- |
| 5 | | | R-01 | | |
| 4 | R-06 | R-05 | | R-02 | R-10 |
| 3 | | R-04, R-07 | R-03, R-08 | R-12 | R-11 |
| 2 | | | | R-09 | |
| 1 | | | | | |

Reading the map: the top right is the area to handle first. Impact rows 4 and 5 hold four items (R-01, R-02, R-06, R-10), with R-06 in the likelihood 1 cell because the create-only control closes most of the path, kept in the register because the impact if it happened would be high.

Cells holding two IDs (R-04 with R-07, and R-03 with R-08) are cells where the combination deserves care, because each pair can arise from the same cause in a single event: a new phone holding an unusual file and running hot on CPU.

## 6. Risks that need special attention

### 6.1 The daily request ceiling (R-01)

This is the most important item because it is the only ceiling that stops the whole event at once with no fallback. The number to remember is 100,000 requests per day, and this event's model uses 57,750 requests for viewing plus another 27,200 for upload, about 85 percent together (DERIVED from the figures in E11).

The point to understand correctly is that 85 percent is not a comfortable 15 percent of safety left. The figure assumes each guest opens 3 pages. If guests open more, or someone forwards the link outside the event, the number rises very fast and no mechanism in the code stops before the ceiling.

Three options are recorded: stay on the free tier and limit behaviour, pay 5 dollars for Workers Paid to remove the daily ceiling, or buy a domain and attach an R2 custom domain to move media bytes off the Worker. The recommendation is to stay on the free tier for this event, because the model still sits under the ceiling, and to treat the domain as post-event work [E12, E11].

### 6.2 Storage and the video budget (R-02, R-03)

Storage is in one sense a more dangerous ceiling than requests, because once it is full there is no way to fix it during the event, unlike requests which reset after a day. One photo weighs about 0.3 to 0.7 MB after resizing, while one clip can weigh 80 MB, and 650 guests sending one clip each adds up to tens of GB, more than the whole bucket.

The control in place is the 4,000 MB video ceiling, which holds back the heaviest part, plus the 507 message that tells guests plainly the album is full. Photos still have no limit at all. That is a gap recorded deliberately rather than forgotten, because a per-person limit would reject heavy shooters mid-event, a choice the host has not made.

The figure of 12.6 GB at 13,600 objects is an ESTIMATE from unit prices, not an actual invoice, and what R2 returns when a bucket is genuinely full has not been observed. Past tests used the switch `SIMULATE_STORAGE_FULL=1`, which proves only that the app replies correctly, not how R2 behaves [E12, E13].

### 6.3 The rate limiter (R-05)

This is the clearest example of the difference between O and P. The default of 300 per 5 minutes per IP looks reasonable if one person means one IP, but at a real event the whole room reaches the internet through one venue public IP. The experiment with 600 requests let 300 through and rejected 24, which means the whole room would have been blocked during the opening.

The fix was to raise it to 2,000 per 5 minutes per IP, and repeating the test produced 0 errors at 600 requests, 40 requests per second, p50 50 ms and p95 370 ms. The point to remember is that 2,000 is still a shared ceiling for the room, not a per-person quota. A single out-of-control client can consume most of it, but the outcome is slowness, not a dead evening [E8, E5].

### 6.4 Overwriting (R-06)

This is closed by create-only, but it matters to understand what exactly is closed. The system has no accounts and no per-user permissions, so anyone holding the link can see every photo key through `/api/list`. What is prevented is overwriting at the object layer, not reading.

For that reason the likelihood is 1 rather than 0, and the residual risk is recorded. Raising this to full protection would need an account or a per-person token, which conflicts with the goal of a guest being usable within seconds. That is a trade-off the host has chosen, not a hole that was overlooked [E5].

### 6.5 Drive token lifetime (R-10)

The Google token in Testing status expires after 7 days, with no alert of any kind when it does. Archiving then stops without notice. Data stays in R2, but no copy is created outside the system, which conflicts with the goal that the host receives a copy of the originals.

This document treats the item as Critical because the expiry date on record is around 23 November 2026, which has already passed at the time of writing (INFERRED from the date in E13). If the token is not renewed before use, the event must be treated as already having happened, not as one that might happen.

There are two ways to close it: renew and set a reminder, or publish the app so tokens live longer. The first can be done immediately and carries less risk, while the second takes review time and will not make this event [E13, E10].

### 6.6 Search and ZIP scope (R-11)

The system has no database, so the album list comes from paginated R2 reads, and search runs on the client against the items already loaded. The result is that a guest who types their own name and sees nothing may conclude their photos are missing, when they are on the next page.

The likelihood is 5 because it happens every time a photo sits beyond the loaded pages, and the impact is 3 because no data is lost, only a misunderstanding that leads a guest to download the wrong set or ask the host for help.

Three options are recorded: search only what is loaded with a note stating the scope; make search load more until it finds a match, capped at three pages; or remove search and keep only the `"ของฉัน"` ("mine") filter. The second is the only one that makes "I searched and found it" almost always true, at a cost of about 3 requests per search. That option needs the host's decision because it bears directly on the request ceiling in section 6.1 [E12, E16].

## 7. Early warning signals

A risk with no warning signal is discovered only once it has become a problem. This table states which number to watch, where to watch it, and what to do when it reaches the value.
| # | Signal | Watch value | Where to read it | Action | Risk |
| --- | --- | --- | --- | --- | --- |
| 1 | Worker requests per day | Above 60,000 before 20:00 (judgement: 60 percent of the ceiling) | Dashboard or `wrangler tail` | Reduce the initial page count, temporarily disable automatic loading, and notify the operator | R-01 |
| 2 | 429 `too_busy` from the read ceiling | Appears more than two or three times in a row | `wrangler tail`, `/api/limits` | Check whether it is the read ceiling or the daily quota, then tell guests with the correct message | R-01 |
| 3 | R2 storage | Above 8 GB before the event (judgement: 20 percent margin left) | R2 dashboard | Purge test data, lower the video budget, or accept the overage in writing | R-02 |
| 4 | `videoBytes` against the budget | Above 3,200 MB of 4,000 MB (DERIVED: 80 percent) | `/api/limits` | Announce that clips are nearly full and push guests to send photos | R-03 |
| 5 | CPU of `/api/page` | p90 above 8.0 ms (the latest measured value) | `wrangler tail`, telemetry | Reduce images per bundle and check that no new requests exceed 10 ms | R-04 |
| 6 | 429 `too_fast` | Occurs during the opening while people arrive at once | `wrangler tail` | Check that the limiter is still 2,000 per 5 minutes, and look for a single abnormal client | R-05 |
| 7 | 412 `precondition_failed` | Rising abnormally against the number of uploads | `wrangler tail` | Check whether a client is retrying in a loop with the same id | R-06 |
| 8 | Archive `pending` | More than 0 stuck for over 2 hours (judgement: 8 cron rounds) | `/api/sync?dry=1` | Renew the token and check that cron is still running | R-10 |
| 9 | Complaints that photos cannot be found | More than one within a short period | Operator notes | Tell guests to press load more, and record it as evidence for the search-scope decision | R-11 |
| 10 | No Worker requests at all while guests are present | A gap of more than 10 minutes during the event | External uptime check | Check the deployment, the event code, and Cloudflare status | R-12 |

Some watch values are team choices rather than direct measurements, so they are marked as judgement or DERIVED. The values that come from real measurement are p90 8.0 ms and the 80 percent video budget share, which is calculated from 4,000 MB.

## 8. Review cadence

This event has a single fixed date, so the review cadence is tied to that date rather than the fortnightly cycle of a normal project.
| When | What is reviewed | Participants | Required outcome |
| --- | --- | --- | --- |
| 7 days before the event | All 12 rows, scores, and owners | Host and operator | Close what can be closed and decide what is pending |
| 1 day before the event | The five Critical and High risks, the warning signals, and the constants in `wrangler.toml` | Day-of-event operator | Confirm the values 2,000, 40,000, 4,000, and the close dates of both clocks |
| Event day, every 2 hours | Warning signals 1, 2, 3, 4, 6, 8 and 10 | Day-of-event operator | Record the values read and the actions taken |
| After the event, weekly until done | Archive `pending`, R2 storage, and the actual overage on the invoice | Host | Close R-02 and R-10, or record why they stay open |

This cadence is a BA/SA proposal and still needs the host's confirmation in the approval document. If a new risk scoring 10 or above appears between cycles, an extra review is added immediately rather than waiting for the next one.

## 9. Decisions still open

The five open risks cannot be closed by writing more code alone; someone has to decide. This table gathers what is waiting on the host.
| # | Decision | Options | Trade-off | Recommendation | Risk |
| --- | --- | --- | --- | --- | --- |
| 1 | Request budget | Stay on the free tier / Workers Paid at 5 dollars a month / buy a domain with an R2 custom domain | Paying money against event-day risk, and the amount of code work needed before the event | Stay on the free tier for this event, and treat the domain as post-event work | R-01 |
| 2 | Storage above 10 GB | Accept an overage of about 5.6 baht per month / lower the video budget / cap photos per person | A small cost against guests being rejected mid-event | Accept the overage and record it in writing | R-02 |
| 3 | Search scope | Search only what is loaded with a note / load more until found, capped at three pages / reduce search to `"ของฉัน"` ("mine") | More requests against guests believing their photos are missing | Load more up to three pages, then show the note | R-11 |
| 4 | ZIP scope | Rename the button so the label is truthful / fetch every page before zipping | Honesty of the button label against request count and time | Rename the button and add a line explaining the ceiling | R-11 |
| 5 | HEIC and unusual file policy | Accept as is / convert to JPEG before sending / reject anything that is not JPEG | Original quality against opening on every device | Accept as is with a fallback, and make the conversion switch a later task | R-07 |
| 6 | Alerting | One external uptime check / a human watching / nothing | Time spent against how late the team finds out | Set one uptime check before the event | R-12 |
| 7 | Drive token | Renew and set a reminder / publish the app | Review time against a longer token lifetime | Renew and set a reminder, because it fits the event | R-10 |
| 8 | Test data in the album | Purge before the event / leave it | The risk of guests seeing test data against deleting data that may still be needed | Purge before the event with a script that takes a backup, and have the host confirm before it runs | R-02 |

Item 8 is a destructive action, so it requires a backup and the host's confirmation every time, never an automatic scheduled run.

## 10. Accepted ceilings are not defects

This register makes clear which items are our own choices that we can fix, and which are ceilings written in the provider's documentation that code cannot fix. Mixing the two makes the team chase what cannot be fixed and lets real defects be overlooked because they were filed as "platform limitations".
| ID | Cause | Why it is not a defect | What can actually be done |
| --- | --- | --- | --- |
| R-01 | P | 100,000 requests per day is a ceiling Cloudflare publishes, not something our code caused | Reduce requests, watch the count, or pay |
| R-02 | P | R2 provides 10 GB-month as published | Cap the budget, purge data, or accept the overage |
| R-03 | P | Limited storage is what makes a video budget necessary | A 4,000 MB budget and a message when it fills |
| R-04 | P | 10 ms per invocation is the free plan ceiling | Reduce bytes per response and watch p90 |
| R-08 | P | No browser-side transcode is available, and Chromium cannot play HEVC | Reject at the source with a message and an alternative |
| R-10 | P | Refresh tokens in Testing status last 7 days under Google policy | Renew, set a reminder, or publish the app |

Conversely, the original rate limiter at 300 per 5 minutes (R-05) is not a platform ceiling but a number we chose, and chose wrongly. The 600-request experiment proved it was a real defect, so it was fixed and closed rather than filed as a limitation to accept. That difference is why the O/P cause column has to exist.

A caution on citing: the storage figure of 12.6 GB and the overage of 5.6 baht per month are ESTIMATE values from unit prices, not an actual invoice, so they should not be quoted as money already spent. Accepting a ceiling should cite the real invoice when one exists.

## 11. References

### 11.1 Documents inside this set
| Document | Relationship |
| --- | --- |
| [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) | Risk IDs R-01 to R-12, the evidence register, and the numbers every document must share |
| [NFR-SPEC](NFR-SPEC.md) | The quality each risk threatens, and the measurement status |
| [SRS](../02-requirements/SRS.md) | Requirements, constraints C-01 to C-08, and the gaps in section 8.3 |
| [TRACEABILITY-MATRIX](../02-requirements/TRACEABILITY-MATRIX.md) | The requirements affected when a risk occurs |
| [TEST-PLAN](TEST-PLAN.md) | The cases used to prove a mitigation works |
| [ADR](../04-design/ADR.md) | The reasoning behind create-only, fail-open and bundle read |
| [CHANGE-REQUEST-LOG](../06-delivery/CHANGE-REQUEST-LOG.md) | Where a risk is recorded once it becomes a real problem |
| [ROADMAP](../06-delivery/ROADMAP.md) | The work needed to close the risks still open |

### 11.2 Evidence inside the project
| Code | File | Used in row |
| --- | --- | --- |
| E5 | [SECURITY](../../../docs/SECURITY.md) | R-03, R-05, R-06, R-12 |
| E6 | [TESTING](../../../docs/TESTING.md) | R-06, R-07, R-08, R-09 |
| E8 | [CAPACITY-RESULTS](../../../docs/CAPACITY-RESULTS.md) | R-01, R-05 |
| E9 | [CPU-MEASUREMENTS](../../../docs/CPU-MEASUREMENTS.md) | R-04 |
| E10 | [EVIDENCE](../../../docs/EVIDENCE.md) | R-01, R-10 |
| E11 | [QUOTA-OPTIONS](../../../docs/QUOTA-OPTIONS.md) | R-01 |
| E12 | [RISK-ANALYSIS](../../../docs/RISK-ANALYSIS.md) | R-02, R-11 |
| E13 | [LIMITATIONS](../../../docs/LIMITATIONS.md) | R-02, R-07, R-08, R-09, R-10, R-12 |
| E14 | [RETENTION](../../../docs/RETENTION.md) | R-10 |
| E15 | [SCENARIOS](../../../docs/SCENARIOS.md) | R-06 |
| E16 | [QA-REPORT](../../../docs/QA-REPORT.md) | R-11 |
| E17 | `src/worker.js` | R-03, R-10 |

### 11.3 External references
| Topic | Source | Checked on |
| --- | --- | --- |
| Workers limits and pricing | developers.cloudflare.com/workers/platform/limits, /pricing | 15 November 2026 |
| R2 limits and pricing | developers.cloudflare.com/r2/pricing, /r2/platform/limits | 15 November 2026 |
| Refresh token lifetime in Testing status | developers.google.com/identity/protocols/oauth2 | 15 November 2026 |
| Drive `drive.file` scope | developers.google.com/workspace/drive/api/guides/api-specific-auth | 15 November 2026 |

Platform prices and ceilings change, so they must be read again before quoting them to a client, and the date of the reading must be recorded in [EVIDENCE](../../../docs/EVIDENCE.md).
