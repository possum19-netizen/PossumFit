import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { getDb } from '../db/pool';
import { requireAuth } from '../middleware/auth';
import { encryptSecret, decryptSecret, maskApiKey } from '../utils/crypto';
import { env } from '../config/env';

const router = Router();
router.use(requireAuth);

const ALLOWED_MODELS = [
  'gemini-3.8-flash',
  'gemini-3.5-flash-lite',
  'gemini-3.1-pro-preview',
];

const updateAiSettingsSchema = z.object({
  apiKey: z.string().min(10, 'API Key ไม่ถูกต้อง').max(256).optional(),
  model: z.string().min(3).max(80).optional(),
});

router.get('/ai', async (req: Request, res: Response) => {
  const db = getDb();
  const result = await db.query<{
    gemini_api_key_encrypted: string | null;
    gemini_model: string;
  }>('SELECT gemini_api_key_encrypted, gemini_model FROM users WHERE id = $1', [
    req.user!.userId,
  ]);

  if (result.rows.length === 0) {
    res.status(404).json({ error: 'ไม่พบผู้ใช้' });
    return;
  }

  const row = result.rows[0];
  let hasUserKey = false;
  let maskedKey: string | null = null;

  if (row.gemini_api_key_encrypted) {
    try {
      const plain = decryptSecret(row.gemini_api_key_encrypted);
      hasUserKey = true;
      maskedKey = maskApiKey(plain);
    } catch {
      hasUserKey = false;
    }
  }

  res.json({
    hasUserKey,
    hasSystemKey: Boolean(env.GEMINI_SYSTEM_API_KEY),
    maskedKey,
    model: row.gemini_model || env.GEMINI_DEFAULT_MODEL,
    availableModels: ALLOWED_MODELS,
  });
});

router.put('/ai', async (req: Request, res: Response) => {
  const parsed = updateAiSettingsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'ข้อมูลไม่ถูกต้อง' });
    return;
  }

  const { apiKey, model } = parsed.data;
  const db = getDb();

  if (apiKey) {
    const encrypted = encryptSecret(apiKey.trim());
    await db.query(
      'UPDATE users SET gemini_api_key_encrypted = $1, updated_at = NOW() WHERE id = $2',
      [encrypted, req.user!.userId]
    );
  }

  if (model) {
    await db.query('UPDATE users SET gemini_model = $1, updated_at = NOW() WHERE id = $2', [
      model.trim(),
      req.user!.userId,
    ]);
  }

  res.json({ message: 'บันทึกการตั้งค่า Google Gemini API เรียบร้อยแล้ว' });
});

router.delete('/ai', async (req: Request, res: Response) => {
  const db = getDb();
  await db.query(
    'UPDATE users SET gemini_api_key_encrypted = NULL, updated_at = NOW() WHERE id = $1',
    [req.user!.userId]
  );
  res.json({ message: 'ลบ API Key ของคุณเรียบร้อยแล้ว' });
});

export default router;
