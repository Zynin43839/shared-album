# Data Flow and Privacy Diagram (DFD and Privacy): shared-album

> Data flow at context level and process level, focused on the path of personal data, the points
> where data crosses a trust boundary, the controls actually in place, and the residual risks the
> host has decided to accept.

## 1. Document Control
| Item | Detail |
| --- | --- |
| Document name | Data Flow and Privacy Diagram (DFD and Privacy) |
| Version | 1.0 |
| Date prepared | 25 November 2026 |
| Prepared by | Business Analyst / System Analyst (owner of the work) |
| Approved by | Host (Product Owner, SH-01), signature pending |
| Status | Complete 1.0 |
| Related documents | [C4-ARCHITECTURE](C4-ARCHITECTURE.md), [DATA-MODEL](DATA-MODEL.md), [SEQUENCE-DIAGRAMS](SEQUENCE-DIAGRAMS.md), [PROCESS-FLOWS](PROCESS-FLOWS.md), [SRS](../02-requirements/SRS.md), [RISK-REGISTER](../05-quality/RISK-REGISTER.md) |

## 2. Purpose and Scope

This document answers the question "which parts does guest data pass through, how long is it kept,
who can reach it, and at which points does personal data leave the boundary the system controls
itself". It is used as a review before going live, and as evidence behind the host's decisions.

Scope: two diagram levels, five trust boundary crossings, the personal data inventory PII-01 to
PII-07, the flow and retention tables, the analysis of lawful bases, the controls that exist, and the
residual risks.

Out of scope: the key and metadata structure (in [DATA-MODEL](DATA-MODEL.md)), request ordering (in
[SEQUENCE-DIAGRAMS](SEQUENCE-DIAGRAMS.md)), the security measures (in
[NFR-SPEC](../05-quality/NFR-SPEC.md)) and the full legal text (in `public/privacy.html`, which is
published).

## 3. DFD Level 0 (Context Diagram)

### 3.1 Diagram

```mermaid
flowchart LR
  G["650 guests (SH-02)"]
  H["Host and operator (SH-01, SH-03)"]
  SYS["shared-album<br/>Worker, static assets, R2, Durable Objects"]
  DR["Google Drive (SH-06)"]
  CF["Cloudflare platform (SH-05)"]

  G -->|"name, photos, clips, event code and read requests"| SYS
  SYS -->|"album, card and album-closed message"| G
  H -->|"configuration, operator token and purge commands"| SYS
  SYS -->|"archive status, number deleted and pending"| H
  SYS -->|"file copy with the drive.file scope"| DR
  DR -->|"file id once confirmed"| SYS
  CF -->|"runtime, R2, Durable Objects and cron"| SYS
```

### 3.2 Explanation

- The guest is the source of almost all personal data in the system: the name they type, photos,
  clips and the upload time (E5, E17).
- The host is the data controller in practice, because they configure the album, hold the Drive
  folder, and are the one who deletes data (E14).
- Google Drive is only the destination of a copy. A guest never reaches Drive and never sees where
  the copy sits (E17).
- Cloudflare is the platform provider, so it is a data processor under its terms of service, not a
  party to the guest (E10).
- No other system is in scope. There is no analytics, no advertising and no profile database
  (E5, E17).

## 4. DFD Level 1

### 4.1 Diagram

```mermaid
flowchart LR
  G["Guest (SH-02)"]
  H["Host and operator"]

  subgraph DEV["The guest device boundary"]
    P1["1.0 Prepare files<br/>HEIC to JPEG, resize, strip EXIF, thumbnail"]
    D4[("D4 localStorage and IndexedDB<br/>name, frame, language and upload queue")]
  end

  subgraph EDGE["Cloudflare boundary"]
    W["Worker<br/>checks the event code on every request"]
    P2["2.0 Receive and check the upload"]
    P3["3.0 Read the listing and pack thumbnails"]
    P4["4.0 Archive to Drive"]
    P5["5.0 Purge and close the album"]
    D1[("D1 R2 prefix m/<br/>photos, clips and posters")]
    D2[("D2 R2 synced/ failed/ state/")]
    D3[("D3 Durable Objects<br/>reads, videoBytes, lock until")]
  end

  DR["Google Drive (SH-06)"]

  G -->|"choose or shoot a file"| P1
  P1 -->|"typed name and frame or language value"| D4
  P1 -->|"prepared bytes with a thumbnail"| P2
  D4 -->|"queue not yet sent when the network drops"| P2
  P2 -->|"request count and video bytes"| D3
  P2 -->|"bytes that passed the checks, with the guest name in customMetadata"| D1
  D1 -->|"key, time and guest name"| P3
  P3 -->|"multipart/mixed within 620 KB"| G
  P4 -->|"reads only files with no marker yet"| D1
  P4 -->|"resumable upload with drive.file"| DR
  P4 -->|"marker synced/key"| D2
  P5 -->|"delete m/ on the operator command"| D1
  P5 -->|"clear synced/ after deleting"| D2
  P5 -->|"410 expired after EXPIRES_AT"| G
  H -->|"token in the header and the two-clock configuration"| W
  W -.->|"checks the event code"| P2
  W -.->|"checks the event code and the read budget"| P3
  W -.->|"operator token"| P4
  W -.->|"operator token"| P5
  W -->|"403 when the token or event code is wrong"| H
```

