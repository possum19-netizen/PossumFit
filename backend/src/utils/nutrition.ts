export type Gender = 'male' | 'female';
export type ActivityLevel =
  | 'sedentary'
  | 'lightly_active'
  | 'moderately_active'
  | 'very_active'
  | 'extra_active';
export type DeficitPreset = 'gradual' | 'moderate' | 'custom';
export type MacroPreset = 'balanced' | 'high_protein' | 'low_fat' | 'custom';

export const ACTIVITY_FACTORS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  lightly_active: 1.375,
  moderately_active: 1.55,
  very_active: 1.725,
  extra_active: 1.9,
};

export const ACTIVITY_LABELS_TH: Record<ActivityLevel, string> = {
  sedentary: 'นั่งทำงานเป็นหลัก / ออกกำลังกายน้อยมาก (1.2)',
  lightly_active: 'เคลื่อนไหวเล็กน้อย / ออกกำลังกาย 1-3 วัน/สัปดาห์ (1.375)',
  moderately_active: 'เคลื่อนไหวปานกลาง / ออกกำลังกาย 3-5 วัน/สัปดาห์ (1.55)',
  very_active: 'เคลื่อนไหวมาก / ออกกำลังกายหนัก 6-7 วัน/สัปดาห์ (1.725)',
  extra_active: 'ใช้แรงกายสูงมาก / นักกีฬาฝึกซ้อมหนัก (1.9)',
};

export const DEFICIT_PRESETS: Record<Exclude<DeficitPreset, 'custom'>, number> = {
  gradual: 250,
  moderate: 500,
};

export const MACRO_PRESETS: Record<
  Exclude<MacroPreset, 'custom'>,
  { carbPct: number; proteinPct: number; fatPct: number }
> = {
  balanced: { carbPct: 40, proteinPct: 30, fatPct: 30 },
  high_protein: { carbPct: 35, proteinPct: 40, fatPct: 25 },
  low_fat: { carbPct: 50, proteinPct: 30, fatPct: 20 },
};

export const KCAL_PER_KG_FAT = 7700;

export interface ProfileCalculationInput {
  gender: Gender;
  age: number;
  heightCm: number;
  weightKg: number;
  targetWeightKg: number;
  activityLevel: ActivityLevel;
  deficitPreset: DeficitPreset;
  dailyDeficitKcal?: number;
  macroPreset: MacroPreset;
  carbPct?: number;
  proteinPct?: number;
  fatPct?: number;
}

export interface MacroTargets {
  carbPct: number;
  proteinPct: number;
  fatPct: number;
  carbsG: number;
  proteinG: number;
  fatG: number;
  totalMacroCalories: number;
  proteinPerKg: number;
  recommendedProteinMinG: number;
  recommendedProteinMaxG: number;
}

export interface ProfileCalculationResult {
  bmr: number;
  activityFactor: number;
  tdee: number;
  dailyDeficitKcal: number;
  targetCalories: number;
  estimatedWeeklyLossKg: number;
  macros: MacroTargets;
  warnings: string[];
  disclaimer: string;
}

export function calculateBMR(
  gender: Gender,
  weightKg: number,
  heightCm: number,
  age: number
): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  const raw = gender === 'male' ? base + 5 : base - 161;
  return Math.round(raw * 100) / 100;
}

export function calculateTDEE(bmr: number, activityLevel: ActivityLevel): number {
  const factor = ACTIVITY_FACTORS[activityLevel];
  return Math.round(bmr * factor * 100) / 100;
}

export function resolveMacroPercentages(
  preset: MacroPreset,
  carbPct?: number,
  proteinPct?: number,
  fatPct?: number
): { carbPct: number; proteinPct: number; fatPct: number } {
  if (preset !== 'custom') {
    return MACRO_PRESETS[preset];
  }
  const c = carbPct ?? 40;
  const p = proteinPct ?? 30;
  const f = fatPct ?? 30;
  if (c + p + f !== 100) {
    throw new Error('สัดส่วน Macronutrients (คาร์บ + โปรตีน + ไขมัน) ต้องรวมกันได้ 100%');
  }
  return { carbPct: c, proteinPct: p, fatPct: f };
}

