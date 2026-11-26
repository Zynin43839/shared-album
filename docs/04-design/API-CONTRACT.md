# สัญญา API (API Contract): shared-album

> สัญญาของปลายทางทั้งแปดเส้นของ Worker พร้อมแบบจำลองการยืนยันตัวตน ตารางรหัสสถานะที่ใช้จริง
> เพดานที่บังคับในโค้ด และตาราง header ที่ทุกคำตอบต้องมี

## 1. Document Control
| หัวข้อ | รายละเอียด |
| --- | --- |
| รหัสเอกสาร | D-16 |
| ชื่อเอกสาร | สัญญา API |
| เวอร์ชัน | 1.0 |
| วันที่จัดทำ | 25 พฤศจิกายน 2569 |
| ผู้จัดทำ | Business Analyst / System Analyst (เจ้าของผลงาน) |
| ผู้อนุมัติ | เจ้าภาพ (Product Owner, SH-01) รอลงนาม |
| สถานะ | ฉบับสมบูรณ์ 1.0 |
| เอกสารที่เกี่ยวข้อง | [UI-WIREFRAMES](UI-WIREFRAMES.md), [ADR](ADR.md), [DATA-MODEL](../03-modeling/DATA-MODEL.md), [C4-ARCHITECTURE](../03-modeling/C4-ARCHITECTURE.md), [SECURITY](../SECURITY.md) |

## 2. Purpose และ Scope

เอกสารนี้ตอบคำถามว่า "แต่ละปลายทางรับอะไร คืนอะไร ผิดพลาดได้อย่างไร และมีเพดานอะไรผูกอยู่"
เพื่อให้ฝั่งหน้าจอ ฝั่งทดสอบ และผู้ที่มาดูแลต่อใช้ข้อตกลงชุดเดียวกัน

ขอบเขต: ปลายทางแปดเส้นที่ `src/worker.js` ประกาศไว้ใน `route()` แบบจำลองการยืนยันตัวตน
ซองข้อผิดพลาดร่วม ตารางรหัสสถานะที่โค้ดใช้จริง ตารางเพดาน และตาราง header

นอกขอบเขต: โครงสร้าง key และ metadata บน R2 (อยู่ใน [DATA-MODEL](../03-modeling/DATA-MODEL.md)),
ลำดับการเรียกทีละขั้น (อยู่ใน SEQUENCE-DIAGRAMS), เหตุผลของการตัดสินใจ (อยู่ใน [ADR](ADR.md))
และปลายทางภายนอกของ Google (Drive และ token) ซึ่งเอกสารนี้กล่าวถึงในฐานะผลข้างเคียงของ
`/api/sync` เท่านั้น

หลักการอ่านเอกสารนี้: ทุกแถวในตารางสถานะต้องมีที่มาจากโค้ดหรือแบบทดสอบ ไม่มีรหัสใดถูกเพิ่ม
เพราะ "น่าจะมี" ถ้าโค้ดไม่ได้ตอบรหัสนั้น เอกสารจะไม่ระบุรหัสนั้น

## 3. Base URL และแบบจำลองการยืนยันตัวตน
| หัวข้อ | ค่า | หลักฐาน |
| --- | --- | --- |
| Base URL (พัฒนา) | `http://127.0.0.1:8787` จาก `npx wrangler dev --port 8787` | E3 |
| URL ที่แขกเปิด | `/?e=<รหัสงาน>` | E3 |
| Base URL (production) | ยังไม่ตั้ง เพราะ worker name และ bucket เป็น placeholder ใน fork นี้ | E3 |
| รูปแบบข้อมูล | JSON (`content-type: application/json; charset=utf-8`) ยกเว้น `/api/upload` ที่รับไบต์ดิบ และ `/api/page` ที่ตอบ `multipart/mixed` | E17 |
| ที่เก็บความลับ | `wrangler secret put` และ `wrangler.prod.toml` ที่ถูก gitignore | E18 |
| คุกกี้ | ไม่มี | E5 |
| Session | ไม่มี | E5 |

แบบจำลองมีผู้ถือสิทธิ์สามแบบ
| ผู้ถือ | สิ่งที่ถือ | ส่งมาที่ | ใช้กับ | หลักฐาน |
| --- | --- | --- | --- | --- |
| แขก | รหัสงาน (event code) ใน query string `?e=` | ทุกคำขอของแขก | `/api/config`, `/api/upload`, `/api/list`, `/api/page`, `/i/<key>` | E17 `authOk()` |
| ผู้ดูแล archive | `SYNC_TOKEN` ในหัวข้อ `x-sync-token` | header | `/api/sync`, `/api/limits` | E5, E17 |
| ผู้ดูแลล้างข้อมูล | `SYNC_TOKEN` ค่าเดียวกัน แต่ส่งในหัวข้อ `x-purge-token` | header | `/api/purge` | E17 `handlePurge()` |

รายละเอียดที่ต้องรู้

- `authOk()` เทียบรหัสงานแบบความยาวเท่ากันและไล่ทีละอักขระด้วย XOR (constant-time-ish) ถ้าไม่ได้ตั้ง
  `EVENT_CODE` ระบบจะเปิดให้ทุกคน (พฤติกรรมนี้ใช้ในเครื่องพัฒนา) (E17)
- token ของผู้ดูแลอยู่ใน header ไม่ใช่ query string เพราะ query string ลง log และ history (E5)
  การเปลี่ยนจาก query มาเป็น header เกิดขึ้นในการตรวจสอบเมื่อ 2026-11-20 (E5)
- ไม่มี CSRF token เพราะไม่มีคุกกี้และไม่มี session ทุกคำขอเขียนต้องมีรหัสงานใน query string (E5)
- `/i/<key>` ไม่ได้ตรวจรหัสงาน เพราะเป็นที่อ่านไบต์ของสื่อ และการตรวจจะเพิ่มภาระให้ทุกภาพย่อ
  (ช่องว่างที่รู้ตัว ระบุใน [SECURITY](../SECURITY.md)) (E5)

## 4. ซองข้อผิดพลาดร่วม และรหัสสถานะที่ใช้จริง

### 4.1 ซองข้อผิดพลาด

รูปหลักคือ `{ "error": "<code>" }` โดย `<code>` เป็นสตริงสั้นที่หน้าจอใช้เลือกข้อความ
(`errorInfo()` ใน `public/app.js`) บางกรณีมีฟิลด์เสริมเพื่อบอกทางแก้

```json
{ "error": "too_large", "limitBytes": 12582912 }
```

ข้อยกเว้นที่ต้องรู้ มีสองแบบ

1. `/api/config`, `/api/list`, `/api/page` ตอบ **410** ด้วย `{ "expired": true }` ไม่มีคีย์ `error`
   เพราะสถานะนี้ไม่ใช่ความผิดพลาดของคำขอ แต่เป็นสภาพของอัลบั้ม
2. `/i/<key>` ตอบเป็นข้อความสั้น (`Bad key`, `Not found`, `Method not allowed`, `Bad range`)
   เพราะเป็นเส้นทางไบนารีที่เบราว์เซอร์เรียกตรง ไม่ผ่านโค้ดฝั่งแอป