### 4.2 Components
| Number | Name | Type | Description | Evidence |
| --- | --- | --- | --- | --- |
| 1.0 | Prepare files | Process | Converts HEIC to JPEG when needed, resizes, strips EXIF and builds a thumbnail. Runs entirely on the guest device | E17, E5 |
| 2.0 | Receive and check the upload | Process | Checks the event code, kind, size, actual type from 32 bytes, and the rate, then writes create-only | E17 |
| 3.0 | Read the listing and pack thumbnails | Process | Reads metadata from R2, groups it, and packs thumbnails into one response | E17 |
| 4.0 | Archive to Drive | Process | Takes files with no marker yet, uploads them resumable, then writes the marker | E17 |
| 5.0 | Purge and close the album | Process | Closes the album on schedule and deletes bytes on the operator command, clearing markers too | E14, E17 |
| D1 | R2 prefix `m/` | Data store | Original images, thumbnails, videos and posters | E17 |
| D2 | R2 `synced/`, `failed/`, `state/` | Data store | Archive markers and the failed files of the latest run | E17 |
| D3 | Durable Objects | State store | Daily read counter, video bytes and the lock expiry time | E17, E5 |
| D4 | localStorage and IndexedDB | On-device data store | Name, frame, language, cover cache and the queue of files not yet sent | E17 |
| E1 | Google Drive | External entity | Keeps a copy in the host's folder under the `drive.file` scope | E17, E10 |

### 4.3 What the diagram shows

- The first set of personal data is created in process 1.0, which runs on the guest device, not on
  the server (E17). EXIF stripping therefore happens before the data leaves the device.
- Process 2.0 is the only point where new data enters the system's storage, and the only point where
  the code reads the guest IP for a purpose, through the rate limiter (E5, E17).
- Process 3.0 reads the guest name and the time from metadata and returns them to every guest who
  holds the link. This is disclosure to other users by design (E17).
- Process 4.0 is the only point where data leaves Cloudflare for Google (E17, E10).
- Process 5.0 is manual deletion, not a lifecycle rule, because a rule deletes by upload age rather
  than by the days after the event (E14).

## 5. Trust Boundaries
| Point | Data crossing | Recipient | Control actually in place | Residual risk | Evidence |
| --- | --- | --- | --- | --- | --- |
| Browser to Worker | Name, photo or clip bytes, event code in the query string | Worker | TLS, CSP with `script-src self`, no cookie and no session, event code checked on every request | Anyone holding the link and event code can get in, and the event code sits in the URL so it is captured in history and platform logs | E5, E17 |
| Worker to R2 binding | Media bytes, guest name in customMetadata and markers | R2 bucket | Reachable only through the binding, no public bucket URL, keys filtered by regex, `/i/` rejects `..` | `/i/` is outside the daily read budget, so anyone who knows a key can hit it repeatedly | E17, E5 |
| Worker to Google | File bytes, file names and folder id | Google Drive | `drive.file` scope, refresh token held as a Worker secret, resumable upload over TLS | The token lasts 7 days while the app is in Testing status, and Google sees the file names | E17, E10 |
| Operator token | `x-sync-token` and `x-purge-token` in the header | Worker | Accepted only from the header, never from the query string, so it never lands in a log or history, and no token is echoed back. Otherwise 403 | One token serves both sync and purge, there is no audit log and no rotation schedule | E5, E17 |

