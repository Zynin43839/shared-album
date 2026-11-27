# Wireframes and Design System: shared-album

> The eight screens of the shared event album, with the design tokens of the portfolio fork,
> the measurable interaction rules, and the behaviour at six screen widths.
> This document is a design specification, not a screenshot (the real screenshots are in `docs/screenshots/portfolio/`)

## 1. Document Control
| Item | Detail |
| --- | --- |
| Document code | D-15 |
| Document name | Wireframes and Design System |
| Version | 1.0 |
| Date prepared | 25 November 2026 |
| Prepared by | Business Analyst / System Analyst (owner of the work) |
| Approved by | Host (Product Owner, SH-01), signature pending |
| Status | Complete 1.0 |
| Related documents | [API-CONTRACT](API-CONTRACT.md), [ADR](ADR.md), [SRS](../02-requirements/SRS.md), [DESIGN](../../DESIGN.md), [SECURITY](../../SECURITY.md) |

## 2. Purpose and Scope

This document answers the question "which screens does a guest see, how does each screen divide its
space, where are the important interaction points, and which values control the look", so that the
screen developer, the tester and the portfolio reader share one agreement before the real screenshots
are produced.

Scope: the eight screens of the guest-facing app, the colour and font tokens actually used in the
portfolio fork, the measurable interaction rules (tap target, font size, font-size control), the
behaviour at each screen width, and the accessibility notes.

Out of scope: the API contract (in [API-CONTRACT](API-CONTRACT.md)), the architectural reasoning
(in [ADR](ADR.md)), high-resolution screenshots (taken from the running app with `scripts/shot.mjs`),
and the component-level code detail.

A caution about the palette: [DESIGN](../../DESIGN.md) was written during the wedding period and records
that event's colour values (cream paper `#FBF8F3`, sage green `#556f43`), while the portfolio fork
replaced them with a slate and teal set per `SESSION_HANDOFF.md` (E3). The tables in section 5
therefore follow the values in the current `public/styles.css`, not the values written in DESIGN.md.
Section 5.4 explains how the contrast rule of DESIGN.md still applies.

## 3. Screen Inventory

The app is a single page with no separate routes. Every screen sits at the same URL `/?e=<event code>`
and is switched by tabs (`switchTab()` in `public/app.js`). The screens that are "states" (closed,
empty, error) are not pages of their own; they are a layer that overlays or replaces the relevant part.
| # | Screen | How it sits in the app | Related IDs | Main interaction points | Evidence |
| --- | --- | --- | --- | --- | --- |
| S1 | Cover and name gate | `<header class="cover">` followed by the name field in the capture tab | UC-01, US-01, US-02, FR-01, FR-02, BR-01, BR-02 | Name field, the helper offered when a name is a duplicate, font-size control | E17 `public/index.html`, E16 |
| S2 | Capture tab, with the review strip and the queue | `<section id="tab-shoot">` | UC-02, UC-03, US-03, US-04, FR-03 to FR-07, FR-13 | Take a photo, record a video, pick from the library, delete one file, upload button, retry | E17 `public/app.js`, E16 |
| S3 | Album tab, with search and the "mine" filter | `<section id="tab-album">` | UC-04, US-05, US-06, FR-08, FR-09, BR-07 | Search by guest name, the "mine" button, image tiles, show more | E17, E11 |
| S4 | Lightbox, full-screen view and download | `<div id="lightbox">` | UC-05, US-07, FR-10 | Choose one of 7 frames, download, close | E17 `public/app.js` (`LB_FRAMES`), E4 |
| S5 | Thank-you card tab | `<section id="tab-card">` | UC-06, US-08, FR-11 | Name on the card, choose one of 6 frames, choose the language, download PNG | E17, E16 |
| S6 | View-closed screen (expiry, closed) | The state of the whole page when the API answers 410 | FR-14, FR-17, BR-08 | Read the message, no upload buttons | E17, E14 |
| S7 | Empty states and errors | Toast, banner and empty state inside the relevant screen | FR-17, NFR-12 | Retry button, send-now button, a message that states the cause | E16, E17 |
| S8 | Operator screen | None in the UI | UC-08, FR-16 | None | E17 |

The S8 row is a design answer, not a gap that was forgotten: the operator uses `POST /api/purge`,
`GET /api/sync` and `GET /api/limits` through curl or a script that holds the token (E5, E17). Having
no operator screen keeps the attack surface of the guest-facing app down to what guests actually do,
and reduces the number of screens that need accessibility testing. The related numbers: 650 target
guests (E1) and 40,000 reads per day (E5).

## 4. Five Design Principles

This set of principles comes from the case study section 7.1 (E19) and is used to judge every screen
below.

1. **Nothing leaves the device until the guest confirms.** The "review before sending" strip is a
   mandatory gate, not an option (FR-06, TC-13).
