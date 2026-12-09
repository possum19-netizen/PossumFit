import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { getDb } from '../db/pool';
import { requireAuth } from '../middleware/auth';
import { calculateNutritionPlan, calculateBMI } from '../utils/nutrition';

const router = Router();
router.use(requireAuth);

const profileSchema = z
  .object({
    gender: z.enum(['male', 'female']),
    age: z.coerce.number().int().min(13).max(120),
    heightCm: z.coerce.number().min(100).max(250),
    currentWeightKg: z.coerce.number().min(25).max(350),
    targetWeightKg: z.coerce.number().min(25).max(350),
    activityLevel: z.enum([
      'sedentary',
      'lightly_active',
      'moderately_active',
      'very_active',
      'extra_active',
    ]),
    workType: z.string().max(120).default('นั่งทำงานเป็นหลัก'),
    exerciseDaysPerWeek: z.coerce.number().int().min(0).max(7).default(3),
    exerciseType: z.string().max(120).default('เดินเร็ว / เวทเทรนนิ่ง'),
    deficitPreset: z.enum(['gradual', 'moderate', 'custom']).default('moderate'),
    dailyDeficitKcal: z.coerce.number().int().min(0).max(1500).optional(),
    macroPreset: z.enum(['balanced', 'high_protein', 'low_fat', 'custom']).default('balanced'),
    carbPct: z.coerce.number().int().min(0).max(100).optional(),
    proteinPct: z.coerce.number().int().min(0).max(100).optional(),
    fatPct: z.coerce.number().int().min(0).max(100).optional(),
    dietaryRestrictions: z.string().max(500).optional().default(''),
    healthGoals: z.string().max(500).optional().default(''),
  })
  .refine(
    (data) => {
      if (data.macroPreset === 'custom') {
        const sum = (data.carbPct ?? 0) + (data.proteinPct ?? 0) + (data.fatPct ?? 0);
        return sum === 100;
      }
      return true;
    },
    { message: 'สัดส่วน Macronutrients (คาร์บ + โปรตีน + ไขมัน) ต้องรวมกันได้ 100%' }
  );

router.get('/', async (req: Request, res: Response) => {
  const db = getDb();
  const result = await db.query('SELECT * FROM user_profiles WHERE user_id = $1', [
    req.user!.userId,
  ]);

  if (result.rows.length === 0) {
    res.json({ profile: null, calculation: null });
    return;
  }

  const row = result.rows[0];
  const calculation = calculateNutritionPlan({
    gender: row.gender,
    age: Number(row.age),
    heightCm: Number(row.height_cm),
    weightKg: Number(row.current_weight_kg),
    targetWeightKg: Number(row.target_weight_kg),
    activityLevel: row.activity_level,
    deficitPreset: row.deficit_preset,
    dailyDeficitKcal: Number(row.daily_deficit_kcal),
    macroPreset: row.macro_preset,
    carbPct: Number(row.carb_pct),
    proteinPct: Number(row.protein_pct),
    fatPct: Number(row.fat_pct),
  });

  const bmi = calculateBMI(Number(row.current_weight_kg), Number(row.height_cm));

  res.json({
    profile: {
      gender: row.gender,
      age: Number(row.age),
      heightCm: Number(row.height_cm),
      currentWeightKg: Number(row.current_weight_kg),
      targetWeightKg: Number(row.target_weight_kg),
      activityLevel: row.activity_level,
      activityFactor: Number(row.activity_factor),
      workType: row.work_type,
      exerciseDaysPerWeek: Number(row.exercise_days_per_week),
      exerciseType: row.exercise_type,
      deficitPreset: row.deficit_preset,
      dailyDeficitKcal: Number(row.daily_deficit_kcal),
      weeklyGoalKg: Number(row.weekly_goal_kg),
      macroPreset: row.macro_preset,
      carbPct: Number(row.carb_pct),
      proteinPct: Number(row.protein_pct),
      fatPct: Number(row.fat_pct),
      dietaryRestrictions: row.dietary_restrictions ?? '',
      healthGoals: row.health_goals ?? '',
      updatedAt: row.updated_at,
    },
    calculation,
    bmi,
  });
});

