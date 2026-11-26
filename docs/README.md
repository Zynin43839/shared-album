# shared-album: ชุดเอกสารวิเคราะห์ธุรกิจและวิเคราะห์ระบบ

> ชุดเอกสาร BA/SA ครบวงจรของระบบอัลบั้มภาพร่วมงาน
> ตั้งแต่ค้นพบปัญหา เก็บความต้องการ ออกแบบ จนถึงส่งมอบ พร้อมการตรวจสอบย้อนกลับ
>
> ฉบับภาษาอังกฤษ: [en/README.md](en/README.md)

shared-album คืออัลบั้มภาพสำหรับงานเลี้ยงที่แขกเปิดลิงก์เดียว ถ่ายภาพหรืออัดคลิปจากเบราว์เซอร์
เห็นภาพของทุกคนในอัลบั้มเดียวกัน และดาวน์โหลดการ์ดขอบคุณที่พิมพ์ชื่อตัวเองได้
ระบบสร้างและใช้งานจริงบน Cloudflare free tier แล้ว fork เป็น portfolio โดยแทนข้อมูลส่วนตัว
ของผู้จัดงานและแขกทั้งหมด

## ข้อมูลเอกสาร
| หัวข้อ | รายละเอียด |
| --- | --- |
| ชื่อชุดเอกสาร | ชุดเอกสาร BA/SA: shared-album |
| เวอร์ชัน | 1.0 |
| วันที่จัดทำ | 25 พฤศจิกายน 2569 |
| สถานะ | ฉบับสมบูรณ์ 1.0 |
| จำนวนเอกสาร | 25 ฉบับ (D-00 ถึง D-24) ไทยและอังกฤษ |

## กลุ่มผู้อ่าน

ชุดเอกสารนี้เหมาะกับผู้ว่าจ้างและผู้สัมภาษณ์ตำแหน่ง Business Analyst, System Analyst และ
Solution Architect ที่ต้องการเห็นวิธีคิดครบวงจร ตั้งแต่การแปลงปัญหาธุรกิจเป็นความต้องการที่วัดได้
ไปจนถึงการตัดสินใจเชิงสถาปัตยกรรมที่มีตัวเลขรองรับ

## จุดเด่นของชุดเอกสาร

- ความต้องการเชิงหน้าที่ 17 ข้อและคุณลักษณะคุณภาพ 12 ข้อ ผูกกับกรณีทดสอบครบทุกข้อ
- คุณลักษณะคุณภาพเขียนเป็นสถานการณ์ที่วัดได้ตามแนว ISO/IEC 25010 พร้อมค่าที่วัดจริงจาก production
- บันทึกการตัดสินใจ 10 ข้อในรูปแบบ ADR มีบริบท ทางเลือก และผลที่ตามมา
- ความเสี่ยง 12 ข้อแยกสาเหตุเป็นความผิดพลาดของเรา (O) กับเพดานแพลตฟอร์ม (P) พร้อมหลักฐานการปิด
- ระบุข้อจำกัดที่ยังเปิดอยู่ตรงไปตรงมา ไม่กลบด้วยคำว่า "น่าจะผ่าน"

## ผลลัพธ์ที่ส่งมอบ
| ผลลัพธ์ | รายละเอียด | ที่เก็บ |
| --- | --- | --- |
| เอกสาร 25 ฉบับ | Markdown เป็นแหล่งจริง พร้อม PDF ทุกฉบับ | `docs/` และ `output/pdf/` |
| ฉบับภาษาอังกฤษ | แปลขนานทั้ง 25 ฉบับ | `docs/en/` และ `output/pdf/en/` |
| ระบบที่ใช้งานได้ | Worker + R2 + Durable Objects พร้อมชุดทดสอบ | โฟลเดอร์โครงการ |

## เกี่ยวกับชุดเอกสารนี้

ชุดเอกสารนี้บันทึกการทำงานของโครงการ shared-album ในบทบาทนักวิเคราะห์ธุรกิจและนักวิเคราะห์ระบบ
เนื้อหาครอบคลุมการเข้าใจปัญหา การเก็บความต้องการ การสร้างแบบจำลอง การออกแบบ การประกันคุณภาพ
และการส่งมอบ รวม 25 ฉบับ

โครงการนี้เป็นโครงการส่วนบุคคลที่ลงมือสร้างระบบจริงด้วยตนเอง (self-initiated) แต่เขียนบทวิเคราะห์
ในมุมของทีมขนาดเล็ก โดยระบุบทบาทแทนชื่อบุคคล เพื่อให้เห็นวิธีคิดและวิธีทำงานอย่างมืออาชีพ
ตัวเลขทุกตัวมาจากการวัดจริงในโครงการ และอ้างอิงไฟล์ต้นทางตามรหัส E1 ถึง E19 ใน
[DOCUMENT-PLAN](DOCUMENT-PLAN.md)

