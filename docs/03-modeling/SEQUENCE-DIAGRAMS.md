# ไดอะแกรมลำดับ (Sequence Diagrams): shared-album

> ลำดับข้อความระหว่างเบราว์เซอร์ของแขก Worker พื้นที่เก็บ และผู้ให้บริการภายนอก สำหรับห้า
> เส้นทางหลักของระบบ แสดงทั้งทางสำเร็จและทางผิดพลาด พร้อมจำนวนคำขอที่วัดได้ของแต่ละเส้นทาง

## 1. Document Control
| หัวข้อ | รายละเอียด |
| --- | --- |
| ชื่อเอกสาร | ไดอะแกรมลำดับ (Sequence Diagrams) |
| เวอร์ชัน | 1.0 |
| วันที่จัดทำ | 25 พฤศจิกายน 2569 |
| ผู้จัดทำ | Business Analyst / System Analyst (เจ้าของผลงาน) |
| ผู้อนุมัติ | เจ้าภาพ (Product Owner, SH-01) รอลงนาม |
| สถานะ | ฉบับสมบูรณ์ 1.0 |
| เอกสารที่เกี่ยวข้อง | [PROCESS-FLOWS](PROCESS-FLOWS.md), [C4-ARCHITECTURE](C4-ARCHITECTURE.md), [DATA-MODEL](DATA-MODEL.md), [DFD-PRIVACY](DFD-PRIVACY.md), [API-CONTRACT](../04-design/API-CONTRACT.md), [SRS](../02-requirements/SRS.md) |

## 2. Purpose และ Scope

เอกสารนี้ตอบคำถามว่า "เมื่อแขกทำสิ่งหนึ่ง คำขอไหลจากหน้าจอไปยัง Worker ไปยังพื้นที่เก็บ
อย่างไร ใครเป็นคนตอบ ใช้กี่คำขอ และเมื่อผิดพลาดแขกเห็นอะไร"

ขอบเขต: ลำดับข้อความห้าเส้นทาง SEQ-01 ถึง SEQ-05 ครอบคลุมทุกคำขอที่เข้า Worker ในเส้นทางนั้น
รวมถึงทางผิดพลาดที่มีรหัสสถานะและการถอยกลับที่โค้ดทำจริง

นอกขอบเขต: แบบจำลองกระบวนการระดับบทบาท (อยู่ใน [PROCESS-FLOWS](PROCESS-FLOWS.md)),
สัญญา API ฉบับเต็ม (อยู่ใน [API-CONTRACT](../04-design/API-CONTRACT.md)), โครงสร้าง key
(อยู่ใน [DATA-MODEL](DATA-MODEL.md)) และการวิเคราะห์ข้อมูลส่วนบุคคล
(อยู่ใน [DFD-PRIVACY](DFD-PRIVACY.md))

## 3. วิธีอ่านเอกสาร

### 3.1 ผู้ร่วมในไดอะแกรม
| ชื่อย่อ | องค์ประกอบจริง | บทบาทในเส้นทาง | หลักฐาน |
| --- | --- | --- | --- |
| GUEST | เบราว์เซอร์ของแขก (app.js, queue.js, Canvas 2D, IndexedDB, service worker) | เตรียมไฟล์ วาดหน้า และถือคิวออฟไลน์ ไม่มีบัญชีและไม่มีคุกกี้ | E17, E5 |
| WORKER | Cloudflare Worker `src/worker.js` | จุดเดียวที่ถือความลับ เพดานคำขอ และกฎการเข้าถึง | E17 |
| R2 | bucket `shared-album-media` binding `BUCKET` | เก็บสื่อ marker ของ archive และ state ของรอบล่าสุด | E17, E18 |
| LOCK | Durable Object `SyncLock` | mutex ของงาน archive พร้อม TTL 900 วินาที | E17, E18 |
| GUARD | Durable Object `UploadGuard` | อัตราต่อ IP งบอ่านต่อวัน และงบวิดีโอต่ออัลบั้ม | E17, E5 |
| CRON | Cloudflare cron trigger `*/15 * * * *` | เรียก archive โดยไม่มีคนกด และเงียบเมื่อยังไม่ตั้ง config | E18 |
| DRIVE | Google Drive API scope `drive.file` | ปลายทางของสำเนา ไม่ใช่ที่อ่านของแขก | E17, E10 |

### 3.2 สัญลักษณ์และกติกา

- `->>` คือคำขอหรือการเรียก และ `-->>` คือคำตอบ
- `alt` และ `else` คือทางแยกที่โค้ดเลือกจริง ไม่ใช่ทางเลือกเชิงสมมติ และ `opt` คือทางเลือกที่มีเงื่อนไข
- Static assets ที่ตกผ่าน Worker ไปที่ binding `ASSETS` ไม่นับเป็น Worker request (E11) จึงไม่ถูกนับในตารางจำนวนคำขอ
- หมายเลขขั้นในตารางเป็นของตารางเอง ไม่ผูกกับจำนวนลูกศรในภาพ เพราะหนึ่งขั้นของตารางอาจกินหลายลูกศร
- รหัส E1 ถึง E19 อ้างตาม [DOCUMENT-PLAN](../DOCUMENT-PLAN.md) หัวข้อ 6 และรหัส FR, NFR, UC, BR อ้างตามหัวข้อ 4 ของไฟล์เดียวกัน
- ตัวเลขทุกตัวในเอกสารนี้อ้างไฟล์ต้นทาง ไม่มีการประมาณเพิ่ม

