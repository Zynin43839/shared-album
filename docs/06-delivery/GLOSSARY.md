# Glossary: shared-album

> อภิธานศัพท์และรหัสอ้างอิงของชุดเอกสาร BA/SA 25 ฉบับ
> ใช้เป็นที่เดียวที่ตอบว่า "รหัสนี้หมายถึงอะไร" และ "คำนี้ในชุดนี้หมายถึงอะไร"

## Document Control
| หัวข้อ | รายละเอียด |
| --- | --- |
| ชื่อเอกสาร | Glossary ระบบอัลบั้มภาพร่วมงาน shared-album |
| รหัสเอกสาร | D-24 |
| เวอร์ชัน | 1.0 |
| วันที่จัดทำ | 25 พฤศจิกายน 2569 |
| ผู้จัดทำ | Business Analyst / System Analyst (เจ้าของผลงาน) |
| ผู้อนุมัติ | เจ้าภาพโครงการ (Product Owner, SH-01) การอนุมัติอย่างเป็นทางการยังไม่ระบุ |
| สถานะ | ฉบับสมบูรณ์ 1.0 |
| เอกสารที่เกี่ยวข้อง | เอกสารทั้ง 24 ฉบับในชุด และ [DOCUMENT-PLAN](../DOCUMENT-PLAN.md) |
| ทะเบียนกลาง | [DOCUMENT-PLAN](../DOCUMENT-PLAN.md) |

## 1. วัตถุประสงค์และวิธีใช้

### 1.1 วัตถุประสงค์

ชุดเอกสารนี้มีรหัสหลายสิบชุด แต่ละชุดมีเจ้าของและการนับของตัวเอง ผู้อ่านที่เปิดเอกสารกลางทางจึงต้องมีที่เดียวที่บอกได้ว่า `R-11` คือความเสี่ยงไม่ใช่ข้อกำหนด และ `C-01` ใน QA-REPORT คือเคสการ์ดไม่ใช่ข้อจำกัด เอกสารนี้ทำหน้าที่นั้น

เป้าหมายที่สองคือความสม่ำเสมอของภาษา ในชุดนี้เลือกใช้คำไทยบางคำแทนคำอื่นโดยเจตนา เช่นใช้ "แขก" ไม่ใช่ "ผู้ใช้" และใช้ "รหัสงาน" ไม่ใช่ "รหัสผ่าน" การเขียนสลับกันทำให้ผู้อ่านเข้าใจผิดในจุดที่สำคัญที่สุด คือสิทธิ์การเข้าถึง

### 1.2 วิธีใช้

1. เจอคำย่อหรือรหัสที่ไม่รู้จัก ให้ค้นในหัวข้อ 2 ก่อน เพราะเป็นตารางรหัสทั้งหมด
2. เจอศัพท์เทคนิค ให้ดูหัวข้อ 3 ซึ่งอธิบายด้วยภาษาไทยและบอกเอกสารที่อธิบายต่อ
3. จะเขียนเอกสารฉบับใหม่ ให้ใช้คำตามหัวข้อ 4 และเลี่ยงคำในหัวข้อ 5
4. จะอ้างเอกสารอื่น ให้ใช้ชื่อและรหัส D-xx ตามหัวข้อ 6

## 2. อภิธานรหัส

