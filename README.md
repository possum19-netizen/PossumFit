# PossumFit — Personal Nutrition & Calorie Deficit Tracking System

ระบบ Web Application สำหรับคำนวณ BMR/TDEE (สูตร Mifflin-St Jeor), กำหนดเป้าหมาย Calorie Deficit อย่างปลอดภัย, ติดตามแคลอรี่และสารอาหาร (Carbs, Protein, Fat, Fiber, Sugar, Sodium, น้ำดื่ม), ติดตามน้ำหนักแบบ Trend Analysis และวิเคราะห์อาหารด้วย **Google Gemini API** (ข้อความ, รูปภาพ, และ AI Nutrition Assistant)

## โครงสร้างโปรเจกต์

- `backend/` — Node.js + Express + TypeScript + PostgreSQL + JWT + AES-256-GCM + Google Gemini API
- `frontend/` — React + TypeScript + Vite + Tailwind CSS + Chart.js
- `docs/` — [ARCHITECTURE.md](docs/ARCHITECTURE.md) (System Architecture & ER Diagram) และ [API_SPEC.md](docs/API_SPEC.md)
- `docker-compose.yml` — รัน PostgreSQL 16 + Backend + Frontend (Nginx)

## การติดตั้งและใช้งาน (Local Development)

### 1. เตรียมฐานข้อมูล PostgreSQL
สร้างฐานข้อมูลชื่อ `possumfit` (หรือใช้ Docker เฉพาะ Postgres):
```bash
docker compose up -d postgres
```

### 2. ตั้งค่า Backend
```bash
cd backend
cp .env.example .env
# แก้ไข DATABASE_URL, JWT_SECRET, ENCRYPTION_SECRET ตามต้องการ
npm install
npm run migrate
npm run seed
npm run dev
```
Backend จะทำงานที่ `http://localhost:4000`

### 3. ตั้งค่า Frontend
```bash
cd frontend
npm install
npm run dev
```
Frontend จะทำงานที่ `http://localhost:5173`

### 4. รันทั้งหมดด้วย Docker Compose
```bash
docker compose up --build
```
เข้าใช้งานได้ที่ `http://localhost:8080`

## บัญชีทดสอบ (Demo User)
หลังรัน `npm run seed` สามารถเข้าสู่ระบบด้วย:
- **Email**: `demo@possumfit.app`
- **Password**: `Demo1234!`

## การทดสอบ (Unit Tests)
```bash
cd backend
npm test
```

## ความปลอดภัย (Security)
- API Key ของ Google Gemini จะถูกเข้ารหัสด้วย **AES-256-GCM** ในฐานข้อมูล และไม่ส่งกลับไปที่ Frontend แบบ Plaintext
- คำขอทั้งหมดไปยัง Google Gemini ถูกส่งผ่าน Backend เท่านั้น พร้อม Rate Limit และจำกัดขนาดรูปภาพไม่เกิน 5 MB
- ใช้ Parameterized SQL Queries ป้องกัน SQL Injection และแยกข้อมูลผู้ใช้ด้วย JWT (`user_id`)