### 3.3 ตารางสรุปห้าเส้นทาง
| รหัส | เส้นทาง | UC | ผู้ร่วมหลัก | คำขอที่เข้า Worker (ครั้ง) | ทางสำเร็จ | ทางผิดพลาดหลัก |
| --- | --- | --- | --- | --- | --- | --- |
| SEQ-01 | เปิดอัลบั้มครั้งแรก | UC-01 | GUEST, WORKER, R2 | 5 | config 1, list 1, bundle 3 | 403, 410, 429 |
| SEQ-02 | อัปโหลดภาพหนึ่งภาพ | UC-03 | GUEST, WORKER, GUARD, R2 | 2 | 200 พร้อม key และ url | 412, 413, 415, 429, 507 |
| SEQ-03 | เปิดหน้าอัลบั้ม 15 ภาพ | UC-04 | GUEST, WORKER, R2 | 4 | 15 ภาพจาก 4 คำขอ | 429 และถอยกลับเป็น `/i/` ทีละภาพ |
| SEQ-04 | สร้างและดาวน์โหลดการ์ด | UC-06 | GUEST | 0 | PNG 1240x1748 | ฟอนต์ถูกบล็อก, share ถูกปฏิเสธ |
| SEQ-05 | Archive ไป Drive หนึ่งรอบ | UC-07 | CRON, WORKER, LOCK, R2, DRIVE | 24 ไฟล์ | marker `synced/` ครบทุกไฟล์ | lock ไม่ว่าง, token หมดอายุ, เพดาน 24 ไฟล์ |

SEQ-04 ไม่มีคำขอที่เข้า Worker เพราะการ์ดวาดบน Canvas 2D ในเครื่อง และไฟล์ตกแต่งเป็นการ์ด
เป็น static asset ที่โหลดผ่าน `ASSETS` (E17) ตัวเลข 0 ในตารางจึงหมายถึง "หลังโหลด shell แล้ว"

## 4. SEQ-01 เปิดอัลบั้มครั้งแรก

### 4.1 แผนภาพ

```mermaid
sequenceDiagram
  participant G as เบราว์เซอร์แขก
  participant W as Worker
  participant R as R2

  G->>G: paintCachedCover อ่าน cover_cache จาก localStorage
  G->>W: GET /api/config?e=CODE
  alt รหัสงานถูกและยังไม่ถึง EXPIRES_AT
    W-->>G: 200 JSON title, names, date, canUpload, maxPhotoMb, maxVideoMb
    G->>G: name gate ตรวจชื่อและปลดล็อกปุ่ม
    G->>G: เขียน cover_cache ลง localStorage
    G->>W: GET /api/list?e=CODE
    W->>R: list prefix m/ limit 180 include customMetadata
    R-->>W: objects, cursor, truncated
    W->>W: groupObjects รวมต้นฉบับ ภาพย่อ และ poster เป็นรายการเดียว
    alt งบอ่านรายวันไม่เหลือ
      W-->>G: 429 too_busy พร้อม retry-after 60
    else ปกติ
      W-->>G: 200 items, cursor, count
    end
    loop ทุกชุด 8 key จนครบภาพในหน้าแรก
      G->>W: GET /api/page?e=CODE&k=key1,...,key8
      W->>R: get หลาย key พร้อมกัน
      R-->>W: ไบต์ของภาพย่อ
      W-->>G: 200 multipart/mixed ภายในงบ 620 KB
    end
    G->>G: splitParts แยก blob ตาม x-key แล้ววาดไทล์
    opt ภาพย่อบางส่วนไม่กลับมาในชุด
      G->>W: GET /i/key ที่ยังขาด
      W->>R: get วัตถุเดี่ยว
      W-->>G: 200 ไบต์ภาพ หรือ 404
    end
  else รหัสงานผิดหรือไม่ส่งมา
    W-->>G: 403 bad_code
  else ถึง EXPIRES_AT แล้ว
    W-->>G: 410 expired
  end
```

