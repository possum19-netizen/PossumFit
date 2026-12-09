import { Router, Request, Response } from 'express';
import { getDb } from '../db/pool';
import { requireAuth } from '../middleware/auth';
import { analyzeWeightTrend } from '../utils/nutrition';

const router = Router();
router.use(requireAuth);

router.get('/', async (req: Request, res: Response) => {
  const period = req.query.period === 'monthly' ? 'monthly' : 'weekly';
  const days = period === 'monthly' ? 30 : 7;
  const endDate = String(req.query.endDate ?? new Date().toISOString().slice(0, 10));
  const end = new Date(endDate);
  const start = new Date(end);
  start.setDate(end.getDate() - (days - 1));
  const startDate = start.toISOString().slice(0, 10);

  const db = getDb();
  const [dailyFoodRes, weightRes, profileRes] = await Promise.all([
    db.query(
      `SELECT
         TO_CHAR(log_date, 'YYYY-MM-DD') AS day,
         SUM(calories) AS calories,
         SUM(carbs_g) AS carbs_g,
         SUM(protein_g) AS protein_g,
         SUM(fat_g) AS fat_g
       FROM food_logs
       WHERE user_id = $1 AND log_date >= $2 AND log_date <= $3
       GROUP BY log_date
       ORDER BY log_date ASC`,
      [req.user!.userId, startDate, endDate]
    ),
    db.query(
      `SELECT TO_CHAR(log_date, 'YYYY-MM-DD') AS day, weight_kg
       FROM weight_logs
       WHERE user_id = $1 AND log_date >= $2 AND log_date <= $3
       ORDER BY log_date ASC`,
      [req.user!.userId, startDate, endDate]
    ),
    db.query('SELECT tdee_kcal, target_calories_kcal FROM user_profiles WHERE user_id = $1', [
      req.user!.userId,
    ]),
  ]);

  const targetCalories = Number(profileRes.rows[0]?.target_calories_kcal ?? 1500);
  const tdee = Number(profileRes.rows[0]?.tdee_kcal ?? 2000);

  const loggedDays = dailyFoodRes.rows.map((r) => ({
    date: r.day as string,
    calories: Math.round(Number(r.calories)),
    carbsG: Math.round(Number(r.carbs_g) * 10) / 10,
    proteinG: Math.round(Number(r.protein_g) * 10) / 10,
    fatG: Math.round(Number(r.fat_g) * 10) / 10,
  }));

  const count = loggedDays.length;
  const avgCalories = count > 0 ? Math.round(loggedDays.reduce((s, d) => s + d.calories, 0) / count) : 0;
  const avgProteinG = count > 0 ? Math.round((loggedDays.reduce((s, d) => s + d.proteinG, 0) / count) * 10) / 10 : 0;
  const avgCarbsG = count > 0 ? Math.round((loggedDays.reduce((s, d) => s + d.carbsG, 0) / count) * 10) / 10 : 0;
  const avgFatG = count > 0 ? Math.round((loggedDays.reduce((s, d) => s + d.fatG, 0) / count) * 10) / 10 : 0;

  let daysOnTarget = 0;
  let daysOver = 0;
  let daysUnder = 0;
  for (const d of loggedDays) {
    if (d.calories > targetCalories * 1.1) daysOver++;
    else if (d.calories < targetCalories * 0.85) daysUnder++;
    else daysOnTarget++;
  }

  const weightPoints = weightRes.rows.map((w) => ({
    logDate: w.day as string,
    weightKg: Number(w.weight_kg),
  }));
  const weightTrend = analyzeWeightTrend(weightPoints);

  const startWeight = weightPoints.length > 0 ? weightPoints[0].weightKg : null;
  const latestWeight = weightPoints.length > 0 ? weightPoints[weightPoints.length - 1].weightKg : null;
  const estimatedDailyDeficit = count > 0 ? Math.round(tdee - avgCalories) : 0;
  const consistencyPct = Math.round((count / days) * 100);

  const strengths: string[] = [];
  const improvements: string[] = [];

  if (consistencyPct >= 70) {
    strengths.push(`บันทึกอาหารสม่ำเสมอ ${count} จาก ${days} วัน (${consistencyPct}%)`);
  } else {
    improvements.push(`บันทึกอาหารเพียง ${count} จาก ${days} วัน ควรบันทึกให้ต่อเนื่องมากขึ้นเพื่อความแม่นยำ`);
  }

  if (daysOnTarget >= Math.ceil(count * 0.6) && count > 0) {
    strengths.push(`คุมพลังงานอยู่ในเป้าหมายได้ดี (${daysOnTarget} วัน)`);
  } else if (daysOver > 0) {
    improvements.push(`มีวันที่พลังงานเกินเป้าหมาย ${daysOver} วัน ลองวางแผนมื้อล่วงหน้า`);
  }

  if (avgProteinG >= 80) {
    strengths.push(`ได้รับโปรตีนเฉลี่ย ${avgProteinG} g/วัน ช่วยรักษามวลกล้ามเนื้อ`);
  } else if (count > 0) {
    improvements.push(`โปรตีนเฉลี่ย ${avgProteinG} g/วัน ยังค่อนข้างน้อย ควรเพิ่มอกไก่ ไข่ ปลา หรือเต้าหู้`);
  }

  res.json({
    period,
    startDate,
    endDate,
    daysTotal: days,
    daysLogged: count,
    consistencyPct,
    targetCalories,
    tdee,
    averages: {
      calories: avgCalories,
      proteinG: avgProteinG,
      carbsG: avgCarbsG,
      fatG: avgFatG,
    },
    adherence: {
      daysOnTarget,
      daysOver,
      daysUnder,
    },
    weight: {
      startWeight,
      latestWeight,
      trend: weightTrend,
    },
    estimatedDailyDeficit,
    dailySeries: loggedDays,
    strengths,
    improvements,
  });
});

export default router;