export function calculateMacros(
  targetCalories: number,
  weightKg: number,
  carbPct: number,
  proteinPct: number,
  fatPct: number
): MacroTargets {
  if (carbPct + proteinPct + fatPct !== 100) {
    throw new Error('สัดส่วน Macronutrients ต้องรวมกันได้ 100%');
  }
  const carbsG = Math.round(((targetCalories * carbPct) / 100) / 4);
  const proteinG = Math.round(((targetCalories * proteinPct) / 100) / 4);
  const fatG = Math.round(((targetCalories * fatPct) / 100) / 9);
  const totalMacroCalories = carbsG * 4 + proteinG * 4 + fatG * 9;
  const proteinPerKg = weightKg > 0 ? Math.round((proteinG / weightKg) * 100) / 100 : 0;

  return {
    carbPct,
    proteinPct,
    fatPct,
    carbsG,
    proteinG,
    fatG,
    totalMacroCalories,
    proteinPerKg,
    recommendedProteinMinG: Math.round(weightKg * 1.4),
    recommendedProteinMaxG: Math.round(weightKg * 2.0),
  };
}

export function calculateNutritionPlan(input: ProfileCalculationInput): ProfileCalculationResult {
  const bmr = calculateBMR(input.gender, input.weightKg, input.heightCm, input.age);
  const activityFactor = ACTIVITY_FACTORS[input.activityLevel];
  const tdee = calculateTDEE(bmr, input.activityLevel);

  const dailyDeficitKcal =
    input.deficitPreset === 'custom'
      ? Math.max(0, Math.round(input.dailyDeficitKcal ?? 500))
      : DEFICIT_PRESETS[input.deficitPreset];

  const targetCalories = Math.max(0, Math.round(tdee - dailyDeficitKcal));
  const estimatedWeeklyLossKg =
    Math.round(((dailyDeficitKcal * 7) / KCAL_PER_KG_FAT) * 100) / 100;

  const { carbPct, proteinPct, fatPct } = resolveMacroPercentages(
    input.macroPreset,
    input.carbPct,
    input.proteinPct,
    input.fatPct
  );
  const macros = calculateMacros(
    targetCalories,
    input.weightKg,
    carbPct,
    proteinPct,
    fatPct
  );

  const warnings: string[] = [];
  const minSafeCalories = input.gender === 'female' ? 1200 : 1500;

  if (targetCalories < minSafeCalories) {
    warnings.push(
      `เป้าหมายพลังงาน (${targetCalories} kcal/วัน) ต่ำกว่าเกณฑ์ปลอดภัยขั้นต่ำที่แนะนำสำหรับ${
        input.gender === 'female' ? 'ผู้หญิง (1,200 kcal)' : 'ผู้ชาย (1,500 kcal)'
      } อาจทำให้ขาดสารอาหาร อ่อนเพลีย และสูญเสียมวลกล้ามเนื้อ`
    );
  }

  if (targetCalories < bmr) {
    warnings.push(
      `เป้าหมายพลังงาน (${targetCalories} kcal) ต่ำกว่าค่า BMR (${Math.round(bmr)} kcal) ไม่แนะนำให้ลดพลังงานต่ำกว่า BMR โดยไม่มีแพทย์ดูแล`
    );
  }

  if (dailyDeficitKcal > 1000 || estimatedWeeklyLossKg > 1.0) {
    warnings.push(
      `การขาดดุล ${dailyDeficitKcal} kcal/วัน (ประมาณ ${estimatedWeeklyLossKg} kg/สัปดาห์) สูงเกินไป แนะนำให้ลดไม่เกิน 0.5–1.0 kg/สัปดาห์ เพื่อความยั่งยืนและปลอดภัย`
    );
  }

  if (macros.proteinPerKg < 1.2 && input.targetWeightKg < input.weightKg) {
    warnings.push(
      `สัดส่วนโปรตีน (${macros.proteinG} g หรือ ${macros.proteinPerKg} g/kg) ค่อนข้างต่ำสำหรับการลดน้ำหนัก แนะนำ 1.4–2.0 g/kg (${macros.recommendedProteinMinG}–${macros.recommendedProteinMaxG} g/วัน) เพื่อรักษามวลกล้ามเนื้อ`
    );
  }

  return {
    bmr,
    activityFactor,
    tdee,
    dailyDeficitKcal,
    targetCalories,
    estimatedWeeklyLossKg,
    macros,
    warnings,
    disclaimer:
      'หมายเหตุ: ค่า BMR, TDEE และเป้าหมายแคลอรี่เป็นการประมาณการจากสูตรทางสถิติ (Mifflin-St Jeor) ผลลัพธ์จริงอาจแตกต่างกันตามองค์ประกอบร่างกายและระบบเผาผลาญของแต่ละบุคคล',
  };
}