2. **Every failure states the cause and the way out.** The message says what happened and what to
   press next, not an error code (NFR-12).
3. **Recoverable in one action.** A stalled queue has exactly one button that carries the guest back
   to sending (FR-13).
4. **Thai the guest understands immediately.** No technical vocabulary on the screen, except the
   words guests use themselves such as MB.
5. **Fewer decisions.** The safe default is no frame, no deletion, and no automatic sending.

The visual design principle, from the portfolio reader's point of view: the screen is still a "stamp
album", a masonry grid where each image carries a slightly different frame, but the material moves
from cream paper to cool slate and copper so that the portfolio is not tied to any one wedding (E3).

## 5. Design Tokens (portfolio fork)

Every value must match the CSS variables in `public/styles.css` (E17). Changing a value means editing
both places.

### 5.1 Colour
| Token | Value | Used for | Rule |
| --- | --- | --- | --- |
| `--paper` | `#f5f6f8` | Page ground | Main ground of every screen |
| `--paper-hi` | `#ffffff` | Cards, stamp body | Every secondary text colour must sit on this ground |
| `--paper-deep` | `#e4e8ee` | Secondary ground behind an image | Not used with text |
| `--wash` | `#dbe4f0` | Cool wash, hover | Ground only |
| `--wash-deep` | `#c3d1e4` | Wash shadow | Ground only |
| `--ink` | `#1f2a33` | Body text | The only colour used for body text |
| `--ink-soft` | `#4a5a67` | Secondary text, labels | Must sit on `--paper` or `--paper-hi` |
| `--green` | `#2f5d62` | Accent text: host name, headings, rules | Large text only, per the DESIGN.md rule |
| `--seal` | `#b45a3c` | Copper ornament | Never used as body text |
| `--seal-ink` | `#9d4c31` | Primary button ground | Paired with white text |
| `--gold` | `#b98a4b` | Hairlines only | Never used with text at any size |
| `--rule` | `#dfe3e8` | Card border | Ground only |

### 5.2 Fonts
| Role | Font | Size | Colour |
| --- | --- | --- | --- |
| Host name | Fraunces 500/600 + Noto Serif Thai | `clamp(2.1rem, 8.4vw, 3rem)` | `--green` |
| Label above the name | Fraunces 500, uppercase, letter-spacing .24em | .68rem | `--ink-soft` |
| Body | IBM Plex Sans Thai 400 | 1rem / 1.7 | `--ink` |
| Date, numbers, guest name on a stamp | JetBrains Mono | .5 to .78rem | `--ink-soft` |
| Panel heading | Fraunces 600 | 1.32rem | `--green` |

The font stack lists the Latin face first and Thai after it (`--serif`, `--sans`, `--mono` in
`:root`), because Fraunces has no Thai glyphs. Thai text therefore falls through to Noto Serif Thai
or IBM Plex Sans Thai, depending on the role.

### 5.3 Space and Shape
| Token | Value | Used for |
| --- | --- | --- |
| `--r-sm` | 4 px | Chips, small buttons |
| `--r-md` | 8 px | Sub-cards |
| `--r-lg` | 16 px | Main cards, lightbox |
| Page margin | 20 to 22 px | Every screen |
| Maximum content width | 780 px | Single column, centred |
| Spacing between sections | 20 to 26 px | Between cards |
| Album grid columns | `columns: 3 92px` (phone), `columns: 5 140px` (from 720 px) | Image tiles |
| `--shadow-soft` | 2 layers | Cards |
| `--shadow-stamp` | 2 layers | Image tiles |

### 5.4 Contrast Rule and the Values Computed for This Palette

The rules from [DESIGN](../../DESIGN.md) section 1 (E4) that still apply: body text must not fall below
6.8:1, a button ground against white text must not fall below 4.5:1, gold (2.3:1 in the original
palette) may never be used with text, and green (4.4:1 in the original palette) may be used only for
large text from 24 px upward. The figures 6.8 and 4.5 in DESIGN.md were measured on the wedding-era
palette; the portfolio values in the table below are computed from the hex values in
`public/styles.css` with the WCAG 2.1 relative luminance formula (computed, not measured from a
screenshot).
| Colour pair | Ratio | Result for body text | Result for large text | Usable |
| --- | --- | --- | --- | --- |
| `--ink` on `--paper` | 13.51:1 | Pass | Pass | Usable |
| `--ink` on `--paper-hi` | 14.61:1 | Pass | Pass | Usable |
| `--ink-soft` on `--paper` | 6.58:1 | Pass | Pass | Usable |
| `--ink-soft` on `--paper-hi` | 7.12:1 | Pass | Pass | Usable |
| `--green` on `--paper` | 6.78:1 | Passes numerically, but the original rule is kept | Pass | Headings only |
| White on `--seal-ink` | 5.98:1 | Pass | Pass | Primary buttons |
| `--seal` on `--paper-hi` | 4.70:1 | Pass | Pass | Ornament, not body text |
| `--gold` on `--paper-hi` | 3.09:1 | Fail | Fail | Never used with text |
| `--gold` on `--paper` | 2.86:1 | Fail | Fail | Never used with text |