### 2.1 รหัสเอกสารและรหัสความต้องการ
| คำนำหน้า | ความหมาย | ช่วงที่ใช้ในชุดนี้ | ตัวอย่าง | เอกสารเจ้าของ |
| --- | --- | --- | --- | --- |
| D-xx | Document: หมายเลขเอกสารในชุด 25 ฉบับ | D-00 ถึง D-24 | D-05 คือ SRS | [DOCUMENT-PLAN](../DOCUMENT-PLAN.md) |
| P-xx | Problem: ปัญหาที่ระบบต้องแก้ | P-01 ถึง P-06 | P-03 ภาพจาก iPhone เปิดไม่ได้บน Android | [PRODUCT-BRIEF](../01-discovery/PRODUCT-BRIEF.md) |
| G-xx | Goal: เป้าหมายที่วัดได้ | G-01 ถึง G-05 | G-04 เน็ตหลุดแล้วไม่สูญภาพ | [PRODUCT-BRIEF](../01-discovery/PRODUCT-BRIEF.md) |
| IS-xx | In Scope: ความสามารถที่ทำในรอบนี้ | IS-01 ถึง IS-10 | IS-07 คิวออฟไลน์และส่งซ้ำ | [SRS](../02-requirements/SRS.md) |
| OS-xx | Out of Scope: ความสามารถที่ตัดออกโดยเจตนา | OS-01 ถึง OS-06 | OS-02 ฐานข้อมูลกลาง | [SRS](../02-requirements/SRS.md) |
| SH-xx | Stakeholder: ผู้มีส่วนได้ส่วนเสีย | SH-01 ถึง SH-07 | SH-02 แขกในงาน | [STAKEHOLDER-MATRIX](../01-discovery/STAKEHOLDER-MATRIX.md) |
| FR-xx | Functional Requirement: ความต้องการเชิงหน้าที่ | FR-01 ถึง FR-17 | FR-14 สองนาฬิกา | [SRS](../02-requirements/SRS.md) |
| NFR-xx | Non-Functional Requirement: คุณลักษณะคุณภาพที่วัดได้ | NFR-01 ถึง NFR-12 | NFR-06 อัปโหลดสร้างใหม่เท่านั้น | [SRS](../02-requirements/SRS.md), [NFR-SPEC](../05-quality/NFR-SPEC.md) |
| UC-xx | Use Case: กรณีใช้งาน | UC-01 ถึง UC-08 | UC-03 ตรวจและอัปโหลด | [USE-CASES](../02-requirements/USE-CASES.md) |
| US-xx | User Story: เรื่องราวของแขกหรือเจ้าภาพ | US-01 ถึง US-10 | US-04 ส่งต่อได้เมื่อเน็ตหลุด | [USER-STORIES](../02-requirements/USER-STORIES.md) |
| BR-xx | Business Rule: กฎธุรกิจ | BR-01 ถึง BR-08 | BR-08 หลังปิดรับส่งอ่านได้ หลังปิดอัลบั้มปิดทั้งหมด | [BUSINESS-RULES](../02-requirements/BUSINESS-RULES.md) |
| TC-xx | Test Case: เคสทดสอบระดับระบบ | TC-01 ถึง TC-24 | TC-05 เขียนทับ id เดิมต้องได้ 412 | [TEST-PLAN](../05-quality/TEST-PLAN.md) |
| UAT-xx | User Acceptance Test: สถานการณ์ทดสอบยอมรับ | UAT-01 ถึง UAT-06 | UAT-01 เข้าสู่อัลบั้มด้วยลิงก์และชื่อ | [UAT](../05-quality/UAT.md) |
| R-xx | Risk: ความเสี่ยง | R-01 ถึง R-12 | R-11 ค้นหาและ ZIP จำกัดที่ข้อมูลที่โหลด | [RISK-REGISTER](../05-quality/RISK-REGISTER.md) |
| GAP-xx | Gap: ช่องว่างระหว่างสภาพปัจจุบันกับสภาพที่ต้องการ | GAP-01 ถึง GAP-06 | GAP-03 ไฟล์จาก iPhone เปิดไม่ได้บนเครื่องอื่น | [AS-IS-TO-BE](../01-discovery/AS-IS-TO-BE.md) |
| CR-xx | Change Request: คำขอเปลี่ยนแปลง | CR-01 ถึง CR-06 | CR-04 รวมภาพย่อเป็นชุด | [CHANGE-REQUEST-LOG](CHANGE-REQUEST-LOG.md) |
| ADR-xx | Architecture Decision Record: บันทึกการตัดสินใจเชิงสถาปัตยกรรม | ADR-01 ถึง ADR-10 | ADR-03 รวมภาพย่อเป็นชุดด้วยเพดานไบต์ | [ADR](../04-design/ADR.md) |
| PF-xx | Process Flow: ผังกระบวนการ | PF-01 ถึง PF-03 | PF-03 archive ไป Google Drive | [PROCESS-FLOWS](../03-modeling/PROCESS-FLOWS.md) |
| SEQ-xx | Sequence Diagram: แผนภาพลำดับ | SEQ-01 ถึง SEQ-05 | SEQ-02 การอัปโหลดหนึ่งไฟล์ | [SEQUENCE-DIAGRAMS](../03-modeling/SEQUENCE-DIAGRAMS.md) |
| PII-xx | Personally Identifiable Information: รายการข้อมูลส่วนบุคคล | PII-01 ถึง PII-07 | PII-01 ชื่อแขก | [DFD-PRIVACY](../03-modeling/DFD-PRIVACY.md) |
| DFD | Data Flow Diagram: แผนภาพการไหลของข้อมูล | ใช้ชื่อไฟล์ DFD-PRIVACY ไม่มีเลขกำกับ | DFD-PRIVACY ระดับ 0 และระดับ 1 | [DFD-PRIVACY](../03-modeling/DFD-PRIVACY.md) |
| A-xx | Assumption: สมมติฐานที่ขึ้นทะเบียน | A-01 ถึง A-08 | A-05 อัลบั้มเป็นแบบกึ่งสาธารณะ | [SRS](../02-requirements/SRS.md) |
| C-xx | Constraint: ข้อจำกัดที่ควบคุมการออกแบบ | C-01 ถึง C-08 | C-01 เพดาน free tier | [SRS](../02-requirements/SRS.md) |
| L-xx | Locked decision: ข้อตกลงที่ล็อกแล้วของชุดเอกสาร | L-01 ถึง L-07 | L-04 ชุดรหัสที่ใช้ | [DOCUMENT-PLAN](../DOCUMENT-PLAN.md) |
| E0 ถึง E19 | Evidence: หลักฐานในโครงการ | E0 ถึง E19 | E14 คือ RETENTION | [DOCUMENT-PLAN](../DOCUMENT-PLAN.md) |
| M1 ถึง M5 | Milestone: จุดส่งมอบ | M1 ถึง M5 | M2 บิลด์วันงานพร้อม | [ROADMAP](ROADMAP.md) |
| AC | Acceptance Criteria: เกณฑ์ยอมรับ | ไม่มีเลขกำกับ ใช้นับในแต่ละ FR | AC ข้อ 3 ของ FR-06 | [SRS](../02-requirements/SRS.md) |
| GL-xx | รหัสสำรองสำหรับรายการอภิธานศัพท์ | ยังไม่มีการใช้ในชุดนี้ | GL-01 (ยังไม่มี) | เอกสารนี้ |