### 4.2 ขั้นตอนและทางผิดพลาด
| ขั้น | คำขอหรือการกระทำ | ทางผิดพลาด | รหัสสถานะหรือพฤติกรรม | หลักฐาน |
| --- | --- | --- | --- | --- |
| 1 | อ่าน `cover_cache` ใน localStorage ก่อนยิงคำขอ | ไม่มี cache หรืออยู่ใน private mode | ไม่มีคำขอ วาดชื่อเมื่อ config มาถึง | E17 |
| 2 | `GET /api/config` | รหัสงานผิด, ถึงวันปิด, Worker โยน exception | 403 `bad_code`, 410 `expired`, 500 `server_error` | E17, E5 |
| 3 | name gate ตรวจชื่อก่อนปลดล็อก | ชื่อว่าง ตัวเลขล้วน หรือมีสัญลักษณ์ | ปุ่มยังปิดและบอกเหตุผล ไม่มีคำขอ | E16, BR-01 |
| 4 | เขียน `cover_cache` | localStorage ใช้ไม่ได้ | ข้ามการเขียน หน้าใช้งานได้ปกติ | E17 |
| 5 | `GET /api/list` | งบอ่านรายวันหมด, cursor เก่าใช้ไม่ได้ | 429 `too_busy` พร้อม `retry-after`, หรือเริ่มหน้าแรกใหม่เมื่อ cursor ใช้ไม่ได้ | E17, E5 |
| 6 | `groupObjects` ฝั่ง Worker | variant มาไม่ครบ | ซ่อนรายการนั้น ไม่แสดงไทล์แตก | E17, E1 |
| 7 | `GET /api/page` ชุดละ 8 key | ไม่มี key, ส่ง key เกิน 1,400 ตัวอักษร, งบอ่านหมด | 400 `no_keys`, 413 `too_many`, 429 `too_busy` | E17 |
| 8 | `splitParts` ฝั่งเบราว์เซอร์ | อ่าน boundary ไม่ได้หรือชุดว่าง | นับเป็นความล้มเหลว และหลังสองครั้งปิด bundle แล้วกลับไป `/i/` ทีละภาพ | E17 |
| 9 | `GET /i/<key>` สำหรับภาพที่ขาด | key ไม่มีจริง | 404 และไทล์นั้นว่าง ไม่ล้มทั้งหน้า | E17 |

### 4.3 จำนวนคำขอ
| การกระทำ | คำขอ (ครั้ง) | องค์ประกอบ | หลักฐาน |
| --- | --- | --- | --- |
| เปิดอัลบั้มครั้งแรก | 5 | config 1, list 1, bundle 3 | E11, E8 |
| เปิดซ้ำจากเครื่องเดิม | 1 | list เท่านั้น เพราะ bundle ถูก cache แบบ immutable หนึ่งปี | E11, E17 |

จำนวน 3 ชุดสำหรับภาพ 15 ภาพไม่ใช่ 2 ชุดเพราะ `BUNDLE_MAX` เท่ากับ 8 แต่ Worker ตัดชุดที่
งบไบต์ 620 KB ต่อคำตอบ และฝั่งไคลเอนต์ขอซ้ำเฉพาะภาพที่ยังไม่มา (E17) ชุดที่สามจึงมีขนาดเล็ก

## 5. SEQ-02 อัปโหลดภาพหนึ่งภาพ

### 5.1 แผนภาพ

```mermaid
sequenceDiagram
  participant G as เบราว์เซอร์แขก
  participant W as Worker
  participant U as UploadGuard
  participant R as R2

  G->>G: prepPhoto ถอดรหัส HEIC เป็น JPEG เมื่อเบราว์เซอร์อ่านไม่ได้
  G->>G: ย่อด้านยาว 2048 หรือ 1600 px และเข้ารหัสใหม่
  G->>G: ตัด EXIF และ GPS ด้วย stripJpegMeta หรือการเข้ารหัสใหม่
  G->>G: สร้างภาพย่อ 360 px
  G->>G: แขกตรวจในแถบตรวจก่อนส่ง ยังไม่มีอะไรถูกส่ง
  G->>W: POST /api/upload?e&id&kind=photo&ext=jpg&name
  W->>W: expired, authOk, uploadClosed, kind, id, ext, content-type, content-length
  alt ชนิดที่ประกาศไม่ใช่ภาพหรือวิดีโอ
    W-->>G: 415 bad_type
  else ไม่มี content-length
    W-->>G: 411 length_required
  else ใหญ่เกินเพดานของชนิดนั้น
    W-->>G: 413 too_large พร้อม limitBytes
  else ผ่านการตรวจหัวข้อ
    W->>W: sniffBody อ่าน 32 ไบต์แรกด้วย tee และไม่บัฟเฟอร์ทั้งไฟล์
    alt ชนิดจริงไม่ตรงกับ kind
      W-->>G: 415 bad_type พร้อม sniffed
    else ชนิดจริงถูก
      W->>U: POST /check ip, max 2000, windowS 300
      alt เกินอัตรา
        U-->>W: 429
        W-->>G: 429 too_fast พร้อม retry-after 60
      else อยู่ในอัตรา
        W->>U: POST /check op videoRoom size เมื่อ kind เป็น video
        alt kind เป็น video และงบไม่พอ
          U-->>W: 507
          W-->>G: 507 video_full พร้อม limitMb 4000
        else งบพอหรือเป็นภาพ
          W->>R: put m/id.ext with onlyIf if-none-match *
          alt key มีอยู่แล้ว
            R-->>W: null
            W-->>G: 412 precondition_failed
          else เขียนสำเร็จ
            R-->>W: object พร้อม etag
            W-->>G: 200 ok, key, url
            opt kind เป็น video
              W->>U: POST /check op addVideo size
            end
          end
        end
      end
    end
  end
  G->>W: POST /api/upload kind=thumb หรือ kind=poster
  W-->>G: 200 ok หรือรหัสผิดพลาดชุดเดียวกับต้นฉบับ
```