5xx ไม่เปิดเผยข้อความภายใน: `route()` จับทุก exception แล้วตอบ `{ "error": "server_error" }`
ส่วน stack ไปที่ `console.error` ให้ผู้ดูแลอ่านด้วย `wrangler tail` (E5, E17)

### 4.2 ตารางรหัสสถานะ
| รหัส | ความหมายในระบบนี้ | เกิดที่ | ตัวอย่างโค้ดใน body | หลักฐาน |
| --- | --- | --- | --- | --- |
| 200 | สำเร็จ มี body | ทุกเส้นทาง | `{ "ok": true }` | E17 |
| 204 | สำเร็จ ไม่มี body | `OPTIONS` ทุกเส้น (preflight) | ไม่มี body | E17 `fetch()` |
| 206 | สำเร็จแบบบางช่วง | `/i/<key>` เมื่อมี `Range` ที่ใช้ได้ | ไม่มี body JSON | E17 `handleMedia()` |
| 400 | พารามิเตอร์หรือ body ไม่ถูกต้อง | upload, page, sync, purge, media | `bad_id`, `bad_kind`, `bad_ext`, `no_keys`, `bad_json`, `delete_needs_confirm`, `no_ids`, `cleanup_needs_prefix_and_confirm` | E17 |
| 403 | รหัสงานหรือ token ไม่ผ่าน | config, upload, list, page, sync, purge, limits | `bad_code`, `forbidden` | E17 |
| 404 | ไม่พบวัตถุหรือเส้นทาง | `/i/<key>`, path ที่ไม่รู้จัก | `Not found` | E17 |
| 405 | วิธีไม่ตรงกับที่รองรับ | purge (ไม่ใช่ POST), `/i/<key>` (ไม่ใช่ GET/HEAD) | `method`, `Method not allowed` | E17 |
| 409 | bucket ว่างจนวัดไม่ได้ | limits | `empty_bucket` | E17 |
| 412 | key มีอยู่แล้ว (precondition ของ `If-None-Match` ไม่ผ่าน) | upload | `precondition_failed` | E17, E5 |
| 410 | อัลบั้มปิด หรือปิดรับส่งแล้ว | config, list, page, upload, `/i/<key>` | config, list, page: `{ "expired": true }`; upload และ `/i/`: `{ "error": "expired" }`; upload หลัง `UPLOAD_UNTIL`: `upload_closed` | E17 |
| 411 | ไม่มี `content-length` | upload | `length_required` | E17 |
| 413 | ไฟล์ คำขอ หรือจำนวนพิกเซลเกินเพดาน | upload, page | `too_large`, `too_many`, `too_many_pixels` | E17 |
| 415 | ชนิดไฟล์ไม่ตรงกับที่ประกาศ หรือไบต์จริงไม่ใช่ภาพ | upload | `bad_type` | E17, E5 |
| 416 | ช่วงไบต์นอกวัตถุ | `/i/<key>` | `content-range: bytes */<size>` | E17 |
| 429 | เกินเพดานชั่วคราว หรือรหัสผิดติดกันเกินกำหนด | upload, list, page, ทุกเส้นที่ต้องยืนยันตัวตน | `too_fast`, `too_busy`, `guest_limit`, `too_many_attempts` พร้อม `retry-after` | E17, E5 |
| 500 | ข้อผิดพลาดที่ไม่คาดคิด | ทุกเส้นทางที่โยน exception | `server_error` | E17 |
| 502 | ปลายทางภายนอก (Google) ตอบไม่สำเร็จ | sync | `list_failed`, `delete_failed`, `cleanup_failed`, `folder_failed`, `sync_failed` | E17 |
| 503 | ยังไม่ได้ตั้งค่าความลับที่จำเป็น | sync, purge | `sync_not_configured`, `drive_folder_missing`, `purge_not_configured` | E17 |
| 507 | พื้นที่หรืองบไม่พอ | upload | `storage_full`, `video_full` | E17, E5 |

รหัสที่ไม่ใช้ในระบบนี้เลย และไม่ควรทดสอบว่าเกิดขึ้น: 201, 202, 301, 302, 304, 401, 418, 422,
451, 501, 504 (ไม่มีใน `src/worker.js`)

## 5. ตารางสรุปปลายทาง
| # | Method | Path | ผู้ถือสิทธิ์ | หน้าที่ | ความต้องการ |
| --- | --- | --- | --- | --- | --- |
| 1 | GET | `/api/config` | รหัสงาน | ข้อมูลงานและเพดานไฟล์ | FR-01, FR-14, FR-17 |
| 2 | POST | `/api/upload` | รหัสงาน | เก็บไฟล์หนึ่งไฟล์ลง R2 | FR-03, FR-04, FR-06, FR-13 |
| 3 | GET | `/api/list` | รหัสงาน | รายการสื่อพร้อม cursor แบ่งหน้า | FR-08, FR-09, BR-07 |
| 4 | GET | `/api/page` | รหัสงาน | รวมภาพย่อหลายใบในคำตอบเดียว | NFR-01, NFR-02 |
| 5 | GET, POST | `/api/sync` | `x-sync-token` | สั่งและตรวจ archive ไป Google Drive | FR-15 |
| 6 | POST | `/api/purge` | `x-purge-token` | ลบวัตถุเป็นชุด | FR-16 |
| 7 | GET | `/api/limits` | `x-sync-token` | วัดเพดาน subrequest จริงของบัญชี | FR-16 |
| 8 | GET, HEAD | `/i/<key>` | ไม่มี (อ่านไบต์) | เสิร์ฟไบต์ของวัตถุ รองรับ Range | FR-08, FR-10 |

## 6. รายละเอียดปลายทาง

### 6.1 GET /api/config

คืนข้อมูลงานและเพดานไฟล์ เพื่อให้หน้าจอรู้ว่าส่งได้ไหม ใหญ่ได้แค่ไหน และปิดเมื่อไร
| หัวข้อ | ค่า |
| --- | --- |
| Query | `e` (รหัสงาน) |
| Cache | `public, max-age=600` เพราะค่าเปลี่ยนเฉพาะตอน deploy |
| ตรวจก่อน | หมดอายุ (`EXPIRES_AT`), รหัสงาน |

Request

```text
GET /api/config?e=demo-code
```

Response 200

```json
{
  "title": "The Shared Album",
  "names": "Demo Couple",
  "date": "2027-02-14",
  "expiresAt": "2027-03-31T23:59:59+07:00",
  "uploadUntil": "2027-02-21T23:59:59+07:00",
  "canUpload": true,
  "maxPhotoMb": 12,
  "maxVideoMb": 80,
  "allowMov": false
}
```
| สถานะ | เงื่อนไข | Body |
| --- | --- | --- |
| 200 | ปกติ | ตามตัวอย่าง |
| 403 | `e` ไม่ตรงกับ `EVENT_CODE` | `{ "error": "bad_code" }` |
| 410 | เลย `EXPIRES_AT` | `{ "expired": true }` |
| 500 | exception ที่ไม่คาดคิด | `{ "error": "server_error" }` |