## 6. Personal Data Inventory

The PII codes use the same set as [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) section 4.7. A new code may
not be added without first recording it in the canonical register.
| ID | Data | Stored at | Purpose | Control in place | Evidence |
| --- | --- | --- | --- | --- | --- |
| PII-01 | Guest name typed by the guest, at most 40 characters | `customMetadata.guest` on the R2 object and `my_names` in the guest device localStorage | Credit under the photo, finding one's own photos, and warning about duplicate names | Accepts a single word only, rejects names that are all digits or contain symbols, no profile, no email and no phone number | E17, E16, BR-01 |
| PII-02 | Still photos the guest shot or chose | `m/<id>.jpg` and `m/<id>-t.jpg` in R2 | Display in the album and use in the card | Resized and re-encoded, EXIF and GPS stripped before sending, and files whose real bytes are not an image are rejected | E17, E5, NFR-08 |
| PII-03 | Short videos the guest recorded or chose, including sound | `m/<id>.<ext>` and the poster `m/<id>-p.jpg` in R2 | Display in the album and keep as a memory | 80 MB per file, a 4,000 MB total per album, and the real type checked from the bytes | E18, E5, BR-04, BR-05 |
| PII-04 | Upload time | `customMetadata.ts` on the object, the time inside the id, and `at` on the `synced/` marker | Sort newest first, show the time under the photo, and check archive ordering | Stored as epoch milliseconds, with no guest time zone and no coordinates | E17, E15 |
| PII-05 | Object id created on the device, and the IP the edge sees briefly | The id is in the key name, while the IP lives in `UploadGuard` memory and is never written to storage | Makes a resend produce no duplicate photo, and enforces the per-IP rate | The id is inverted time plus six random characters, so it does not identify a person directly, and the IP is used and discarded | E17, E5 |
| PII-06 | File copy in Google Drive | The host's folder, with the file named after the key with the `m/` prefix removed | Gives the host a copy of the originals after the album closes | `drive.file` scope sees only files the app created, and the marker is written after Drive confirms | E17, E10 |
| PII-07 | Operator token | The Worker secret `SYNC_TOKEN`, used by both `/api/sync` and `/api/purge` | Authorises operator work | Accepted only from the `x-sync-token` or `x-purge-token` header, never from the query string, and never reflected in a response | E5, E17 |

### 6.1 Note on identifiability

- PII-01 and PII-02 together identify a person strongly, because the name and the face sit in the same
  item, and every guest holding the link sees both (E17).
- PII-04 and PII-05 are quasi-identifiers rather than direct identifiers, but combined with a name and
  a photo they establish who uploaded what and when (E17).
- PII-03 carries sound, which identifies a person better than a still photo, and the system has no
  measure at all to reduce voice identifiability (E5).
- The system holds no guest contact details: no email, no phone and no account. Contact therefore only
  happens through the host (E5).
- **Fonts are self-hosted now**: the page loads Fraunces, Noto Serif Thai and IBM Plex Sans Thai from `/fonts/fonts.css`, shipped with the site. No request goes to `fonts.googleapis.com` or `fonts.gstatic.com`, so no guest IP or Referer leaves the boundary on this path (closes the former risk 8).

## 7. Flow and Retention Table
| PII | Stored where | Flows to | Retention period | Who can reach it | Evidence |
| --- | --- | --- | --- | --- | --- |
| PII-01 Name | R2 customMetadata and localStorage | `/api/list` hands the name to every guest holding the link | Until the R2 bytes are deleted by hand, after 29 December 2026 | Every guest holding the link and event code, the host, the operator, and Cloudflare under its terms of service | E14, E17 |
| PII-02 Photos | R2 `m/` | `/i/` and `/api/page` send bytes to guests, and cron sends a copy to Drive | Same as PII-01, and the copy stays in Drive until the host deletes it | Every guest holding the link, the host, the operator, Cloudflare, and Google for the copy only | E14, E17 |
| PII-03 Videos | R2 `m/` | `/i/` supports Range so video plays on Safari, and cron sends a copy to Drive | Same as PII-01 | Same as PII-02 | E14, E17 |
| PII-04 Time | R2 customMetadata and markers | `/api/list` sends the time to guests, and `/api/sync?dry=1` shows the `at` of a marker | As long as the object lives | Every guest holding the link, the host and the operator | E17 |
| PII-05 Id and IP | Key names in R2 and Durable Object memory | The id appears in `/api/list` and in the copy file names, while the IP is never written to R2 and never leaves the Worker | The id lives as long as the object, the IP stays in memory until the 300 second window is cleared | Every guest holding the link sees the id, while the IP is visible only to the Worker code and the platform provider | E17, E5 |
| PII-06 Archive copy | The host's Google Drive | Never flows back into the album and is never read by guests | Until the host deletes it in Drive | The host, anyone the host shares the folder with, and the app through `drive.file` | E17, E10 |
| PII-07 Operator token | Worker secret | Never leaves the Worker and never appears in a response | Until the secret is rotated or deleted | The operator holding the token value, and Cloudflare | E5, E17 |

