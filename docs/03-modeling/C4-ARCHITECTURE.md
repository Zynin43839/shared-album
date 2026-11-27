# สถาปัตยกรรมระบบ (C4): shared-album

> แบบจำลองสถาปัตยกรรมสามระดับ ได้แก่ Context, Container และ Component ของ Worker
> พร้อมตารางเทคโนโลยีที่ใช้จริง ตารางองค์ประกอบและความรับผิดชอบ และข้อสังเกต
> เชิงสถาปัตยกรรมที่อ้างตัวเลขจากไฟล์หลักฐาน

## 1. Document Control
| หัวข้อ | รายละเอียด |
| --- | --- |
| ชื่อเอกสาร | สถาปัตยกรรมระบบ (C4) |
| เวอร์ชัน | 1.0 |
| วันที่จัดทำ | 25 พฤศจิกายน 2569 |
| ผู้จัดทำ | Business Analyst / System Analyst (เจ้าของผลงาน) |
| ผู้อนุมัติ | เจ้าภาพ (Product Owner, SH-01) รอลงนาม |
| สถานะ | ฉบับสมบูรณ์ 1.0 |
| เอกสารที่เกี่ยวข้อง | [DATA-MODEL](DATA-MODEL.md), [SEQUENCE-DIAGRAMS](SEQUENCE-DIAGRAMS.md), [ADR](../04-design/ADR.md), [NFR-SPEC](../05-quality/NFR-SPEC.md) |

## 2. Purpose และ Scope

เอกสารนี้ตอบคำถามว่า "ระบบนี้ประกอบด้วยส่วนใด ส่วนใดคุยกับส่วนใด และขอบเขตของแต่ละส่วน
อยู่ตรงไหน" เพื่อให้ผู้อ่านเห็นภาพรวมได้ก่อนลงรายละเอียดในเอกสารอื่น

ขอบเขต: สถาปัตยกรรมระดับ Context, Container และ Component ของ Worker รวมถึงเทคโนโลยี
ที่ใช้จริงและข้อจำกัดที่วัดได้

นอกขอบเขต: แบบจำลอง key และ metadata (อยู่ใน [DATA-MODEL](DATA-MODEL.md)),
ลำดับข้อความระดับคำขอ (อยู่ใน [SEQUENCE-DIAGRAMS](SEQUENCE-DIAGRAMS.md)) และเหตุผลของ
การตัดสินใจรายข้อ (อยู่ใน [ADR](../04-design/ADR.md))

## 3. เทคโนโลยีที่ใช้จริง
| ชั้น | เทคโนโลยี | บทบาทในระบบ | หลักฐาน |
| --- | --- | --- | --- |
| Runtime | Cloudflare Workers (ES module, `compatibility_date = 2026-11-01`) | ให้บริการ API ทั้งหมดและเสิร์ฟ static assets ที่ตกผ่าน | E18, E17 |
| Static assets | Cloudflare Workers static assets, binding `ASSETS`, โฟลเดอร์ `./public` | HTML, CSS, JS, ภาพตกแต่ง, service worker | E18, E11 |
| Object storage | Cloudflare R2 bucket `shared-album-media`, binding `BUCKET` | เก็บภาพต้นฉบับ ภาพย่อ poster และ marker ของ archive | E18, E17 |
| State ที่ serialize ได้ | Durable Objects `SyncLock` และ `UploadGuard` แบบ SQLite-backed | mutex ของ archive และตัวนับที่ไม่มี race | E18, E17 |
| Scheduler | Cron trigger `*/15 * * * *` | เรียก `scheduled()` เพื่อ archive | E18 |
| Archive ปลายทาง | Google Drive API, scope `drive.file`, resumable upload | เก็บสำเนาต้นฉบับในโฟลเดอร์ของเจ้าภาพ | E17, E10 |
| Secret | `wrangler secret put` สามตัว (client id, client secret, refresh token) | ไม่ปรากฏในไฟล์ config หรือ log | E18 |
| เบราว์เซอร์ | MediaRecorder, File API, Canvas 2D, IndexedDB, service worker | ถ่าย อัด เตรียมไฟล์ ทำการ์ด เก็บคิว และ cache shell | E1, E17 |
| Tooling | Wrangler 4.162.0 | dev, deploy, tail และจัดการ bucket | E11 |
| Observability | Workers observability เปิดใช้งาน อ่านด้วย `wrangler tail` | วัด CPU และข้อผิดพลาดที่ production | E18, E9 |