### 5.2 ขั้นตอนและทางผิดพลาด
| ขั้น | คำขอหรือการกระทำ | ทางผิดพลาด | รหัสสถานะหรือพฤติกรรม | หลักฐาน |
| --- | --- | --- | --- | --- |
| 1 | `prepPhoto` ถอดรหัสไฟล์ | HEIC ที่แปลงไม่ได้ หรือไฟล์ที่เบราว์เซอร์อ่านไม่ได้ | ปฏิเสธบนเครื่องพร้อมข้อความ ไม่มีคำขอ | E17, E1 |
| 2 | ย่อและเข้ารหัสใหม่ | ไฟล์ที่ย่อแล้วใหญ่กว่าเดิม | คงไฟล์เดิมไว้เพราะ Safety net ในโค้ด | E17 |
| 3 | ตัด EXIF และ GPS | ไฟล์ที่ถอด metadata ไม่ได้ | ใช้ไฟล์ที่เข้ารหัสใหม่ ซึ่งไม่มี metadata ติดมา | E5, NFR-08 |
| 4 | `POST /api/upload` ต้นฉบับ | หมดอายุ, รหัสงานผิด, ปิดรับส่ง, kind หรือ id หรือ ext ผิด | 410 `expired`, 403 `bad_code`, 410 `upload_closed`, 400 `bad_kind` หรือ `bad_id` หรือ `bad_ext` | E17 |
| 5 | ตรวจหัวข้อคำขอ | content-type ไม่ใช่ image หรือ video, ไม่มี content-length | 415 `bad_type`, 411 `length_required` | E5, E17 |
| 6 | ตรวจขนาดจาก content-length | ภาพเกิน 12 MB หรือวิดีโอเกิน 80 MB | 413 `too_large` พร้อม `limitBytes` | E18 |
| 7 | `sniffBody` 32 ไบต์แรก | ไบต์จริงไม่ตรงกับ kind เช่น txt ที่เปลี่ยนนามสกุล | 415 `bad_type` พร้อม `sniffed` และไม่เขียนอะไรลง R2 | E5, NFR-07 |
| 8 | `allowUpload` ผ่าน GUARD | เกิน 2,000 ครั้งต่อ 5 นาทีต่อ IP หรือ GUARD ล้ม | 429 `too_fast` พร้อม `retry-after` 60, หรือ fail-open เมื่อ GUARD ล้ม | E5, E8 |
| 9 | `BUCKET.put` แบบ create-only | key ซ้ำเพราะแขกอื่นถือ id เดียวกัน | 412 `precondition_failed` และไคลเอนต์ถือว่ามีอยู่แล้ว ไม่ส่งซ้ำ | E17, NFR-06 |
| 10 | `BUCKET.put` เมื่อบัญชีเต็ม | R2 ปฏิเสธเพราะไม่มีพื้นที่ | 507 `storage_full` ไม่ใช่ 412 เพราะไม่ใช่ id ซ้ำ | E17 |
| 11 | `POST /api/upload` ภาพย่อหรือ poster | ชนิดไม่ตรงกับรายการของ `kind=thumb` หรือ `kind=poster` | 415 `bad_type` | E17 |
| 12 | งบวิดีโอ `videoRoom` ก่อนเขียน | งบ 4,000 MB ไม่พอสำหรับไฟล์นี้ | 507 `video_full` และภาพยังอัปโหลดได้ตามปกติ | E5, E8 |
| 13 | เน็ตหลุดกลางอัปโหลด | คำขอไม่จบหรือ timeout | ไฟล์ยังอยู่ในคิว IndexedDB และส่งซ้ำด้วย id เดิม ทำให้ไม่เกิดภาพซ้ำ | E12, FR-13 |

### 5.3 จำนวนคำขอ
| การกระทำ | คำขอ (ครั้ง) | องค์ประกอบ | หลักฐาน |
| --- | --- | --- | --- |
| อัปโหลดภาพ 1 ภาพ | 2 | ต้นฉบับ 1 และภาพย่อ 1 | E11 |
| อัปโหลดคลิป 1 ไฟล์ | 2 | คลิป 1 และ poster 1 | E11 |

สองคำขอไม่ใช่หนึ่งเพราะภาพย่อถูกส่งแยก เพื่อให้การ์ดภาพในหน้าอัลบั้มไม่ต้องดาวน์โหลด
ต้นฉบับ (E17) ถ้าคำขอที่สองล้มเหลว ต้นฉบับยังอยู่ และ `groupObjects` จะซ่อนรายการที่ยังมา
ไม่ครบจนกว่าจะครบ (E1)