### 7.1 The two clocks and retention
| Clock | Value in the real event | Effect on personal data | Evidence |
| --- | --- | --- | --- |
| `UPLOAD_UNTIL` | 28 November 2026 | Stops accepting new data, but reading and downloading still work | E14 |
| `EXPIRES_AT` | 29 December 2026 | Every API answers 410 and nobody can read through the web any more | E14 |
| Deleting the R2 bytes | After the album closes, done by hand | The bytes and guest names leave R2 when the operator runs purge | E14 |

After 29 December 2026 the album closes by itself, but the bytes remain in R2 and the copy remains in
Drive until someone deletes them (E14). That gap is a fact about the system, not marketing copy, and
it has to be communicated to guests accurately.

The public `wrangler.toml` carries placeholder values in 2027 so that the real event dates are not
published (E18, L-07). The values used in this document are the real event values per E14.

## 8. Analysis Against the PDPA and the GDPR

This analysis uses the structure of the Personal Data Protection Act B.E. 2562 (2019), the Thai PDPA,
and the general principles of the GDPR as a reading frame. It is not a legal opinion and does not
replace review by a legal adviser.

### 8.1 Nature of the processing
| Question | This system's answer | Evidence |
| --- | --- | --- |
| Is it a public service? | No. A single private event, limited by a link and an event code handed out at the event | E5, E1 |
| Is there behavioural analysis or profiling? | No. No analytics, no advertising and no cross-site tracking | E5 |
| Is data sold or disclosed to third parties? | No commercial recipient. Only Cloudflare and Google as service providers | E17, E10 |
| Are guest contact details collected? | No. No email, no phone and no account | E5, E17 |
| Who is the data controller? | The host, because they configure the album, hold the Drive folder and order deletion | E14 |
| Who are the processors? | Cloudflare for the runtime and R2, Google for the copy | E10, E17 |
| How long is it kept? | Uploads close on 28 November 2026, the album closes on 29 December 2026, and the bytes are deleted by hand after that | E14 |
| Is there sensitive data under Section 26? | Not by design, but event photos can incidentally show religion, belief or health, and the system applies no filtering | E5, E1 |

### 8.2 Lawful bases
| Basis | Applies to | State in the system | Gap |
| --- | --- | --- | --- |
| Consent (PDPA Section 19, GDPR Art. 6(1)(a)) | Collecting the name, photos, clips and time of each guest | The guest chooses to upload, and `privacy.html` explains the purpose and the retention period | No checkbox, no record of consent, and `privacy.html` is not linked from `index.html` |
| Legitimate interest (PDPA Section 24, GDPR Art. 6(1)(f)) | Keeping the memory of the event and making a copy for the host | The host organises the event and holds the copy | No signed legitimate interest assessment exists yet |
| Contract (GDPR Art. 6(1)(b)) | Not used | There is no contract between the system and the guest | Not applicable |
| Legal obligation | Not used | No rule requires keeping event photos | Not applicable |

The plain conclusion: the bases that really apply are consent through participation plus the host's
legitimate interest, but consent is only complete when the guest sees the notice before uploading,
which does not currently happen on the real user path.