router.put('/', async (req: Request, res: Response) => {
  const parsed = profileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'ข้อมูลโปรไฟล์ไม่ถูกต้อง' });
    return;
  }

  const data = parsed.data;
  const calculation = calculateNutritionPlan({
    gender: data.gender,
    age: data.age,
    heightCm: data.heightCm,
    weightKg: data.currentWeightKg,
    targetWeightKg: data.targetWeightKg,
    activityLevel: data.activityLevel,
    deficitPreset: data.deficitPreset,
    dailyDeficitKcal: data.dailyDeficitKcal,
    macroPreset: data.macroPreset,
    carbPct: data.carbPct,
    proteinPct: data.proteinPct,
    fatPct: data.fatPct,
  });

  const db = getDb();
  await db.query(
    `INSERT INTO user_profiles (
      user_id, gender, age, height_cm, current_weight_kg, target_weight_kg,
      activity_level, activity_factor, work_type, exercise_days_per_week, exercise_type,
      deficit_preset, daily_deficit_kcal, weekly_goal_kg, macro_preset, carb_pct, protein_pct, fat_pct,
      dietary_restrictions, health_goals, bmr_kcal, tdee_kcal, target_calories_kcal, updated_at
    ) VALUES (
      $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,NOW()
    )
    ON CONFLICT (user_id) DO UPDATE SET
      gender = EXCLUDED.gender,
      age = EXCLUDED.age,
      height_cm = EXCLUDED.height_cm,
      current_weight_kg = EXCLUDED.current_weight_kg,
      target_weight_kg = EXCLUDED.target_weight_kg,
      activity_level = EXCLUDED.activity_level,
      activity_factor = EXCLUDED.activity_factor,
      work_type = EXCLUDED.work_type,
      exercise_days_per_week = EXCLUDED.exercise_days_per_week,
      exercise_type = EXCLUDED.exercise_type,
      deficit_preset = EXCLUDED.deficit_preset,
      daily_deficit_kcal = EXCLUDED.daily_deficit_kcal,
      weekly_goal_kg = EXCLUDED.weekly_goal_kg,
      macro_preset = EXCLUDED.macro_preset,
      carb_pct = EXCLUDED.carb_pct,
      protein_pct = EXCLUDED.protein_pct,
      fat_pct = EXCLUDED.fat_pct,
      dietary_restrictions = EXCLUDED.dietary_restrictions,
      health_goals = EXCLUDED.health_goals,
      bmr_kcal = EXCLUDED.bmr_kcal,
      tdee_kcal = EXCLUDED.tdee_kcal,
      target_calories_kcal = EXCLUDED.target_calories_kcal,
      updated_at = NOW()`,
    [
      req.user!.userId,
      data.gender,
      data.age,
      data.heightCm,
      data.currentWeightKg,
      data.targetWeightKg,
      data.activityLevel,
      calculation.activityFactor,
      data.workType,
      data.exerciseDaysPerWeek,
      data.exerciseType,
      data.deficitPreset,
      calculation.dailyDeficitKcal,
      calculation.estimatedWeeklyLossKg,
      data.macroPreset,
      calculation.macros.carbPct,
      calculation.macros.proteinPct,
      calculation.macros.fatPct,
      data.dietaryRestrictions,
      data.healthGoals,
      calculation.bmr,
      calculation.tdee,
      calculation.targetCalories,
    ]
  );

  const bmi = calculateBMI(data.currentWeightKg, data.heightCm);
  res.json({
    message: 'บันทึกข้อมูลและคำนวณ TDEE ใหม่เรียบร้อยแล้ว',
    calculation,
    bmi,
  });
});

export default router;
