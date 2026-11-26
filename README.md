# The Shared Album

A link-based photo album for an event. Guests open one link, type a name, and shoot
straight from the browser: photos and short clips land in one shared album, everyone
sees them immediately, and each guest can download a thank-you card with their own
name on it. The host keeps a copy of every original in their own Google Drive.

Built for a real 650-guest party on the free Cloudflare tier, then forked here as a
portfolio piece with the family's data and photographs removed.

![The cover](docs/screenshots/portfolio/cover.png)
![The card](docs/screenshots/portfolio/card.png)

## Why it is interesting

The constraints did the design work: 100k Worker requests per day, 10 ms CPU per
invocation (free plan), one shared venue IP for 650 guests, and phones that range
from an iPhone on iOS 12 to a 2026 Android.

- **No app, no login.** Access is a shared link plus a code. Guests type a name once.
- **Photo pipeline in the browser.** HEIC from iPhones is converted on the device,
  everything is resized and re-encoded to JPEG, EXIF (including GPS) is dropped, and
  a thumbnail is made before anything is uploaded.
- **Request budget as a design material.** One list call per album page, up to eight
  thumbnails bundled into a single `multipart/mixed` response, and a measured CPU
  ceiling that keeps an invocation inside 10 ms.
- **Offline first.** An IndexedDB queue keeps photos when the venue network drops and
  finishes the upload on the next visit; a service worker keeps the shell and the
  album readable with no signal.
- **Security hardening from a real audit.** Uploads are create-only (`If-None-Match`),
  reads have a daily budget, the operator token is header-only, the diagnostics fetch
  is allow-listed, and stored guest names are always rendered as text.
- **40+ automated checks.** Unit properties, an end-to-end guest journey, a 25-case
  security suite (the S-series) on throwaway servers, an 11-profile device matrix, and production
  smoke tests.

## Stack

| Layer | Choice |
|---|---|
| Runtime | Cloudflare Workers (ES modules) + Static Assets |
| Storage | R2 for media, Durable Objects for the upload guard and archive lock |
| Archive | Google Drive (`drive.file`) from a cron trigger |
| Client | Vanilla ES modules, Canvas 2D for cards, IndexedDB queue, Service Worker |
| Tests | Node `--test`, Playwright (Chromium + WebKit), Python stdlib suites |

## Run it locally

```bash
npm install
npx wrangler dev --port 8787
# open http://127.0.0.1:8787/?e=demo-code
```

`demo-code` comes from `wrangler.toml`; change `EVENT_CODE` there for a different
link. The local R2 emulator starts empty, so the album shows its empty state until
you upload something.

## Test it

```bash
npm run test:unit        # pure logic and the upload guard
npm run test:all:local   # unit + zip + a11y + device matrix + venue simulation
npm run test:security    # 25 S-series cases + 3 more suites on four throwaway servers
npm run test:journey     # the whole guest journey, with screenshots
```

## How it fits together

```
guest phone ──POST /api/upload──▶ Worker ──▶ R2 (m/<id>.jpg, -t thumb, -p poster)
     ▲                              │
     │  GET /api/list, /api/page    │  cron */15
     └──────────────────────────────┴──▶ Google Drive folder (drive.file)

guest browser: camera/MediaRecorder → canvas resize → IndexedDB queue → upload
               album grid ← bundled thumbnails ← service worker cache
               card tab ← Canvas 2D (ornament SVG + photo + message) → PNG
```

## The thinking, written down

The engineering decisions, the failures found in simulated phone profiles, the measurements and
the trade-offs are in [`CASE-STUDY.md`](CASE-STUDY.md), with the long form in
`docs/` (design, security, testing, capacity, risk register, limitations).

## Fork notes

This repository is derived from a private event project. Names, dates, the event
code, the Drive folder and every photograph were replaced; the photographs are
abstract placeholders. See `SESSION_HANDOFF.md` for the exact list of changes and
what still has to be configured before deploying your own copy.