### 8.3 Data protection principles met and not met
| Principle | State | What is really done | What is still missing | Evidence |
| --- | --- | --- | --- | --- |
| Data minimisation | Met | Only the typed name and the media are stored. No profile and no user interests | None | E5, E17 |
| Purpose limitation | Met | Used only to display the album and make a copy. No reuse for marketing | No written policy for any future use | E5 |
| Storage limitation | Partly met | Uploads close and the album closes automatically on the two clocks | Deleting the R2 bytes is manual work, with nobody reminding the operator if it is forgotten | E14 |
| Transparency | Partly met | `privacy.html` and `terms.html` exist and state the purpose and the period | Neither page is linked from the album page, so only someone who knows the URL can find them | E5, `public/index.html` |
| Accuracy | Partly met | A guest can change the name before sending, and the name is shape-checked before use | It cannot be edited after sending, because that is outside OS-04 | E17, E16 |
| Integrity and confidentiality | Partly met | TLS, create-only, type checks from bytes, CSP, no cookies | Access relies on a link and an event code shared across the whole event | E5 |
| Accountability | Weak | Every operator request uses a token and is refused without one | There is no audit log of deletions and no record of who deleted what and when | E5, E17 |

### 8.4 Data subject rights and the channel for exercising them
| Right | Channel the system offers | Limitation that must be accepted | Evidence |
| --- | --- | --- | --- |
| Access (PDPA Section 30, GDPR Art. 15) | Open the album with the link and see every photo, including one's own | Also sees other guests' photos, because the album is shared | E17 |
| Erasure (PDPA Section 33, GDPR Art. 17) | Ask the host, who deletes through `/api/purge` or a script | The system has no accounts, so it cannot verify the requester itself | E14, FR-16 |
| Rectification | Delete and upload again | No retroactive photo editing, because OS-04 is out of scope | E17 |
| Withdraw consent (PDPA Section 19) | Ask the host to delete that photo | No withdraw consent button in the app | E5 |
| Object (PDPA Section 36) | Do not take part and do not send photos | Does not affect processing of photos others sent, in which a guest may appear | E1 |
| Portability (PDPA Section 35) | Download a single photo or a ZIP directly | Only data already loaded on the page can be downloaded | E17, R-11 |

### 8.5 Cross-border transfer and processors

- Cloudflare and Google are providers outside the country, and the project config sets no region or
  jurisdiction requirement (E18, E10).
- No separate data processing agreement is signed for this project. The standard terms of each
  provider apply (E10).
- `privacy.html` already states the intent regarding Google Limited Use and cites Google policy
  directly (`public/privacy.html` section 4).
- Cross-border transfer under PDPA Section 28 requires an adequate standard of protection. This
  document has not yet produced a country-by-country analysis.

### 8.6 Limits of this analysis

- The full text of the law was not reviewed in this round, and no legal adviser was consulted.
- The laws of countries other than the general GDPR frame were not assessed.
- The real provider contracts were not checked against the account used for this event.
- All numbers and dates cite E14, E17 and E18 in the evidence register.

## 9. Controls Actually in Place
| Control | What it prevents | Limitation that remains | Evidence |
| --- | --- | --- | --- |
| Strip EXIF and GPS before sending | A guest's home location travelling with the photo | Videos are not checked for metadata in depth | E5, NFR-08 |
| Create-only writes with `If-None-Match: *` | One guest overwriting another guest's photo | The owner cannot overwrite their own file either, which is a deliberate trade | E17, NFR-06 |
| Check the real type from the first 32 bytes | Renamed files and files that are not media | Only the type is checked, not the content, such as an inappropriate photo | E5, NFR-07 |
| Rate limiter at 2,000 per 5 minutes per IP | A client that has run away | The whole event sits behind one IP, so the limit has to be loose and fail-open | E5, E8 |
| Read budget of 40,000 per day | A bad actor burning requests until the album is unusable on the day | `/i/` is outside this budget, so anyone who knows a key can hit it | E5 |
| Deliberately no login | Storing no passwords and creating no sign-up burden for guests | The link and event code are the only proof of access, so the code must be rotated after the event | E5, IS-01 |
| Video budget of 4,000 MB per album | Video filling the storage until photos cannot be uploaded | Photos are never rejected because of this budget, and the budget never resets itself | E5, BR-05 |
| Operator token accepted from the header only | The token landing in a URL, a log or browser history | The same token serves both sync and purge | E5 |
| Security headers and CSP | Embedding external scripts and embedding the page in an iframe | `img-src https:` is deliberately open to allow a custom domain | E5 |
| Closing the album with 410 on schedule | Continued reading after the deadline | Depends on the Worker clock and on the configured dates being correct | E14, BR-08 |
| Deletion in a checkable order | Deleting before archiving has caught up, which loses the copy | It is a human procedure with nothing enforced by the system | E14 |
| `drive.file` scope | The app seeing other files in the host's Drive | The host may still share the folder with someone else | E17, E10 |
| No analytics and no advertising | Tracking guest behaviour | Google Fonts remains one external provider that sees the guest IP | E5, `public/_headers` |