หมายเหตุเรื่อง M: จุดส่งมอบใน [ROADMAP](ROADMAP.md) ใช้เลขหลักเดียว (`M1` ถึง `M5`) ส่วนเคสทดสอบบนเครื่องจริงใน [TEST-CASES](../../docs/TEST-CASES.md) ใช้เลขสองหลัก (`M01` ถึง `M10`) จึงแยกได้จากจำนวนหลัก ไม่ใช่จากเครื่องหมายขีด

### 2.2 รหัสเคสทดสอบระดับชุด

นอกจาก TC-01 ถึง TC-24 ซึ่งเป็นเคสระดับระบบ ยังมีรหัสเคสย่อยที่ขึ้นต้นด้วยตัวอักษรตัวเดียว รหัสเหล่านี้ไม่ใช่รหัสความต้องการ และไม่ควรนำไปอ้างเป็นข้อกำหนด
| กลุ่ม | หมายถึง | ตัวอย่าง | ที่มาของชุด |
| --- | --- | --- | --- |
| P | สัญญา HTTP และ API บน host จริง | P10 ถึง P13 | [TEST-CASES](../../docs/TEST-CASES.md) |
| U | เส้นทางแขกในเบราว์เซอร์ | U-02, U-05 | [TEST-CASES](../../docs/TEST-CASES.md) |
| V | ตัวอัดวิดีโอในหน้าเว็บ | V01 ถึง V06 | [TEST-CASES](../../docs/TEST-CASES.md) |
| M | เครื่องจริง (manual) | M01, M02 | [TEST-CASES](../../docs/TEST-CASES.md) |
| Q | QR และลิงก์ที่แขกได้รับ | Q04 | [TEST-CASES](../../docs/TEST-CASES.md) |
| E | การซ้อมวันงาน | E04 | [TEST-CASES](../../docs/TEST-CASES.md) |
| R | การกู้คืนเมื่อเกิดเหตุ | R01 ถึง R04 | [TEST-CASES](../../docs/TEST-CASES.md) |
| S | ความปลอดภัย (และ stability probes ในอีกไฟล์) | S01 ถึง S26 ตามที่ทะเบียนกลางอ้าง | [DOCUMENT-PLAN](../DOCUMENT-PLAN.md) TC-10, TC-11, TC-23, [STABILITY](../../docs/STABILITY.md) |
| N | name gate และการตรวจชื่อ | N-01 ถึง N-06 | [QA-REPORT](../../docs/QA-REPORT.md) |
| A | อัลบั้ม การค้นหา และสถานะว่าง | A-02 ถึง A-05 | [QA-REPORT](../../docs/QA-REPORT.md) |
| C | การ์ดขอบคุณ | C-01 ถึง C-05 | [QA-REPORT](../../docs/QA-REPORT.md) |
| D | อุปกรณ์และความกว้างหน้าจอ | D-01, D-02 | [QA-REPORT](../../docs/QA-REPORT.md) |
| G | ตัวจำกัดอัตราและงบวิดีโอ | G01 ถึง G05 | [DOCUMENT-PLAN](../DOCUMENT-PLAN.md) TC-08 |
| B | เพดานการอ่านต่อวัน | B01 ถึง B06 | [DOCUMENT-PLAN](../DOCUMENT-PLAN.md) TC-07 |

### 2.3 ข้อควรระวังเรื่องรหัสที่หน้าตาซ้ำกัน
| ปัญหาที่พบ | ตัวอย่างที่ทำให้สับสน | วิธีแยก |
| --- | --- | --- |
| ตัวอักษรเดี่ยวใช้ทั้งเป็นกลุ่มทดสอบและเป็นรหัสความต้องการ | `C-01` ใน QA-REPORT คือเคสการ์ด แต่ `C-01` ใน SRS คือข้อจำกัดเรื่องเพดาน free tier | ดูเอกสารประกอบและหัวข้อ ถ้าอยู่ในตารางเคสทดสอบให้ถือเป็นเคส |
| ตัวอักษรเดี่ยวใช้ทั้งเป็นกลุ่มทดสอบและเป็นรหัสความเสี่ยง | `R01` ใน TEST-CASES คือเคสกู้คืน แต่ `R-01` ใน RISK-REGISTER คือความเสี่ยงคำขอหมด | ความเสี่ยงมี 12 ข้อและอยู่ในทะเบียนความเสี่ยงเท่านั้น ส่วนเคสกู้คืนมี 4 ข้อ |
| ตัวอักษร S ใช้ทั้งในชุดความปลอดภัยและใน stability probes | `S02` ใน STABILITY คือ Range request แต่ `S02` ในทะเบียนกลางอยู่ในชุดตรวจรหัสงาน (TC-06) | ชุด security มี 42 เคส ส่วน STABILITY มี 15 เคส ให้ดูชื่อไฟล์ประกอบ |
| ตัวอักษรเดี่ยวใช้ทั้งเป็นกลุ่มทดสอบและเป็นรหัสหลักฐาน | `E04` ใน TEST-CASES คือการซ้อมวันงาน แต่ `E4` ในทะเบียนกลางคือ DESIGN | หลักฐานเขียนเป็น E ตามด้วยเลขไม่มีศูนย์นำหน้า |
| โหนดในแผนภาพหน้าตาเหมือนรหัส | `W2`, `W10`, `G6`, `B9` ใน PROCESS-FLOWS | เป็นชื่อโหนด Mermaid ไม่ใช่รหัสทดสอบและไม่ใช่รหัสความต้องการ |
| ชื่อชุดทดสอบที่ไม่มีเลขกำกับ | `queue test`, `scenario L`, `HEIC-REAL`, `storage_full` | เป็นชื่อไฟล์หรือชื่อเคสใน TESTING และ TEST-CASES ใช้เป็นหลักฐานได้ แต่ไม่มีลำดับให้อ้าง จึงต้องอ้างพร้อมชื่อไฟล์ต้นทางเสมอ |