Durable Object ทั้งสองตัวถูกประกาศด้วย `new_sqlite_classes` เพราะ free plan รองรับเฉพาะ
backend แบบ SQLite (E18) ไม่มีการใช้ D1 หรือฐานข้อมูลภายนอกในระบบนี้ (E17)

## 4. Level 1: Context

```mermaid
flowchart LR
  G["แขก 650 คน (SH-02)"]
  H["เจ้าภาพและผู้ดูแล (SH-01, SH-03)"]
  SYS["shared-album: Worker, static assets, R2, Durable Objects"]
  DR["Google Drive (SH-06)"]
  CF["Cloudflare platform (SH-05)"]

  G -->|"เปิดลิงก์ ถ่าย อัปโหลด ดูภาพ"| SYS
  H -->|"ตั้งค่า ตรวจ archive ล้างข้อมูล"| SYS
  SYS -->|"สำเนาต้นฉบับด้วย drive.file"| DR
  H -->|"ถือโฟลเดอร์ปลายทาง"| DR
  CF -->|"runtime, R2, Durable Objects, cron"| SYS
```

- แขกไม่มีบัญชี ไม่มีคุกกี้ และไม่มีอะไรต้องติดตั้ง สิ่งเดียวที่ถือคือลิงก์พร้อมรหัสงาน (E5)
- ผู้ดูแลวันงานคือเจ้าภาพหรือคนช่วย และใช้ token คนละตัวกับรหัสงานของแขก (E17, E1)
- Google Drive เป็นปลายทางของสำเนา ไม่ใช่ที่อ่านของแขก แขกไม่เคยแตะ Drive (E14)
- Cloudflare เป็นผู้ให้บริการแพลตฟอร์ม เพดานของแพลตฟอร์มจึงเป็นข้อกำหนดของระบบ (E10)

## 5. Level 2: Container

```mermaid
flowchart LR
  subgraph BR["เบราว์เซอร์ของแขก"]
    APP["app.js + lib/: name gate, queue, album, card, photo prep"]
    SW["service worker: shell cache"]
    IDB[("IndexedDB: คิวอัปโหลด")]
  end
  subgraph EDGE["Cloudflare edge"]
    AS["static assets (binding ASSETS)"]
    WK["Worker (src/worker.js)"]
    CRON["cron trigger ทุก 15 นาที"]
    LK["Durable Object SyncLock"]
    UG["Durable Object UploadGuard"]
    BUCKET[("R2 bucket shared-album-media")]
  end
  GD["Google Drive API"]

  APP -->|"GET /api/config, /api/list, /api/page"| WK
  APP -->|"POST /api/upload"| WK
  APP -->|"GET /i/key พร้อม Range"| WK
  APP -->|"โหลด HTML, CSS, JS"| AS
  SW -->|"cache shell"| AS
  APP -->|"เก็บไฟล์ที่ยังไม่ส่ง"| IDB
  WK -->|"list, get, put, delete"| BUCKET
  WK -->|"นับอัตรา งบอ่าน งบวิดีโอ"| UG
  WK -->|"acquire และ release"| LK
  CRON -->|"เรียก scheduled()"| WK
  WK -->|"resumable upload"| GD
```
| Container | รับผิดชอบ | เหตุผลที่แยกออกมา | หลักฐาน |
| --- | --- | --- | --- |
| Static assets | ส่ง HTML, CSS, JS, ภาพตกแต่ง และ service worker | ไม่นับเป็น Worker request และ cache ได้ฟรี | E11 |
| Worker | routing, auth, อัปโหลด, list, bundle, media proxy, sync, purge, limits | จุดเดียวที่ถือความลับและเพดานทุกตัว | E17 |
| R2 bucket | เก็บไบต์ของสื่อและ marker ของ archive | egress ฟรี และไม่มีค่าฐานข้อมูล | E10, E17 |
| Durable Object `SyncLock` | mutex ของ archive หนึ่งรอบต่อเวลา พร้อม TTL 900 วินาที | ที่เดียวที่การอ่านเขียนถูก serialize จริง | E17 |
| Durable Object `UploadGuard` | ตัวนับอัตราต่อ IP, งบอ่านต่อวัน, งบวิดีโอ | ตัวนับรวมต้องไม่มี race | E5, E17 |
| Cron trigger | เรียก archive ทุก 15 นาที | ไม่ต้องมีคนกด และหยุดเองเมื่อไม่มี config | E18 |
| เบราว์เซอร์ | เตรียมไฟล์ คิวออฟไลน์ การ์ด และ cache | ลดทั้งไบต์และคำขอที่ต้องส่งขึ้นเซิร์ฟเวอร์ | E1, E17 |