`canUpload` เป็น `false` เมื่อเลย `UPLOAD_UNTIL` หน้าจอใช้ค่านี้ล็อกปุ่มโดยไม่ต้องเทียบวันที่เอง
`allowMov` ปิดไว้เพราะคลิป HEVC จาก iPhone เล่นบน Chromium ไม่ได้ (E17, P-03)
หลักฐานสถานะ: TC-01 (P10 ถึง P13)

### 6.2 POST /api/upload

รับไบต์ดิบของไฟล์เดียวและเก็บลง R2 แบบสร้างใหม่เท่านั้น
| หัวข้อ | ค่า |
| --- | --- |
| Query | `e`, `id`, `kind`, `ext`, `name`, `frame` |
| Header ที่บังคับ | `content-type: image/*` หรือ `video/*`, `content-length` |
| Body | ไบต์ของไฟล์ ไม่ใช่ multipart |
| Cache | `no-store` |

พารามิเตอร์
| ชื่อ | กติกา | ค่าเริ่มต้น | หลักฐาน |
| --- | --- | --- | --- |
| `id` | `^[a-z0-9-]{8,40}$` ตัวพิมพ์เล็กเท่านั้น | ไม่มี, บังคับ | E17 |
| `kind` | หนึ่งใน `photo`, `thumb`, `video`, `poster` (คีย์ของ `SUFFIX`) | ไม่มี, บังคับ | E17 `lib.js` |
| `ext` | ตัวอักษรหรือตัวเลข 1 ถึง 5 ตัว | `jpg` | E17 |
| `name` | ชื่อแขก ตัดที่ 40 อักขระ | `Guest` | E17, BR-01 |
| `frame` | `v0` ถึง `v6` นอกนั้นถือเป็นสตริงว่าง | ว่าง | E4, E17 |

ชนิดไบต์ที่ยอมรับต่อ `kind` (ตรวจจาก 32 ไบต์แรก ไม่เชื่อ header)
| kind | ชนิดที่ผ่าน | ชนิดที่ได้ 415 |
| --- | --- | --- |
| `photo` | jpeg, png, webp, heic | อื่นทั้งหมด |
| `thumb` | jpeg, png, webp | heic, mp4, webm |
| `poster` | jpeg, png | webp, mp4 |
| `video` | mp4, webm | heic, jpeg, png |

Request

```text
POST /api/upload?e=demo-code&id=1730000000000-a1b2c3d4&kind=photo&ext=jpg&name=Guest
content-type: image/jpeg
content-length: 512000

<409,345 bytes of JPEG>
```

Response 200

```json
{ "ok": true, "key": "m/1730000000000-a1b2c3d4.jpg", "url": "/i/m/1730000000000-a1b2c3d4.jpg" }
```
| สถานะ | เงื่อนไข | Body |
| --- | --- | --- |
| 200 | เขียนสำเร็จ | `{ ok, key, url }` |
| 400 | `kind` ไม่อยู่ในรายการ | `{ "error": "bad_kind" }` |
| 400 | `id` ไม่ตรงรูปแบบ | `{ "error": "bad_id" }` |
| 400 | `ext` ว่างหรือยาวเกิน 5 | `{ "error": "bad_ext" }` |
| 403 | รหัสงานไม่ผ่าน | `{ "error": "bad_code" }` |
| 405 | ไม่ใช่ POST | `{ "error": "method" }` |
| 412 | key มีอยู่แล้ว (`if-none-match: *` ไม่ผ่าน) | `{ "error": "precondition_failed" }` |
| 410 | เลย `EXPIRES_AT` | `{ "error": "expired" }` |
| 410 | เลย `UPLOAD_UNTIL` | `{ "error": "upload_closed", "uploadUntil": "..." }` |
| 411 | ไม่มี `content-length` | `{ "error": "length_required" }` |
| 413 | `content-length` เกิน 12 MB (ภาพ) หรือ 80 MB (วิดีโอ) | `{ "error": "too_large", "limitBytes": 12582912 }` |
| 415 | `content-type` ไม่ได้ขึ้นต้นด้วย `image/` หรือ `video/` | `{ "error": "bad_type" }` |
| 415 | ไบต์จริงไม่ตรงกับชนิดที่อนุญาต | `{ "error": "bad_type", "sniffed": "unknown" }` |
| 429 | เกิน 2,000 ครั้งต่อ 5 นาทีต่อ IP | `{ "error": "too_fast", "retryAfter": 60 }` |
| 507 | งบวิดีโอ 4,000 MB เต็ม | `{ "error": "video_full", "limitMb": 4000 }` |
| 507 | R2 ไม่มีพื้นที่ หรือเปิด `SIMULATE_STORAGE_FULL=1` | `{ "error": "storage_full" }` |
| 500 | exception ที่ไม่คาดคิด | `{ "error": "server_error" }` |

ลำดับการตรวจในโค้ดคือ method, หมดอายุ, รหัสงาน, ปิดรับส่ง, kind, id, ext, ชนิดที่ประกาศ, ความยาว,
ขนาด, ชนิดจากไบต์จริง, ตัวจำกัดอัตรา, งบวิดีโอ, แล้วจึงเขียน object (E17) ลำดับนี้สำคัญต่อการทดสอบ
เพราะคำขอที่ผิดสองอย่างจะได้รหัสของข้อที่ตรวจก่อน

`url` มาจาก `mediaUrl()` คือ `/i/<key>` เมื่อไม่ได้ตั้ง `PUBLIC_MEDIA_BASE` และเป็นโดเมนอื่นเมื่อตั้ง
(E17 `lib.js`) ไคลเอนต์จึงต้องใช้ค่าที่ได้ ไม่ประกอบ URL เอง
หลักฐานสถานะ: TC-03, TC-04, TC-05, TC-08, TC-24

### 6.3 GET /api/list

คืนรายการสื่อที่จัดกลุ่มแล้ว ใหม่ก่อน พร้อม cursor สำหรับหน้าถัดไป
| หัวข้อ | ค่า |
| --- | --- |
| Query | `e`, `cursor` (ไม่บังคับ) |
| จำนวน object ต่อหน้า | 180 (`PAGE_OBJECTS`) ซึ่งคิดเป็นภาพประมาณ 60 ถึง 90 รายการ |
| Cache | `no-store` เพราะรายการเปลี่ยนทุกครั้งที่มีคนอัปโหลด |

Request

```text
GET /api/list?e=demo-code
GET /api/list?e=demo-code&cursor=<cursor from the previous answer>
```

Response 200