ข้อสังเกตนี้ไม่ใช่ข้อบกพร่องที่แก้ได้ในวันเดียว เพราะการเปลี่ยนรหัสจะทำให้เอกสารที่อ้างอยู่แล้วทั้งหมดเสียการเชื่อมโยง ทางแก้ที่เสนอคือการเติมคำนำหน้าให้รหัสเคสทดสอบในรอบแก้ไขถัดไป เช่นเปลี่ยน `C-01` เป็น `TCC-01` ซึ่งต้องทำพร้อมกันทั้งชุดและบันทึกเป็น CR ใหม่ ไม่ใช่แก้ทีละฉบับ

## 3. ศัพท์เทคนิค
| ศัพท์ | ความหมายในชุดเอกสารนี้ | เอกสารที่อธิบายต่อ | ข้อควรระวัง |
| --- | --- | --- | --- |
| R2 | บริการเก็บวัตถุของ Cloudflare ไม่คิดค่า egress แต่คิดค่าพื้นที่ | [C4-ARCHITECTURE](../03-modeling/C4-ARCHITECTURE.md), [DATA-MODEL](../03-modeling/DATA-MODEL.md) | เพดานฟรี 10 GB-month ไม่ใช่ 10 GB ตลอดชีพ |
| Worker request | คำขอที่เข้าโค้ด Worker นับรวม cache hit แต่ไม่นับ static asset | [QUOTA-OPTIONS](../../docs/QUOTA-OPTIONS.md) | cache ไม่ช่วยลดจำนวนคำขอ เพราะ Worker รันก่อน cache |
| static asset | ไฟล์ใน `public/` ที่ Cloudflare เสิร์ฟเองโดยไม่เข้า Worker | [C4-ARCHITECTURE](../03-modeling/C4-ARCHITECTURE.md) | ใช้เก็บภาพที่แขกอัปโหลดไม่ได้ และไม่รองรับ Range |
| Durable Object | ออบเจ็กต์ที่มี state และประมวลผลทีละคำขอ ใช้เป็น mutex และตัวนับ | [C4-ARCHITECTURE](../03-modeling/C4-ARCHITECTURE.md) | มีสองตัวคือ `SyncLock` และ `UploadGuard` |
| subrequest | คำขอที่ Worker ยิงออกไปข้างนอกในการทำงานหนึ่งครั้ง | [C4-ARCHITECTURE](../03-modeling/C4-ARCHITECTURE.md) | เพดาน 50 ครั้งต่อ invocation เป็นเหตุที่ archive ได้ 10 ไฟล์ต่อรอบบน free (หนึ่งไฟล์ใช้ 4 subrequest) |
| bundle read | การรวมภาพย่อหลายภาพไว้ในคำตอบ HTTP เดียวด้วย `multipart/mixed` | [ADR-03](../04-design/ADR.md), [API-CONTRACT](../04-design/API-CONTRACT.md) | เพดาน 8 ภาพ 200 KB ต่อส่วน และ 620 KB ต่อคำตอบ |
| create-only | การเขียนที่ล้มเหลวเมื่อ key มีอยู่แล้ว ใช้ `If-None-Match: *` | [ADR-05](../04-design/ADR.md), [SECURITY](../../docs/SECURITY.md) | ป้องกันการเขียนทับ ไม่ได้ป้องกันการอ่าน |
| fail-open | เมื่อตัวป้องกันล้ม ให้ผ่านคำขอต่อไปแทนการบล็อก | [ADR-06](../04-design/ADR.md), [SECURITY](../../docs/SECURITY.md) | เลือกเพราะแขกทั้งห้องอยู่หลัง IP เดียว |
| Range request | คำขอแบบขอช่วงไบต์ ต้องตอบ 206 พร้อม `Content-Range` | [API-CONTRACT](../04-design/API-CONTRACT.md), [STABILITY](../../docs/STABILITY.md) | Safari ต้องได้ 206 จึงจะเล่นวิดีโอได้ |
| cursor | ตัวชี้ตำแหน่งหน้าถัดไปของ R2 listing | [API-CONTRACT](../04-design/API-CONTRACT.md), [DATA-MODEL](../03-modeling/DATA-MODEL.md) | cursor เก่าอาจใช้ไม่ได้ถ้ามี object เพิ่มระหว่างนั้น |
| poster frame | ภาพนิ่งที่ใช้แทนวิดีโอก่อนเล่น | [DATA-MODEL](../03-modeling/DATA-MODEL.md) | เก็บเป็น `m/<id>-p.jpg` ขนาด 480 px |
| ภาพย่อ (thumbnail) | ภาพขนาด 360 px ที่ใช้ในตารางอัลบั้ม | [DATA-MODEL](../03-modeling/DATA-MODEL.md) | เก็บเป็น `m/<id>-t.jpg` และใช้ใน bundle |
| prep | การเตรียมไฟล์บนเครื่องก่อนส่ง แปลง ย่อ เข้ารหัสใหม่ ตัด EXIF ทำภาพย่อ | [ADR-08](../04-design/ADR.md), [LIMITATIONS](../../docs/LIMITATIONS.md) | ทำที่ฝั่ง client เพื่อลดทั้งพื้นที่และเวลาในการส่ง |
| EXIF และ APP1 | ส่วนข้อมูลในไฟล์ JPEG ที่เก็บข้อมูลกล้อง รวมถึงพิกัด GPS | [DFD-PRIVACY](../03-modeling/DFD-PRIVACY.md), [SECURITY](../../docs/SECURITY.md) | ระบบตัด APP1 และ comment ก่อนส่ง |
| HEIC และ HEVC | รูปแบบภาพและวิดีโอที่ iPhone ใช้เป็นค่าเริ่มต้น | [LIMITATIONS](../../docs/LIMITATIONS.md), [SRS](../02-requirements/SRS.md) | HEIC แปลงได้ MOV ถูกปฏิเสธพร้อมข้อความ |
| residual risk | ความเสี่ยงที่ยังเหลือหลังใช้มาตรการแล้ว | [RISK-REGISTER](../05-quality/RISK-REGISTER.md) | ทุกข้อที่เหลือต้องมีเจ้าของและวิธีปิด |
| MoSCoW | วิธีจัดลำดับความสำคัญเป็น Must, Should, Could, Won't | [SRS](../02-requirements/SRS.md), [ROADMAP](ROADMAP.md) | ใช้ชุดเดียวทั้งชุดเอกสาร ห้ามจัดลำดับใหม่เฉพาะฉบับ |
| NFR | คุณลักษณะคุณภาพที่วัดได้ เช่น เวลา ประสิทธิภาพ ความปลอดภัย | [NFR-SPEC](../05-quality/NFR-SPEC.md) | ต้องมีวิธีวัดและเครื่องมือทุกข้อ |
| Worker secret | ค่าลับที่เก็บฝั่ง Cloudflare และไม่ปรากฏในโค้ดหรือ URL | [SECURITY](../../docs/SECURITY.md) | ใช้กับ `SYNC_TOKEN` และ `GOOGLE_REFRESH_TOKEN` |
| header `x-sync-token` | วิธีส่ง token ของผู้ดูแล | [API-CONTRACT](../04-design/API-CONTRACT.md) | เปลี่ยนจาก query string เมื่อ 20 พฤศจิกายน 2026 |
| presigned URL | URL ที่ลงนามแล้วเพื่อให้อ่านวัตถุจาก R2 โดยตรงในช่วงเวลาหนึ่ง | [QUOTA-OPTIONS](../../docs/QUOTA-OPTIONS.md) | ใช้กับ custom domain ไม่ได้ และไม่มี CDN cache |
| custom domain | โดเมนของตัวเองที่ผูกกับ bucket เพื่อให้สื่อไม่กิน Worker request | [QUOTA-OPTIONS](../../docs/QUOTA-OPTIONS.md) | zone ต้องอยู่ใน account เดียวกับ bucket |
| lifecycle rule | กฎของ R2 ที่ลบวัตถุตามอายุการอัปโหลด | [RETENTION](../../docs/RETENTION.md) | ไม่ได้ใช้ในงานนี้ เพราะลบตามอายุไม่ใช่วันหลังงาน |
| TTL | เวลาหมดอายุของ lock หรือค่าใน storage | [C4-ARCHITECTURE](../03-modeling/C4-ARCHITECTURE.md) | ใช้กับ `SyncLock` เพื่อไม่ให้ lock ค้างถ้า isolate ตาย |
| service worker | สคริปต์ในเบราว์เซอร์ที่ให้ shell ทำงานได้ตอนออฟไลน์ | [C4-ARCHITECTURE](../03-modeling/C4-ARCHITECTURE.md) | ไม่ลงทะเบียนใน LINE เพราะทำให้พัง |
| IndexedDB | ฐานข้อมูลในเบราว์เซอร์ที่ใช้เก็บคิวอัปโหลด | [SEQUENCE-DIAGRAMS](../03-modeling/SEQUENCE-DIAGRAMS.md) | คิวต้องกู้คืนได้หลังรีเฟรช |
| localStorage | พื้นที่เก็บค่าเล็ก ๆ ในเบราว์เซอร์ ใช้จำชื่อแขกและ `my_names` | [DATA-MODEL](../03-modeling/DATA-MODEL.md) | ไม่ใช่ที่เก็บความลับ และหายในโหมดไม่ระบุตัวตน |
| CSP | Content Security Policy: นโยบายที่จำกัดแหล่งของสคริปต์และสื่อ | [SECURITY](../../docs/SECURITY.md) | เป็นเหตุที่ต้องใช้ build ของตัวแปลง HEIC ที่ไม่ต้องใช้ `unsafe-eval` |
| p90 | เปอร์เซ็นไทล์ที่ 90 ของค่าที่วัดได้ | [NFR-SPEC](../05-quality/NFR-SPEC.md), [CPU-MEASUREMENTS](../../docs/CPU-MEASUREMENTS.md) | ใช้คู่กับ median เสมอ เพราะค่าเฉลี่ยกลบหางยาวของกราฟ |
| cold start | คำขอแรกหลังระบบปลุก Worker ขึ้นใหม่ ซึ่งใช้เวลามากกว่าปกติ | [CPU-MEASUREMENTS](../../docs/CPU-MEASUREMENTS.md) | วัดได้ถึง 16 ms จึงยังคงเพดานไบต์ไว้ |
| idempotent | การทำงานซ้ำแล้วผลไม่เปลี่ยน เช่นส่งภาพเดิมซ้ำด้วย id เดิม | [SECURITY](../../docs/SECURITY.md) | อาศัย create-only และ id ที่สร้างจากเวลา |