The green of the fork passes the body-text threshold numerically, but the "large text only" rule is
kept, because a rule that is relaxed for a colour value that happens to pass breaks immediately when
someone changes a token in future (the same lesson as item 6 of case study section 12.1: a wrong
default is the worst kind of bug).

### 5.5 Thank-You Card Tokens

The card is drawn with Canvas 2D rather than CSS, so the colours are declared a second time in
`public/lib/card-data.js` and must be edited together.
| Token | Value | Used for |
| --- | --- | --- |
| `CARD_PAPER` | `#f7f8fa` | Card ground (light slate) |
| `CARD_INK` | `#1f2a33` | Guest name |
| `CARD_SOFT` | `#54636f` | Greeting and date |
| File size | 1240 x 1748 px | A5 portrait, downloaded as PNG |
| Number of frames | 6 | `CARD_FRAMES` f1 to f6 |
| Language | Thai, English | `CARD_MESSAGE.th`, `CARD_MESSAGE.en` |

## 6. Wireframes

The labels inside the wireframes are English renderings of the on-screen strings, kept at a fixed
character width so the boxes stay aligned; the real on-screen strings are Thai, as they appear in
`public/index.html`. Every label cited in parentheses is a real id or class in the code.

### 6.1 S1 Cover and Name Gate

```text
+------------------------------------------------------------+
| [A-] [A] [A+]                                (fontCtl)     |
|                                                            |
|                    [ emblem: logo.webp ]                   |
|                                                            |
|                       SHARED ALBUM        (eyebrow .68rem) |
|                                                            |
|                       Demo Couple         (h1 Fraunces)    |
|                                                            |
|                ---- 14 February 2027 ----  (hair + date)   |
|                                                            |
|      A sample album for an event ...       (coverThanks)   |
|                                                            |
|                  [ divider ornament ]                      |
+------------------------------------------------------------+
|  [ Take photo ]   [ Memories ]  [ Thank-you card ]  (tabs) |
+------------------------------------------------------------+
|  How to use                                                |
|  Name  [ Your name ........................ ]  (guestName) |
|        Enter a name first, then start          (nameGate)  |
|  +------------------------------------------------------+  |
|  | There is already a "Somchai". If you want to         |  |
|  | the two apart, add a helper                          |  |
|  |                    [ Use "Somchai S." ]    (nameDupe)|  |
|  +------------------------------------------------------+  |
|  [ Take photo ] [ Record video ] [ From library ] (locked) |
+------------------------------------------------------------+
```

Name gate rules (BR-01, BR-02)
| Case | What the screen does | Message |
| --- | --- | --- |
| Empty field | Locks all three buttons and the record button | `ใส่ชื่อก่อนนะ แล้วถ่ายรูปได้เลย` ("enter a name first, then you can take photos") |
| Contains `<>{}$\|` | Locks | `ชื่อไม่ต้องมีสัญลักษณ์พิเศษ ใช้ตัวอักษรเท่านั้น` ("a name needs no special symbols, use letters only") |
| No letters at all (digits only) | Locks | `ชื่อต้องมีตัวอักษร ไม่ใช่ตัวเลขล้วน` ("the name must contain letters, not digits only") |
| Name accepted | Unlocks immediately, no surname required | No message |
| Name duplicated by someone else | Does not rename the guest; offers a chip to tap | `มี "..." อยู่แล้ว ถ้าอยากแยกสองคนนี้ เพิ่มตัวช่วยได้` ("there is already a ..., if you want to tell these two apart, you can add a helper") |

The lock must respond when it is tapped rather than staying silent: tapping a locked button scrolls to
the name field, shakes the field for 400 ms and states the reason in a toast (`bindUi()` in
`public/app.js`), because a button that does nothing at all reads as "the app is broken" on a real
phone. An accepted name is remembered in `localStorage` (`guest_name`), and the names this device has
used are kept in `my_names` so that the guest is not warned about themselves (E16).

### 6.2 S2 Capture Tab, with the Review Strip and the Queue