```json
{
  "items": [
    {
      "id": "1730000000000-a1b2c3d4",
      "ts": 1730000004210,
      "guest": "Guest",
      "type": "photo",
      "size": 409345,
      "frame": "",
      "url": "/i/m/1730000000000-a1b2c3d4.jpg",
      "thumb": "/i/m/1730000000000-a1b2c3d4-t.jpg"
    }
  ],
  "cursor": "AbC123...",
  "count": 1
}
```
| ฟิลด์ | ชนิด | หน่วย | ความหมาย |
| --- | --- | --- | --- |
| `id` | string | ไม่มี | รหัสที่ไคลเอนต์สร้าง (เวลาแบบกลับค่า) |
| `ts` | number | ms (epoch) | เวลาอัปโหลดจริง อ่านจาก `customMetadata.ts` |
| `guest` | string | ไม่มี | ชื่อแขก หรือ `Guest` |
| `type` | string | ไม่มี | `photo` หรือ `video` |
| `size` | number | ไบต์ | ขนาดไฟล์ต้นฉบับ |
| `frame` | string | ไม่มี | `v0` ถึง `v6` หรือสตริงว่าง |
| `url` | string | ไม่มี | ที่อ่านไฟล์ต้นฉบับ |
| `thumb` | string | ไม่มี | ที่อ่านภาพย่อ หรือ poster ของวิดีโอ |
| สถานะ | เงื่อนไข | Body |
| --- | --- | --- |
| 200 | ปกติ | ตามตัวอย่าง |
| 403 | รหัสงานไม่ผ่าน | `{ "error": "bad_code" }` |
| 410 | เลย `EXPIRES_AT` | `{ "expired": true }` |
| 429 | เกินงบอ่าน 40,000 ครั้งต่อวัน (UTC) | `{ "error": "too_busy" }` พร้อม `retry-after` |
| 500 | exception ที่ไม่คาดคิด | `{ "error": "server_error" }` |

พฤติกรรมที่ออกแบบไว้: ถ้า cursor เก่าใช้ไม่ได้หลัง bucket เปลี่ยน (error 10023) ระบบจะดึงหน้าแรก
ใหม่ให้แทนการตอบ 500 เพราะแขกต้องการรายการ ไม่ต้องการรหัสข้อผิดพลาด (E17)
`cursor` เป็น `null` เมื่อหมดหน้า ฝั่งหน้าจอจึงหยุดขอได้ทันที
หลักฐานสถานะ: TC-02, TC-07

### 6.4 GET /api/page

รวมภาพย่อหลายใบไว้ในคำตอบเดียว เพื่อลดจำนวนคำขอต่อการเปิดอัลบั้มหนึ่งครั้ง
| หัวข้อ | ค่า |
| --- | --- |
| Query | `e`, `k` (key คั่นด้วยจุลภาค) |
| จำนวน key สูงสุด | 8 (`BUNDLE_MAX`) |
| ความยาว `k` สูงสุด | 1,400 อักขระ |
| เพดานต่อส่วน | 200 KB (`MAX_PART_BYTES`) |
| เพดานทั้งคำตอบ | 620 KB (`MAX_TOTAL_BYTES`) |
| Cache | `public, max-age=31536000, immutable` เพราะ URL บอก key อยู่ในตัว |

Request

```text
GET /api/page?e=demo-code&k=m/1730000000000-a1b2c3d4-t.jpg,m/1730000000005-b2c3d4e5-t.jpg
```

Response 200 (`multipart/mixed`) แต่ละส่วนมี `x-key` ของตัวเอง

```text
--album9f2c1d4e5a6b7c8d
content-type: image/jpeg
x-key: m/1730000000000-a1b2c3d4-t.jpg

<JPEG bytes>
--album9f2c1d4e5a6b7c8d
content-type: image/jpeg
x-key: m/1730000000005-b2c3d4e5-t.jpg

<JPEG bytes>
--album9f2c1d4e5a6b7c8d--
```
| สถานะ | เงื่อนไข | Body |
| --- | --- | --- |
| 200 | มีอย่างน้อยหนึ่งส่วนที่ใช้ได้ | `multipart/mixed` |
| 400 | ไม่มี key ที่ผ่านรูปแบบ | `{ "error": "no_keys" }` |
| 403 | รหัสงานไม่ผ่าน | `{ "error": "bad_code" }` |
| 410 | เลย `EXPIRES_AT` | `{ "expired": true }` |
| 413 | `k` ยาวเกิน 1,400 อักขระ | `{ "error": "too_many" }` |
| 429 | เกินงบอ่านต่อวัน | `{ "error": "too_busy" }` |
| 500 | exception ที่ไม่คาดคิด | `{ "error": "server_error" }` |

ส่วนที่ถูกข้ามจะหายไปเงียบ ๆ ไม่ทำให้ทั้งคำตอบล้มเหลว: key ที่ไม่มีใน bucket, ไฟล์ที่ใหญ่กว่า 200 KB
(แปลว่าไม่ใช่ภาพย่อ) และส่วนที่ทำให้ยอดรวมเกิน 620 KB ฝั่งหน้าจอจึงต้องมีทางถอยไปขอ `/i/<key>`
รายภาพเมื่อพบว่าส่วนใดขาด (E17) กติกานี้คือสิ่งที่ทำให้ "15 ภาพจาก 15 คำขอเหลือ 4" เป็นจริงได้
(E11) หลักฐานสถานะ: TC-10

### 6.5 GET และ POST /api/sync

สั่ง archive รอบหนึ่ง หรืออ่านสถานะของ archive โค้ดไม่ตรวจ method จึงรับทั้ง GET และ POST
(ตารางในกรณีศึกษา §6.4 ระบุว่ามี 405 แต่ `handleSync()` ไม่มีเส้นทางตอบ 405 และเอกสารนี้จึงไม่ระบุ)
| หัวข้อ | ค่า |
| --- | --- |
| Header ที่บังคับ | `x-sync-token: <SYNC_TOKEN>` |
| โหมด | ดูตารางโหมดด้านล่าง |
| Cache | `no-store` |
| งบต่อรอบ | สูงสุด 24 ไฟล์ (`SYNC_MAX_PER_RUN`) และไม่เกินงบ subrequest ของแผน: 10 ไฟล์บน free (เพดาน 50 ครั้ง) หรือ 24 ไฟล์บน paid (`SYNC_SUBREQUEST_BUDGET=10000`) คิดเป็น 960 หรือ 2,304 ไฟล์ต่อวัน |

โหมดของ `/api/sync`
| Query | ทำอะไร | ตอบสำเร็จ |
| --- | --- | --- |
| ไม่มี | archive รอบหนึ่ง (จำกัดด้วย `limit`, มี mutex) | `{ pushed, bytes, concurrency, failed, errors, mode, minBatch, pending, scanned, marked, left }` |
| `limit=1..24` | กำหนดจำนวนไฟล์ต่อรอบ | เหมือนข้างบน |
| `force=1` | ข้ามเพดาน `SYNC_MIN_BATCH` | เหมือนข้างบน |
| `dry=1` | นับงานค้างโดยไม่ส่ง | `{ dry: true, marked, pending, scanned, minBatch, wouldPush }` |
| `failed=1` | อ่านรายการล้มเหลวล่าสุด | ไฟล์ `state/last-failed.json` หรือ `{ failed: [], note }` |
| `list=1` | อ่านรายชื่อไฟล์ในโฟลเดอร์ Drive | `{ ok: true, count, files }` |
| `deleteIds=<ids>&confirm=yes` | ลบไฟล์ Drive ตาม id | `{ deleted, errors }` |
| `cleanup=1&prefix=<p>&confirm=yes&limit=1..25` | ลบไฟล์ Drive ที่ชื่อขึ้นต้นด้วย prefix | `{ deleted, found, errors }` |
| `folder=1&name=<ชื่อ>` | สร้างโฟลเดอร์ปลายทาง | `{ ok: true, id, name, link }` |
| `diag=1` | ตรวจสาย credential โดยปิดบังค่า | ฟิลด์ที่ mask แล้ว + ผลการแลก token |

