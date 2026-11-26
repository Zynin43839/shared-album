# Stakeholder Register and Power/Interest Matrix (D-03): shared-album

> Identifies every stakeholder, groups them by power and interest following Mendelow,
> sets the engagement strategy, the communication plan, and the RACI for the six version 1.0 decisions.
> This document answers who can decide, who is affected, and who must be told before the work can move on.

## 1. Document Control
| Item | Detail |
| --- | --- |
| Document name | Stakeholder Register and Power/Interest Matrix (D-03) |
| Version | 1.0 |
| Date prepared | 25 November 2026 |
| Prepared by | Business Analyst / Solution Architect (the author) |
| Approved by | Product Owner (the host) |
| Status | Complete 1.0 |
| Related documents | [PRODUCT-BRIEF](PRODUCT-BRIEF.md), [AS-IS-TO-BE](AS-IS-TO-BE.md), [SRS](../02-requirements/SRS.md), [RISK-REGISTER](../05-quality/RISK-REGISTER.md) |

## 2. Purpose and Scope

This document answers who has a stake in shared-album, who has decision power, how much interest each party has,
and how the project will engage with each of them, so that requirements elicitation, approval and change
management have a named owner instead of being agreed in a chat and then forgotten.

Scope: the register of seven stakeholder groups, grouping by power and interest, the engagement strategy,
the communication plan, and the RACI for six decisions.

Out of scope: functional requirement detail (in [SRS](../02-requirements/SRS.md)),
technical risk detail (in [RISK-REGISTER](../05-quality/RISK-REGISTER.md)),
and business rule detail (in [BUSINESS-RULES](../02-requirements/BUSINESS-RULES.md)).

## 3. Stakeholder Register

Power here means the ability to stop the project, change its direction, or change its conditions.
It does not mean importance or seniority. Interest means the degree to which the outcome of the work touches
that person's daily life directly.
| Code | Stakeholder | Type | Role | Interest | Power | Stance | Main concern | Evidence |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| SH-01 | Host (Product Owner) | Internal | Sets direction, approves scope, carries the cost | High | High | Supportive | Complete photos, zero cost, and an album that closes on the date | E12, E14 |
| SH-02 | Guest, the end user | External | Opens the link, enters a name, shoots, uploads, views and downloads | High | Low | Neutral | Easy sending, photos that do not vanish, and something to take home | E16 |
| SH-03 | Event operator | Internal | Watches the system, checks storage and the archive, deletes data per procedure | High | High | Supportive | Deleting the wrong thing, deploying over the live system, not knowing storage is full | E12, E14 |
| SH-04 | Invitation card designer | External | Owns the artwork used on the card and the poster | Medium | Low | Neutral | Artwork being used outside the agreed scope | E4 |
| SH-05 | Platform provider (Cloudflare) | External | Provides Workers, R2 and Durable Objects within the free tier ceilings | Low | High | Neutral | Usage beyond the ceilings, and changes to service terms | E10 |
| SH-06 | Archive provider (Google) | External | Provides Drive for storing the copy of the originals | Low | High | Neutral | Expiring tokens and incomplete scopes | E14 |
| SH-07 | Reader of the work (interviewer or client) | External | Assesses the document set and the thinking, does not use the system | Medium | Low | Neutral | Checkable evidence and consistency between documents | E0 |

> Note on the power of SH-02: one guest can walk away from the album without affecting anyone, so as an
> individual their power is low. As a group, however, all 650 guests hold high de facto power, because if nobody
> uses the system then goal G-01 fails. The project therefore invests in the experience of SH-02 more than the
> individual power level would suggest.

## 4. Power/Interest Matrix (Mendelow)

The horizontal axis is interest and the vertical axis is power. Those with high power and high interest must be
managed closely; those with high power but low interest must be kept satisfied and never surprised; those with
high interest but low power must be kept informed; and those low on both are only monitored.
| Code | Power | Interest | Quadrant (Mendelow) | Strategy used |
| --- | --- | --- | --- | --- |
| SH-01 | High | High | Manage Closely | Review scope and metrics at every decision point, and ask for written approval |
| SH-03 | High | High | Manage Closely | Rehearse the runbook before the event, and review the deletion steps together |
| SH-05 | High | Low | Keep Satisfied | Check the ceilings and provider announcements before the event, and never load beyond the ceilings |
| SH-06 | High | Low | Keep Satisfied | Check the token clock and complete the archive test before the event day |
| SH-02 | Low | High | Keep Informed | Design the shortest possible path, measure from real behaviour, and listen to friction |
| SH-07 | Low | Medium | Keep Informed | Assemble a document set where every number can be traced |
| SH-04 | Low | Low | Monitor | Notify once when the artwork is used, and record the licence scope |
| Group | Meaning in this project | Count (groups) | What they must get |
| --- | --- | --- | --- |
| Manage Closely | Both decide and act | 2 | Complete information before deciding, and approval that is recorded |
| Keep Satisfied | Can change the conditions but need not be managed daily | 2 | Confidence that we do not damage the ceilings or the licence |
| Keep Informed | Fully affected but without decision power | 2 | Information they can understand without asking |
| Monitor | Relevant only when the licence is used | 1 | Notification when something happens, recorded in writing |

## 5. Engagement Strategy

