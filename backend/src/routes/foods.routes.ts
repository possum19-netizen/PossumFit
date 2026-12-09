import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { getDb } from '../db/pool';
import { requireAuth } from '../middleware/auth';

const router = Router();
router.use(requireAuth);

const createFoodSchema = z.object({
  name: z.string().min(1, 'กรุณากรอกชื่ออาหาร').max(255),
  category: z.string().max(80).default('อาหารที่เพิ่มเอง'),
  defaultPortionSize: z.string().max(80).default('1 หน่วยบริโภค'),
  defaultWeightG: z.coerce.number().min(1).max(5000).default(100),
  calories: z.coerce.number().min(0).max(10000),
  carbsG: z.coerce.number().min(0).max(2000).default(0),
  proteinG: z.coerce.number().min(0).max(2000).default(0),
  fatG: z.coerce.number().min(0).max(2000).default(0),
  fiberG: z.coerce.number().min(0).max(500).default(0),
  sugarG: z.coerce.number().min(0).max(500).default(0),
  sodiumMg: z.coerce.number().min(0).max(50000).default(0),
});

const favoriteSchema = z.object({
  foodId: z.string().uuid().optional().nullable(),
  foodName: z.string().min(1).max(255),
  portionSize: z.string().max(100).default('1 หน่วยบริโภค'),
  weightG: z.coerce.number().min(0).default(100),
  calories: z.coerce.number().min(0),
  carbsG: z.coerce.number().min(0).default(0),
  proteinG: z.coerce.number().min(0).default(0),
  fatG: z.coerce.number().min(0).default(0),
  fiberG: z.coerce.number().min(0).default(0),
  sugarG: z.coerce.number().min(0).default(0),
  sodiumMg: z.coerce.number().min(0).default(0),
  dataSource: z.enum(['database', 'user', 'ai']).default('user'),
});

router.get('/', async (req: Request, res: Response) => {
  const q = String(req.query.q ?? '').trim();
  const db = getDb();

  const result = await db.query(
    `SELECT * FROM foods
     WHERE (is_public = TRUE OR user_id = $1)
       AND ($2 = '' OR LOWER(name) LIKE LOWER($3) OR LOWER(category) LIKE LOWER($3))
     ORDER BY is_public ASC, name ASC
     LIMIT 60`,
    [req.user!.userId, q, `%${q}%`]
  );

  res.json({ foods: result.rows });
});

router.post('/', async (req: Request, res: Response) => {
  const parsed = createFoodSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'ข้อมูลอาหารไม่ถูกต้อง' });
    return;
  }

  const f = parsed.data;
  const db = getDb();
  const result = await db.query(
    `INSERT INTO foods (
      user_id, name, category, default_portion_size, default_weight_g,
      calories, carbs_g, protein_g, fat_g, fiber_g, sugar_g, sodium_mg,
      is_public, data_source
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,FALSE,'user')
    RETURNING *`,
    [
      req.user!.userId,
      f.name,
      f.category,
      f.defaultPortionSize,
      f.defaultWeightG,
      f.calories,
      f.carbsG,
      f.proteinG,
      f.fatG,
      f.fiberG,
      f.sugarG,
      f.sodiumMg,
    ]
  );

  res.status(201).json({ food: result.rows[0] });
});

router.get('/favorites', async (req: Request, res: Response) => {
  const db = getDb();
  const result = await db.query(
    'SELECT * FROM favorite_foods WHERE user_id = $1 ORDER BY created_at DESC',
    [req.user!.userId]
  );
  res.json({ favorites: result.rows });
});

router.post('/favorites', async (req: Request, res: Response) => {
  const parsed = favoriteSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'ข้อมูลไม่ถูกต้อง' });
    return;
  }

  const f = parsed.data;
  const db = getDb();
  const result = await db.query(
    `INSERT INTO favorite_foods (
      user_id, food_id, food_name, portion_size, weight_g,
      calories, carbs_g, protein_g, fat_g, fiber_g, sugar_g, sodium_mg, data_source
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
    RETURNING *`,
    [
      req.user!.userId,
      f.foodId ?? null,
      f.foodName,
      f.portionSize,
      f.weightG,
      f.calories,
      f.carbsG,
      f.proteinG,
      f.fatG,
      f.fiberG,
      f.sugarG,
      f.sodiumMg,
      f.dataSource,
    ]
  );

  res.status(201).json({ favorite: result.rows[0] });
});

router.delete('/favorites/:id', async (req: Request, res: Response) => {
  const db = getDb();
  const result = await db.query(
    'DELETE FROM favorite_foods WHERE id = $1 AND user_id = $2 RETURNING id',
    [req.params.id, req.user!.userId]
  );
  if (result.rows.length === 0) {
    res.status(404).json({ error: 'ไม่พบรายการอาหารโปรด' });
    return;
  }
  res.json({ deleted: true });
});

export default router;