Request

```text
GET /api/sync?dry=1
x-sync-token: <SYNC_TOKEN>
```

Response 200 (dry run)

```json
{ "dry": true, "marked": 1200, "pending": 96, "scanned": 180, "minBatch": 1, "wouldPush": true }
```
| สถานะ | เงื่อนไข | Body |
| --- | --- | --- |
| 200 | สำเร็จ หรือถูกข้ามเพราะมีรอบอื่นถือ lock | ผลลัพธ์ หรือ `{ skipped: "locked", remaining }`, `{ skipped: "below_threshold", ... }` |
| 400 | `deleteIds` ไม่มี `confirm=yes` | `{ "error": "delete_needs_confirm" }` |
| 400 | `deleteIds` ไม่เหลือ id ที่ผ่านรูปแบบ | `{ "error": "no_ids" }` |
| 400 | `cleanup=1` แต่ prefix สั้นกว่า 4 อักขระ หรือไม่มี confirm | `{ "error": "cleanup_needs_prefix_and_confirm" }` |
| 403 | token ไม่ตรง | `{ "error": "forbidden" }` |
| 502 | Google ตอบไม่สำเร็จ | `{ "error": "list_failed" }` และรหัสคู่กัน: `delete_failed`, `cleanup_failed`, `folder_failed`, `sync_failed` |
| 503 | ไม่ได้ตั้ง `SYNC_TOKEN` | `{ "error": "sync_not_configured" }` |
| 503 | ไม่ได้ตั้ง `DRIVE_FOLDER_ID` และไม่ได้สั่ง `dry=1` | `{ "error": "drive_folder_missing" }` |
| 500 | exception ที่ไม่คาดคิด | `{ "error": "server_error" }` |

`diag=1` ไม่พิมพ์ความลับเต็ม: แสดง 6 อักขระแรก 4 อักขระท้าย และความยาว (`mask()`) เพื่อให้เห็นว่า
ค่าถูกตัดหรือผิดชนิด โดยไม่ทำให้ token รั่ว (E17) `deleteIds` รับได้สูงสุด 100 id ต่อครั้ง และ `cleanup`
สูงสุด 25 ไฟล์ต่อครั้ง
หลักฐานสถานะ: TC-22

### 6.6 POST /api/purge

ลบวัตถุเป็นชุด เพื่อให้ล้างอัลบั้มได้ด้วยหนึ่งคำขอต่อประมาณ 900 วัตถุ ไม่ใช่หนึ่งโปรเซสต่อไฟล์
| หัวข้อ | ค่า |
| --- | --- |
| Header ที่บังคับ | `x-purge-token: <SYNC_TOKEN>` |
| Body | JSON: `keys[]` หรือ `prefix` + `limit` + `dryRun` |
| เพดานต่อครั้ง | 900 key (`Math.min(900, body.limit)`) |
| Cache | `no-store` |

Request

```json
{ "prefix": "m/1730000000", "limit": 900, "dryRun": true }
```

Response 200 (dry run)

```json
{ "dryRun": true, "wouldDelete": 12, "keys": ["m/1730000000000-a1b2c3d4.jpg", "..."] }
```

Response 200 (ลบจริง)

```json
{ "deleted": 12, "keys": 12 }
```
| สถานะ | เงื่อนไข | Body |
| --- | --- | --- |
| 200 | สำเร็จ (ลบศูนย์รายการก็ตอบ 200) | `{ deleted, keys }` |
| 400 | body ไม่ใช่ JSON | `{ "error": "bad_json" }` |
| 400 | ไม่มีทั้ง `keys` และ `prefix` | `{ "error": "keys_or_prefix_required" }` |
| 403 | token ไม่ตรง | `{ "error": "forbidden" }` |
| 405 | ไม่ใช่ POST | `{ "error": "method" }` |
| 503 | ไม่ได้ตั้ง `SYNC_TOKEN` | `{ "error": "purge_not_configured" }` |
| 500 | exception ที่ไม่คาดคิด | `{ "error": "server_error" }` |

การลบทำเป็นชุดละ 900 key ต่อการเรียก `BUCKET.delete()` หนึ่งครั้ง ซึ่งเป็นเส้นทางที่ถูกที่สุดบน R2
(E17) ข้อควรระวังของรูปคำตอบ: ในโหมด `dryRun` ฟิลด์ `keys` เป็นรายการ key แต่ในโหมดลบจริงฟิลด์
เดียวกันเป็นจำนวน (number) ฝั่งสคริปต์จึงต้องอ่านให้ตรงชนิด
หลักฐานสถานะ: TC-23

### 6.7 GET /api/limits

วัดว่า invocation หนึ่งครั้งทำ subrequest ได้กี่ครั้งจริงบนบัญชีนี้ โดยไม่เชื่อตัวเลขจากเอกสาร
| หัวข้อ | ค่า |
| --- | --- |
| Header ที่บังคับ | `x-sync-token` |
| Query | `n` (1 ถึง 1000, ค่าเริ่มต้น 60), `mode` (`r2` หรือ `fetch`), `url` (เฉพาะโหมด fetch) |
| Cache | `no-store` |

Request

```text
GET /api/limits?n=60
x-sync-token: <SYNC_TOKEN>
```

Response 200 (โหมด r2)

```json
{ "attempted": 60, "budget": 60, "error": "", "ms": 412, "key": "m/1730000000000-a1b2c3d4.jpg" }
```

Response 200 (โหมด fetch)

```json
{ "mode": "fetch", "attempted": 50, "budget": 60, "error": "Too many subrequests", "ms": 3800, "target": "https://www.cloudflare.com/cdn-cgi/trace" }
```
| สถานะ | เงื่อนไข | Body |
| --- | --- | --- |
| 200 | วัดเสร็จ (ถึงเพดานหรือครบจำนวนที่ขอ) | ตามตัวอย่าง |
| 403 | token ไม่ตรง หรือไม่ได้ตั้ง `SYNC_TOKEN` | `{ "error": "forbidden" }` |
| 409 | bucket ว่างจนไม่มี key ให้วัด | `{ "error": "empty_bucket" }` |
| 500 | exception ที่ไม่คาดคิด | `{ "error": "server_error" }` |

โหมด `fetch` รับเฉพาะ URL ของ `cloudflare.com` ที่เหลือจะถูกแทนด้วยค่าเริ่มต้น เพราะ endpoint
ที่ fetch ตาม URL ที่ผู้เรียกกำหนดคือช่องโหว่ SSRF (E5, E17)

### 6.8 GET และ HEAD /i/<key>

