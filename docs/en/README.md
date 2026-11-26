# shared-album: Business Analysis and System Analysis Document Set

> A complete BA/SA document set for a shared event photo album system,
> from problem discovery and requirements elicitation through design to delivery, with traceability
>
> English edition. Thai original: [../README.md](../README.md)

shared-album is a photo album for a party. Guests open one link, take photos or record clips from the browser,
see everyone's pictures in the same album, and download a thank-you card printed with their own name.
The system was built and used for real on the Cloudflare free tier, then forked into a portfolio with all personal
data of the host and the guests replaced.

## Document Information
| Item | Detail |
| --- | --- |
| Document set name | BA/SA document set: shared-album |
| Version | 1.0 |
| Date prepared | 25 November 2026 |
| Status | Complete 1.0 |
| Number of documents | 25 (D-00 to D-24), Thai and English |

## Intended Readers

This set suits hiring clients and interviewers for Business Analyst, System Analyst and
Solution Architect roles who want to see end-to-end thinking, from turning a business problem into measurable
requirements through to architectural decisions backed by numbers.

## Highlights of the Set

- 17 functional requirements and 12 quality attributes, each tied to a test case
- Quality attributes written as measurable scenarios following ISO/IEC 25010, with values actually measured in production
- 10 decision records in ADR form, each with context, options and consequences
- 12 risks with causes separated into our own defects (O) and platform ceilings (P), each with closure evidence
- Open limitations stated plainly, never glossed over with `น่าจะผ่าน` (it will probably pass)

## Deliverables
| Deliverable | Detail | Location |
| --- | --- | --- |
| 25 documents | Markdown as the source of record, with a PDF for every document | `docs/` and `output/pdf/` |
| English edition | A parallel translation of all 25 documents | `docs/en/` and `output/pdf/en/` |
| Working system | Worker + R2 + Durable Objects with the test suite | Project folder |

## About This Document Set

This set records the work of the shared-album project in the roles of business analyst and system analyst.
The content covers understanding the problem, eliciting requirements, modelling, design, quality assurance
and delivery, 25 documents in total.

The project is a self-initiated personal project in which the system was actually built by hand, but the analysis
is written from the viewpoint of a small team, using roles instead of people's names, so that the thinking and the
professional way of working are visible.
Every number comes from a real measurement in the project, and cites the source file through codes E1 to E19 in
[DOCUMENT-PLAN](../DOCUMENT-PLAN.md).

## Folder Structure
| Folder | What it holds |
| --- | --- |
| 00-case-study | The main narrative document of the project |
| 01-discovery | Understanding the problem, the stakeholders and the current state |
| 02-requirements | Requirements, user stories, use cases, business rules and traceability |
| 03-modeling | Process, architecture, data, sequence and privacy models |
| 04-design | Screen design, API contract and decision records |
| 05-quality | Quality specification, risks, test plan and acceptance |
| 06-delivery | Delivery plan, change log and glossary |

## Document Index

### Packaging
| Code | Document | Link |
| --- | --- | --- |
| D-00 | README (this document) | - |
| D-01 | Case Study | [CASE-STUDY](00-case-study/CASE-STUDY.md) |

### Discovery
| Code | Document | Link |
| --- | --- | --- |
| D-02 | Product Brief | [PRODUCT-BRIEF](01-discovery/PRODUCT-BRIEF.md) |
| D-03 | Stakeholder Matrix | [STAKEHOLDER-MATRIX](01-discovery/STAKEHOLDER-MATRIX.md) |
| D-04 | As-Is / To-Be | [AS-IS-TO-BE](01-discovery/AS-IS-TO-BE.md) |

### Requirements
| Code | Document | Link |
| --- | --- | --- |
| D-05 | SRS | [SRS](02-requirements/SRS.md) |
| D-06 | User Stories | [USER-STORIES](02-requirements/USER-STORIES.md) |
| D-07 | Use Cases | [USE-CASES](02-requirements/USE-CASES.md) |
| D-08 | Business Rules | [BUSINESS-RULES](02-requirements/BUSINESS-RULES.md) |
| D-09 | Traceability Matrix | [TRACEABILITY-MATRIX](02-requirements/TRACEABILITY-MATRIX.md) |

### Modeling
| Code | Document | Link |
| --- | --- | --- |
| D-10 | Process Flows | [PROCESS-FLOWS](03-modeling/PROCESS-FLOWS.md) |
| D-11 | C4 Architecture | [C4-ARCHITECTURE](03-modeling/C4-ARCHITECTURE.md) |
| D-12 | Data Model | [DATA-MODEL](03-modeling/DATA-MODEL.md) |
| D-13 | Sequence Diagrams | [SEQUENCE-DIAGRAMS](03-modeling/SEQUENCE-DIAGRAMS.md) |
| D-14 | DFD and Privacy | [DFD-PRIVACY](03-modeling/DFD-PRIVACY.md) |

### Design
| Code | Document | Link |
| --- | --- | --- |
| D-15 | UI Wireframes | [UI-WIREFRAMES](04-design/UI-WIREFRAMES.md) |
| D-16 | API Contract | [API-CONTRACT](04-design/API-CONTRACT.md) |
| D-17 | ADR | [ADR](04-design/ADR.md) |

### Quality
| Code | Document | Link |
| --- | --- | --- |
| D-18 | NFR Specification | [NFR-SPEC](05-quality/NFR-SPEC.md) |
| D-19 | Risk Register | [RISK-REGISTER](05-quality/RISK-REGISTER.md) |
| D-20 | Test Plan | [TEST-PLAN](05-quality/TEST-PLAN.md) |
| D-21 | UAT | [UAT](05-quality/UAT.md) |

### Delivery
| Code | Document | Link |
| --- | --- | --- |
| D-22 | Roadmap | [ROADMAP](06-delivery/ROADMAP.md) |
| D-23 | Change Request Log | [CHANGE-REQUEST-LOG](06-delivery/CHANGE-REQUEST-LOG.md) |
| D-24 | Glossary | [GLOSSARY](06-delivery/GLOSSARY.md) |

## Suggested Reading Order
| Path | Suits | Order |
| --- | --- | --- |
| Fast | Little time, wants the big picture | CASE-STUDY, closing with the GLOSSARY |
| Full | Wants every step of the thinking | PRODUCT-BRIEF, then follow sections 01 to 06 |
| Architectural | Wants to audit the decisions and the architecture | SRS, C4-ARCHITECTURE, ADR, NFR-SPEC, RISK-REGISTER |

## Notes

The central register of all documents, with reference codes and drafting conventions, is in
[DOCUMENT-PLAN](../DOCUMENT-PLAN.md). Every document must update its status in that file when it changes.