```text
+------------------------------------------------------------+
| [ Take photo ]  [ Memories ]  [ Thank-you card ]           |
+------------------------------------------------------------+
|  How to use                                                |
|   1 Tap "Take photo" or "From library"                     |
|   2 Check the "review before sending" strip, press Upload  |
|   3 The photo appears in the album for everyone at once    |
|   After upload a photo cannot be deleted                   |
+------------------------------------------------------------+
|  Name [................................]  + hint           |
|  tips: 60 s video · 12 MB photo · 80 MB clip               |
+------------------------------------------------------------+
|  ( Take photo )  ( Record video )  ( From library ) (acts) |
+------------------------------------------------------------+
|  Review before sending                     3 files 6.2 MB  |
|  +--------+ +--------+ +--------+        (reviewList)      |
|  | [x]    | | [x]    | | [x]    |   x = 22 px delete btn   |
|  | 1.8 MB | | 2.1 MB | | 2.3 MB |   = size label           |
|  +--------+ +--------+ +--------+                          |
|  Uploaded photos cannot be deleted, check before Upload    |
|  [ Clear all ]                           [ Upload (3) ]    |
|  hint: a photo is sent only when you press "Upload"        |
+------------------------------------------------------------+
|  Sending                              [ Retry everything ] |
|  01.jpg   [=========>      ]  sent                         |
|  02.jpg   [====>           ]  sending                      |
|  03.jpg   [                ]  waiting (offline)            |
+------------------------------------------------------------+
|  A sent photo appears in the album for everyone at once    |
|  Photos accepted until 21 February 2027                    |
|  This album stays open for viewing until 31 March 2027     |
+------------------------------------------------------------+
```

Rules for this strip
| Element | Rule | Evidence |
| --- | --- | --- |
| Primary button | `disabled` while there is no file, and shows the count as "Upload (n)" | E4, E17 |
| Per-file delete button | A 22 px circle at the top-left of the slot; a tap deletes that file immediately | E4 |
| Clear all | Shown when there is more than one file, and asks for confirmation | E17 |
| Confirmation wording | Must contain a line stating that nothing has been sent yet | E19 section 7.3 |
| Queue | Held in IndexedDB, at most 20 files and 50 MB, 24 hour lifetime; nothing is written when free space is below 80 percent of quota | E17 `public/queue.js` |
| Retry | At most 3 rounds per file, then it stops and waits for the guest to press again | E17 `public/app.js` |
| File state | Sent, sending, waiting, failed, each with its own reason | E19 section 7.4 |

Numbers tied to this screen: recording is capped at 60 seconds per clip (`REC_MAX_MS`), a photo at
12 MB, a clip at 80 MB, and images are downscaled on the device to 15.3 percent of the original
before sending (E10).

### 6.3 S3 Album Tab, with Search and the "Mine" Filter

```text
+------------------------------------------------------------+
|  How to use: tap a photo for full screen · search by name  |
+------------------------------------------------------------+
|  (i) With photos from many guests yours may be at the end  |
+------------------------------------------------------------+
|  Memories                                            128   |
|  Search by guest name                                      |
|  [ Type the guest name ..... ] [ Search ] [ Mine ]         |
|  (albumSearch + datalist guestNames)   (aria-pressed)      |
+------------------------------------------------------------+
|  +--------+ +--------+ +--------+ +--------+  (grid)       |
|  | stamp  | | stamp  | | stamp  | | stamp  |               |
|  | name   | | name   | | name   | | name   |               |
|  +--------+ +--------+ +--------+ +--------+               |
|  +--------+ +--------+ +--------+ +--------+               |
|  |        | |        | |        | |        |               |
|  +--------+ +--------+ +--------+ +--------+               |
+------------------------------------------------------------+
|               [ Show more photos (15) ]    (moreBtn)       |
|  empty: no memories yet, go to "Take photo" and start      |
+------------------------------------------------------------+
```

Rules for this screen
| Item | Rule | Evidence |
| --- | --- | --- |
| Image order | Newest first, always (BR-07), sorted by the `ts` stored at upload | E17 `groupObjects` |
| Page size | 15 images at a time (`PAGE_SIZE`), then "show more" | E17 |
| Requests per 15 images | 4 requests (originally 15) | E11, E8 |
| Search | Filters the list already loaded first; if nothing is found it loads more automatically, up to 4 pages | E17 `applySearch` |
| Search scope | Ultimately limited to the data that could be loaded, which is why the empty state must say so | R-11, E19 section 7.4 |
| Mine | Uses `aria-pressed` and filters by the names this device remembered | E17 |
| Suggested names | A `datalist` built from the guest names already loaded, to cut typos | E17 |
| Tile | Frames rotate automatically across 6 variants by `idx % 7`, and perforation stops after 120 tiles | E4 |

### 6.4 S4 Lightbox, Full-Screen View and Download

