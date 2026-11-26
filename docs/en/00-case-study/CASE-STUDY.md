# Case Study: shared-album

> The main narrative document of the project. It serves as the entry point to all 25 documents in the set.
> Every number cites evidence codes E1 to E19 as defined in [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md).

## 1. Document Control
| Item | Detail |
| --- | --- |
| Document name | Case Study for shared-album |
| Version | 1.0 |
| Date prepared | 25 November 2026 |
| Prepared by | Business Analyst / Solution Architect (the author) |
| Approved by | Product Owner |
| Status | Complete 1.0 |
| Related documents | Every document in the set (D-00 to D-24) |

## 2. Executive Summary

A party with about 650 guests needs a shared album of the event that everyone can reach from a single link,
with no app to install and no account to create. Guests take photos or record clips from the mobile browser,
see other people's pictures in the same album, and download a thank-you card printed with their own name.
The host wants a copy of every original in their own Google Drive, and wants the album to close on a date
they choose without anyone watching it.

The constraints that shaped the solution came not from features but from the ceilings of the free platform and
from how users actually behave: 100,000 requests per day, 10 ms CPU per invocation, 10 GB of R2 storage,
50 subrequests per invocation, and the fact that the whole room sits behind a single IP on the venue wifi
[E10] [E11].

Measured results: the first album open takes 5 requests (down from 17), a page of 15 photos takes 4 requests,
`/api/page` runs at a median of 4.0 ms CPU and a p90 of 8.0 ms, a test of 200 guests completed 2,000 requests
in 157 seconds, a concurrency test completed 140 requests in 22.7 seconds with no errors, axe found no
violations, and the real running cost is zero baht on the free tier [E8] [E9] [E15] [E6].

## 3. Context and Business Problem
| Dimension | Value |
| --- | --- |
| Event type | Wedding celebration (the portfolio version renames it and shifts the date to a generic event) |
| Number of guests | About 650 people [E1] |
| Entry channel | A single link with a code in the query string, no login, no cookies [E5] |
| Target devices | Phones from older iPhones up to Android 16, plus the LINE in-app browser [E6] [E13] |
| Lifecycle | From one day before the event to one month after it, with two independent clocks [E14] |
| Budget | 0 baht on the free tier; paid options were analysed but not used [E11] |
| Team | One person, covering the BA, SA and engineering roles |

The six core problems the project has to solve are in [PRODUCT-BRIEF](../01-discovery/PRODUCT-BRIEF.md) (P-01 to P-06).
In short: photos are scattered across each guest's phone, guests will not install an app, iPhone photos will not
open on Android, a dropped connection at the venue loses pictures, the burden of care after the event falls on
the host, and the album has to close itself on a date.

## 4. Business Analysis Work (BA)
| Work | What was done | Document |
| --- | --- | --- |
| Understand the problem and the stakeholders | Interviewed the host, identified 7 stakeholder groups, analysed power and interest | [STAKEHOLDER-MATRIX](../01-discovery/STAKEHOLDER-MATRIX.md) |
| Compare the current state with the target | Wrote the AS-IS / TO-BE and the 6 gaps, each tied to requirements | [AS-IS-TO-BE](../01-discovery/AS-IS-TO-BE.md) |
| Define the requirements | 17 FRs and 12 NFRs with Given/When/Then acceptance criteria | [SRS](../02-requirements/SRS.md) [USER-STORIES](../02-requirements/USER-STORIES.md) |
| Prioritise | Used MoSCoW and decided to drop accounts, a central database and moderation | [SRS](../02-requirements/SRS.md) section 7 |
| Trace | Tied every requirement to use cases, design and test cases | [TRACEABILITY-MATRIX](../02-requirements/TRACEABILITY-MATRIX.md) |
| Manage change | Recorded 6 change requests with their impact | [CHANGE-REQUEST-LOG](../06-delivery/CHANGE-REQUEST-LOG.md) |

The point worth seeing is that **the requirements did not come from guesswork** but from measurable constraints
and real behaviour. Limiting the number of requests per album open, for example, did not come from a generic
performance requirement. It came from the arithmetic that 650 guests opening 3 pages each is 57,750 requests,
or 58% of the daily ceiling, before a single photo has been uploaded [E11].