## 6. SEQ-03 เปิดหน้าอัลบั้ม 15 ภาพ

### 6.1 แผนภาพ

```mermaid
sequenceDiagram
  participant G as เบราว์เซอร์แขก
  participant W as Worker
  participant R as R2

  G->>W: GET /api/list?e=CODE หรือพร้อม cursor
  W->>R: list prefix m/ limit 180 include customMetadata
  R-->>W: objects หนึ่งหน้า ประมาณ 60 ภาพ
  W->>W: groupObjects
  alt งบอ่านรายวันหมด
    W-->>G: 429 too_busy
  else ปกติ
    W-->>G: 200 items, cursor, count
  end
  G->>G: เก็บ items เป็น buffer และแสดง 15 ภาพแรก
  loop ขอภาพย่อชุดละไม่เกิน 8 key
    G->>W: GET /api/page?e=CODE&k=key1,...,key8
    W->>R: get หลาย key พร้อมกัน
    R-->>W: ไบต์ของภาพย่อแต่ละ key
    W->>W: ตัดส่วนที่เกิน 200 KB ต่อส่วน และหยุดเมื่อรวมเกิน 620 KB
    W-->>G: 200 multipart/mixed หนึ่งคำตอบ
    G->>G: splitParts แล้วสร้าง blob URL ต่อไทล์
  end
  opt ภาพย่อบางส่วนยังขาดหลังสี่รอบ
    G->>W: GET /i/key ทีละภาพ
    W-->>G: 200 หรือ 404
  end
  alt bundle ล้มเหลวสองครั้ง
    G->>G: ปิด bundle แล้วใช้ /i/ ทีละภาพตลอดหน้า
  else ปกติ
    G->>G: render ไทล์พร้อมชื่อแขกและเวลา
  end
  G->>G: กดโหลดเพิ่มเมื่อ buffer หมด จึงยิง list ใหม่หนึ่งครั้ง
```

### 6.2 ขั้นตอนและทางผิดพลาด
| ขั้น | คำขอหรือการกระทำ | ทางผิดพลาด | รหัสสถานะหรือพฤติกรรม | หลักฐาน |
| --- | --- | --- | --- | --- |
| 1 | `GET /api/list` หนึ่งครั้งต่อ buffer | งบอ่านหมด, cursor เก่า, Worker ล้ม | 429 `too_busy`, เริ่มหน้าแรกใหม่, 500 `server_error` | E17, E5 |
| 2 | `groupObjects` | ต้นฉบับมาแต่ภาพย่อยังไม่มา | ซ่อนรายการจนครบ ไม่แสดงไทล์แตก | E17, E1 |
| 3 | เลือก 15 ภาพแรกจาก buffer | buffer ว่าง | แสดงสถานะว่างแทน | E17 |
| 4 | `GET /api/page` ชุดละ 8 key | ไม่มี key, key ยาวเกิน 1,400 ตัวอักษร, งบอ่านหมด | 400 `no_keys`, 413 `too_many`, 429 `too_busy` | E17 |
| 5 | Worker ตัดชุดตามงบไบต์ | ส่วนใดส่วนหนึ่งเกิน 200 KB หรือรวมเกิน 620 KB | ส่วนนั้นไม่ถูกส่ง และไคลเอนต์ขอซ้ำเฉพาะที่ขาดในรอบถัดไป | E17 |
| 6 | `splitParts` ฝั่งเบราว์เซอร์ | boundary หายหรือชุดว่าง | throw และเมื่อล้มสองครั้งจะปิด bundle แล้วใช้ `/i/` ทีละภาพตลอดหน้า | E17 |
| 7 | `GET /i/<key>` สำหรับภาพที่ขาด | key ไม่มีจริง | 404 และไทล์นั้นว่าง | E17 |
| 8 | render ไทล์ | ภาพย่อมาช้า | แสดงชื่อแขกและเวลาไปก่อน แล้วเติมภาพเมื่อ blob พร้อม | E9, E6 |

### 6.3 จำนวนคำขอ
| การกระทำ | คำขอ (ครั้ง) | องค์ประกอบ | หลักฐาน |
| --- | --- | --- | --- |
| หน้า 15 ภาพ | 4 | list 1 และ bundle 3 | E11, E8 |
| เปิดซ้ำจากเครื่องเดิม | 1 | list เท่านั้น เพราะ `/api/page` เป็น immutable หนึ่งปี | E11, E17 |

หน้า 15 ภาพใช้ 4 คำขอแทน 15 คำขอ เพราะ `<img>` ขอทีละไฟล์ไม่ได้ แต่ `/api/page` รวมภาพย่อ
ไว้ในคำตอบเดียว (E11) ตัวเลข 4 นี้วัดจาก production และเป็นตัวเลขเดียวกับที่ [PROCESS-FLOWS](PROCESS-FLOWS.md)
หัวข้อ 7 ใช้ จึงอ้างร่วมกันได้