```text
+------------------------------------------------------------+
|                                                     [ x ]  |
|                                                            |
|              +--------------------------+                  |
|              |                          |                  |
|              |       Full screen        |                  |
|              |  (or video + controls)   |                  |
|              |                          |                  |
|              +--------------------------+                  |
|                                                            |
|  Guest name (lbMeta)                                       |
|  [No frame][v0][v1][v2][v3][v4][v5]   (lbFrames, 7 types)  |
|  Sample frame: perforated edge · file will be PNG (lbNote) |
|                              [ Download this ]   (lbDown)  |
+------------------------------------------------------------+
```
| Item | Rule | Evidence |
| --- | --- | --- |
| Number of frames | 7 choices: no frame plus v0 to v5 | E17 `LB_FRAMES` |
| Default | No frame | E4 |
| Preview before download | Choosing a frame immediately turns the on-screen image into the framed PNG | E4, E17 |
| File produced | Full-size PNG, border `max(14px, short side x 5.5%)` | E4 |
| Video | The frame strip is hidden and the original file is always downloaded | E4 |
| Closing | The x button or Escape, which restores page scrolling | E17 |
| Frame preview time on 3G | 271 ms (originally 16,691 ms) | E6 |

### 6.5 S5 Thank-You Card Tab

```text
+------------------------------------------------------------+
|  A thank-you card for every guest              A5 · PNG    |
+------------------------------------------------------------+
|  How to use                                                |
|   1 Enter the guest name to be printed on the card         |
|   2 Choose 1 of 6 frames and Thai or English               |
|   3 Press "Download card"; the file is a PNG image         |
+------------------------------------------------------------+
|  Guest name (printed on the card)                          |
|  [ Name to print on the card ............... ] (cardName)  |
|                                                            |
|  Choose a frame                                            |
|  [f1] [f2] [f3] [f4] [f5] [f6]      (cardTemplates, radio) |
|                                                            |
|  Language   ( Thai ) ( English )     (cardLang, pressed)   |
|                                                            |
|  +------------------------------------------------------+  |
|  |                  Card preview                        |  |
|  |     canvas 1240 x 1748, frame + name + greeting      |  |
|  +------------------------------------------------------+  |
|                                                            |
|              [ Download card ]       (cardDownload)        |
+------------------------------------------------------------+
```
| Item | Rule | Evidence |
| --- | --- | --- |
| Frames | 6 variants, one chosen at a time (`role="radiogroup"`) | E17 `CARD_FRAMES`, E6 |
| Language | Thai or English, and the greeting follows the language | E17 `CARD_MESSAGE` |
| Greeting | One set per language, with no field for the guest to write their own, because the wording belongs to the host | E17 |
| Image on the card | The image the host prepared; the guest cannot choose it | E17 `public/index.html` |
| Output file | PNG 1240 x 1748 px | E6 |
| Name on the card | Comes from `textContent` only, never assembled into HTML | E6 |

### 6.6 S6 View-Closed Screen (expiry, closed)

This state is not a new page; it changes the wording and locks the whole page when `GET /api/list`
or `GET /api/config` answers 410 (`setExpired()` in `public/app.js`).

```text
+------------------------------------------------------------+
| [A-] [A] [A+]                                              |
|                    [ emblem dimmed ]                       |
|                       SHARED ALBUM                         |
|                       Demo Couple                          |
|                  This album is closed                      |
+------------------------------------------------------------+
|        The album is closed, thank you for being part       |
|        of our day                        (toast 5 seconds) |
+------------------------------------------------------------+
|  [ Take photo ] [ Memories ] [ Thank-you card ]            |
+------------------------------------------------------------+
|  ( Take photo ) ( Record video ) ( From library ) all dead |
|  Loaded tiles still open · the card still downloads        |
+------------------------------------------------------------+
```
| State | Condition | What the screen does | Evidence |
| --- | --- | --- | --- |
| Upload closed, viewing on | Past `UPLOAD_UNTIL` but before `EXPIRES_AT` | Locks the capture and upload buttons, shows the upload deadline and the album close date | BR-08, E14 |
| Fully closed | Past `EXPIRES_AT` | Changes the line under the name to `อัลบั้มนี้ปิดรับชมแล้ว` ("this album is closed") and locks every button | FR-14, E17 |
| What still works after closing | Tiles already in the DOM and a card drawn on the device | Does not clear what is visible, but `renderAlbum()` and `showMore()` stop immediately | E17 |
| Interrupted while in use | Any request answers 410 during use | Calls `setExpired()` at once, without waiting for the guest to press again | E17 |

Locking buttons instead of hiding them is deliberate: a button that disappears makes the guest think
the page has not finished loading, while a locked button with a message that says what happened does
not (see section 6.7).

### 6.7 S7 Empty States and Errors