เสิร์ฟไบต์ของวัตถุจาก R2 พร้อมรองรับ Range เพื่อให้ Safari เล่นวิดีโอได้
| หัวข้อ | ค่า |
| --- | --- |
| Path | `/i/m/<id>.<ext>`, `/i/m/<id>-t.<ext>`, `/i/m/<id>-p.<ext>` |
| Method | GET, HEAD (อื่น ๆ ได้ 405 พร้อม `allow: GET, HEAD`) |
| Header ตอบ | `etag`, `cache-control: immutable`, `accept-ranges: bytes`, `content-length` |
| Cache | `public, max-age=31536000, immutable` |

Request

```text
GET /i/m/1730000000000-a1b2c3d4-t.jpg
Range: bytes=0-1023
```

Response 206

```text
content-range: bytes 0-1023/48213
content-length: 1024
accept-ranges: bytes
```
| สถานะ | เงื่อนไข | Body |
| --- | --- | --- |
| 200 | ไม่มี Range (หรือเป็น HEAD) | ไบต์ทั้งหมด หรือเฉพาะ header |
| 206 | Range ใช้ได้ | ไบต์ช่วงที่ขอ |
| 400 | key ไม่ได้ขึ้นต้นด้วย `m/` หรือมี `..` | `Bad key` |
| 400 | Range รูปแบบผิด | `Bad range` |
| 404 | ไม่มีวัตถุนี้ | `Not found` |
| 405 | method อื่น | `Method not allowed` พร้อม `allow` |
| 410 | เลย `EXPIRES_AT` | `{ "error": "expired" }` |
| 416 | Range อยู่นอกวัตถุ | ไม่มี body, มี `content-range: bytes */<size>` |
| 500 | exception ที่ไม่คาดคิด | `{ "error": "server_error" }` |

การตัด `..` และการบังคับ prefix `m/` คือด่านกัน path traversal ในเส้นทางนี้ (E17)
หลักฐานสถานะ: TC-10

## 7. ตารางเพดานที่บังคับในโค้ด
| เพดาน | ค่า | หน่วย | บังคับที่ | เมื่อเกินได้ | หลักฐาน |
| --- | --- | --- | --- | --- | --- |
| ขนาดภาพสูงสุด | 12 | MB | `handleUpload` | 413 `too_large` | E18, BR-04 |
| ขนาดวิดีโอสูงสุด | 80 | MB | `handleUpload` | 413 `too_large` | E18, BR-04 |
| พิกเซลสูงสุดต่อภาพ | 50,000,000 | พิกเซล | `handleUpload` (`imageSize`) | 413 `too_many_pixels` | E17, ASVS 5.2.6 |
| อัปโหลดหลักต่อชื่อต่อวัน | 300 | ไฟล์ | `UploadGuard` (`guestRoom`) | 429 `guest_limit` | E17, ASVS 5.2.4 |
| งบวิดีโอรวมทั้งอัลบั้ม | 4,000 | MB | `UploadGuard` (`videoRoom`) | 507 `video_full` | E5, BR-05 |
| ภาพย่อต่อคำตอบ `/api/page` | 8 | ไฟล์ | `BUNDLE_MAX` | ส่วนเกินถูกตัดทิ้ง | E17, NFR-02 |
| ขนาดต่อส่วนใน `/api/page` | 200 | KB | `MAX_PART_BYTES` | ส่วนนั้นถูกข้าม | E17 |
| ขนาดรวมของ `/api/page` | 620 | KB | `MAX_TOTAL_BYTES` | ส่วนที่ทำให้เกินถูกตัด | E17 |
| ความยาว query `k` | 1,400 | อักขระ | `handlePage` | 413 `too_many` | E17 |
| อ่านต่อวัน (ทั้งอัลบั้ม) | 40,000 | ครั้ง | `UploadGuard` (`readRoom`) | 429 `too_busy` | E5 |
| อัปโหลดต่อ IP | 2,000 | ครั้ง / 5 นาที | `UploadGuard` | 429 `too_fast` | E5, E8 |
| รหัสหรือ token ผิดต่อ IP | 30 | ครั้ง / 5 นาที | ตัวนับใน isolate (`AUTH_FAIL_MAX`) | 429 `too_many_attempts` และบล็อก 300 วินาที | E17, ASVS 2.4.1 |
| ไฟล์ต่อ archive run | 10 (free) / 24 (paid) | ไฟล์ | `syncBatchLimit()` | ตัดที่งบ subrequest | E17 |
| Archive ต่อวัน | 960 (free) / 2,304 (paid) | ไฟล์ | 10 หรือ 24 ไฟล์ x 96 รอบ (cron ทุก 15 นาที) | ไม่มีผลข้างเคียง | E17 |
| ลบต่อคำขอ purge | 900 | key | `handlePurge` | ตัดที่ 900 | E17 |
| ลบไฟล์ Drive ต่อคำขอ | 100 สำหรับ `deleteIds`, 25 สำหรับ `cleanup` | id / ไฟล์ | `handleSync` | ตัดที่เพดาน | E17 |
| งบ subrequest ต่อ invocation | 50 | ครั้ง | แพลตฟอร์ม (วัดด้วย `/api/limits`) | Google ปฏิเสธ | E10, E17 |
| CPU ต่อ invocation | 10 | ms | แพลตฟอร์ม free plan | invocation ถูกตัด | C-01, E9 |
| คำขอต่อวันของบัญชี | 100,000 | ครั้ง | แพลตฟอร์ม free plan | ระบบหยุดรับ | C-01, E11 |

ตัวเลขที่ผูกกับการออกแบบนี้: การเปิดอัลบั้มครั้งแรกใช้ 5 คำขอ (เดิม 17) และหน้าละ 15 ภาพใช้ 4 คำขอ
(E11, E8) ส่วน CPU ของ `/api/page` วัดได้ median 4.0 ms และ p90 8.0 ms (E9) ซึ่งยังต่ำกว่าเพดาน
10 ms แต่ไม่มาก จึงต้องคงเพดานไบต์ไว้

## 8. CORS และ Security Headers

### 8.1 CORS

`cors()` ใน `src/worker.js` ใส่ค่าชุดเดียวกันให้ทุกคำตอบ JSON และทุกคำตอบของ `/api/page`
ส่วน `/i/<key>` ใส่เฉพาะ `access-control-allow-origin`
| Header | ค่า | หมายเหตุ |
| --- | --- | --- |
| `access-control-allow-origin` | `*` | อัลบั้มเป็นแบบกึ่งสาธารณะ และไม่ได้ใช้คุกกี้ จึงไม่ต้องส่ง credential |
| `access-control-allow-methods` | `GET,POST,OPTIONS` | ไม่มี PUT, PATCH, DELETE ในสัญญานี้ |
| `access-control-allow-headers` | `content-type` | header ของผู้ดูแล (`x-sync-token`, `x-purge-token`) ไม่อยู่ในรายการ |

ผลที่ตามมาที่ต้องรู้: เครื่องมือของผู้ดูแลต้องเรียกด้วย curl หรือสคริปต์ ไม่ใช่จากหน้าเว็บเบราว์เซอร์
เพราะ preflight ที่พยายามส่ง `x-sync-token` จะไม่ผ่านรายการ allow-headers (E17) นี่เป็นผลข้างเคียง
ที่ยอมรับได้ เพราะไม่มีหน้าจอผู้ดูแลในผลิตภัณฑ์ (ดู [UI-WIREFRAMES](UI-WIREFRAMES.md) หัวข้อ 3)

