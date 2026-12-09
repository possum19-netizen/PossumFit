import { describe, it, expect } from 'vitest';
import {
  calculateBMR,
  calculateTDEE,
  calculateMacros,
  calculateNutritionPlan,
  calculateBMI,
  analyzeWeightTrend,
  evaluateDailyQuality,
} from '../src/utils/nutrition';

describe('Mifflin-St Jeor BMR & TDEE Calculations', () => {
  it('calculates male BMR accurately', () => {
    // 10*78 + 6.25*173 - 5*29 + 5 = 780 + 1081.25 - 145 + 5 = 1721.25
    expect(calculateBMR('male', 78, 173, 29)).toBe(1721.25);
  });

  it('calculates female BMR accurately', () => {
    // 10*60 + 6.25*160 - 5*28 - 161 = 600 + 1000 - 140 - 161 = 1299
    expect(calculateBMR('female', 60, 160, 28)).toBe(1299);
  });

  it('calculates TDEE for all 5 activity levels', () => {
    const bmr = 1500;
    expect(calculateTDEE(bmr, 'sedentary')).toBe(1800);
    expect(calculateTDEE(bmr, 'lightly_active')).toBe(2062.5);
    expect(calculateTDEE(bmr, 'moderately_active')).toBe(2325);
    expect(calculateTDEE(bmr, 'very_active')).toBe(2587.5);
    expect(calculateTDEE(bmr, 'extra_active')).toBe(2850);
  });
});

describe('Calorie Deficit & Safety Warnings', () => {
  it('computes moderate 500 kcal deficit and weekly loss estimate', () => {
    const plan = calculateNutritionPlan({
      gender: 'male',
      age: 29,
      heightCm: 173,
      weightKg: 78,
      targetWeightKg: 70,
      activityLevel: 'moderately_active',
      deficitPreset: 'moderate',
      macroPreset: 'balanced',
    });

    // BMR 1721.25 * 1.55 = 2667.94, Target = 2668 - 500 = 2168
    expect(plan.bmr).toBe(1721.25);
    expect(plan.tdee).toBe(2667.94);
    expect(plan.targetCalories).toBe(2168);
    expect(plan.dailyDeficitKcal).toBe(500);
    expect(plan.estimatedWeeklyLossKg).toBe(0.45);
    expect(plan.warnings.length).toBe(0);
  });

  it('warns when target calories fall below minimum safe threshold and BMR', () => {
    const plan = calculateNutritionPlan({
      gender: 'female',
      age: 30,
      heightCm: 158,
      weightKg: 55,
      targetWeightKg: 50,
      activityLevel: 'sedentary',
      deficitPreset: 'custom',
      dailyDeficitKcal: 600,
      macroPreset: 'balanced',
    });

    expect(plan.targetCalories).toBeLessThan(1200);
    expect(plan.warnings.length).toBeGreaterThanOrEqual(2);
  });

  it('warns when daily deficit exceeds 1000 kcal', () => {
    const plan = calculateNutritionPlan({
      gender: 'male',
      age: 25,
      heightCm: 180,
      weightKg: 95,
      targetWeightKg: 80,
      activityLevel: 'very_active',
      deficitPreset: 'custom',
      dailyDeficitKcal: 1200,
      macroPreset: 'high_protein',
    });

    expect(plan.estimatedWeeklyLossKg).toBeGreaterThan(1.0);
    expect(plan.warnings.some((w) => w.includes('สูงเกินไป'))).toBe(true);
  });
});

describe('Macronutrients Validation & Calculation', () => {
  it('computes grams from 4/4/9 kcal/g correctly', () => {
    const macros = calculateMacros(2000, 75, 40, 30, 30);
    expect(macros.carbsG).toBe(200); // 800 / 4
    expect(macros.proteinG).toBe(150); // 600 / 4
    expect(macros.fatG).toBe(67); // 600 / 9 = 66.67 -> 67
    expect(macros.proteinPerKg).toBe(2);
  });

  it('throws if macro percentages do not sum to 100%', () => {
    expect(() => calculateMacros(2000, 75, 40, 40, 30)).toThrow();
  });
});

describe('BMI, Weight Trend & Daily Quality', () => {
  it('calculates BMI and category', () => {
    const res = calculateBMI(78, 173);
    expect(res.bmi).toBe(26.1);
    expect(res.category).toBe('อ้วนระดับ 1');
  });

  it('computes 7-day moving average and losing trend', () => {
    const trend = analyzeWeightTrend([
      { logDate: '2026-12-01', weightKg: 80.0 },
      { logDate: '2026-12-03', weightKg: 79.8 },
      { logDate: '2026-12-05', weightKg: 79.5 },
      { logDate: '2026-12-08', weightKg: 79.1 },
    ]);

    expect(trend.latestWeight).toBe(79.1);
    expect(trend.trendDirection).toBe('losing');
    expect(trend.weeklyRateKg).toBeLessThan(0);
    expect(trend.series[3].movingAvg7d).toBe(79.47);
  });

  it('evaluates daily nutrition quality and detects high sodium / low protein', () => {
    const quality = evaluateDailyQuality(
      {
        calories: 1800,
        carbsG: 220,
        proteinG: 60,
        fatG: 50,
        fiberG: 10,
        sugarG: 45,
        sodiumMg: 2800,
      },
      1800,
      140
    );

    expect(quality.balanceScore).toBeLessThan(60);
    expect(quality.alerts.some((a) => a.message.includes('โปรตีน'))).toBe(true);
    expect(quality.alerts.some((a) => a.message.includes('โซเดียม'))).toBe(true);
  });
});