## 10. Residual Risks and the Host's Decisions
| # | Residual risk | Level | The host's decision | Follow-up required |
| --- | --- | --- | --- | --- |
| 1 | The album is semi-public: anyone holding the link and event code sees every photo | High | Accepted, because it is a private event and the link is shared only with attendees (A-05) | Rotate the event code after printing the poster and after the event |
| 2 | No face blurring, so people appearing in a photo may not have consented | Medium | Accepted, because it is outside OS-03 and the event is closed | Tell guests in the invitation and open a route to request removal through the host |
| 3 | The privacy notice is not linked from the album page | Medium | Not yet decided | Add a link at the foot of the album page, or show a short consent line before the first upload |
| 4 | Consent is not recorded per person | Medium | Not yet decided | If evidence is needed, add a confirmation step before the first upload and keep the value on the device |
| 5 | The Drive refresh token expires in 7 days while the app is in Testing status | Medium | Accepted temporarily, renewed close to the event | Publish the app as In production so the token lasts longer |
| 6 | No alerting when archiving stops or the system goes down | Medium | Accepted, because there is no budget for monitoring tools | Check `/api/sync?dry=1` and `wrangler tail` on a fixed schedule |
| 7 | Deleting the R2 bytes by hand may be forgotten or done before the copy has caught up | Medium | The procedure is accepted and recorded in E14 | Follow the five steps in order and keep the manifest before deleting |
| 8 | ~~Google Fonts as a third party that sees the guest IP~~ Closed | Low | Self-hosted the fonts | Nothing left; the CSP no longer lists a Google origin |
| 9 | `/i/` is outside the daily read budget | Low | Accepted, because a DO call per photo would slow every photo | Acceptable as long as keys come from `/api/list`, which is budgeted |
| 10 | No audit log of purge and sync | Low | Accepted | Keep the command output with the manifest in `_backup/` |

### 10.1 Decisions still open

1. Whether to add a link to `privacy.html` on the album page, or to show a short consent line before
   the first upload.
2. Whether to keep consent evidence for each guest, and if so where, given that the system has no
   database.
3. Whether to self-host the fonts to remove the last external provider.
4. How many days after the album closes the R2 bytes should be deleted, and who confirms the deletion.

All four are the host's decisions, not the technical team's, because they change the burden and the
risk the host carries personally. This document therefore records them without choosing on the
host's behalf.

## 11. References
| Document | Relationship |
| --- | --- |
| [C4-ARCHITECTURE](C4-ARCHITECTURE.md) | The components and data stores that appear in the DFD |
| [DATA-MODEL](DATA-MODEL.md) | Keys, metadata and Durable Object state |
| [SEQUENCE-DIAGRAMS](SEQUENCE-DIAGRAMS.md) | The request sequences that make data flow as the diagram shows |
| [PROCESS-FLOWS](PROCESS-FLOWS.md) | The role-level processes and the album closing sequence |
| [RISK-REGISTER](../05-quality/RISK-REGISTER.md) | Risks R-01 to R-12 that relate to section 10 |
| [SRS](../02-requirements/SRS.md) | FR-15 to FR-17 and NFR-08 |
| E5 `docs/SECURITY.md` | Headers, file checks, limiters and what is not yet covered |
| E10 `docs/EVIDENCE.md` | Platform limits and provider sources |
| E14 `docs/RETENTION.md` | The two clocks, the deletion sequence and the host's decisions |
| E17 `src/worker.js` | The code that enforces every control in section 9 |
| E18 `wrangler.toml` | bindings, cron and file ceilings |
| `public/privacy.html` | The privacy notice that is actually published |
| `public/about.html`, `public/terms.html` | Pages that link to the privacy notice |
| Personal Data Protection Act B.E. 2562 (2019) | The frame of Sections 19, 24, 28, 30, 33, 35 and 36 used here |
| GDPR Art. 6, 13, 15, 17 | The frame used to compare lawful bases and data subject rights |
| Google API Services User Data Policy | The requirement `privacy.html` cites in its Limited Use section |