### 8.2 Security headers

`withSecurity()` ครอบทุกคำตอบของ Worker รวมถึง error และ 404 ส่วน static asset ใช้ `public/_headers`
เพราะไม่ผ่าน Worker
| Header | ค่า | เหตุผล | หลักฐาน |
| --- | --- | --- | --- |
| `content-security-policy` | `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob: https:; media-src 'self' blob: https:; connect-src 'self'; worker-src 'self' blob:; manifest-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'` | เอกสารไม่มี inline script จึงใช้ `script-src 'self'` ได้ ส่วน `img-src https:` เปิดไว้เพราะ `PUBLIC_MEDIA_BASE` อาจชี้ไปที่ custom domain ของ R2 | E17, E5 |
| `x-content-type-options` | `nosniff` | ไฟล์ที่อัปโหลดถูกเสิร์ฟตามชนิดที่บันทึกไว้ ไม่ให้เบราว์เซอร์เดาเอง | E5 |
| `referrer-policy` | `strict-origin-when-cross-origin` | รหัสงานอยู่ใน query string จึงห้ามส่ง URL เต็มออกไปนอกโดเมน | E5 |
| `x-frame-options` | `DENY` | เจตนาเดียวกับ `frame-ancestors 'none'` สำหรับเบราว์เซอร์เก่า | E5 |
| `permissions-policy` | `camera=(self), microphone=(self), geolocation=()` | ต้องใช้กล้องและไมโครโฟน ไม่ต้องใช้ตำแหน่ง | E5 |
| `strict-transport-security` | `max-age=31536000; includeSubDomains` | อัลบั้มเป็น HTTPS เท่านั้น | E5 |

ผลข้างเคียงที่ตรวจแล้ว: CSP ไม่ทำให้เกิด `securitypolicyviolation` ขณะใช้ทั้งสามแท็บ และฟอนต์ยัง
โหลดได้ (scenario `CSP` ใน `scripts/venue_sim_test.mjs`, E5) หลักฐานสถานะ: TC-11

### 8.3 นโยบาย cache ของแต่ละคำตอบ

การระบุ cache อย่างชัดเจนทุกคำตอบเป็นบทเรียนจากของจริง: เมื่อไม่ระบุ เบราว์เซอร์เดาว่า cache ได้
และแขกที่เพิ่งอัปโหลดเห็นรายการเก่ากลับมา (E17)
| ปลายทาง | Cache-Control | เหตุผล |
| --- | --- | --- |
| `/api/config` | `public, max-age=600` | เปลี่ยนเฉพาะตอน deploy |
| `/api/upload` | `no-store` | ผลของการเขียนต้องไม่ถูกใช้ซ้ำ |
| `/api/list` | `no-store` | รายการเปลี่ยนทุกครั้งที่มีคนอัปโหลด |
| `/api/page` | `public, max-age=31536000, immutable` | URL บอก key อยู่ในตัว และภาพย่อไม่เปลี่ยน |
| `/api/sync`, `/api/purge`, `/api/limits` | `no-store` | คำสั่งของผู้ดูแล |
| `/i/<key>` | `public, max-age=31536000, immutable` | วัตถุไม่ถูกเขียนทับ (create-only) |

### 8.4 มาตรฐาน HTTP ที่อ้างอิงและส่วนเบี่ยงเบน

ตารางนี้ตรวจสัญญากับ RFC 9110 (HTTP semantics), RFC 9111 (caching), RFC 4918 (WebDAV) และ Fetch Standard ไม่ใช่กับความเคยชินของเฟรมเวิร์ก

| เรื่อง | มาตรฐาน | สิ่งที่มาตรฐานกำหนด | ระบบนี้ทำ | สถานะ |
| --- | --- | --- | --- | --- |
| `206` และ `416` | RFC 9110 §14, §15.3.7 | ผู้ให้บริการอาจไม่รองรับ Range และตอบ `200` ทั้งไฟล์ หรือตอบ `206` เมื่อขอช่วงเดียว และตอบ `416` พร้อม `Content-Range: bytes */size` เมื่อช่วงเกินขนาด | รองรับช่วงเดียวบน `/i/<key>` ตอบ `206` พร้อม `Content-Range` และ `Accept-Ranges: bytes`; ช่วงเกินขนาดได้ `416` พร้อม `bytes */size` | ตรงมาตรฐาน |
| หลายช่วงในคำขอเดียว | RFC 9110 §14.2 | ผู้ให้บริการอาจเพิกเฉยต่อ `Range` ที่ซับซ้อนและตอบ `200` ทั้งไฟล์ | `Range` ที่ซับซ้อนหรือผิดรูปแบบถูกเพิกเฉย และตอบ `200` ทั้งไฟล์ | ตรงมาตรฐาน (แก้ 24 พ.ย. 2569) |
| `If-None-Match: *` ล้มเหลว | RFC 9110 §13.1.1, §15.5.10 | เงื่อนไขไม่เป็นจริงบน method ที่เขียนข้อมูล ควรตอบ `412 Precondition Failed` | ตอบ `412 Precondition Failed` และไคลเอนต์ถือว่า "มีอยู่แล้ว" | ตรงมาตรฐาน (แก้เมื่อ 24 พ.ย. 2569) |
| `411` | RFC 9110 §15.5.4 | คำขอที่ไม่มี `Content-Length` และไม่ได้ส่งแบบ chunked ควรถูกปฏิเสธ | อัปโหลดที่ไม่มี `content-length` ได้ `411` | ตรงมาตรฐาน |
| `413` | RFC 9110 §15.5.5 | เนื้อหาคำขอใหญ่เกินเพดานที่กำหนด | เกิน 12 MB (ภาพ) หรือ 80 MB (วิดีโอ) ได้ `413` | ตรงมาตรฐาน |
| `415` | RFC 9110 §15.5.6 | ชนิดสื่อไม่รองรับ | ไบต์แรกไม่ตรงกับชนิดที่ประกาศได้ `415` | ตรงมาตรฐาน |
| `429` | RFC 9110 §15.5.30 | ถูกจำกัดอัตรา ควรมี `Retry-After` | ตอบ `429` พร้อม `retry-after: 60` | ตรงมาตรฐาน |
| `507` | RFC 4918 §11.5 (WebDAV) | พื้นที่ผู้ให้บริการไม่พอ | ใช้กับพื้นที่ภาพเต็มและงบวิดีโอเต็ม | นอกแกน HTTP แต่จดทะเบียนและใช้กันแพร่หลาย (F-03) |
| `204` preflight | Fetch Standard | `OPTIONS` ตอบ `204` พร้อม `Access-Control-Allow-Methods` และ `Allow-Headers` | ตอบ `204` และ `allow-headers: content-type` เท่านั้น | จำกัดโดยเจตนา (F-04) |
| `Cache-Control` | RFC 9111 §5.2 | `immutable` และ `no-store` มีความหมายเฉพาะ | `/i/` และ `/api/page` ใช้ `immutable`; API ที่เปลี่ยนตามเวลาใช้ `no-store` | ตรงมาตรฐาน |
| static assets | RFC 9111 | ต้องระบุ `Cache-Control` เองหากต้องการอายุ cache ที่แน่นอน | `public/_headers`: JS/CSS/`sw.js` revalidate, `/art/*` และ `/fonts/*` immutable | ตรงมาตรฐาน (F-05 ปิดแล้ว) |