## 5. Architecture Work (SA)
| Work | What was done | Document |
| --- | --- | --- |
| Analyse the options | Compared the Google Photos API, Vercel, Supabase, open source and off-the-shelf services against verifiable constraints | [ADR](../04-design/ADR.md), [PRODUCT-BRIEF](../01-discovery/PRODUCT-BRIEF.md) |
| Design the architecture | Worker + Static Assets + R2 + Durable Objects + cron archive, with no database | [C4-ARCHITECTURE](../03-modeling/C4-ARCHITECTURE.md) |
| Design the data model | Key conventions and metadata as the source of truth instead of a database | [DATA-MODEL](../03-modeling/DATA-MODEL.md) |
| Design the service contract | 8 endpoints with error codes and authorisation proof | [API-CONTRACT](../04-design/API-CONTRACT.md) |
| Specify quality attributes | 12 NFRs written as measurable scenarios following ISO/IEC 25010 | [NFR-SPEC](../05-quality/NFR-SPEC.md) |
| Manage technical risk | Simulated failures, separated causes into O and P, and set residual risk | [RISK-REGISTER](../05-quality/RISK-REGISTER.md) |

The three most important decisions:

1. **Bundle read**: pack up to 8 thumbnails into a single response with a 620 KB ceiling and 200 KB per part,
   which takes a 15 photo page down to 4 requests while CPU stays under the ceiling [E11] [E9]
2. **Blob instead of stream**: streaming chunk by chunk averaged 14.6 ms of CPU, over the 10 ms ceiling;
   assembling a Blob and letting the runtime send it averaged 5.6 ms [E9]
3. **Create-only upload**: `If-None-Match: *` means a guest cannot overwrite someone else's photo,
   and a retry after a dropped connection stays safe [E5]

## 6. Quality Assurance
| Layer | Test suite | Count | Result |
| --- | --- | --- | --- |
| 1 | unit test | 29 cases | All pass [E6] |
| 2 | ZIP and real unzip | 1 set | Pass [E6] |
| 3 | accessibility (axe) | 3 tabs | 0 violations [E6] |
| 4 | device matrix | 11 profiles | 11/11 [E8] |
| 5 | venue simulation | 11 cases | 11/11 [E8] |
| 6 | production contract | 31 cases | 31/31 [E6] [E10] |
| 7 | security | 42 cases, 4 phases | All pass [E6] |
| 8 | scenario | 11 scenarios | 11/11 [E15] |
| 9 | UI end to end | 22 cases | 22/22 [E0] |
| 10 | thank-you card | 20 cases | 20/20 [E0] |

The most significant testing finding: the rate limiter was set to 300 requests per 5 minutes per IP,
which would have rejected the whole room because everyone shares one NAT. It was found in room-level
testing and changed to 2,000 requests with a fail-open fallback [E8].

## 7. Delivery and Operation
| Item | Approach | Document |
| --- | --- | --- |
| Launch | Test locally before deploying, then check 31 production contract cases | [TEST-PLAN](../05-quality/TEST-PLAN.md) |
| Acceptance | UAT with 6 scenarios and a sign-off table for three roles | [UAT](../05-quality/UAT.md) |
| Lifecycle | Two clocks and a verifiable deletion order | [PRODUCT-BRIEF](../01-discovery/PRODUCT-BRIEF.md), [SRS](../02-requirements/SRS.md) |
| Archive | cron every 15 minutes, 24 files per run, with a lock | [SEQUENCE-DIAGRAMS](../03-modeling/SEQUENCE-DIAGRAMS.md) |
| Next steps | v1.1 and v1.2 with MoSCoW and milestones | [ROADMAP](../06-delivery/ROADMAP.md) |

## 8. Tangible Results
| Result | Detail |
| --- | --- |
| 25 documents | Thai and English, each with a PDF |
| Working system | Worker + R2 + Durable Objects and a 10 layer test suite |
| Numbers actually measured | 5 requests per open, p90 8 ms, 2,000 of 2,000 requests succeeded, 0 axe violations |
| Cost | 0 baht on the free tier (R2 overage about 5.6 baht per month at 13,600 objects) [E12] |

## 9. Lessons