## 6. Level 3: Component ของ Worker

```mermaid
flowchart TD
  REQ["คำขอ HTTP"]
  ROUTE["route(): ตารางเส้นทาง"]
  SEC["withSecurity(): header ทุกคำตอบ"]
  AUTH["authOk, expired, uploadClosed"]
  CFG["handleConfig"]
  UPL["handleUpload"]
  SNIFF["sniffBody: 32 ไบต์แรก"]
  LST["handleList และ groupObjects"]
  PGE["handlePage: multipart bundle"]
  MED["handleMedia และ parseRange"]
  SYN["handleSync, scanPending, syncBatch"]
  PUR["handlePurge"]
  LIM["handleLimits"]
  SLK["SyncLock"]
  GRD["UploadGuard"]
  BUCKET[("R2 BUCKET")]
  DR["Google Drive"]

  REQ --> ROUTE --> SEC
  ROUTE --> CFG
  ROUTE --> AUTH
  ROUTE --> UPL
  ROUTE --> LST
  ROUTE --> PGE
  ROUTE --> MED
  ROUTE --> SYN
  ROUTE --> PUR
  ROUTE --> LIM
  CFG --> AUTH
  UPL --> AUTH
  UPL --> SNIFF
  UPL --> GRD
  UPL --> BUCKET
  LST --> AUTH
  LST --> GRD
  LST --> BUCKET
  PGE --> AUTH
  PGE --> GRD
  PGE --> BUCKET
  MED --> BUCKET
  SYN --> AUTH
  SYN --> BUCKET
  SYN --> SLK
  SYN --> DR
  PUR --> BUCKET
  CRON["scheduled() จาก cron"] --> SYN
```
| Component | ไฟล์และเส้นทาง | ความรับผิดชอบ | เพดานหรือกติกาที่บังคับในโค้ด | หลักฐาน |
| --- | --- | --- | --- | --- |
| route และ config | `route()` ใน `src/worker.js`, `/api/config` | เลือก handler ตาม path แล้วตอบข้อมูลงาน เพดานไฟล์ และสถานะสองนาฬิกา | cache 600 วินาที, 403 เมื่อรหัสผิด, 410 เมื่อปิด | E17 |
| Security wrapper | `withSecurity()` และ `SECURITY` | ใส่ CSP, nosniff, referrer policy, frame deny, permissions policy, HSTS ทุกคำตอบ | ใช้กับ static assets ด้วยผ่าน `public/_headers` | E5, E17 |
| Auth และนาฬิกา | `authOk()`, `expired()`, `uploadClosed()` | เทียบรหัสงานแบบ constant-time-ish และตัดสินว่าอัลบั้มปิดหรือปิดรับส่ง | ไม่มี cookie ไม่มี session | E17, E5 |
| Upload | `handleUpload()`, `/api/upload` | ตรวจพารามิเตอร์ ขนาด ชนิดจริง แล้วเขียน R2 แบบ create-only | 12 MB ภาพ, 80 MB คลิป, `If-None-Match: *`, 412 เมื่อซ้ำ | E17, E18 |
| Type sniffing | `sniffBody()`, `sniffType()` | อ่าน 32 ไบต์แรกด้วย `tee()` โดยไม่ buffer body ทั้งก้อน | JPEG, PNG, WebP, HEIC, MP4, WebM เท่านั้น | E17, E5 |
| List และ grouping | `handleList()`, `groupObjects()` (ใน `src/lib.js`), `/api/list` | list 180 วัตถุพร้อม customMetadata แล้วรวม variant เป็นรายการเดียว | 1 หน้า list ต่อคำขอ, cursor เดียว, ซ่อนรายการที่ยังไม่มีไฟล์หลัก | E17 |
| Bundle | `handlePage()`, `/api/page` | รวมภาพย่อสูงสุด 8 ภาพเป็น `multipart/mixed` คำตอบเดียว | 200 KB ต่อส่วน, 620 KB ต่อคำตอบ, key ต้องผ่าน `KEY_RE` | E17 |
| Media proxy | `handleMedia()`, `parseRange()`, `/i/<key>` | ส่งไบต์ของวัตถุและรองรับ Range | 206, 416, 400, 404, `accept-ranges: bytes` | E17, E12 |
| Sync | `handleSync()`, `scanPending()`, `syncBatch()`, `pushToDrive()`, `/api/sync` | หาไฟล์ที่ยังไม่มี marker แล้วอัปโหลดขึ้น Drive พร้อมเขียน marker | สูงสุด 24 ไฟล์ต่อรอบ (10 บน free), 4 subrequest ต่อไฟล์, concurrency 4 | E17 |
| Purge | `handlePurge()`, `/api/purge` | ลบวัตถุเป็นชุดด้วย array delete | POST เท่านั้น, token ใน header, 900 key ต่อการเรียก | E17, FR-16 |
| Limits | `handleLimits()`, `/api/limits` | วัดเพดาน subrequest จริงของบัญชี | ต้องมี token, จำกัด URL ปลายทางไว้ที่ cloudflare.com | E17, E5 |
| Guard | `UploadGuard` | นับอัตราต่อ IP, งบอ่านต่อวัน, บวกและตรวจงบวิดีโอ | 2,000 ครั้งต่อ 5 นาที, 40,000 ครั้งต่อวัน, 4,000 MB | E5, E17 |
| Sync lock | `SyncLock` | ให้สิทธิ์ archive ทีละรอบพร้อม TTL | TTL 900 วินาที, ปลดเองเมื่อครบ | E17 |

