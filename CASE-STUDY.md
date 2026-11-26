# CASE STUDY — a guest photo album under free-tier constraints

This is the engineering log of the project. Every entry is a problem that appeared
in a test, a simulated device profile or a review, the cause, the fix, and the evidence.
No entry is a checklist item: each one changed the product.

---

## 1. The request budget was the first design constraint

**Problem.** 650 guests opening an album of ~300 photos, once each, is ~195,000
Worker requests — double the free 100,000/day allowance — before anyone uploads.

**Cause.** The first version asked for one list call plus one request per thumbnail.

**Fix.** Three changes, each measured with `wrangler tail`:
1. One list call fills a page (~60 photos) instead of a loop of calls.
2. Thumbnails are bundled: `/api/page?k=...` streams up to eight thumbs into one
   `multipart/mixed` response, so a 15-photo page costs 2 requests instead of 15.
3. The bundle budget is byte-based (620 KB total, 200 KB per part) because free-plan
   CPU is spent per byte sent, not per item.

**Evidence.** `docs/CAPACITY-RESULTS.md`, `docs/CPU-MEASUREMENTS.md`.

---

## 2. iPhones upload HEIC, and half the room cannot open it

**Problem.** A guest photographs the buffet on an iPhone; the album shows a broken
tile on Android.

**Cause.** Safari encodes HEIC; Chromium cannot decode it.

**Fix.** `heic-to.js` converts on the device before the upload, then the normal
resize pipeline turns it into JPEG. The check happens **at pick time**, not at
upload: an undecodable file is refused with "รูปนี้เปิดไม่ได้ ให้ส่งเป็น JPEG แทน"
and never enters the review strip (a broken thumbnail with no explanation used to
look like a broken app).

**Evidence.** `scripts/format_test.mjs`, `scripts/blindspots_test.mjs` (HEIC case).

---

## 3. Safari painted the card before its font existed

**Problem.** On Safari the card text sat off-centre and drifted; Chromium was fine.

**Cause.** Canvas text does not wait for a webfont. The first paint used a wider
fallback face, the line count changed, and the block moved.

**Fix.** `document.fonts.load(...)` before painting, a repaint on `loadingdone`
(guarded so it does not fetch ornaments before the tab is opened), the message is
auto-fitted to two lines at 48→36px, and alignment is set at every `fillText` because
drawing the SVG ornament can leave the context's text state altered in Safari.

**Evidence.** `scripts/card_center_probe.mjs`, `scripts/card_lines_probe.mjs`.

---

## 4. Android 16 refused the camera, and the guest lost the clip

**Problem.** On a Samsung device with Android 16 / One UI 8, tapping "record video"
showed a message and nothing else. This fork has no handset, so the path was
reproduced by the simulated permission denial in the Android 16 browser profile.

**Cause.** The recorder asked for camera **and** microphone in one
`getUserMedia` call and gave up on the first rejection. When only the microphone is
blocked (very common), the whole request fails even though the camera is allowed.

**Fix.** A fallback chain: camera+mic → camera only (records silently, with a toast)
→ simplest constraints. If every attempt fails, a panel explains the reason by error
name and offers "ใช้กล้องของเครื่อง", which opens the phone's camera app through the
existing `<input capture>` and puts the clip in the same review queue.

**Evidence.** `scripts/rec_permission_test.mjs` (three paths, production).

---

## 5. Two clocks: sending closes before the album does

**Problem.** The couple wanted photos only for the week after the event but the
album readable for a month.

**Cause.** One `EXPIRES_AT` closed everything at once.

**Fix.** `UPLOAD_UNTIL` is checked in `handleUpload` only (410 `upload_closed`),
`/api/config` exposes both dates and `canUpload`, and the client locks the shooting
controls, refuses files at the picker, and prints both dates under the buttons.

**Evidence.** `scripts/upload_closed_test.py` (a server started with the cutoff in
the past: sending refused, reading still 200).

---

## 6. A guest could replace another guest's photo

**Problem.** Found by a security review run with Cloudflare's `security-audit-skill`.

**Cause.** Object ids are public in `/api/list`, and `BUCKET.put` overwrites by
default, so a second upload with someone else's id replaced their photo.

**Fix.** Conditional put (`If-None-Match: *`): the first write wins, a second writer
gets `412 precondition_failed`, and the client already treats that as "already stored" so a
retry after a dropped connection still works.

**Evidence.** `scripts/security_test.py` case S05/S06 compares the stored bytes
before and after the second attempt.

---

## 7. Duplicate names, and a helper that could never fire

**Problem.** Two guests type "สมชาย"; the app promised to offer "สมชาย 2".

**Cause.** The comparison filtered out every name equal to the one being checked, so
an exact duplicate could never be detected (only "same first name, different
surname" ever matched).

**Fix.** Compare counts instead of filtering, ignore the case where this device has
already uploaded under that name (`my_names` in localStorage), and fetch the name
list once per session so a guest who never opens the album still gets the offer. The
label is offered, never applied silently.

**Evidence.** `scripts/name_dupe_test.mjs` (5 checks, including "name untouched until
the guest agrees").

---

## 8. Accessibility was a feature, not a cleanup

- axe: **0 violations** on all three tabs, enforced by `scripts/a11y_test.mjs`.
- Tap targets ≥ 40 px and text ≥ 11 px on 11 phone profiles
  (`scripts/device_matrix.mjs`).
- A text-size control (0.9 / 1 / 1.12 / 1.25 of the root size) because guests at a
  wedding are not all 25 years old; the ceiling is 1.25 because larger values broke
  the couple's names and the tab labels.
- Every guest name is rendered with `textContent`; a stored `<img onerror>` payload
  is proved inert by `scripts/security_xss_test.mjs`.

---

## 9. The tests are part of the product

| Layer | What it proves |
|---|---|
| `tests/*.test.mjs` | Text and URL logic as properties (800 generated cases for names) |
| `user_journey.mjs` | One guest, end to end, with a screenshot per step |
| `security_test.py` + friends | 25 S-series boundary cases, plus the read-ceiling, upload-limiter, upload-window and stored-XSS suites, all on throwaway servers: auth, create-only uploads, sniffing, traversal, operator token, read ceiling, upload window, stored XSS |
| `device_version_matrix.mjs` | 11 profiles from iPhone SE/iOS 12 to Android 16, plus a feature table |
| `prod_smoke.mjs`, `prod_test.py` | The live host: Chromium + WebKit, 31 endpoint contracts |

Each suite prints one verdict and writes a report; the runner boots and kills its own
server so a failed run cannot leave a process behind.

---

## 10. What I would do differently

- Put the upload and read clocks in configuration from day one; retrofitting two
  dates touched ten files.
- Test the camera path on a real Android before writing the fallback. In this fork
  only the simulated denial was available, and it found the logic bug: the request,
  not the permission, was the problem. A real handset would confirm the prompt
  behaviour itself.
- Keep the card message as data (one object) from the start. Six blessing variants
  looked flexible and became copy debt in a week.