Engagement levels use Mendelow's five levels: Unaware, Resistant, Neutral, Supportive and Leading.
The aim is not to move everyone to Leading, but to put each party at the level that keeps the project moving.
| Code | Current level | Desired level | Approach | Frequency | Owner | Success measure |
| --- | --- | --- | --- | --- | --- | --- |
| SH-01 | Supportive | Leading | Decide together at every point that affects cost, privacy or the closing date | Every decision point | BA/SA | Approvals recorded for every item in the RACI |
| SH-02 | Neutral | Supportive | Cut the steps down to opening the link and entering a name, measure participation, and fix the friction found | Throughout the event | BA/SA | A measured post-event participation rate (not measured yet) |
| SH-03 | Supportive | Leading | Rehearse the runbook and one recovery cycle before the event | Once before the event | BA/SA | The rehearsal passes without opening the manual mid-way |
| SH-04 | Neutral | Neutral | Agree the artwork licence scope in writing, and never cut motifs from the card for use on the web | Once before production | SH-01 | A written licence scope and a list of newly created artwork |
| SH-05 | Neutral | Neutral | Check the real ceilings and follow provider announcements before the event | Once before the event | BA/SA | No request exceeds the ceiling on the event day (measured against 100,000 requests per day) |
| SH-06 | Neutral | Supportive | Renew the token before the event and check archive status daily | Before the event and daily | SH-03 | `pending: 0` when uploads close |
| SH-07 | Neutral | Supportive | Assemble a document set where every number carries an evidence code | Per application round | SH-01 | A reader can trace every number back to its source file |

## 6. Communication Plan
| Stakeholder | What is communicated | Channel | Frequency | Owner | Evidence of sending |
| --- | --- | --- | --- | --- | --- |
| SH-01 | Status, scope, and the issues that need a decision | A short meeting or a direct chat | Every decision point | BA/SA | Decision records in [CHANGE-REQUEST-LOG](../06-delivery/CHANGE-REQUEST-LOG.md) |
| SH-02 | How to use it, the on-screen copy, and the closing date | The page itself and the QR poster | Before and throughout the event | BA/SA | On-screen copy tested in [QA-REPORT](../../QA-REPORT.md) |
| SH-03 | The runbook, the deletion order, and the no-deploy window | A document and a rehearsal round | Once before the event, and during it | BA/SA | A signed pre-event checklist |
| SH-04 | The artwork licence scope and the list of newly created art | A written record | Once before production | SH-01 | The licence scope recorded in [DESIGN](../../DESIGN.md) |
| SH-05 | Service ceilings, pricing, and change announcements | The provider's product pages | Once before the event | BA/SA | The ceiling table in [EVIDENCE](../../EVIDENCE.md) with the date checked |
| SH-06 | Token status and archive progress | A document and `GET /api/sync?dry=1` | Before the event and daily | SH-03 | The recorded `pending` check results |
| SH-07 | The set of 25 documents and the evidence codes | A document repository or the PDFs | Per application round | SH-01 | The status register in [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) |

## 7. RACI Matrix

A is the person accountable for the final outcome and the only one who can approve, R is the person who does the
work, C is a consulted party who must be asked beforehand, and I is informed after the decision. A dash means
not involved.
| Decision | SH-01 | SH-02 | SH-03 | SH-04 | SH-05 | SH-06 | SH-07 | BA/SA |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| D1 Approve scope (IS-01 to IS-10 and OS-01 to OS-06) | A | C | C | I | I | - | C | R |
| D2 Event code and code rotation after the poster is printed | A | I | R | - | I | - | - | C |
| D3 Storage budget, the 4,000 MB video budget, and the 12/80 MB file ceilings | A | I | C | - | C | I | - | R |
| D4 Archive retention and deletion of data in R2 | A | I | R | - | I | C | - | C |
| D5 Go-live and the no-deploy window | A | I | R | - | I | I | I | C |
| D6 Moderation policy and face blurring | A | C | C | I | - | - | I | R |

### 7.1 Decisions Without a Conclusion Yet
| Decision | Status | Must close before | Effect if not closed | Owner |
| --- | --- | --- | --- | --- |
| D6 Moderation policy and face blurring | Open | The event day | Inappropriate photos, or photos of faces, sit in a semi-public album with no agreement | SH-01 |
| Search scope (search only what is loaded, or load more during the search) | Open | UAT | Guests mistakenly believe photos are missing | SH-01 |

> D6 is a decision with legal and reputational consequences. This document can only state who must decide it,
> cannot decide it on the owner's behalf, and it should not be closed by leaving it blank.

## 8. Assumptions and Ownership

- This is a self-initiated project in which one person carries SH-01, SH-03 and BA/SA at the same time. The
  remaining roles are real external roles, but this document names positions rather than people, per agreement
  L-01 in [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md).
- Separating A from R in the RACI table is a matter of discipline; it does not mean two different people. In
  practice the author has to approve their own work, which carries a self-assessment risk. The treatment is to
  use criteria written in advance and to rely on evidence from real files instead of opinion.
- The external providers (SH-05, SH-06) are treated as suppliers, because their ceilings and token lifetimes
  shape the architecture rather than merely selling a service.
- SH-07 holds no decision rights but is the external assessor of the work, which is why they are classified as
  Keep Informed and must receive documents that can be traced, not a summary without evidence.
- The RACI table must be reviewed again whenever a decision touches cost, privacy or the closing date, because
  those three kinds of decision can change who is affected overnight.

## 9. References
| Document | Relationship |
| --- | --- |
| [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) | Central code register (SH-01 to SH-07) and drafting conventions |
| [PRODUCT-BRIEF](PRODUCT-BRIEF.md) | Goals, metrics, and the business risks each stakeholder group is exposed to |
| [AS-IS-TO-BE](AS-IS-TO-BE.md) | The current and the new process, which is the context for decisions D1 to D6 |
| [SRS](../02-requirements/SRS.md) | The requirements that arise from stakeholder concerns |
| [RISK-REGISTER](../05-quality/RISK-REGISTER.md) | The risks that need a decision maker and an owner per the RACI table |
| [RETENTION](../../RETENTION.md) | The retention and deletion order behind decision D4 |
| [SECURITY](../../SECURITY.md) | The security boundary and what it does not yet cover |