## 7. SEQ-04 สร้างและดาวน์โหลดการ์ดขอบคุณ

### 7.1 แผนภาพ

```mermaid
sequenceDiagram
  participant G as เบราว์เซอร์แขก

  G->>G: เปิดแท็บการ์ด ensureCard
  G->>G: โหลดกรอบการ์ดและภาพคู่จาก static assets ผ่าน ASSETS
  G->>G: document.fonts.load สี่น้ำหนักของ Sarabun
  alt ฟอนต์โหลดไม่ได้
    G->>G: วาดด้วยฟอนต์สำรอง ไม่ล้มการ์ด
  else ฟอนต์พร้อม
    G->>G: วัดเส้นข้อความด้วยฟอนต์จริง
  end
  G->>G: measureFrame หาพื้นที่ภาพจากกรอบที่เลือก
  G->>G: paintCard บน canvas 1240x1748
  G->>G: แขกเลือกกรอบหนึ่งในหก และภาษไทยหรืออังกฤษ
  G->>G: downloadCard เรียก toBlob เป็น image/png
  alt iOS และ navigator.canShare มี
    G->>G: navigator.share เปิด share sheet
    opt ผู้ใช้ยกเลิกหรือ share ล้มเหลว
      G->>G: เปิด blob URL ในแท็บใหม่และบอกให้กดค้างเพื่อบันทึก
    end
  else ไม่มี navigator.share หรือไม่ใช่ iOS
    G->>G: สร้าง anchor ที่มี download แล้วคลิก
    opt เบราว์เซอร์ในแอปแชทปฏิเสธการคลิก
      G->>G: ไม่มีไฟล์ถูกบันทึก และไม่มีข้อความล้มเหลวจากระบบ
    end
  end
```

### 7.2 ขั้นตอนและทางผิดพลาด
| ขั้น | คำขอหรือการกระทำ | ทางผิดพลาด | รหัสสถานะหรือพฤติกรรม | หลักฐาน |
| --- | --- | --- | --- | --- |
| 1 | เปิดแท็บการ์ดและโหลดไฟล์ตกแต่ง | ไฟล์ตกแต่งโหลดไม่ได้ | วาดการ์ดโดยไม่มีกรอบ แต่ยังได้ PNG | E17 |
| 2 | `document.fonts.load` สี่น้ำหนัก | ฟอนต์ถูกบล็อกหรือเครือข่ายล่ม | วาดด้วยฟอนต์สำรอง ข้อความอาจตัดบรรทัดต่างจากดีไซน์ | E17 |
| 3 | `measureFrame` | อ่านพื้นที่ภาพจากกรอบไม่ได้ | ใช้ค่าที่วัดได้จากเทมเพลตแทน | E17 |
| 4 | `paintCard` บน canvas 1240x1748 | `getContext` คืน null | ไม่วาด และปุ่มดาวน์โหลดไม่ทำงาน | E17 |
| 5 | เลือกกรอบหนึ่งในหกและภาษาหนึ่งในสอง | localStorage ใช้ไม่ได้ | ใช้ค่าเริ่มต้น f1 และภาษาไทย | E17, FR-11 |
| 6 | `toBlob` เป็น `image/png` | blob ว่าง | ไม่มีไฟล์ถูกดาวน์โหลด | E17 |
| 7 | `navigator.share` บน iOS | ผู้ใช้ยกเลิก หรือ canShare ปฏิเสธ | เปิด blob URL ในแท็บใหม่พร้อมข้อความให้กดค้างบันทึก | E17 |
| 8 | anchor `download` เมื่อไม่มี `navigator.share` | เบราว์เซอร์ในแอปแชทไม่รับคลิก | ไม่มีไฟล์ และไม่มีข้อความแจ้งจากระบบ | E17, E16 |

### 7.3 ข้อสังเกต

- การ์ดไม่มีคำขอที่เข้า Worker เลย เพราะทุกอย่างวาดในเครื่องจาก static assets (E17) จึงไม่มีรหัสสถานะในตารางนี้
- ขนาด 1240x1748 และกรอบหกแบบกับคำอวยพรหกชุดเป็นค่าคงที่ในโค้ด ไม่ใช่ค่าที่ผู้ใช้ตั้ง (E17, FR-11)
- ทางถอยสามชั้นตามลำดับคือ share sheet, blob URL ในแท็บใหม่, และ anchor `download` (E17) การมีสามชั้นเพราะเบราว์เซอร์ในแอปแชทแต่ละตัวรับวิธีต่างกัน (E16)

## 8. SEQ-05 Archive ไป Google Drive หนึ่งรอบ

### 8.1 แผนภาพ