### 8.5 ช่องว่างที่พบจากการตรวจมาตรฐาน

| รหัสประเด็น | เรื่อง | ระดับ | ผลกระทบ | ข้อเสนอ |
| --- | --- | --- | --- | --- |
| F-01 (ปิดแล้ว) | เดิมตอบ `409` เมื่อ `If-None-Match` ไม่ผ่าน ซึ่งRFC 9110 กำหนดให้เป็น `412` | Material | ไคลเอนต์มาตรฐานอาจตีความต่างจากไคลเอนต์ของเรา | เปลี่ยนเป็น `412` พร้อม `precondition_failed`, ปรับไคลเอนต์ และ S05 คาด 412 (24 พ.ย. 2569) |
| F-02 (ปิดแล้ว) | `Range` หลายช่วงเคยได้ `400` | Cosmetic | ไม่มีผลกับเบราว์เซอร์ | เปลี่ยนเป็นเพิกเฉยและตอบ `200` ทั้งไฟล์ (24 พ.ย. 2569) |
| F-03 | `507` เป็นรหัส WebDAV | Cosmetic | ไม่มีผลกับเบราว์เซอร์ แต่ผู้ตรวจอาจถามถึงความถูกต้อง | คงไว้เพราะสื่อความหมาย "พื้นที่เต็ม" ตรงกว่า `503` |
| F-04 | `Allow-Headers` ไม่รวม token ผู้ดูแล | Cosmetic | เครื่องมือผู้ดูแลต้องใช้ curl ไม่ใช่หน้าเว็บ | คงไว้ตามเจตนาและเขียนใน runbook |
| F-05 (ปิดแล้ว) | static assets ไม่ได้ตั้ง `Cache-Control` | Material | เอกสารอาจอ้างว่า cache หนึ่งปีทั้งที่ไม่มี header | เพิ่ม `Cache-Control` ใน `_headers` แล้ว (24 พ.ย. 2569) |
| F-06 (ปิดแล้ว) | ไม่มีมาตรการกันการเดารหัสงานหรือ token | High | เดารหัสได้ไม่จำกัด (พบ 400 ครั้งผิด ไม่มี 429) | เพิ่มตัวนับ failed auth 30 ครั้ง/5 นาทีต่อ IP, บล็อก 300 วินาที, และเทียบ token แบบ constant-time (24 พ.ย. 2569) |
| F-07 (ปิดแล้ว) | cursor ที่ใช้ไม่ได้คืนหน้าว่าง | Medium | แขกอาจเห็นอัลบั้มว่างจนกว่าจะโหลดใหม่ | `handleList` ถือว่า empty page + cursor คือ cursor เก่า แล้วคืนหน้าแรกหนึ่งครั้ง |
| F-08 (ปิดแล้ว) | เพดานชื่อนับ attempt ที่ล้มเหลว | Medium | retry ที่ได้ 412 ทำให้โควตาวันหมดเร็ว | reserve ก่อนเขียน และคืนสิทธิ์เมื่อ 412/507 |

รายละเอียดการตรวจและแหล่งอ้างอิงอยู่ใน `.qa/reports/web_fundamentals_review_20261124.md`

## 9. ข้อสังเกตและความไม่ตรงกันที่พบ
| ประเด็น | รายละเอียด | ระดับ | ข้อเสนอ |
| --- | --- | --- | --- |
| `/api/limits` ในกรณีศึกษา | §6.4 ระบุสิทธิ์เป็น "รหัสงาน" แต่ `handleLimits()` บังคับ `x-sync-token` | Cosmetic | แก้ตารางในกรณีศึกษา เอกสารนี้ยึดโค้ด |
| `/api/sync` และ 405 | §6.4 ระบุ 405 แต่ `handleSync()` ไม่ตรวจ method | Cosmetic | ถ้าต้องการ 405 ต้องเพิ่มการตรวจ method ในโค้ดก่อน แล้วจึงเพิ่มในเอกสาร |
| CORS กับ header ผู้ดูแล | `x-sync-token` และ `x-purge-token` ไม่อยู่ใน allow-headers | Cosmetic | คงไว้ตามเจตนา (ไม่มีหน้าจอผู้ดูแล) แต่ควรเขียนใน runbook ว่าให้ใช้ curl |
| งบอ่านไม่ครอบคลุม `/i/<key>` | ไบต์ของสื่อไม่ถูกนับใน 40,000 ครั้งต่อวัน | Material | ถ้าจะปิด ต้องเพิ่มตัวนับต่อภาพซึ่งเพิ่ม latency ทุกภาพย่อ (ระบุไว้ใน SECURITY.md) |
| `content-length` บังคับ | คำขอที่ส่งแบบ chunked ไม่มี `content-length` จึงได้ 411 | Cosmetic | คงไว้ เพราะไคลเอนต์เป็นเบราว์เซอร์ที่ส่งความยาวเสมอ |

## 10. References
| เอกสารหรือไฟล์ | ความสัมพันธ์ |
| --- | --- |
| [DOCUMENT-PLAN](../DOCUMENT-PLAN.md) | รหัสเอกสาร ตัวเลขที่ต้องใช้ตรงกัน และนิยามรหัสหลักฐาน |
| [UI-WIREFRAMES](UI-WIREFRAMES.md) | หน้าจอที่เรียกปลายทางเหล่านี้ และข้อความที่แสดงเมื่อผิดพลาด |
| [ADR](ADR.md) | เหตุผลของเพดานและพฤติกรรมที่สัญญานี้กำหนด |
| [SECURITY](../SECURITY.md) | header, การตรวจไฟล์, ตัวจำกัด และช่องว่างที่ยอมรับ |
| [DATA-MODEL](../03-modeling/DATA-MODEL.md) | key และ metadata ที่ปลายทางอ่านเขียน |
| [C4-ARCHITECTURE](../03-modeling/C4-ARCHITECTURE.md) | องค์ประกอบที่ถือความลับและเพดาน |
| [RETENTION](../RETENTION.md) | สองนาฬิกาที่ทำให้เกิด 410 สองแบบ |
| `src/worker.js` | แหล่งจริงของทุกสถานะ พารามิเตอร์ และเพดาน (E17) |
| `src/lib.js` | `SUFFIX`, `parseKey`, `mediaUrl`, `parseRange`, `groupObjects` (E17) |
| `wrangler.toml` | binding, cron และค่าเริ่มต้นของเพดาน (E18) |
| `docs/postman/wedding-album.postman_collection.json` | ชุดคำขอที่ใช้เรียกปลายทางเหล่านี้ด้วยมือ |

