# วิธีนำ PossumFit ไปวางบน Google Apps Script

เนื่องจาก Google Apps Script ไม่รองรับ Node.js/PostgreSQL โดยตรง จึงได้เตรียมเวอร์ชัน **Google Apps Script** ที่ใช้ **Google Sheets** เป็นฐานข้อมูล และ **PropertiesService + UrlFetchApp** สำหรับเก็บ Gemini API Key และเรียกใช้งาน AI อย่างปลอดภัยไว้ในโฟลเดอร์นี้

## ขั้นตอนการติดตั้ง (ใช้เวลา ~2 นาที)

1. ไปที่ [https://script.google.com](https://script.google.com) แล้วกด **New project (โครงการใหม่)**
2. ในไฟล์ `Code.gs` (รหัส.gs):
   - ลบโค้ดเดิมทั้งหมด แล้วคัดลอกเนื้อหาจากไฟล์ [Code.gs](Code.gs) มาวางและกดบันทึก (`Ctrl+S`)
3. สร้างไฟล์ HTML ใหม่:
   - กดเครื่องหมาย `+` ข้างๆ **Files** -> เลือก **HTML**
   - ตั้งชื่อไฟล์ว่า `Index` (ตัว `I` พิมพ์ใหญ่ — ระบบจะตั้งเป็น `Index.html`)
   - ลบโค้ดเดิมทั้งหมด แล้วคัดลอกเนื้อหาจากไฟล์ [Index.html](Index.html) มาวางและกดบันทึก (`Ctrl+S`)
4. กด **Deploy (ทำให้ใช้งานได้)** -> **New deployment (การทำให้ใช้งานได้รายการใหม่)**
   - Select type: **Web app (เว็บแอป)**
   - Execute as: **Me (ฉัน)**
   - Who has access: **Only myself** (สำหรับใช้งานส่วนตัว) หรือ **Anyone with Google account**
   - กด **Deploy** และอนุญาตสิทธิ์เข้าถึง Google Sheets และ External Requests (`UrlFetchApp`)
5. เปิด URL ของ Web App ที่ได้:
   - ระบบจะสร้าง Google Sheet ชื่อ `PossumFit_Database` พร้อมแท็บข้อมูลและรายการอาหารตัวอย่างให้อัตโนมัติ!
   - ไปที่เมนู **ตั้งค่า Gemini** เพื่อใส่ Google Gemini API Key ของคุณ