```mermaid
sequenceDiagram
  participant C as Cron trigger
  participant W as Worker
  participant L as SyncLock
  participant R as R2
  participant D as Google Drive

  C->>W: scheduled ทุก 15 นาที
  alt ไม่มี DRIVE_FOLDER_ID หรือ refresh token
    W->>W: จบรอบ ไม่ยิงคำขอออกนอก
  else ตั้งค่าครบ
    W->>L: acquire ttl 900
    alt รอบก่อนยังถือ lock
      L-->>W: acquired false พร้อม remaining
      W->>W: skipped locked ไม่ทำงานทับกัน
    else ได้ lock
      L-->>W: acquired true
      W->>R: list synced/ และ failed/ หา marker
      R-->>W: ชุด key ที่มี marker แล้ว
      W->>R: list m/ ทีละ 180 วัตถุ
      R-->>W: objects และ cursor
      W->>W: ข้าม key ที่มี marker และข้าม -t กับ -p
      W->>W: หยิบไม่เกิน 24 key
      opt น้อยกว่า SYNC_MIN_BATCH
        W->>W: skipped below_threshold
      end
      loop ไฟล์ละหนึ่งครั้ง สูงสุด 24 ไฟล์
        W->>D: POST token ด้วย refresh token เมื่อ cache หมดอายุ
        D-->>W: access token
        W->>R: get ไบต์ของวัตถุ
        R-->>W: body แบบ stream
        W->>D: POST resumable start พร้อมชื่อและ folder id
        D-->>W: location ของ upload
        W->>D: PUT ไบต์ไปที่ location
        alt Drive ยืนยัน
          D-->>W: 200 พร้อม file id
          W->>R: put synced/key ขนาด 0 ไบต์ พร้อม driveId
        else Drive ปฏิเสธหรือหมดเวลา
          D-->>W: 4xx หรือ 5xx
          W->>R: put failed/key เมื่อ SYNC_ON_FAIL เป็น skip
        end
      end
      W->>R: put state/last-failed.json เมื่อมีไฟล์ล้ม
      W->>L: release
      W-->>C: pushed, bytes, failed, pending, left
    end
  end
```

### 8.2 ขั้นตอนและทางผิดพลาด
| ขั้น | คำขอหรือการกระทำ | ทางผิดพลาด | รหัสสถานะหรือพฤติกรรม | หลักฐาน |
| --- | --- | --- | --- | --- |
| 1 | `scheduled` ทุก 15 นาที | ยังไม่ตั้ง `DRIVE_FOLDER_ID` หรือ secret | จบรอบโดยไม่ยิงคำขอออกนอก | E18, E17 |
| 2 | ขอ lock ที่ `SyncLock` | รอบก่อนยังถือ lock อยู่ | `skipped: locked` พร้อมวินาทีที่เหลือ | E17 |
| 3 | ขอ lock ที่ `SyncLock` | Durable Object ล้มหรืออ่านไม่ได้ | ทำต่อแบบ fail-open ไม่หยุด archive | E17, NFR-04 |
| 4 | `list m/` ทีละ 180 วัตถุ | รายการยาวมาก | วนตาม cursor จนได้ candidate ครบ | E17 |
| 5 | ตัด key ที่มี marker และ variant ที่เป็น derived | ยังไม่ถึง `SYNC_MIN_BATCH` | `skipped: below_threshold` | E17 |
| 6 | ขอ access token | refresh token หมดอายุหรือถูกเพิกถอน | ทุกไฟล์ในรอบล้มและไม่เขียน marker ทำให้ `pending` โตขึ้น | E14 |
| 7 | อัปโหลด resumable 24 ไฟล์ | Drive ตอบ 503 หรือตัดการเชื่อมต่อ | เขียน `failed/<key>` เมื่อตั้ง `SYNC_ON_FAIL=skip` และบันทึก `state/last-failed.json` | E17 |
| 8 | เขียน marker `synced/<key>` | เขียน marker ไม่ได้ | ไฟล์ยังค้างใน `pending` และรอบหน้าอัปซ้ำ อย่างแย่ที่สุดคือซ้ำ ไม่หาย | E17 |
| 9 | ปลด lock | ปลดไม่สำเร็จ | TTL 900 วินาทีปลดให้เอง | E17 |
| 10 | ตั้ง `limit` เกินเพดาน | ผู้เรียกส่งค่ามากกว่า 24 | ถูก clamp ที่ `SYNC_MAX_PER_RUN` เท่ากับ 24 | E17 |

### 8.3 งบคำขอต่อรอบ
| รายการ | ค่า | ที่มา |
| --- | --- | --- |
| ไฟล์ต่อรอบ (ไฟล์) | 24 | E17 |
| subrequest ต่อไฟล์ (ครั้ง) | 2 | อ่าน R2 หนึ่ง และอัปโหลด Drive หนึ่ง |
| subrequest ทั้งรอบ (ครั้ง) | ประมาณ 49 | 24 คูณ 2 บวกคำขอ token หนึ่งครั้ง |
| เพดาน subrequest ต่อ invocation (ครั้ง) | 50 | C-03, E17 |
| รอบต่อวัน (รอบ) | 96 | cron ทุก 15 นาที |
| ไฟล์สูงสุดต่อวัน (ไฟล์) | 960 (free) / 2,304 (paid) | 10 หรือ 24 ไฟล์ คูณ 96 |
| เวลาที่วัดได้ต่อ 24 ไฟล์ (วินาที) | 20.4 | `docs/DRIVE-TOKEN.md` หัวข้อ Timing, measured |