## โครงสร้างโฟลเดอร์
| โฟลเดอร์ | เก็บอะไร |
| --- | --- |
| 00-case-study | เอกสารเล่าเรื่องหลักของโครงการ |
| 01-discovery | การทำความเข้าใจปัญหา ผู้มีส่วนได้ส่วนเสีย และสภาพปัจจุบัน |
| 02-requirements | ความต้องการ เรื่องราวผู้ใช้ กรณีใช้งาน กฎธุรกิจ และการตรวจสอบย้อนกลับ |
| 03-modeling | แบบจำลองกระบวนการ สถาปัตยกรรม ข้อมูล ลำดับ และความเป็นส่วนตัว |
| 04-design | การออกแบบหน้าจอ สัญญา API และบันทึกการตัดสินใจ |
| 05-quality | ข้อกำหนดคุณภาพ ความเสี่ยง แผนทดสอบ และการยอมรับ |
| 06-delivery | แผนส่งมอบ บันทึกการเปลี่ยนแปลง และอภิธานศัพท์ |

## สารบัญเอกสาร

### แพ็กเกจ
| รหัส | เอกสาร | ลิงก์ |
| --- | --- | --- |
| D-00 | README (ฉบับนี้) | - |
| D-01 | Case Study | [CASE-STUDY](00-case-study/CASE-STUDY.md) |

### ค้นพบความต้องการ
| รหัส | เอกสาร | ลิงก์ |
| --- | --- | --- |
| D-02 | Product Brief | [PRODUCT-BRIEF](01-discovery/PRODUCT-BRIEF.md) |
| D-03 | Stakeholder Matrix | [STAKEHOLDER-MATRIX](01-discovery/STAKEHOLDER-MATRIX.md) |
| D-04 | As-Is / To-Be | [AS-IS-TO-BE](01-discovery/AS-IS-TO-BE.md) |

### ความต้องการ
| รหัส | เอกสาร | ลิงก์ |
| --- | --- | --- |
| D-05 | SRS | [SRS](02-requirements/SRS.md) |
| D-06 | User Stories | [USER-STORIES](02-requirements/USER-STORIES.md) |
| D-07 | Use Cases | [USE-CASES](02-requirements/USE-CASES.md) |
| D-08 | Business Rules | [BUSINESS-RULES](02-requirements/BUSINESS-RULES.md) |
| D-09 | Traceability Matrix | [TRACEABILITY-MATRIX](02-requirements/TRACEABILITY-MATRIX.md) |

### แบบจำลอง
| รหัส | เอกสาร | ลิงก์ |
| --- | --- | --- |
| D-10 | Process Flows | [PROCESS-FLOWS](03-modeling/PROCESS-FLOWS.md) |
| D-11 | C4 Architecture | [C4-ARCHITECTURE](03-modeling/C4-ARCHITECTURE.md) |
| D-12 | Data Model | [DATA-MODEL](03-modeling/DATA-MODEL.md) |
| D-13 | Sequence Diagrams | [SEQUENCE-DIAGRAMS](03-modeling/SEQUENCE-DIAGRAMS.md) |
| D-14 | DFD and Privacy | [DFD-PRIVACY](03-modeling/DFD-PRIVACY.md) |

### การออกแบบ
| รหัส | เอกสาร | ลิงก์ |
| --- | --- | --- |
| D-15 | UI Wireframes | [UI-WIREFRAMES](04-design/UI-WIREFRAMES.md) |
| D-16 | API Contract | [API-CONTRACT](04-design/API-CONTRACT.md) |
| D-17 | ADR | [ADR](04-design/ADR.md) |

### คุณภาพ
| รหัส | เอกสาร | ลิงก์ |
| --- | --- | --- |
| D-18 | NFR Specification | [NFR-SPEC](05-quality/NFR-SPEC.md) |
| D-19 | Risk Register | [RISK-REGISTER](05-quality/RISK-REGISTER.md) |
| D-20 | Test Plan | [TEST-PLAN](05-quality/TEST-PLAN.md) |
| D-21 | UAT | [UAT](05-quality/UAT.md) |

### ส่งมอบ
| รหัส | เอกสาร | ลิงก์ |
| --- | --- | --- |
| D-22 | Roadmap | [ROADMAP](06-delivery/ROADMAP.md) |
| D-23 | Change Request Log | [CHANGE-REQUEST-LOG](06-delivery/CHANGE-REQUEST-LOG.md) |
| D-24 | Glossary | [GLOSSARY](06-delivery/GLOSSARY.md) |

## แนะนำลำดับการอ่าน
| เส้นทาง | เหมาะกับ | ลำดับ |
| --- | --- | --- |
| เร็ว | มีเวลาน้อย อยากเห็นภาพรวม | CASE-STUDY แล้วปิดท้ายด้วย GLOSSARY |
| เต็ม | อยากเห็นวิธีคิดครบทุกขั้น | PRODUCT-BRIEF แล้วไล่ตามหมวด 01 ถึง 06 |
| เชิงสถาปัตยกรรม | อยากตรวจการตัดสินใจและสถาปัตยกรรม | SRS, C4-ARCHITECTURE, ADR, NFR-SPEC, RISK-REGISTER |

## หมายเหตุ

ทะเบียนกลางของเอกสารทั้งหมดพร้อมรหัสอ้างอิงและข้อตกลงการจัดทำอยู่ใน
[DOCUMENT-PLAN](DOCUMENT-PLAN.md) ทุกฉบับต้องอัปเดตสถานะในไฟล์นั้นเมื่อแก้ไข