## 4. ตารางศัพท์ไทยและอังกฤษเพื่อความสม่ำเสมอ
| คำที่ใช้ในชุดนี้ | English | ความหมาย | คำที่หลีกเลี่ยง |
| --- | --- | --- | --- |
| อัลบั้มภาพร่วมงาน | shared album | อัลบั้มเดียวที่แขกทุกคนเห็นภาพเดียวกัน | อัลบั้มสาธารณะ (ผิด เพราะเป็นกึ่งสาธารณะ) |
| เจ้าภาพ | host | ผู้จัดงานและผู้ถือสำเนาต้นฉบับ | ลูกค้า, เจ้าบ่าว, เจ้าสาว |
| แขก | guest | คนที่ถือลิงก์และใช้งานในงาน | ผู้ใช้, ยูสเซอร์, end user |
| ผู้ดูแลวันงาน | operator | ผู้ถือ token และรันขั้นตอน purge กับ sync | แอดมิน, admin |
| รหัสงาน | event code | ค่าใน query string ที่ใช้เปิดอัลบั้ม | รหัสผ่าน, password, PIN |
| ลิงก์ | link | URL ที่แขกได้รับและใช้เข้าใช้งาน | (ใช้ URL เมื่อหมายถึงที่อยู่เชิงเทคนิค) |
| ภาพย่อ | thumbnail | ภาพ 360 px ที่ใช้ในตาราง | รูปเล็ก, thumb |
| ภาพตัวอย่าง | preview | ภาพที่แสดงก่อนยืนยันหรือก่อนดาวน์โหลด | ภาพโหลด |
| ต้นฉบับ | original | ไฟล์เต็มที่ไม่ได้ย่อ | ไฟล์ใหญ่, full |
| แถบตรวจก่อนส่ง | review strip | พื้นที่ที่แขกตรวจและลบไฟล์ก่อนกดอัปโหลด | ตะกร้า, queue (ใช้คิวเมื่อหมายถึงคิวอัปโหลด) |
| คิวออฟไลน์ | offline queue | รายการไฟล์ที่รอส่งและเก็บในเครื่อง | ถังพักไฟล์ |
| สองนาฬิกา | two clocks | การแยก `UPLOAD_UNTIL` ออกจาก `EXPIRES_AT` | วันปิดงาน |
| ปิดรับส่ง | upload window closed | สถานะที่ `/api/upload` ตอบ 410 แต่ยังอ่านได้ | ปิดงาน, ปิดอัลบั้ม |
| ปิดรับชม | album closed or expired | สถานะที่ทุก endpoint ตอบ 410 | ลบอัลบั้ม (ผิด เพราะไบต์ยังอยู่) |
| เพดานคำขอ | request ceiling | จำนวนคำขอสูงสุดที่ใช้ได้ต่อวัน | โควตา (ใช้เมื่อหมายถึงเพดานที่ผู้ให้บริการกำหนด) |
| ตัวจำกัดอัตรา | rate limit | ตัวนับจำนวนครั้งต่อช่วงเวลาต่อ IP | แบน, บล็อกแขก |
| งบไบต์ | byte budget | เพดานขนาดต่อส่วนและต่อคำตอบของ bundle | ขนาดสูงสุด (กำกวม) |
| ทางถอย | fallback | เส้นทางสำรองเมื่อวิธีหลักล้ม | ทางเลือก (ใช้เมื่อเป็นทางเลือกจริง) |
| การเตรียมไฟล์ | prep | การแปลงและตัดแต่งไฟล์บนเครื่องก่อนส่ง | อัปโหลด (คนละขั้น) |
| ข้อความบนหน้าจอ | screen copy | ข้อความที่แขกเห็นและถือเป็นส่วนหนึ่งของฟีเจอร์ | ข้อความ error |
| การ์ดขอบคุณ | thank-you card | การ์ดที่แขกดาวน์โหลดโดยมีชื่อตัวเอง | การ์ดอวยพร |
| ดาวน์โหลด | download | บันทึกไฟล์ลงเครื่อง | เซฟรูป |
| อัปโหลด | upload | ส่งไฟล์จากเครื่องขึ้น R2 | อัป, ส่งรูป |