```text
+------------------------------------------------------------+
|  Offline: you are offline, loaded photos are still here    |  (offlineNote)
+------------------------------------------------------------+
|  (dot) 3 photos waiting  [ Send now ] [ Remove ]           |  (pendingBanner)
+------------------------------------------------------------+
|  In LINE and Messenger the camera and downloads stop.      |  (inAppNotice)
|  Please open in a browser    [ Copy link ] [ x ]           |
+------------------------------------------------------------+
|  (tick) 3 photos sent  [ See album ] [ x ]                 |  (doneBanner)
+------------------------------------------------------------+

+------------------------------------------------------------+
|                      [ illustration ]                      |  (albumEmpty)
|   No memories yet, go to the "Take photo" tab and start    |
+------------------------------------------------------------+

+------------------------------------------------------------+
|   No photos by "Somchai", try a shorter name               |  (search result)
+------------------------------------------------------------+
```

The on-screen strings must match the table in `public/app.js` (`explainError()`), not wording invented
later. Every row below was copied from that function; a new or changed code must change this table in
the same round.
| Code | State | Message the guest sees | Retry button | Evidence |
| --- | --- | --- | --- | --- |
| `bad_type` | Wrong file type | `อัลบั้มอ่านไฟล์แบบนี้ไม่ได้ เลือกจากอัลบั้มรูปในเครื่องแทนได้เลย` ("this kind of file cannot be read, pick from your photo library instead") | None | E17 |
| `too_large` | File too large | `รูปนี้ใหญ่เกินกว่าอัลบั้มจะรับได้ เลือกรูปอื่นหรือถ่ายใหม่ได้เลย` ("larger than the album accepts, pick another or take a new one") | None | E17 |
| `heic_unreadable` | HEIC the browser cannot decode | `รูปนี้เปิดไม่ได้ ให้ส่งเป็น JPEG แทน` ("this photo cannot be opened, send it as JPEG") | None | E17 |
| `hevc_clip` | HEVC clip from an iPhone | `คลิปจาก iPhone เล่นไม่ได้บน Android ให้ส่งเป็นรูปแทน` ("this clip will not play on Android, send a photo instead") | None | E17 |
| `bad_id` | Malformed file name | `ชื่อไฟล์มีปัญหานิดหน่อย ลองถ่ายหรือเลือกใหม่ครั้งเดียว` ("there is a problem with the file name, take or pick it once more") | None | E17 |
| `length_required` | Incomplete upload | `ไฟล์ส่งมาไม่ครบ ลองอีกครั้งได้เลย` ("the file did not arrive complete, try again") | Yes | E17 |
| `bad_code` | Wrong link | `ลิงก์นี้ยังใช้ไม่ได้ ลองสแกน QR อีกครั้งนะ` ("this link does not work yet, scan the QR code again") | None | E17 |
| `too_fast` | Sending too often | `ตอนนี้มีคนส่งพร้อมกันเยอะ รอสักครู่แล้วลองอีกครั้งนะ` ("many people are sending at once, wait a moment") | Yes | E5, E17 |
| `too_busy` | Reading too often | `ตอนนี้มีคนเปิดอัลบั้มพร้อมกันเยอะ รอสักครู่แล้วลองใหม่` ("many people are opening the album at once, wait a moment") | Yes | E5 |
| `guest_limit` | This guest's daily quota is full | `ส่งครบโควตาของวันนี้แล้ว และจะส่งได้อีกครั้งพรุ่งนี้ เวลาประมาณ HH:MM` ("today's quota is used up, sending works again tomorrow at about HH:MM") | None (the file stays on the phone) | E17, E5 |
| `storage_full` | Storage full | `อัลบั้มเต็ม ส่งเพิ่มไม่ได้ตอนนี้ ลองใหม่ภายหลัง` ("the album is full, nothing more can be sent now") | Yes | E5 |
| `video_full` | Video budget full | `อัลบั้มรับวิดีโอครบแล้ว ส่งเป็นรูปแทนได้เลย` ("all the video has been received, send a photo instead") | None | E5 |
| `upload_closed` | Upload closed | `ปิดรับภาพแล้ว ส่งภาพที่ค้างไว้ไม่ได้` ("photo intake is closed, queued photos cannot be sent") | None | E17 |
| `expired` | Album closed | `อัลบั้มปิดรับชมแล้ว ขอบคุณที่ร่วมเป็นส่วนหนึ่งในวันสำคัญของเรา` ("the album has closed, thank you for being part of the day") | None | E17 |
| `network` | Network dropped | `ตอนนี้ส่งไม่ได้ รูปยังอยู่ในเครื่องคุณ ลองอีกครั้งเมื่อสัญญาณดีขึ้น` ("cannot send now, the photo is still on your phone, try when the signal improves") | Yes | E17 |
| `timeout` | Timed out | `ส่งนานเกินไปหน่อย รูปยังอยู่กับคุณ ลองอีกครั้งนะ` ("the send took too long, the photo is still with you") | Yes | E17 |
| 5xx (no code) | System down | `ระบบยังไม่พร้อมรับภาพ ลองอีกครั้งในอีกสักครู่` ("the system is not ready, try again in a moment") | Yes | E17 |
| `precondition_failed` | Duplicate id | No message; the photo is already stored | None | E17 |