## 7. ข้อสังเกตเชิงสถาปัตยกรรม
| ประเด็น | สถานะที่วัดได้ | ผลต่อการออกแบบ | หลักฐาน |
| --- | --- | --- | --- |
| ไม่มีฐานข้อมูล | แกลเลอรีสร้างจาก `R2.list()` และจัดกลุ่มจากชื่อ key ทั้งหมด | ไม่มี state ให้ sync แต่การค้นหาและเรียงทำได้เฉพาะข้อมูลที่โหลดมา | E17, E1 |
| งบไบต์ของ bundle | 8 ภาพต่อคำตอบ, 200 KB ต่อส่วน, 620 KB ต่อคำตอบ | ทำให้ CPU คาดเดาได้แม้แขกอัปภาพขนาดต่างกัน | E17 |
| CPU ของ `/api/page` | median 4.0 ms, p90 8.0 ms, cold start 16 ms | อยู่ในเพดาน 10 ms และยังเหลือ margin | E9 |
| วิธีประกอบคำตอบ | stream ทีละ chunk 14.6 ms เฉลี่ย, ประกอบ Blob 5.6 ms เฉลี่ย | เลือก Blob แม้ใช้หน่วยความจำมากกว่าต่อคำขอ | E9 |
| ตัวจำกัดอัปโหลด | 2,000 ครั้งต่อ 5 นาทีต่อ IP และ fail-open | กัน client ที่หลุดควบคุม โดยไม่บล็อกทั้งห้องที่อยู่หลัง IP เดียว | E5, E17, E8 |
| งบอ่านต่อวัน | 40,000 ครั้งต่อวัน นับเฉพาะ `/api/list` และ `/api/page` | `/i/` ไม่ถูกนับ เพราะเรียก Durable Object ต่อภาพจะเพิ่ม latency ทุกไบต์ | E5 |
| งบวิดีโอ | 4,000 MB ต่ออัลบั้ม ภาพไม่ถูกปฏิเสธเพราะงบนี้ | กัน bucket 10 GB เต็มด้วยคลิป โดยไม่ตัดความสามารถหลักของแขก | E5, E17 |
| Archive ต่อรอบ | ไม่เกิน 24 ไฟล์ และถูกจำกัดด้วยงบ subrequest: 10 ไฟล์บน free | 960 ไฟล์ต่อวันบน free หรือ 2,304 บน paid | E17 |
| จำนวน Durable Object | สองตัว (SyncLock, UploadGuard) แบบ SQLite-backed | เพิ่มตัวนับใหม่ได้โดยไม่เพิ่ม binding เพราะใช้ตัวเดิม | E18 |
| static assets | ไม่นับ Worker request แต่เก็บภาพที่เกิดหลัง deploy ไม่ได้ และไม่รองรับ Range | ใช้เก็บเฉพาะ shell และภาพตกแต่ง ส่วนสื่อแขกต้องผ่าน R2 | E11 |
| เพดานแพลตฟอร์ม | 100,000 คำขอต่อวัน, 10 ms CPU ต่อ invocation, R2 10 GB-month, 50 subrequest | เป็นข้อกำหนดที่กำหนดรูปของทั้งระบบ ไม่ใช่ข้อจำกัดที่แก้ด้วยโค้ด | E10 |
| การเฝ้าระวัง | เปิด observability และอ่านด้วย `wrangler tail` แต่ไม่มี alert | รู้ว่าระบบล่มเมื่อแขกบอก เป็นช่องว่างที่บันทึกไว้ | E5, E9 |
| การลบไบต์ | ลบด้วยมือหลังปิดอัลบั้ม ไม่ใช้ lifecycle rule | ลดตามวันที่เจ้าภาพกำหนด ไม่ใช่อายุการอัปโหลด | E14 |