## 5. ศัพท์ที่ตั้งใจไม่ใช้
| ศัพท์ | เหตุผลที่ไม่ใช้ | ใช้แทน |
| --- | --- | --- |
| INP | ไม่ได้วัดในโครงการนี้ และไม่มีตัวเลขรองรับ | เวลาโหลดหน้าจอ และ p90 ของ API |
| SLA | ไม่มีข้อตกลงระดับบริการกับแขก และทีมมีคนเดียว | เป้าหมายที่วัดได้ใน NFR |
| uptime 99.9% | ไม่ได้วัดจริง และไม่มีเครื่องมือเฝ้าที่ให้ตัวเลขนี้ได้ | "ไม่มี alerting" และข้อเสนอ uptime check ใน v1.2 |
| story point | ไม่มี Velocity ที่วัดได้ของทีมหนึ่งคน | เวลาที่วัดได้ หรือ ESTIMATE พร้อมเหตุผล |
| ผู้ใช้ | ทำให้แขกกับเจ้าภาพปนกัน | แขก, เจ้าภาพ, ผู้ดูแลวันงาน |
| คลาวด์ | กว้างเกินกว่าจะบอกอะไร | Cloudflare, R2, Workers ตามบริบท |
| serverless | เป็นคำอธิบายตลาด ไม่ใช่คำอธิบายพฤติกรรม | Worker, Durable Object, cron trigger |