export function calculateBMI(weightKg: number, heightCm: number): {
  bmi: number;
  category: string;
} {
  const heightM = heightCm / 100;
  if (heightM <= 0) return { bmi: 0, category: 'ไม่ระบุ' };
  const bmi = Math.round((weightKg / (heightM * heightM)) * 10) / 10;

  let category = 'ปกติ (สมส่วน)';
  if (bmi < 18.5) category = 'น้ำหนักน้อย / ผอม';
  else if (bmi < 23.0) category = 'ปกติ (สมส่วน)';
  else if (bmi < 25.0) category = 'น้ำหนักเกิน (ท้วม)';
  else if (bmi < 30.0) category = 'อ้วนระดับ 1';
  else category = 'อ้วนระดับ 2';

  return { bmi, category };
}

export interface WeightPoint {
  logDate: string;
  weightKg: number;
}

export interface WeightAnalysisPoint extends WeightPoint {
  movingAvg7d: number;
}

export function analyzeWeightTrend(points: WeightPoint[]): {
  series: WeightAnalysisPoint[];
  latestWeight: number | null;
  latest7dAvg: number | null;
  weeklyRateKg: number | null;
  trendDirection: 'losing' | 'gaining' | 'maintaining' | 'insufficient_data';
  trendSummary: string;
} {
  if (points.length === 0) {
    return {
      series: [],
      latestWeight: null,
      latest7dAvg: null,
      weeklyRateKg: null,
      trendDirection: 'insufficient_data',
      trendSummary: 'ยังไม่มีข้อมูลน้ำหนัก กรุณาบันทึกน้ำหนักอย่างสม่ำเสมอเพื่อวิเคราะห์แนวโน้ม',
    };
  }

  const sorted = [...points].sort((a, b) => a.logDate.localeCompare(b.logDate));
  const series: WeightAnalysisPoint[] = sorted.map((pt, idx) => {
    const ptTime = new Date(pt.logDate).getTime();
    const windowPts = sorted.filter((other, j) => {
      if (j > idx) return false;
      const diffDays = (ptTime - new Date(other.logDate).getTime()) / (1000 * 60 * 60 * 24);
      return diffDays >= 0 && diffDays < 7;
    });
    const avg =
      windowPts.reduce((sum, w) => sum + w.weightKg, 0) / (windowPts.length || 1);
    return {
      ...pt,
      movingAvg7d: Math.round(avg * 100) / 100,
    };
  });

  const latest = series[series.length - 1];
  if (series.length < 2) {
    return {
      series,
      latestWeight: latest.weightKg,
      latest7dAvg: latest.movingAvg7d,
      weeklyRateKg: null,
      trendDirection: 'insufficient_data',
      trendSummary: 'มีข้อมูลเพียง 1 วัน ยังไม่สามารถประเมินแนวโน้มได้ (ไม่ควรตัดสินผลจากน้ำหนักวันเดียว)',
    };
  }

  // Linear regression on weight vs days since first entry
  const t0 = new Date(series[0].logDate).getTime();
  const xs = series.map((s) => (new Date(s.logDate).getTime() - t0) / (1000 * 60 * 60 * 24));
  const ys = series.map((s) => s.weightKg);
  const n = xs.length;
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;

  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - meanX) * (ys[i] - meanY);
    den += (xs[i] - meanX) ** 2;
  }

  const slopePerDay = den > 0 ? num / den : 0;
  const weeklyRateKg = Math.round(slopePerDay * 7 * 100) / 100;

  let trendDirection: 'losing' | 'gaining' | 'maintaining' = 'maintaining';
  let trendSummary = 'น้ำหนักค่อนข้างคงที่ตามค่าเฉลี่ย 7 วัน';

  if (weeklyRateKg <= -0.1) {
    trendDirection = 'losing';
    trendSummary = `แนวโน้มลดลงเฉลี่ย ${Math.abs(weeklyRateKg)} kg/สัปดาห์ (ประเมินจากแนวโน้มรวม ไม่ตัดสินจากวันเดียว)`;
  } else if (weeklyRateKg >= 0.1) {
    trendDirection = 'gaining';
    trendSummary = `แนวโน้มเพิ่มขึ้นเฉลี่ย +${weeklyRateKg} kg/สัปดาห์ ควรตรวจสอบปริมาณแคลอรี่และโซเดียม`;
  }

  return {
    series,
    latestWeight: latest.weightKg,
    latest7dAvg: latest.movingAvg7d,
    weeklyRateKg,
    trendDirection,
    trendSummary,
  };
}