`quota` still has a string in `explainError()`, but nothing in the Worker emits that code any more, so it is
not listed as guest-facing copy. It waits on a decision to delete it or reuse it for an album-wide cap.

One-line principle: every case where the guest can act must offer exactly one button that carries them
forward, and every case where the guest cannot act must not show a button that does nothing (NFR-12).

## 7. Interaction Rules
| Rule | Value | How it is checked | Evidence |
| --- | --- | --- | --- |
| Minimum tap target | 40 px | `scripts/device_matrix.mjs` checks 11 profiles | NFR-09, E6 |
| Minimum font size | 11 px | The same script reads the real `fontSize` | NFR-09 |
| Font-size control | 0.9, 1, 1.12, 1.25 times | `FONT_STEPS` and `localStorage.font_step` | E6, E17 |
| Maximum font size | 1.25 times must not create horizontal scroll | `font_control_test` | E6 |
| Sent before confirmation | Nothing | Checks that a `/api/upload` request happens only after the button is pressed | TC-13 |
| Recovery | One action per problem | The buttons "Send now", "Retry everything", "See album" | FR-13 |
| Deletion | Per-file deletion is immediate, delete-all asks first | `reviewClear` | E17 |
| Frame choice | Default is no frame, changeable without a request | `previewFrame()` draws on canvas | E4 |
| Tab switching | The first album open loads once, afterwards the in-memory data is used | `switchTab()` | E11 |
| Language | Thai primary, numerals and units in Arabic form | Every screen | L-02 |

## 8. Accessibility
| Requirement | Value applied | How it is proven | Evidence |
| --- | --- | --- | --- |
| axe violations | 0 | `scripts/a11y_test.mjs` across all three tabs | E6 |
| Guest name in the DOM | Built with `textContent` only | Stored XSS test | E6 |
| Tab roles | `role="tablist"`, `role="tab"` | Checked in `public/index.html` | E17 |
| Choice groups | `role="radiogroup"` and `aria-checked` on the swatch | `renderLbFrames()`, `renderCardFrames()` | E17 |
| Toggle buttons | `aria-pressed` on the "Mine" button and the language buttons | `public/index.html` | E17 |
| Result announcement | `role="status"` and `aria-live="polite"` on the success banner | `doneBanner` | E17 |
| Icon button labels | `aria-label` on every icon-only button (A-, A, A+, x) | `public/index.html` | E17 |
| Decorative images | `alt=""` and `aria-hidden="true"` | sprig, divider, emblem | E17 |
| Motion | `prefers-reduced-motion` turns animation off | `public/styles.css` | E17 |
| Keyboard | Every interaction point is reachable, and the lightbox closes with Escape | `ui_test.mjs` | E6 |
| Contrast | Per section 5.4 | Computed from the tokens and the DESIGN.md rule | E4 |

A caution that came out of this project in practice: a button given `pointer-events: none` without any
message made guests read the app as broken, so it was changed to a button that can be pressed and
then states the reason (see section 6.1). The first version of the duplicate-name warning also filtered
out every name equal to the name being checked, so a genuine duplicate was never found (E1). Both
cases are why the rules in this section are tied to test scripts rather than to good intentions.

### 8.1 Mapping to WCAG 2.2 level AA

This table maps what the code does to the criteria that can be checked. It does not declare the whole standard met, because axe covers only part of it.

| WCAG 2.2 criterion | Requirement | Implementation | Evidence | Status |
| --- | --- | --- | --- | --- |
| 1.1.1 Non-text Content | Meaningful images need a text alternative; decorative images use `alt=""` | Decorative art uses `alt=""` and `aria-hidden`; guest photos carry an alt from the name | E17 | Pass |
| 1.4.3 Contrast (Minimum) | Body text ≥ 4.5:1, large text ≥ 3:1 | Body 6.8:1, buttons 4.5:1; gold is never used for text | E4 | Pass by calculation |
| 1.4.4 Resize Text | Content remains usable at 200% zoom | Text-only 200% tested at 390 px on all three tabs, with no horizontal scroll and no clipped text (`scripts/text_200_test.mjs`) | E6 | Pass |
| 1.4.10 Reflow | No horizontal scrolling at 320 CSS px | Narrow test passes at 320 px | E6 | Pass |
| 1.4.11 Non-text Contrast | UI components ≥ 3:1 | Buttons and icons use seal-ink; gold is used for hairlines only | E4 | Pass |
| 2.3.3 Animation from Interactions | Motion can be disabled by user preference | `prefers-reduced-motion` disables animation | E17 | Pass |
| 2.4.7 Focus Visible | Focus is visible | The text input uses a 3 px shadow; the font control has a focus ring | E17 | Partial (other buttons rely on the browser default) |
| 2.5.8 Target Size (Minimum) | Targets ≥ 24×24 CSS px | The product rule is ≥ 40 px | E6 | Pass (exceeds) |
| 4.1.2 Name, Role, Value | Controls expose name, role and state | `role=tablist/tab`, `aria-pressed`, `aria-label` | E17 | Pass |