## 6. แผนที่เอกสาร D-00 ถึง D-24
| รหัส | ไฟล์ | วัตถุประสงค์หนึ่งบรรทัด |
| --- | --- | --- |
| D-00 | [README](../README.md) | ทางเข้าเอกสารทั้งหมด อธิบายวิธีอ่านและลำดับที่ควรอ่าน |
| D-01 | [CASE-STUDY](../00-case-study/CASE-STUDY.md) | กรณีศึกษาเรื่องเล่าของโครงการ เหตุการณ์จริง และบทเรียน |
| D-02 | [PRODUCT-BRIEF](../01-discovery/PRODUCT-BRIEF.md) | ปัญหา เป้าหมาย ตัวชี้วัด และทางเลือกเชิงกลยุทธ์ |
| D-03 | [STAKEHOLDER-MATRIX](../01-discovery/STAKEHOLDER-MATRIX.md) | ผู้มีส่วนได้ส่วนเสีย บทบาท และผู้ตัดสินในแต่ละเรื่อง |
| D-04 | [AS-IS-TO-BE](../01-discovery/AS-IS-TO-BE.md) | สภาพปัจจุบัน สภาพที่ต้องการ และช่องว่าง GAP-01 ถึง GAP-06 |
| D-05 | [SRS](../02-requirements/SRS.md) | ข้อกำหนด FR-01 ถึง FR-17 และ NFR-01 ถึง NFR-12 พร้อมเกณฑ์ยอมรับ |
| D-06 | [USER-STORIES](../02-requirements/USER-STORIES.md) | เรื่องราวของแขกและเจ้าภาพ US-01 ถึง US-10 พร้อมเกณฑ์ยอมรับรายเรื่อง |
| D-07 | [USE-CASES](../02-requirements/USE-CASES.md) | กรณีใช้งาน UC-01 ถึง UC-08 พร้อมเส้นทางหลักและเส้นทางผิดพลาด |
| D-08 | [BUSINESS-RULES](../02-requirements/BUSINESS-RULES.md) | กฎธุรกิจ BR-01 ถึง BR-08 ที่ระบบบังคับใช้ |
| D-09 | [TRACEABILITY-MATRIX](../02-requirements/TRACEABILITY-MATRIX.md) | ตารางเชื่อมความต้องการ การออกแบบ และเคสทดสอบ |
| D-10 | [PROCESS-FLOWS](../03-modeling/PROCESS-FLOWS.md) | ผังกระบวนการ PF-01 ถึง PF-03 และจำนวนคำขอในแต่ละเส้นทาง |
| D-11 | [C4-ARCHITECTURE](../03-modeling/C4-ARCHITECTURE.md) | สถาปัตยกรรมระดับบริบทและองค์ประกอบ พร้อมเหตุผลของแต่ละชิ้น |
| D-12 | [DATA-MODEL](../03-modeling/DATA-MODEL.md) | แบบจำลอง key บน R2 และ metadata ที่เป็นแหล่งความจริง |
| D-13 | [SEQUENCE-DIAGRAMS](../03-modeling/SEQUENCE-DIAGRAMS.md) | แผนภาพลำดับ SEQ-01 ถึง SEQ-05 ของเส้นทางสำคัญ |
| D-14 | [DFD-PRIVACY](../03-modeling/DFD-PRIVACY.md) | การไหลของข้อมูลส่วนบุคคล PII-01 ถึง PII-07 และขอบเขตความเชื่อถือ |
| D-15 | [UI-WIREFRAMES](../04-design/UI-WIREFRAMES.md) | หน้าจอทั้งสามแท็บ สถานะว่าง ข้อผิดพลาด และข้อความที่แขกเห็น |
| D-16 | [API-CONTRACT](../04-design/API-CONTRACT.md) | สัญญา API ทุก endpoint รวม error code และเพดาน |
| D-17 | [ADR](../04-design/ADR.md) | บันทึกการตัดสินใจ ADR-01 ถึง ADR-10 พร้อมทางเลือกที่ตัดออก |
| D-18 | [NFR-SPEC](../05-quality/NFR-SPEC.md) | วิธีวัด เครื่องมือ และเกณฑ์ผ่านของ NFR แต่ละข้อ |
| D-19 | [RISK-REGISTER](../05-quality/RISK-REGISTER.md) | ความเสี่ยง R-01 ถึง R-12 พร้อมเจ้าของและมาตรการ |
| D-20 | [TEST-PLAN](../05-quality/TEST-PLAN.md) | ระดับทดสอบ แผนรัน และการเชื่อม TC-01 ถึง TC-24 |
| D-21 | [UAT](../05-quality/UAT.md) | สถานการณ์ทดสอบยอมรับและหลักฐานการยอมรับจากผู้ยอมรับสามบทบาท |
| D-22 | [ROADMAP](ROADMAP.md) | สถานะปัจจุบัน แผนรุ่น MoSCoW และจุดส่งมอบ M1 ถึง M5 |
| D-23 | [CHANGE-REQUEST-LOG](CHANGE-REQUEST-LOG.md) | คำขอเปลี่ยนแปลง CR-01 ถึง CR-06 กระบวนการ และแม่แบบผลกระทบ |
| D-24 | เอกสารนี้ | รหัสทั้งหมด ศัพท์เทคนิค ตารางคำไทยอังกฤษ และแผนที่เอกสาร |

