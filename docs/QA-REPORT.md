# QA REPORT — guest journey, deliberate abuse, and what to fix

Run 2026-11-18 against `http://127.0.0.1:8787/?e=demo-2027` (local, production config).
Method: a real browser driven as a guest (fill, tap, upload a real file, download), then the same
flows abused on purpose with wrong input. Every claim below is an observed result, not a guess.

---

## 1. What the guest journey did
| Step | Result |
|---|---|
| Open the link | Cover, how-to box, three tabs — no console error |
| Type a name | Gate unlocks only with first + surname |
| Pick a photo (real 109 KB jpg) | Review strip: `1 ไฟล์ · 109 KB`, button `อัปโหลด (1)` |
| Upload | `ส่งภาพแล้ว`, toast `ส่งสำเร็จ 1 ไฟล์`, queue row completes |
| Album tab | Tiles render, search box + suggestions present |
| Card tab | 6 frames and 6 blessings, preview paints, download gives a 1240×1748 PNG |

## 2. Defects found by abusing the inputs
| # | Input | Observed | Cause | Status |
|---|---|---|---|---|
| 1 | Name `<script>alert(1)</script> ใจดี` | Accepted, uploaded as the guest name | Validation only counted words | **fixed** — symbols rejected with “ชื่อไม่ต้องมีสัญลักษณ์พิเศษ ใช้ตัวอักษรเท่านั้น” |
| 2 | Name `12345 67890` | Accepted | Allowed character class contained a space, so digits passed | **fixed** — now needs a letter: “ชื่อต้องมีตัวอักษร ไม่ใช่ตัวเลขล้วน” |
| 3 | Name `     ` (spaces) | Correctly blocked | — | ok |
| 4 | Name 120 chars | Capped at 40 by `maxlength` | — | ok |
| 5 | Upload `note.md` | Staged for upload | No MIME guard on the review strip | **fixed** — non image/video is refused with “ไฟล์นี้ไม่ใช่รูปหรือวิดีโอ เลือกไฟล์อื่นนะ” |
| 6 | Search `<img src=x onerror=…>` | No script ran; 0 tiles | Rendered as text, filtering is string compare | ok (safe) |
| 7 | Search with no match | **Blank grid, counter “—”** — the guest cannot tell “no match” from “still loading” | No empty state for a filtered view | **fixed in code** (message below), not yet re-verified with data present |
| 8 | Card download with no guest name | Works, PNG produced | Name is optional on the card | ok |
| 9 | Card name 40 chars | Last ink row 1597 px, nothing clipped | Message anchored, photo yields | ok |
| 10 | Deploy then reload | The service worker served the **old** `app.js` until the caches were cleared | Cache-first shell (by design for the venue) | open — see §3 |

## 3. What to add for stability (in priority order)

1. **Say when a deploy is live.** The SW keeps the old shell on purpose (it is what makes a second
   visit free). Add `APP_VERSION` to `/api/config` and show a one-line “อัปเดตเวอร์ชันใหม่ – แตะเพื่อโหลด”
   when the page version differs. Cost: one extra field, no request.
2. **Filter feedback everywhere.** Any filtered view needs three states: loading, empty-because-filter,
   empty-because-nothing-exists. Right now only the last one has copy.
3. **Name validation as a small pure function with tests.** It is already `nameIssue()`; add cases to
   `tests/` so the regexes cannot regress.
4. **A file-kind guard on both sides.** The client now refuses; the Worker still answers 415 — keep
   both, because a determined input path can bypass the client.
5. **A “guest wallet” of recoveries.** One visible place that says what is queued locally, what
   failed, and one button to retry — the banner exists, extend it to name the count and the reason.
6. **Idempotent upload proof.** Fire the same id twice on purpose in a test and assert one object.

## 4. Copy to write for the guest (exact strings, ready to paste)
| Where | Thai |
|---|---|
| Name rejected for symbols | ชื่อไม่ต้องมีสัญลักษณ์พิเศษ ใช้ตัวอักษรเท่านั้น |
| Name rejected for digits | ชื่อต้องมีตัวอักษร ไม่ใช่ตัวเลขล้วน |
| Wrong file kind | ไฟล์นี้ไม่ใช่รูปหรือวิดีโอ เลือกไฟล์อื่นนะ |
| Search with no match | ไม่พบภาพของ “…” ในภาพที่โหลดมา — ลองพิมพ์ชื่อให้สั้นลง หรือกด “โหลดเพิ่ม” |
| Update available | มีเวอร์ชันใหม่ — แตะเพื่อโหลดใหม่ |

## 5. Test cases (the catalogue to keep)
| ID | Tab | Steps | Expected |
|---|---|---|---|
| N-01 | Shoot | Open with empty name | Capture, record and library locked; message “ใส่ชื่อก่อนนะ แล้วถ่ายรูปได้เลย” |
| N-02 | Shoot | Name = one word | Unlocked: one name is enough (changed 2027-02-14) |
| N-03 | Shoot | Name = `12345 67890` | Locked; “ชื่อต้องมีตัวอักษร” |
| N-04 | Shoot | Name = `<script>…` | Locked; “ไม่ต้องมีสัญลักษณ์พิเศษ” |
| N-05 | Shoot | Name = `สมชาย ใจดี` | Unlocked, remembered after reload |
| N-06 | Shoot | Two guests share a first name | Nudge appears, one-tap label applied |
| U-01 | Shoot | Pick a jpg | Review strip shows count and size, nothing uploaded yet |
| U-02 | Shoot | Tap อัปโหลด | `ส่งภาพแล้ว`, queue row completes, photo appears first in album |
| U-03 | Shoot | Pick `note.md` | Refused with the file-kind message |
| U-04 | Shoot | Upload 12.1 MB photo | Refused with the size message |
| U-05 | Shoot | Kill the page after choosing a file | File comes back on reload (queue restore) |
| A-01 | Album | Open the tab | Tiles, search, “ของฉัน” |
| A-02 | Album | Search exact name | Only that guest's photos |
| A-03 | Album | Search a name that does not exist | Empty-state message, counter `0 รูป` |
| A-04 | Album | “ของฉัน” with no matching photos | Same empty-state contract |
| A-05 | Album | Search text with HTML | No script runs, no crash |
| A-06 | Album | Tap a tile → download | PNG saved, name contains the photo id |
| C-01 | Card | Any frame + blessing + name | Preview paints within the card, nothing clipped |
| C-02 | Card | Empty guest name | Card still downloads (name optional) |
| C-03 | Card | 40-char guest name | Last ink row < 1730 px |
| C-04 | Card | English toggle | Blessing list and card switch language |
| C-05 | Card | Download | 1240×1748 PNG |
| D-01 | All | 320 / 360 / 390 / 430 / 768 px | No horizontal scroll, taps ≥ 40 px |
| D-02 | All | 11 device profiles | `device_matrix.mjs` PASS |

## 6. Local gate (run before every deploy)

```
python scripts/check_thai.py
npm run test:unit
node scripts/ui_test.mjs
node scripts/card_test.mjs
node scripts/narrow_screen_test.mjs
node scripts/device_matrix.mjs
```

## 7. Open items that need the owner

- Search scope (load more while searching?) — decides whether A-03 is “not found” or “keep looking”.
- Update prompt on deploy (§3.1) — adds one line of UI.
- The album on the local demo is empty again after the R2 reset, so A-02/A-03 need a seeded photo
  before the final acceptance run.