export interface DailyNutritionTotals {
  calories: number;
  carbsG: number;
  proteinG: number;
  fatG: number;
  fiberG: number;
  sugarG: number;
  sodiumMg: number;
}

export function evaluateDailyQuality(
  totals: DailyNutritionTotals,
  targetCalories: number,
  targetProteinG: number
): {
  balanceScore: number;
  alerts: Array<{ type: 'warning' | 'info' | 'success'; message: string }>;
  qualityLabel: string;
} {
  const alerts: Array<{ type: 'warning' | 'info' | 'success'; message: string }> = [];
  let score = 100;

  if (totals.calories === 0) {
    return {
      balanceScore: 0,
      alerts: [{ type: 'info', message: 'ยังไม่มีการบันทึกอาหารสำหรับวันนี้' }],
      qualityLabel: 'ยังไม่มีข้อมูล',
    };
  }

  const calRatio = targetCalories > 0 ? totals.calories / targetCalories : 1;
  if (calRatio > 1.1) {
    score -= 25;
    alerts.push({
      type: 'warning',
      message: `พลังงานเกินเป้าหมาย (+${Math.round(totals.calories - targetCalories)} kcal)`,
    });
  } else if (calRatio < 0.7) {
    score -= 15;
    alerts.push({
      type: 'info',
      message: `พลังงานวันนี้ยังน้อยกว่าเป้าหมายมาก (เหลืออีก ${Math.round(targetCalories - totals.calories)} kcal)`,
    });
  } else {
    alerts.push({ type: 'success', message: 'พลังงานรวมอยู่ในช่วงเป้าหมายที่เหมาะสม' });
  }

  if (targetProteinG > 0 && totals.proteinG < targetProteinG * 0.75) {
    score -= 20;
    alerts.push({
      type: 'warning',
      message: `โปรตีนยังขาดอีก ${Math.round(targetProteinG - totals.proteinG)} g จากเป้าหมาย`,
    });
  } else if (targetProteinG > 0) {
    alerts.push({ type: 'success', message: 'ได้รับโปรตีนเพียงพอต่อการรักษามวลกล้ามเนื้อ' });
  }

  if (totals.fiberG < 20) {
    score -= 10;
    alerts.push({
      type: 'info',
      message: `ใยอาหารค่อนข้างน้อย (${Math.round(totals.fiberG)} g) แนะนำเพิ่มผัก ผลไม้ หรือธัญพืชไม่ขัดสี (เป้าหมาย 25 g/วัน)`,
    });
  }

  if (totals.sugarG > 36) {
    score -= 15;
    alerts.push({
      type: 'warning',
      message: `น้ำตาลค่อนข้างสูง (${Math.round(totals.sugarG)} g) ควรจำกัดเครื่องดื่มหวานและขนม`,
    });
  }

  if (totals.sodiumMg > 2300) {
    score -= 15;
    alerts.push({
      type: 'warning',
      message: `โซเดียมเกินเกณฑ์แนะนำต่อวัน (${Math.round(totals.sodiumMg)} / 2,300 mg) อาจทำให้น้ำหนักขึ้นชั่วคราวจากการบวมน้ำ`,
    });
  }

  const clampedScore = Math.max(0, Math.min(100, score));
  let qualityLabel = 'ดีมาก';
  if (clampedScore < 50) qualityLabel = 'ควรปรับปรุง';
  else if (clampedScore < 75) qualityLabel = 'ปานกลาง';
  else if (clampedScore < 90) qualityLabel = 'ดี';

  return { balanceScore: clampedScore, alerts, qualityLabel };
}