## 8. มุมมองการติดตั้งและการดำเนินงาน
| เรื่อง | ค่าที่ใช้ | ผลต่อสถาปัตยกรรม | หลักฐาน |
| --- | --- | --- | --- |
| จำนวน Worker | หนึ่งตัวต่อหนึ่งงาน (`shared-album`) | ค่า config ของงานอยู่ใน `vars` ของ Worker เดียว | E18 |
| ไฟล์ config | `wrangler.toml` เป็นตัวอย่างสาธารณะ, `wrangler.prod.toml` ถูก gitignore | รหัสงานและ secret ไม่เข้า git | E18 |
| Secret | สามตัวสำหรับ Google Drive | Worker เป็นผู้ขอ access token เอง ไม่มีสคริปต์ในเครื่องถือ secret | E17, E18 |
| โดเมน | `*.workers.dev` และ TLS ของ Cloudflare | ไม่มีค่าใช้จ่าย และ certificate ต่ออายุเอง | E18 |
| ทางเลือกที่เตรียมไว้ | `PUBLIC_MEDIA_BASE` ว่างไว้ | ถ้าเปิด R2 custom domain ภายหลัง สื่อจะไม่กิน Worker request | E18, E11 |
| Cron | `*/15 * * * *` | 96 รอบต่อวัน นับเป็น Worker request 0.1% ของโควตา | E18, E11 |

## 9. สิ่งที่ระบบนี้ไม่มีโดยเจตนา
| ไม่มี | เหตุผล | ผลที่ยอมรับ | หลักฐาน |
| --- | --- | --- | --- |
| ฐานข้อมูลกลาง | D1 จำกัด blob 2 MB และ R2 listing เพียงพอต่อการแสดงผล | ค้นหาและเรียงได้เฉพาะหน้าาที่โหลด | E1, E17 |
| ระบบบัญชีและล็อกอิน | เจ้าภาพเลือกความง่ายให้แขก | ลิงก์คือ credential เดียว ต้องหมุนหลังพิมพ์โปสเตอร์ | E5 |
| CDN หรือ domain ของสื่อ | ยังไม่มีโดเมน | สื่อทุกไบต์วิ่งผ่าน Worker และนับเป็นคำขอ | E11 |
| ระบบกลั่นกรองภาพ | ไม่มีเวลาก่อนงานและไม่ใช่ความต้องการของเจ้าภาพ | ภาพไม่เหมาะสมต้องให้เจ้าภาพลบเอง | E13 |
| ระบบแจ้งเตือน | ไม่มีระบบภายนอกเฝ้า | รู้ปัญหาช้ากว่าที่ควร | E5 |

## 10. References
| เอกสาร | ความสัมพันธ์ |
| --- | --- |
| [DATA-MODEL](DATA-MODEL.md) | โครงสร้าง key และ state ที่ container จัดการ |
| [SEQUENCE-DIAGRAMS](SEQUENCE-DIAGRAMS.md) | ลำดับข้อความระหว่าง component |
| [PROCESS-FLOWS](PROCESS-FLOWS.md) | กระบวนการที่แต่ละ container มีส่วนร่วม |
| [ADR](../04-design/ADR.md) | เหตุผลของการเลือกเทคโนโลยีและทางเลือกที่ตัดออก |
| [NFR-SPEC](../05-quality/NFR-SPEC.md) | ตัวชี้วัดที่สถาปัตยกรรมต้องรองรับ |
| [API-CONTRACT](../04-design/API-CONTRACT.md) | สัญญาของแต่ละ endpoint |
| [SECURITY](../SECURITY.md) | header, การตรวจไฟล์, ตัวจำกัด และสิ่งที่ยังไม่ครอบคลุม (E5) |
| [CPU-MEASUREMENTS](../CPU-MEASUREMENTS.md) | CPU ต่อ endpoint และ telemetry 24 ชั่วโมง (E9) |
| [DOCUMENT-PLAN](../DOCUMENT-PLAN.md) | รหัสอ้างอิงกลางและตัวเลขที่ล็อกไว้ |
