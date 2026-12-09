import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { getDb } from '../db/pool';
import { requireAuth, signToken } from '../middleware/auth';

const router = Router();

const registerSchema = z.object({
  email: z.string().email('รูปแบบอีเมลไม่ถูกต้อง').max(255),
  password: z.string().min(6, 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร').max(100),
  displayName: z.string().min(1, 'กรุณากรอกชื่อแสดงผล').max(120),
});

const loginSchema = z.object({
  email: z.string().email('รูปแบบอีเมลไม่ถูกต้อง'),
  password: z.string().min(1, 'กรุณากรอกรหัสผ่าน'),
});

router.post('/register', async (req: Request, res: Response) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'ข้อมูลไม่ถูกต้อง' });
    return;
  }

  const { email, password, displayName } = parsed.data;
  const db = getDb();
  const normalizedEmail = email.trim().toLowerCase();

  const existing = await db.query('SELECT id FROM users WHERE email = $1', [normalizedEmail]);
  if (existing.rows.length > 0) {
    res.status(409).json({ error: 'อีเมลนี้ถูกใช้งานแล้ว' });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const result = await db.query<{ id: string; email: string; display_name: string }>(
    'INSERT INTO users (email, password_hash, display_name) VALUES ($1, $2, $3) RETURNING id, email, display_name',
    [normalizedEmail, passwordHash, displayName.trim()]
  );

  const user = result.rows[0];
  const token = signToken({ userId: user.id, email: user.email });
  res.status(201).json({
    token,
    user: { id: user.id, email: user.email, displayName: user.display_name },
  });
});

router.post('/login', async (req: Request, res: Response) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'ข้อมูลไม่ถูกต้อง' });
    return;
  }

  const { email, password } = parsed.data;
  const db = getDb();
  const result = await db.query<{
    id: string;
    email: string;
    password_hash: string;
    display_name: string;
  }>('SELECT id, email, password_hash, display_name FROM users WHERE email = $1', [
    email.trim().toLowerCase(),
  ]);

  if (result.rows.length === 0) {
    res.status(401).json({ error: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' });
    return;
  }

  const user = result.rows[0];
  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) {
    res.status(401).json({ error: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' });
    return;
  }

  const token = signToken({ userId: user.id, email: user.email });
  res.json({
    token,
    user: { id: user.id, email: user.email, displayName: user.display_name },
  });
});

router.get('/me', requireAuth, async (req: Request, res: Response) => {
  const db = getDb();
  const result = await db.query<{
    id: string;
    email: string;
    display_name: string;
    gemini_model: string;
  }>('SELECT id, email, display_name, gemini_model FROM users WHERE id = $1', [req.user!.userId]);

  if (result.rows.length === 0) {
    res.status(404).json({ error: 'ไม่พบผู้ใช้' });
    return;
  }

  const u = result.rows[0];
  res.json({
    id: u.id,
    email: u.email,
    displayName: u.display_name,
    geminiModel: u.gemini_model,
  });
});

export default router;
