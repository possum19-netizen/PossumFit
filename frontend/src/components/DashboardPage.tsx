import React, { useEffect, useState } from 'react';
import { Doughnut } from 'react-chartjs-2';
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from 'chart.js';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Droplets,
  Flame,
  Info,
  Minus,
  Plus,
  Sparkles,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { DiaryResponse } from '../types';

ChartJS.register(ArcElement, Tooltip, Legend);

interface DashboardPageProps {
  onNavigate: (tab: string) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ onNavigate }) => {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [data, setData] = useState<DiaryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activityInput, setActivityInput] = useState('');

  const loadDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<DiaryResponse>(`/diary?date=${date}`);
      setData(res);
      setActivityInput(String(res.metrics.activityCaloriesBurned));
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [date]);

  const updateMetrics = async (waterMl?: number, activityCaloriesBurned?: number) => {
    if (!data) return;
    try {
      const res = await apiRequest<{ waterMl: number; activityCaloriesBurned: number }>(
        '/diary/daily-metrics',
        {
          method: 'PUT',
          body: JSON.stringify({
            logDate: date,
            waterMl,
            activityCaloriesBurned,
          }),
        }
      );
      setData({
        ...data,
        metrics: {
          waterMl: res.waterMl,
          activityCaloriesBurned: res.activityCaloriesBurned,
        },
      });
    } catch (err: any) {
      setError(err.message);
    }
  };

  if (loading && !data) {
    return <div className="p-8 text-center text-slate-500">กำลังโหลดข้อมูลแดชบอร์ด...</div>;
  }

  if (error && !data) {
    return (
      <div className="p-4 rounded-xl bg-rose-50 text-rose-700 border border-rose-200">
        {error}
      </div>
    );
  }

  if (!data) return null;

  const remainingCalories = Math.round(data.targets.targetCalories - data.totals.calories);
  const isOver = remainingCalories < 0;
  const calPct = Math.min(
    100,
    Math.round((data.totals.calories / Math.max(1, data.targets.targetCalories)) * 100)
  );

  const macroChartData = {
    labels: ['คาร์โบไฮเดรต (g)', 'โปรตีน (g)', 'ไขมัน (g)'],
    datasets: [
      {
        data: [
          Math.max(0.1, data.totals.carbsG * 4),
          Math.max(0.1, data.totals.proteinG * 4),
          Math.max(0.1, data.totals.fatG * 9),
        ],
        backgroundColor: ['#3b82f6', '#10b981', '#f59e0b'],
        borderWidth: 0,
      },
    ],
  };

  const renderMacroBar = (
    label: string,
    consumed: number,
    target: number,
    colorClass: string
  ) => {
    const rem = Math.round((target - consumed) * 10) / 10;
    const pct = Math.min(100, Math.round((consumed / Math.max(1, target)) * 100));
    return (
      <div className="space-y-1.5">
        <div className="flex justify-between text-sm">
          <span className="font-medium">{label}</span>
          <span className="text-slate-500 dark:text-slate-400">
            <strong className="text-slate-900 dark:text-white">{consumed} g</strong> / {target} g{' '}
            <span className={rem < 0 ? 'text-rose-500' : 'text-emerald-600 dark:text-emerald-400'}>
              ({rem >= 0 ? `เหลือ ${rem} g` : `เกิน ${Math.abs(rem)} g`})
            </span>
          </span>
        </div>
        <div className="h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
          <div className={`h-full rounded-full transition-all ${colorClass}`} style={{ width: `${pct}%` }} />
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">แดชบอร์ดรายวัน</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            ติดตามพลังงานและสารอาหารเทียบกับเป้าหมาย Calorie Deficit
          </p>
        </div>
        <div className="flex items-center gap-3">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
          />
          <button
            onClick={() => onNavigate('diary')}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium transition"
          >
            + บันทึกอาหาร
          </button>
        </div>
      </div>

      {/* Calories Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <p className="text-xs text-slate-500 dark:text-slate-400">TDEE (พลังงานที่ใช้ต่อวัน)</p>
          <p className="text-2xl font-bold mt-1">{data.targets.tdee.toLocaleString()} kcal</p>
          <p className="text-xs text-slate-400 mt-1">ไม่รวมกิจกรรมเพิ่มเติมด้านล่าง</p>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <p className="text-xs text-slate-500 dark:text-slate-400">เป้าหมายแคลอรี่วันนี้</p>
          <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
            {data.targets.targetCalories.toLocaleString()} kcal
          </p>
          <p className="text-xs text-slate-400 mt-1">TDEE - Calorie Deficit</p>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <p className="text-xs text-slate-500 dark:text-slate-400">แคลอรี่ที่กินแล้ว</p>
          <p className="text-2xl font-bold mt-1">{data.totals.calories.toLocaleString()} kcal</p>
          <div className="mt-2 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className={`h-full ${isOver ? 'bg-rose-500' : 'bg-emerald-500'}`}
              style={{ width: `${calPct}%` }}
            />
          </div>
        </div>

        <div
          className={`p-5 rounded-2xl border shadow-sm ${
            isOver
              ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900'
              : 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900'
          }`}
        >
          <p className="text-xs text-slate-600 dark:text-slate-300">
            {isOver ? 'แคลอรี่เกินเป้าหมาย' : 'แคลอรี่คงเหลือ'}
          </p>
          <p
            className={`text-2xl font-bold mt-1 ${
              isOver ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'
            }`}
          >
            {Math.abs(remainingCalories).toLocaleString()} kcal
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {isOver ? 'ควรลดมื้อถัดไปหรือเพิ่มการเดิน' : 'ยังทานเพิ่มได้ตามเป้าหมาย'}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <p className="text-xs text-slate-500 dark:text-slate-400">Actual Calorie Deficit</p>
          <p className="text-2xl font-bold text-indigo-600 dark:text-indigo-400 mt-1">
            {data.actualDeficit > 0 ? `-${data.actualDeficit}` : `+${Math.abs(data.actualDeficit)}`} kcal
          </p>
          <p className="text-xs text-slate-400 mt-1">เทียบกับค่า TDEE ของคุณ</p>
        </div>
      </div>

      {/* Macros + Donut Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold flex items-center gap-2">
              <Flame className="w-5 h-5 text-emerald-500" />
              สารอาหารหลัก (Macronutrients)
            </h3>
            <span className="text-xs text-slate-500">เป้าหมาย / กินแล้ว / เหลือ</span>
          </div>

          <div className="space-y-4">
            {renderMacroBar('คาร์โบไฮเดรต (Carbs)', data.totals.carbsG, data.targets.carbsG, 'bg-blue-500')}
            {renderMacroBar('โปรตีน (Protein)', data.totals.proteinG, data.targets.proteinG, 'bg-emerald-500')}
            {renderMacroBar('ไขมัน (Fat)', data.totals.fatG, data.targets.fatG, 'bg-amber-500')}
          </div>

          {/* Additional Nutrition & Water & Activity */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
              <p className="text-xs text-slate-500">ใยอาหาร (Fiber)</p>
              <p className="text-base font-semibold mt-0.5">{data.totals.fiberG} g</p>
              <p className="text-[11px] text-slate-400">แนะนำ ≥ 25 g</p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
              <p className="text-xs text-slate-500">น้ำตาล (Sugar)</p>
              <p className="text-base font-semibold mt-0.5">{data.totals.sugarG} g</p>
              <p className="text-[11px] text-slate-400">แนะนำ ≤ 36 g</p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
              <p className="text-xs text-slate-500">โซเดียม (Sodium)</p>
              <p className="text-base font-semibold mt-0.5">{data.totals.sodiumMg} mg</p>
              <p className="text-[11px] text-slate-400">แนะนำ ≤ 2,300 mg</p>
            </div>
            <div className="p-3 rounded-xl bg-sky-50 dark:bg-sky-950/30">
              <p className="text-xs text-sky-700 dark:text-sky-300 flex items-center gap-1">
                <Droplets className="w-3.5 h-3.5" /> ดื่มน้ำ
              </p>
              <p className="text-base font-semibold mt-0.5">{data.metrics.waterMl} ml</p>
              <div className="flex gap-1 mt-1">
                <button
                  onClick={() => updateMetrics(Math.max(0, data.metrics.waterMl - 250), undefined)}
                  className="p-1 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                  title="ลด 250 ml"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <button
                  onClick={() => updateMetrics(data.metrics.waterMl + 250, undefined)}
                  className="p-1 rounded bg-sky-600 text-white"
                  title="เพิ่ม 250 ml"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>

          {/* Activity Burned (Separate from TDEE) */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2 text-sm">
              <Activity className="w-4 h-4 text-orange-500" />
              <span>พลังงานที่เผาผลาญจากกิจกรรมเสริม (แสดงแยก ไม่บวกซ้ำกับ TDEE):</span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={0}
                value={activityInput}
                onChange={(e) => setActivityInput(e.target.value)}
                className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
              <span className="text-xs text-slate-500">kcal</span>
              <button
                onClick={() => updateMetrics(undefined, Number(activityInput) || 0)}
                className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-700 text-white text-xs font-medium"
              >
                บันทึก
              </button>
            </div>
          </div>
        </div>

        {/* Donut Chart + Quality Score */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div>
            <h3 className="text-lg font-semibold mb-3">สัดส่วนพลังงานวันนี้</h3>
            <div className="w-48 h-48 mx-auto">
              <Doughnut
                data={macroChartData}
                options={{
                  plugins: { legend: { position: 'bottom' } },
                  cutout: '65%',
                }}
              />
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium">คะแนนความสมดุลอาหาร</span>
              <span className="text-lg font-bold text-emerald-600 dark:text-emerald-400">
                {data.quality.balanceScore}/100 ({data.quality.qualityLabel})
              </span>
            </div>
            <div className="space-y-1.5">
              {data.quality.alerts.map((a, idx) => (
                <div
                  key={idx}
                  className={`flex items-start gap-2 text-xs p-2 rounded-lg ${
                    a.type === 'warning'
                      ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                      : a.type === 'success'
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                      : 'bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-300'
                  }`}
                >
                  {a.type === 'warning' ? (
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : a.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <Info className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <span>{a.message}</span>
                </div>
              ))}
            </div>
            <button
              onClick={() => onNavigate('ai')}
              className="mt-3 w-full py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition"
            >
              <Sparkles className="w-4 h-4" />
              ขอคำแนะนำจาก AI Nutrition Assistant
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
