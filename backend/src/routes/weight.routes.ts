import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { getDb } from '../db/pool';
import { requireAuth } from '../middleware/auth';
import { analyzeWeightTrend, calculateBMI, calculateTDEE, calculateBMR } from '../utils/nutrition';

const router = Router();
router.use(requireAuth);

const weightSchema = z.object({
  logDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'รูปแบบวันที่ต้องเป็น YYYY-MM-DD'),
  weightKg: z.coerce.number().min(25).max(350),
  note: z.string().max(300).optional().default(''),
});

router.get('/', async (req: Request, res: Response) => {
  const db = getDb();
  const [logsRes, profileRes] = await Promise.all([
    db.query(
      "SELECT id, TO_CHAR(log_date, 'YYYY-MM-DD') AS log_date, weight_kg, note, created_at FROM weight_logs WHERE user_id = $1 ORDER BY log_date ASC",
      [req.user!.userId]
    ),
    db.query('SELECT * FROM user_profiles WHERE user_id = $1', [req.user!.userId]),
  ]);

  const points = logsRes.rows.map((r) => ({
    logDate: String(r.log_date).slice(0, 10),
    weightKg: Number(r.weight_kg),
  }));

  const analysis = analyzeWeightTrend(points);
  const profile = profileRes.rows[0] ?? null;

  const latestWeight =
    analysis.latestWeight ?? (profile ? Number(profile.current_weight_kg) : null);
  const bmi =
    latestWeight && profile
      ? calculateBMI(latestWeight, Number(profile.height_cm))
      : null;

  let tdeeComparison: {
    initialTdee: number;
    currentTdee: number;
    delta: number;
  } | null = null;

  if (profile && points.length > 0) {
    const firstW = points[0].weightKg;
    const lastW = points[points.length - 1].weightKg;
    const initialBmr = calculateBMR(
      profile.gender,
      firstW,
      Number(profile.height_cm),
      Number(profile.age)
    );
    const currentBmr = calculateBMR(
      profile.gender,
      lastW,
      Number(profile.height_cm),
      Number(profile.age)
    );
    const initialTdee = Math.round(calculateTDEE(initialBmr, profile.activity_level));
    const currentTdee = Math.round(calculateTDEE(currentBmr, profile.activity_level));
    tdeeComparison = {
      initialTdee,
      currentTdee,
      delta: currentTdee - initialTdee,
    };
  }

  res.json({
    logs: logsRes.rows.map((r) => ({
      id: r.id,
      logDate: String(r.log_date).slice(0, 10),
      weightKg: Number(r.weight_kg),
      note: r.note ?? '',
    })),
    analysis,
    bmi,
    targetWeightKg: profile ? Number(profile.target_weight_kg) : null,
    tdeeComparison,
  });
});

router.post('/', async (req: Request, res: Response) => {
  const parsed = weightSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'ข้อมูลน้ำหนักไม่ถูกต้อง' });
    return;
  }

  const { logDate, weightKg, note } = parsed.data;
  const db = getDb();
  const result = await db.query(
    `INSERT INTO weight_logs (user_id, log_date, weight_kg, note)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id, log_date) DO UPDATE SET
       weight_kg = EXCLUDED.weight_kg,
       note = EXCLUDED.note
     RETURNING id, TO_CHAR(log_date, 'YYYY-MM-DD') AS log_date, weight_kg, note`,
    [req.user!.userId, logDate, weightKg, note]
  );

  // Keep profile current_weight_kg synced with latest log if this is the newest date
  const latestRes = await db.query(
    'SELECT weight_kg FROM weight_logs WHERE user_id = $1 ORDER BY log_date DESC LIMIT 1',
    [req.user!.userId]
  );
  if (latestRes.rows.length > 0) {
    await db.query(
      'UPDATE user_profiles SET current_weight_kg = $1, updated_at = NOW() WHERE user_id = $2',
      [latestRes.rows[0].weight_kg, req.user!.userId]
    );
  }

  const row = result.rows[0];
  res.status(201).json({
    log: {
      id: row.id,
      logDate: String(row.log_date).slice(0, 10),
      weightKg: Number(row.weight_kg),
      note: row.note ?? '',
    },
  });
});

router.delete('/:id', async (req: Request, res: Response) => {
  const db = getDb();
  const result = await db.query(
    'DELETE FROM weight_logs WHERE id = $1 AND user_id = $2 RETURNING id',
    [req.params.id, req.user!.userId]
  );
  if (result.rows.length === 0) {
    res.status(404).json({ error: 'ไม่พบข้อมูลน้ำหนัก' });
    return;
  }
  res.json({ deleted: true });
});

export default router;