1. **A platform ceiling is a requirement**. Knowing the ceilings before designing meant no architecture rebuild afterwards.
2. **Measure in production only**. The version that "looked light" (streaming) was almost three times heavier than the version that "looked memory hungry" (Blob) [E9].
3. **Test with real files and simulated devices**. The important bugs came from a real HEIC file and a simulated Android profile, not from mocks [E1].
4. **On-screen copy is a feature**. Saying `อัลบั้มเต็มสำหรับวันนี้` (the album is full for today) made guests stop shooting, and separating the causes while offering alternatives actually changed behaviour [E5].
5. **A wrong default is the worst kind of bug**. A rate limit of 300 would have rejected the whole room, and no test caught it until testing at room level [E8].

## 10. Limitations Still Open
| Limitation | Effect if not closed | Closure plan |
| --- | --- | --- |
| No full device matrix on real devices yet | Risk that one group of guests cannot use it | Rehearse on 5 devices across group M in [TEST-CASES](../../TEST-CASES.md) |
| 650 people not yet tested on real venue wifi | May hit the ceiling sooner than calculated | Load test from several clients on site |
| Drive token expires in 7 days | No off-site copy after the event | Renew and set a reminder, or publish the app |
| Search and ZIP limited to what is loaded | Guests may think photos are missing | Load more during search, and rename the ZIP button |
| No moderation and no face blurring | Privacy risk | Agree a policy with the host |

## 11. BA/SA Competency Mapping
| Competency | Evidence in the document set |
| --- | --- |
| Business analysis planning | STAKEHOLDER-MATRIX, PRODUCT-BRIEF |
| Requirements elicitation and validation | SRS, USER-STORIES, USE-CASES |
| Requirements lifecycle management | TRACEABILITY-MATRIX, CHANGE-REQUEST-LOG |
| Strategy and options analysis | ADR-01 to ADR-03, PRODUCT-BRIEF section 5 |
| Architecture design | C4-ARCHITECTURE, DATA-MODEL, API-CONTRACT |
| Quality assurance | NFR-SPEC, TEST-PLAN, UAT, RISK-REGISTER |
| Communicating decisions | ADR, ROADMAP, GLOSSARY |

## 12. Document Set Index
| Code | Document |
| --- | --- |
| D-00 | [README](../README.md) |
| D-01 | Case Study (this document) |
| D-02 | [Product Brief](../01-discovery/PRODUCT-BRIEF.md) |
| D-03 | [Stakeholder Matrix](../01-discovery/STAKEHOLDER-MATRIX.md) |
| D-04 | [As-Is / To-Be](../01-discovery/AS-IS-TO-BE.md) |
| D-05 | [SRS](../02-requirements/SRS.md) |
| D-06 | [User Stories](../02-requirements/USER-STORIES.md) |
| D-07 | [Use Cases](../02-requirements/USE-CASES.md) |
| D-08 | [Business Rules](../02-requirements/BUSINESS-RULES.md) |
| D-09 | [Traceability Matrix](../02-requirements/TRACEABILITY-MATRIX.md) |
| D-10 | [Process Flows](../03-modeling/PROCESS-FLOWS.md) |
| D-11 | [C4 Architecture](../03-modeling/C4-ARCHITECTURE.md) |
| D-12 | [Data Model](../03-modeling/DATA-MODEL.md) |
| D-13 | [Sequence Diagrams](../03-modeling/SEQUENCE-DIAGRAMS.md) |
| D-14 | [DFD and Privacy](../03-modeling/DFD-PRIVACY.md) |
| D-15 | [UI Wireframes](../04-design/UI-WIREFRAMES.md) |
| D-16 | [API Contract](../04-design/API-CONTRACT.md) |
| D-17 | [ADR](../04-design/ADR.md) |
| D-18 | [NFR Specification](../05-quality/NFR-SPEC.md) |
| D-19 | [Risk Register](../05-quality/RISK-REGISTER.md) |
| D-20 | [Test Plan](../05-quality/TEST-PLAN.md) |
| D-21 | [UAT](../05-quality/UAT.md) |
| D-22 | [Roadmap](../06-delivery/ROADMAP.md) |
| D-23 | [Change Request Log](../06-delivery/CHANGE-REQUEST-LOG.md) |
| D-24 | [Glossary](../06-delivery/GLOSSARY.md) |

## 13. References
| Document | Relationship |
| --- | --- |
| [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) | Central register, reference codes and evidence |
| [README](../README.md) | Entry point to the document set |
| [SRS](../02-requirements/SRS.md) | Full requirement detail |
| [RISK-REGISTER](../05-quality/RISK-REGISTER.md) | Full risks and treatments |
