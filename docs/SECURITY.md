# Security and abuse controls

What is enforced today, where it lives, and what it does not cover. Written
2026-11-19 after the headers and upload hardening were added.

## Response headers

Two places, because static files never reach the Worker:
| Where | Covers | File |
|---|---|---|
| `public/_headers` (`/*`) | every static asset: `index.html`, `app.js`, `styles.css`, service worker, art | `public/_headers` |
| `withSecurity()` in `src/worker.js` | every Worker answer: `/api/*`, `/i/*`, errors, 404 | `src/worker.js` |
| Header | Value | Why |
|---|---|---|
| `Content-Security-Policy` | `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob: https:; media-src 'self' blob: https:; connect-src 'self'; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'` | The document has no inline `<script>`, no inline style attribute and no inline handler, so `script-src 'self'` costs nothing. Styles keep `'unsafe-inline'` because the app writes style attributes at runtime. `img-src https:` stays open on purpose: `PUBLIC_MEDIA_BASE` may later point at an R2 custom domain, and a poster that cannot show the album is worse than a loose `img-src`. |
| `X-Content-Type-Options` | `nosniff` | An uploaded file is served with the type we recorded; nosniff stops a browser from second-guessing it. |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | The event code travels in the query string; never leak the full URL to a third party. |
| `X-Frame-Options` | `DENY` | Same intent as `frame-ancestors 'none'`, for older browsers. |
| `Permissions-Policy` | `camera=(self), microphone=(self), geolocation=()` | The app needs camera and microphone for capture; nothing needs location. |
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains` | The album is HTTPS-only. |

Verified with `scripts/venue_sim_test.mjs` (scenario `CSP`): no
`securitypolicyviolation` while using all three tabs, with fonts still loading.

## Upload validation
| Check | Where | Rule |
|---|---|---|
| Size | `handleUpload` | `content-length` must be present and under `MAX_PHOTO_MB` (12) / `MAX_VIDEO_MB` (80) |
| Declared type | `handleUpload` | `content-type` must start with `image/` or `video/` |
| Real type | `sniffBody` | First 32 bytes decide: JPEG (`FF D8 FF`), PNG, WebP, HEIC/HEIF or MP4/MOV (`ftyp` brand), WebM. A file whose bytes do not match what it claims is refused with **415** before anything is stored. |
| EXIF | `prepPhoto` (client) | A JPEG that needs no resize loses its APP1/comment segments (`stripJpegMeta`), which is where GPS lives. A JPEG that relies on an EXIF orientation tag is re-encoded instead, so the rotation is baked in and the metadata disappears with it. Larger photos were already re-encoded. |
| Rate | `UploadGuard` (Durable Object) | 2 000 uploads per IP per 5 minutes, **fail-open** |

Why the rate limit is loose and fail-open: at the party every guest behind the
venue wifi shares one public IP, so a tight per-IP limit would block the room.
The guard exists to stop one runaway client, not to police a wedding. If the
Durable Object errors, the upload proceeds.

Measured: `scripts/_guard_test.py` (local) → valid JPEG 200, text renamed .jpg
415, fourth upload over a limit of 3 → 429. Unit tests: `tests/guard.test.mjs`
(5 cases, `node --test`).

## What is not covered

- **No identity.** The event code is the only gate; a guest can upload under any
  name. That is a deliberate product decision, not an oversight.
- **No CSRF token.** There are no cookies and no session; the event code in the
  query string is required for every write.
- **No WAF or bot rule.** Cloudflare's managed rules are available on the free
  plan in the dashboard and are not configured here.
- **No alerting.** `wrangler tail` is manual.
- **The album was emptied on 2026-11-20.** 13 items (33 objects) were removed after a
  verified backup; see `_backup/album_before_purge_20261120-1227/`.

## Video budget

Photos are cheap; clips are not. 650 guests x one 70 MB clip is 45 GB, and the
free R2 bucket is 10 GB. `UploadGuard` therefore keeps a durable `videoBytes`
counter and refuses a clip once `VIDEO_BUDGET_MB` (default **4000**) is spent —
photos are never refused. The counter lives in the Durable Object because that is
the only single-threaded place a total can be kept without races; if the object
fails the upload proceeds (fail-open), so a broken counter can only over-book,
never block the party. A refused clip answers **507 `video_full`** and the app
says: "อัลบั้มรับวิดีโอครบแล้ว ส่งเป็นรูปแทนได้เลย".

## Failed authentication throttle

The event code and the operator tokens are shared secrets, so guessing them is the cheapest attack
on the album. A per-isolate counter now tracks failed authentication per client IP: the first 30
failures in five minutes return `403`, later ones return `429 too_many_attempts` with `retry-after`,
and a correct secret works again once the block expires. The comparison for both secrets is
constant-time (`safeEqual`).

The counter lives in the Worker isolate, not in a Durable Object, so it costs nothing on the hot path
but is not shared across isolates or data centres. The durable layer is a Cloudflare rate limiting
rule at the edge; configure it before the event and record the rule in the deploy notes. Both of the
operator tokens are compared the same way, and a successful request clears the counter for that IP.

Evidence: `scripts/auth_abuse_test.py` against a local server with `AUTH_FAIL_MAX=30` and
`AUTH_BLOCK_S=2` (30 x 403, 10 x 429, blocked while active, recovered afterwards).

## Rate-limit wording

A 429 no longer borrows the daily-quota sentence. The worker answers
`{ error: "too_fast", retryAfter: 60 }` with a `retry-after` header, and the app
shows "ตอนนี้มีคนส่งพร้อมกันเยอะ รอสักครู่แล้วลองอีกครั้งนะ" with a retry button.
Telling a guest "the album is full for today" made them stop taking photos.

## What the 2026-11-20 audit changed

A source review run against the Cloudflare `security-audit-skill` (guidance mode,
static only) found three medium and three low issues. The code now enforces:
| Control | Before | Now |
|---|---|---|
| Uploads create only | any guest could reuse an id seen in `/api/list` and replace another guest's photo | `BUCKET.put(..., { onlyIf: Headers({ 'if-none-match': '*' }) })`, a second writer gets **412 `precondition_failed`** |
| Read ceiling | `/api/list` and `/api/page` were unbounded | `READ_BUDGET_DAY` (default **40 000**) counted per UTC day in `UploadGuard`; over the line answers **429 `too_busy`** with `retry-after` |
| Sync token | accepted in the query string | header `x-sync-token` only, so it cannot land in logs or history |
| `/api/limits?mode=fetch` | fetched any URL the caller named | only `cloudflare.com`; anything else falls back to the probe default |
| 5xx body | returned the internal error text | `{ "error": "server_error" }`; the detail goes to `console.error` |

Known residual: `/i/` (the media bytes) is not counted in the read budget, because
a Durable Object call per image would add latency to every thumbnail. A guest who
already knows a key can repeat that one request. Keys come from `/api/list`, which
is capped. Since 26 November 2026 `/i/` also answers `410 expired` once `EXPIRES_AT`
has passed, so a leaked media URL stops working on the same date the album closes;
the object itself leaves R2 by the hand deletion or the lifecycle rule in
`docs/RETENTION.md`. `/i/` still takes no event code: a photo link shared outside
the album keeps working until that date by design.

Access is link-based by the owner's choice: no login, no accounts, no cookies. The
shared event code is therefore the only credential, so the link has to be
unguessable. As of this run the production code is still the readable
`demo-2027`, which is printed on the poster; treat the album as semi-public
until that code is rotated.