# อัลบั้มภาพร่วมงาน: จากโจทย์ธุรกิจถึงระบบที่ deploy จริง

**Oranut Suphatamat (Dao)** · Business Analyst / Solution Architect

เว็บอัลบั้มสำหรับงานเลี้ยง 650 คน ที่แขกเปิดลิงก์เดียว ถ่ายภาพในเบราว์เซอร์ เห็นภาพร่วมกัน และดาวน์โหลดการ์ดขอบคุณ ระบบทำงานจริงบน Cloudflare free tier และ deploy อยู่ที่ `shared-album.keepsakestudio.workers.dev`

## โจทย์และข้อจำกัด

| โจทย์ | ข้อจำกัดที่กำหนดทางออก |
|---|---|
| เก็บภาพจากแขก 650 คนให้ครบในที่เดียว | Workers 100,000 คำขอ/วัน, CPU 10 ms, R2 10 GB, subrequest 50 |
| แขกต้องใช้งานได้โดยไม่ติดตั้งแอป | ลิงก์เดียว ไม่มีบัญชี ไม่มีคุกกี้ |
| ภาพจาก iPhone ต้องเปิดได้บน Android | แปลง HEIC เป็น JPEG บนเครื่องก่อนส่ง |
| เน็ตหน้างานหลุดบ่อย | คิวใน IndexedDB และส่งซ้ำอัตโนมัติ |
| เจ้าภาพต้องได้สำเนาและอัลบั้มต้องปิดเอง | archive ไป Google Drive และสองนาฬิกาปิดรับ/ปิดชม |

## บทบาทและสิ่งที่ส่งมอบ

| บทบาท | งาน | หลักฐาน |
|---|---|---|
| BA | เก็บโจทย์ วิเคราะห์ผู้มีส่วนได้ส่วนเสีย นิยาม FR 17 ข้อ NFR 12 ข้อ เกณฑ์ยอมรับ และจัดลำดับ MoSCoW | PRODUCT-BRIEF, SRS, USER-STORIES, RTM |
| SA | วิเคราะห์ build/buy, ออกแบบสถาปัตยกรรมที่ไม่มีฐานข้อมูล, สัญญา API, แบบจำลอง key และบันทึกการตัดสินใจ 10 ข้อ | C4, DATA-MODEL, API-CONTRACT, ADR |
| Delivery | วางแผนทดสอบ 42 เคสความปลอดภัย, 31 สัญญา production, 11 โปรไฟล์อุปกรณ์ และวัดผลจริง | TEST-PLAN, TEST-CASES, UAT |

## สถาปัตยกรรมโดยย่อ

```
แขก → Worker (/api/config, /api/upload, /api/list, /api/page)
         ├── R2: m/<id>.jpg, -t.jpg, -p.jpg, video
         ├── Durable Objects: UploadGuard, SyncLock
         └── cron */15 → Google Drive (drive.file)
```

ไม่มีฐานข้อมูลโดยเจตนา: แกลเลอรีสร้างจาก `R2.list()` และจัดกลุ่มจากชื่อ key ทำให้ไม่มี state ให้ sync และไม่มีค่าใช้จ่ายฐานข้อมูล

## ตัวเลขที่พิสูจน์แล้ว

| ตัวชี้วัด | ผล | วิธีวัด |
|---|---|---|
| คำขอเปิดอัลบั้มครั้งแรก | 5 (เดิม 17) | นับคำขอใน Chromium 390×844 |
| คำขอหน้า 15 ภาพ | 4 | list 1 + bundle 3 |
| CPU `/api/page` | median 4.0 ms, p90 8.0 ms | `wrangler tail` |
| อัปโหลด scenario L | 2,000/2,000 ใน 157 วินาที | 200 แขก × 5 ภาพ |
| ใช้พร้อมกัน | 140 คำขอ 0 error ใน 22.7 วินาที | scenario test |
| Accessibility | axe 0 violation | สามแท็บ |
| ภาพตัวอย่างบน 3G | 271 ms (เดิม 16,691) | network matrix |
| ต้นทุน | 0 บาทบน free tier | production telemetry |

## หลักฐานบน production

- Deploy จริง: version `68a43215` ที่ `https://shared-album.keepsakestudio.workers.dev`
- `prod_test --skip-upload`: **31/31**
- Header/CSP/cache: **12/12** (CSP `base-uri 'none'`, ฟอนต์ self-host, ไม่มีคำขอไป Google)
- ฟอนต์ในเบราว์เซอร์จริง: **9/9**, CSP violation 0
- Local: unit 30/30, security 5/5 suites, UI 22/22, device matrix 11/11, venue 11/11

## สิ่งที่ยังไม่พิสูจน์

1. **UAT 3 คนจริง** ยังไม่ลงนาม; UAT-01..06 เป็น "ยังไม่ทดสอบ"
2. **เครื่องจริง 5 เครื่อง** (กล้อง, HEIC, share sheet, LINE) ยังไม่ได้ซ้อม
3. **650 คนบน wifi สถานที่จริง** ยังไม่มี load test หลาย client
4. **Google Drive archive** ปิดอยู่จนกว่าจะใส่ folder id จริง

ข้อจำกัดเหล่านี้เขียนไว้ในเอกสาร ไม่ได้ซ่อน

## ชุดเอกสาร

25 ฉบับ ไทยและอังกฤษ: discovery (3), requirements (5), modeling (5), design (3), quality (4), delivery (3) พร้อม PDF 50 ฉบับ และเอกสาร case study เป็นทางเข้า

ติดต่อ: ดูเรซูเม่ที่แนบ
