# Limitations register

Everything that can go wrong, including the cases that have **not** been tested.
Written 2026-11-19, three days before the event. Status values:

- **mitigated** — handled and verified, with the test named
- **accepted** — a deliberate product decision, known cost
- **open** — a real gap with no fix yet
- **untested** — plausible but never exercised (the dangerous ones)
| S5 | `/i/` is outside the daily read budget | Anyone holding a key can repeat that request | Certain | One media object's worth of quota per repeat | accepted (a DO call per image would slow every thumbnail) |
| S6 | The shared event code is the only credential | Anyone who guesses or reads the link gets the album | Certain with a guessable code | Read plus upload, no delete | accepted for this event (no login by owner's choice); rotate the code after printing is done |
| S7 | On Android 16 / One UI the combined camera+microphone request can be denied when only the microphone is blocked | The recorder refused to open even though the camera was allowed | Certain (owner's device, 2027-02-14) | The guest could not record in the page | handled: retried without audio, then handed over to the phone camera app (`rec_permission_test.mjs`) |

## A. Platform and quota
| # | Case | What is seen | Likelihood | Impact | Status |
|---|---|---|---|---|---|
| A1 | 100 000 Worker requests/day used up | Every request answers 429; the album stops | Low: ~20 k/day at 650 guests | Whole site down for the day | accepted, measured (`docs/CAPACITY-RESULTS.md`) |
| A2 | R2 10 GB free tier full | "อัลบั้มเต็มพื้นที่แล้ว" and no uploads at all | Videos make it likely; photos alone ≈3.5 GB | Whole site stops accepting | mitigated for clips (4 GB budget), **open** for photos |
| A3 | One invocation over 50 subrequests | That request fails (archive run) | Archive is capped at 24 files/run | One run fails, retried next cron | mitigated (`SYNC_MAX_PER_RUN`) |
| A4 | CPU over 10 ms in an invocation | 1102 error for that request | `/api/page` p90 is 8 ms — little headroom | Some album opens fail | open, measured |
| A5 | Durable Object unavailable | Guard fails open, lock falls back | Rare | Two archive runs could overlap → duplicate Drive files | accepted (fail-open by design) |
| A6 | workers.dev blocked by a corporate/school network | Site never loads | Low | Those guests cannot join | untested |
| A7 | Cloudflare bot check fires on a real guest (VPN/carrier proxy) | `error 1010` page | Low, but we saw it hit Python | Guest sees a robot page, no upload | untested on handsets |

## B. Devices and browsers
| # | Case | What is seen | Likelihood | Impact | Status |
|---|---|---|---|---|---|
| B1 | iPhone uploads a **HEIC** | Converted in the browser with `heic-to` (its CSP build — the default build needs `unsafe-eval`, which our policy blocks) and stored as **JPEG**, so every guest can open it. A decodable HEIC (Safari) never needs the converter; only browsers that cannot read HEIC pay the 3 MB import | Medium | none once converted | **fixed and verified with a real HEIC** (`format_test.mjs` HEIC-REAL: first bytes `ff d8 ff`) |
| B2 | iPhone records **HEVC/H.265 .mov** | Chromium reports `canPlayType('video/mp4; codecs="hvc1"')` = **""** (WebKit: "probably"), so Android guests get a dead player. The clip is therefore **refused** at upload with "คลิปจาก iPhone (.mov) เล่นไม่ได้บนมือถือ Android — อัดใหม่ในแอปนี้ หรือส่งเป็นรูปแทน"; `ALLOW_MOV=1` lets the couple opt in | Medium | iPhone camera-roll clips are not accepted by default | **fixed by policy** (`format_test.mjs` MOV); no browser-side transcode exists |
| B3 | Video poster frame cannot be grabbed (iOS seek) | Tile shows a blank plate | Medium | Looks broken, file still fine | untested |
| B4 | Download inside **LINE / Messenger / Instagram** | Nothing happens or the file lands somewhere unexpected | High for Thai guests | Guest thinks the card failed | **mitigated**: with `navigator.share` removed (the WebView case) the anchor fallback still produces a download (`blindspots_test.mjs` case DL-NOSHARE); the notice asks for the real browser |
| B5 | iOS share sheet cancelled | Nothing saved | Low | Guest repeats | accepted |
| B6 | Old Android (Chrome 90-) | Missing CSS features (mask, aspect-ratio) | Low | Frames look plain | untested |
| B7 | Device clock wrong | That photo sorts to the wrong place (ids are clock-based) | Low | Photo not newest-first | untested, harmless |
| B8 | Private/incognito mode | Name and upload queue are not remembered | Medium on iOS | Guest re-types the name, a failed upload is not retried | untested |
| B9 | Screen lock / app switch during a 60 s video upload | Upload aborts | Medium | Guest must retry | **mitigated**: a clip killed mid-request stores nothing and offers retry (`blindspots_test.mjs` case ABORT-VIDEO) |
| B10 | 320 px screen | Layout still fits (tested), but text is 11 px | Certain for old phones | Older guests struggle to read | measured (`device_matrix`) |

## C. Network
| # | Case | What is seen | Likelihood | Impact | Status |
|---|---|---|---|---|---|
| C1 | Venue wifi: everyone behind one NAT IP | Rate limit is per IP (2 000/5 min) | Medium at the opening rush | Guests told to wait | mitigated (message + retry), limit still shared |
| C2 | 400 kbps congestion | ~5 s to interactive, ~24 s for a first framed preview *before* the fix, now ~271 ms | High at a wedding | Slow but usable | mitigated, measured |
| C3 | Captive portal (hotel/venue login) | Site does not load until the guest logs in | Low | Confusion | accepted |
| C4 | Signal drops mid-upload | "ลองอีกครั้ง" + retry | Medium | Delay only | mitigated (`DROP` scenario) |
| C5 | Guest reloads while offline | Shell from the service worker, album from cache | Medium | Readable, no new photos | mitigated, except in LINE (no SW) |

## D. Content and behaviour
| # | Case | What is seen | Likelihood | Impact | Status |
|---|---|---|---|---|---|
| D1 | Guest types only a first name | Camera locked with an explanation | High in Thailand (often no space typed) | Guest must add a surname | mitigated (tappable gate + message) |
| D2 | Two guests with the same name | "ของฉัน" shows both people's photos | Medium | Wrong download | **verified**: two devices under one name both land, and the album keeps both (`blindspots_test.mjs` case SAME-NAME); the label nudge is the only separation |
| D3 | Guest changes their name | Older photos stay under the old name | Medium | Search by the new name misses them | accepted |
| D4 | One guest uploads 300 photos | Album and storage dominated by one person | Low | Others' photos deep in the list | open (no per-guest cap) |
| D5 | Same photo uploaded twice | Two identical tiles | Medium | Clutter | accepted (no hash dedupe) |
| D6 | Very long name (300 chars) | Truncated to 40 | Low | Cosmetic | mitigated (S12) |
| D7 | Name with emoji only | Rejected: "ชื่อต้องมีตัวอักษร" | Low | Guest must retype | accepted |
| D8 | Tone marks different but same base name | Treated as the same person | Low | Merge | accepted (by design) |
| D9 | A wrong or unflattering photo | Cannot be removed by the guest | Medium | Stays until the host removes it in R2 | **verified**: deleting the thumbnail from R2 leaves a working tile (the app falls back to the original) and deleting the object removes the item, never a broken image (`blindspots_test.mjs` case DELETED) |
| D10 | Inappropriate upload by a stranger with the link | Appears instantly for everyone | Low | Reputation | open (no moderation) |
| D11 | Someone shares the link outside the event | Strangers can upload and view everything | Low | Privacy | accepted (single shared code) |
| D12 | Two tabs open with different names | Last write wins in localStorage | Low | Confusion | untested |

## E. Time, archive and lifecycle
| # | Case | What is seen | Likelihood | Impact | Status |
|---|---|---|---|---|---|
| E1 | Drive refresh token expires (Testing mode, 7 days) | Archive stops silently; `pending` grows | **High — dies ~23 Nov** | No off-site copy after the event | open; `docs/DRIVE-TOKEN.md` has the fix |
| E2 | Archive queue longer than the event | Files still copying days later | Certain on Free (10 files/15 min = 960/day; 24 = 2,304/day on Paid) | Must not delete R2 until `pending = 0` | accepted, measured |
| E3 | R2 objects deleted before `pending = 0` | Those files never reach Drive | Medium if someone tidies early | Permanent loss of the off-site copy | open (operational rule) |
| E4 | `EXPIRES_AT` passes (29 Dec) | Everyone sees "อัลบั้มปิดรับชมแล้ว", including the couple | Certain | Album closed | accepted (needs a redeploy to extend) |
| E5 | Cron disabled or the Worker removed | Nothing archives, nothing is noticed | Low | Silent gap | open (no alerting) |
| E6 | Duplicate Drive files | Same photo twice in the folder | Medium after a crash | Clutter | accepted (marker written after success) |

## F. Security and privacy
| # | Case | What is seen | Likelihood | Impact | Status |
|---|---|---|---|---|---|
| F1 | The event code leaks | Anyone can upload and view | Low–medium | Privacy | accepted |
| F2 | GPS in downloaded photos | Stripped for resized/tilted JPEGs; small upright JPEGs have APP1 removed too | Low | Location leak | mitigated (`exif_test.py`) |
| F3 | Faces are not blurred, no consent flow | Guests appear in a public album | Certain | Cultural/legal | open — the couple decides |
| F4 | `SYNC_TOKEN` on disk in `%TEMP%` | Anyone on this laptop can purge or sync | Low | Data loss | open — delete the file after the event |
| F5 | No CSP for `frame-ancestors` fallback on old browsers | — | Very low | Clickjacking | mitigated (both header and X-Frame-Options) |
| F6 | Service worker cached shell is stale after a deploy | Guests on the old version until reload | Medium | Mixed behaviour | mitigated (network-first shell) |

## G. Operations
| # | Case | What is seen | Likelihood | Impact | Status |
|---|---|---|---|---|---|
| G1 | This laptop dies / is lost | No deploys, no cleanup, no archive control | Low | Slow recovery | open |
| G2 | Browser test suites are manual | A regression can ship | Medium | Depends on the bug | open (CI covers unit + zip only) |
| G3 | No alerting | An outage is discovered by a guest | Medium | Slow response | open |
| G4 | Work is uncommitted in git | A machine loss loses the day's work | Medium | Rework | open |
| G5 | Static assets are immutable for a year | A bad asset cannot be fixed in place | Low | Needs a new filename | accepted |
| G6 | Print: three cards end 1 px from the trim | A trimmer may cut the bottom border | Medium | Cosmetic | accepted (documented for the shop) |

## H. Never tested at all (the blind spots)

Ordered by how much damage the answer could do:

1. ~~HEIC on a real iPhone~~ — the refusal path is proven; what is left is a real iPhone producing a HEIC that Safari also cannot decode (rare).
2. ~~HEVC video from an iPhone~~ — confirmed unplayable in Chromium ("" for hvc1); the uploader is warned.
3. ~~LINE's in-app download~~ — the fallback works with the share API removed; LINE's own save dialog is still untested.
4. **Real venue wifi with 50+ devices on one access point** — the 2 000/5 min IP budget.
5. **A guest who lifts their phone mid-video** — is the clip truncated or rejected?
6. **Two devices uploading with the same name at once** — merge behaviour in the album.
7. ~~A 600-photo album on a mid-range phone~~ — tested with **1 201 items** on a Pixel 5 profile with 4x CPU throttling and Slow 4G: first tile 5.3 s, 12 tiles 5.6 s, 187 tiles after 12 paging clicks in 18.3 s, 28 API requests, 0 broken images, 0 errors (`heavy_album_test.mjs`).
8. **The host deleting a photo in the R2 dashboard while guests browse** — cached tiles?
9. ~~Cloudflare bot rules~~ — probed: browser, curl and Googlebot user agents get **200**; only a `Python-urllib` signature gets **403 (error 1010)**, i.e. Cloudflare's browser-integrity check. Real browsers pass, so a guest on a VPN is not affected; a handset on a flagged carrier proxy remains untested.
10. ~~The 10 GB boundary~~ — fired for real with a test-only switch (`SIMULATE_STORAGE_FULL=1`): the worker answers **507**, the app shows "ตอนนี้อัลบั้มเต็ม ส่งเพิ่มไม่ได้ชั่วคราว — รูปยังอยู่ในเครื่องคุณ ลองอีกครั้งภายหลังนะ", and nothing is stored (`storage_full_test.mjs`). What R2 itself returns when the bucket is genuinely full is still unobserved.

Tested on 2026-11-19: `blindspots_test.mjs` (5/5 — download without a share sheet, a clip aborted mid-upload, two devices under one name, a photo deleted while a guest browses, an undecodable HEIC), `format_test.mjs` (2/2 — a real HEIC converts and stores as JPEG; a .mov clip is refused), `storage_full_test.mjs` (the 507 path fires and says so) and `heavy_album_test.mjs` (1 201 items, throttled).

## What to do with this list

- Everything in **H** needs a handset and ~1 hour; that is the highest-value hour left.
- **E1** (token) and **E3** (delete before archive) are the two ways to lose data permanently.
- **A2** (storage) is the one way to stop the whole event; photos are unguarded, clips are.