## 7. ข้อสังเกตเรื่องรหัสที่ยังไม่ตรงกัน
| จุดที่พบ | รายละเอียด | ผลต่อผู้อ่าน | ทางแก้ |
| --- | --- | --- | --- |
| สมมติฐานเกินทะเบียนกลาง | ทะเบียนกลางระบุ A-01 ถึง A-06 แต่ SRS หัวข้อ 6.5 เพิ่ม A-07 และ A-08 | ผู้อ่านที่ยึดทะเบียนกลางจะไม่รู้จัก A-07 และ A-08 | บันทึก A-07 และ A-08 เพิ่มในทะเบียนกลางก่อนแก้เอกสารอื่น |
| จำนวน TC ไม่ตรงกันในทะเบียนกลาง | หัวข้อ 4.7 เขียน TC-01 ถึง TC-20 แต่หัวข้อ 4.9 และเอกสารอื่นใช้ถึง TC-24 | การอ้าง TC-21 ถึง TC-24 อาจดูเหมือนอ้างเกินทะเบียน | แก้บรรทัดในหัวข้อ 4.7 ให้เป็น TC-24 |
| รหัสเดียวมีความหมายสองอย่าง | ทะเบียนกลาง C-06 คืองบประมาณ 0 บาท แต่ SRS หัวข้อ 2.4 ใช้ C-06 เป็นทีมหนึ่งคนกับ token ที่หมดอายุใน 7 วัน | ผู้อ่านที่อ้าง C-06 อาจหมายถึงคนละเรื่อง | แยกเป็นสองรหัสในทะเบียนกลางก่อน แล้วแก้ SRS ให้ตรง |
| รหัสเคสทดสอบทับกับรหัสอื่น | ตัวอักษรเดี่ยว C, R, E, M ใช้ทั้งเป็นกลุ่มทดสอบและเป็นรหัสข้อจำกัด ความเสี่ยง หลักฐาน และจุดส่งมอบ | อ่านผิดได้ถ้าไม่ดูเอกสารประกอบ | เติมคำนำหน้าให้รหัสเคสทดสอบในรอบถัดไป และบันทึกเป็น CR |

ข้อสังเกตทั้งสี่ข้อเป็นเรื่องของทะเบียน ไม่ใช่ของเนื้อหาความต้องการ การแก้จึงต้องทำที่ [DOCUMENT-PLAN](../DOCUMENT-PLAN.md) ก่อน แล้วค่อยไล่แก้เอกสารที่อ้าง ตามกติกาในหัวข้อ 4 ของทะเบียนกลางที่ห้ามตั้งรหัสใหม่ในเอกสารอื่น

## 8. References
| เอกสาร | ความสัมพันธ์ |
| --- | --- |
| [DOCUMENT-PLAN](../DOCUMENT-PLAN.md) | แหล่งจริงของรหัส ช่วงเลข และข้อตกลงการเขียน (E0) |
| [SRS](../02-requirements/SRS.md) | นิยาม FR, NFR, AC และคำศัพท์ที่ใช้ร่วมกัน |
| [C4-ARCHITECTURE](../03-modeling/C4-ARCHITECTURE.md) | คำอธิบายองค์ประกอบทางเทคนิคที่อภิธานนี้ย่อไว้ |
| [API-CONTRACT](../04-design/API-CONTRACT.md) | ชื่อ endpoint, error code และ header ที่อ้างในตารางศัพท์ |
| [NFR-SPEC](../05-quality/NFR-SPEC.md) | วิธีวัด p90, ความพร้อมใช้ และเกณฑ์คุณภาพอื่น |
| [TEST-CASES](../../docs/TEST-CASES.md) | ชุดเคสทดสอบ P, U, V, M, Q, E, R และรูปแบบรหัส |
| [SECURITY](../../docs/SECURITY.md) | ศัพท์ด้านความปลอดภัย ได้แก่ create-only, fail-open และ CSP |
| [QUOTA-OPTIONS](../../docs/QUOTA-OPTIONS.md) | ศัพท์ด้านคำขอ ได้แก่ Worker request, static asset และ presigned URL |
| [RETENTION](../../docs/RETENTION.md) | ศัพท์ด้านวงจรชีวิต ได้แก่ สองนาฬิกา และ lifecycle rule |