ตัวเลข 24 ไม่ได้มาจากการเลือกตามอำเภอใจ แต่มาจากเพดาน subrequest 50 ของ free plan และการที่
หนึ่งไฟล์กินสอง subrequest (E17) การเพิ่มเพดานนี้จึงต้องซื้อแผน Paid ก่อน ไม่ใช่การปรับ config

## 9. สรุปจำนวนคำขอทั้งห้าเส้นทาง
| เส้นทาง | การกระทำ | คำขอ (ครั้ง) | องค์ประกอบ | หลักฐาน |
| --- | --- | --- | --- | --- |
| SEQ-01 | เปิดอัลบั้มครั้งแรก | 5 | config 1, list 1, bundle 3 | E11, E8 |
| SEQ-01 | เปิดซ้ำ | 1 | list 1 | E11 |
| SEQ-02 | อัปโหลดภาพ | 2 | ต้นฉบับ 1, ภาพย่อ 1 | E11 |
| SEQ-03 | หน้า 15 ภาพ | 4 | list 1, bundle 3 | E11, E8 |
| SEQ-04 | สร้างและดาวน์โหลดการ์ด | 0 | วาดในเครื่องทั้งหมด | E17 |
| SEQ-05 | Archive หนึ่งรอบ | 10 (free) / 24 (paid) ไฟล์ | ไฟล์ละ 4 subrequest จากเพดาน 50 | E17 |

ตัวเลขชุดนี้ต้องตรงกับ [PROCESS-FLOWS](PROCESS-FLOWS.md) หัวข้อ 7 และกับ NFR-01 ถึง NFR-03
ใน [SRS](../02-requirements/SRS.md) ทุกครั้งที่แก้เอกสารใดเอกสารหนึ่งต้องแก้อีกฉบับพร้อมกัน

## 10. ข้อจำกัดของไดอะแกรม

- ไม่แสดง service worker และ shell cache ที่ทำให้เปิดซ้ำเร็วขึ้น เพราะไม่เปลี่ยนจำนวนคำขอที่เข้า Worker
- ไม่แสดงการลองใหม่สามครั้งพร้อม backoff ของคิวออฟไลน์ ซึ่งอยู่ใน [PROCESS-FLOWS](PROCESS-FLOWS.md) แล้ว
- ไม่แสดง cache ของ access token ใน isolate ซึ่งทำให้คำขอ token ไม่เกิดทุกไฟล์
- ไม่แสดง static assets ทุกชนิด เพราะไม่นับเป็น Worker request (E11)
- ตัวเลขคำขอเป็นของเส้นทางปกติ ไม่รวมการลองใหม่เมื่อเน็ตหลุด ซึ่งวัดแยกใน E12 และ E15

## 11. References
| เอกสาร | ความสัมพันธ์ |
| --- | --- |
| [PROCESS-FLOWS](PROCESS-FLOWS.md) | กระบวนการระดับบทบาทที่ไดอะแกรมเหล่านี้ลงรายละเอียดเป็นคำขอ |
| [C4-ARCHITECTURE](C4-ARCHITECTURE.md) | องค์ประกอบที่ปรากฏเป็นผู้ร่วมในไดอะแกรม |
| [DATA-MODEL](DATA-MODEL.md) | key และ metadata ที่แต่ละคำขออ่านหรือเขียน |
| [DFD-PRIVACY](DFD-PRIVACY.md) | ข้อมูลส่วนบุคคลที่ไหลในแต่ละเส้นทาง |
| [API-CONTRACT](../04-design/API-CONTRACT.md) | สัญญาของทุก endpoint ที่ถูกเรียก |
| [SRS](../02-requirements/SRS.md) | FR และ NFR ที่เส้นทางเหล่านี้ต้องตอบ |
| [DOCUMENT-PLAN](../DOCUMENT-PLAN.md) | รหัสกลางและตัวเลขหลักที่ล็อกไว้ |
| E5 `docs/SECURITY.md` | header, การตรวจไฟล์, ตัวจำกัด, งบวิดีโอ |
| E8 `docs/CAPACITY-RESULTS.md` | ผลโหลดและเพดานจริง |
| E11 `docs/QUOTA-OPTIONS.md` | โมเดลคำขอและที่มาของ 5, 4 และ 1 คำขอ |
| E14 `docs/RETENTION.md` | สองนาฬิกาและลำดับการลบ |
| E17 `src/worker.js` | route, guard, bundle, sync lock และ sync batch |
| E18 `wrangler.toml` | binding, cron และเพดานไฟล์ |
| `docs/DRIVE-TOKEN.md` | เวลาที่วัดได้ของการ archive 24 ไฟล์ และอาการเมื่อ token หมดอายุ |
| `docs/GOOGLE-DRIVE.md` | หลักการของ archive, marker และการตั้งค่า Drive |