Note: the "text ≥ 11 px" figure is a product rule for older phones, not a WCAG criterion, and an axe result of 0 violations does not mean WCAG as a whole passes, because axe checks only the automatable subset.

## 9. Behaviour at Each Screen Width

Three values control the layout in `public/styles.css`: `max-width: 430px`, `min-width: 720px` and
`max-height: 520px` (a phone in landscape). The narrowest width tested with
`scripts/narrow_screen_test.mjs` is 320 px.
| Width | Approximate device | What changes | Checked with |
| --- | --- | --- | --- |
| 320 px | First iPhone SE, older Android | Single-column layout, grid `columns: 3 92px`, 10 px spacing, full-width buttons, no horizontal scroll | `narrow_screen_test.mjs` |
| 360 px | Entry-level Android | Same as 320 px, the grid stays at three columns and tiles grow with the space | `device_matrix.mjs` (Galaxy S8, A55) |
| 390 px | iPhone 12 to 15 | Three columns with more room, the lightbox strip still fits on one line | `device_matrix.mjs` |
| 430 px | Largest phone screen (the `max-width: 430px` boundary) | Above this value the phone rules stop applying, including the margins and the font sizes | `public/styles.css` |
| 768 px | Tablet in portrait (iPad Mini) | Content centred at a maximum width of 780 px and the grid switches to `columns: 5 140px` with 14 px spacing | `device_matrix.mjs` |
| 1280 px | Desktop | Content stays at 780 px centred and does not stretch, to keep reading comfortable | NFR-10, E4 |
| Landscape, height up to 520 px | Phone rotated | Cards and the lightbox lose height so no button leaves the screen | `public/styles.css` |

Every range must pass three checks: no horizontal scroll, a tap target no smaller than 40 px, and text
no smaller than 11 px (NFR-10, E6). The tool used for the check is Chromium with device metrics, which
is faithful for layout and hit area but does not cover bugs specific to the Safari engine (E6). That
gap is recorded in [RISK-ANALYSIS](../../RISK-ANALYSIS.md).

## 10. Observations Made While Writing This Document
| Point | What was found | Level | Proposal |
| --- | --- | --- | --- |
| No entry point to ZIP in the UI | `allAlbumItems()` and `public/zip.js` exist, but `public/index.html` has no button for them and `public/app.js` has no caller | Material | Drop FR-12 from the UI scope of this round, or wire a "Download all" button and re-run TC-20 |
| Number of greetings on the card | FR-11 says 6 greetings, while the current code has one set per language (`CARD_MESSAGE.th` / `.en`) | Material | Fix FR-11 to match reality, or add greeting choices and test again |
| `/api/limits` in the case study | Section 6.4 states the credential is the "event code", while `worker.js` requires `x-sync-token` | Cosmetic | Fix the case study table to match the code (recorded in [API-CONTRACT](API-CONTRACT.md) section 9) |
| Manual check item in `.qa/checklist.json` | The item "name field locks capture until first + surname" contradicts BR-01 and the code, which accepts a single-word name | Cosmetic | Reword the checklist item to match `nameIssue()` |
| Contrast values of the fork | Not yet re-measured from a screenshot; only computed from the tokens | Cosmetic | Add the contrast of the pairs actually used to the QA report when the palette is next changed |

## 11. References
| Document or file | Relationship |
| --- | --- |
| [DOCUMENT-PLAN](../../DOCUMENT-PLAN.md) | Document IDs, FR/NFR IDs and the numbers that must agree |
| [API-CONTRACT](API-CONTRACT.md) | The contract of the endpoints these screens call |
| [ADR](ADR.md) | The reasoning behind the constraints the screens must respect |
| [SRS](../02-requirements/SRS.md) | Functional and non-functional requirements |
| [USER-STORIES](../02-requirements/USER-STORIES.md) | The origin of the journeys on each screen |
| [DESIGN](../../DESIGN.md) | Contrast rule, typography and prohibitions (the wedding-era palette) |
| [SECURITY](../../SECURITY.md) | Headers, file checks and the limits the screens must surface |
| [DOCUMENT-PLAN section 6](../../DOCUMENT-PLAN.md) | Definition of evidence codes E0 to E19 used in the evidence column |
| `public/index.html`, `public/app.js`, `public/styles.css`, `public/queue.js` | Screen structure, interaction points and the real tokens (E17) |
| `docs/screenshots/portfolio/cover.png`, `card.png` | Real screenshots of the fork (E3) |
