import React, { useEffect, useState } from 'react';
import { Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { BarChart3, CheckCircle, AlertCircle } from 'lucide-react';
import { apiRequest } from '../api/client';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

export const ReportsPage: React.FC = () => {
  const [period, setPeriod] = useState<'weekly' | 'monthly'>('weekly');
  const [report, setReport] = useState<any | null>(null);

  useEffect(() => {
    apiRequest(`/reports?period=${period}`).then(setReport).catch(console.error);
  }, [period]);

  if (!report) return <div className="p-8 text-center text-slate-500">กำลังสรุปรายงาน...</div>;

  const chartData = {
    labels: report.dailySeries.map((d: any) => d.date),
    datasets: [
      {
        label: 'แคลอรี่ที่กิน (kcal)',
        data: report.dailySeries.map((d: any) => d.calories),
        backgroundColor: '#10b981',
        borderRadius: 6,
      },
    ],
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-emerald-500" />
            รายงานสรุปผล ({period === 'weekly' ? 'รายสัปดาห์ 7 วัน' : 'รายเดือน 30 วัน'})
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            ช่วงวันที่ {report.startDate} ถึง {report.endDate}
          </p>
        </div>

        <div className="flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
          <button
            onClick={() => setPeriod('weekly')}
            className={`px-4 py-1.5 rounded-lg text-sm font-medium ${
              period === 'weekly' ? 'bg-white dark:bg-slate-700 shadow-sm' : ''
            }`}
          >
            รายสัปดาห์ (7 วัน)
          </button>
          <button
            onClick={() => setPeriod('monthly')}
            className={`px-4 py-1.5 rounded-lg text-sm font-medium ${
              period === 'monthly' ? 'bg-white dark:bg-slate-700 shadow-sm' : ''
            }`}
          >
            รายเดือน (30 วัน)
          </button>
        </div>
      </div>

      {/* Averages */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500">แคลอรี่เฉลี่ย/วัน</p>
          <p className="text-2xl font-bold mt-1">{report.averages.calories} kcal</p>
          <p className="text-xs text-slate-400 mt-1">เป้าหมาย: {Math.round(report.targetCalories)} kcal</p>
        </div>
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500">โปรตีนเฉลี่ย/วัน</p>
          <p className="text-2xl font-bold text-emerald-600 mt-1">{report.averages.proteinG} g</p>
          <p className="text-xs text-slate-400 mt-1">C: {report.averages.carbsG}g | F: {report.averages.fatG}g</p>
        </div>
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500">ความสม่ำเสมอในการบันทึก</p>
          <p className="text-2xl font-bold mt-1">{report.consistencyPct}%</p>
          <p className="text-xs text-slate-400 mt-1">
            {report.daysLogged} / {report.daysTotal} วัน
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500">Estimated Calorie Deficit</p>
          <p className="text-2xl font-bold text-indigo-600 mt-1">
            {report.estimatedDailyDeficit} kcal/วัน
          </p>
          <p className="text-xs text-slate-400 mt-1">
            น้ำหนัก: {report.weight.startWeight ?? '-'} → {report.weight.latestWeight ?? '-'} kg
          </p>
        </div>
      </div>

      {/* Adherence & Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800">
          <h3 className="font-semibold mb-4">แคลอรี่รายวันในช่วงที่เลือก</h3>
          {report.dailySeries.length > 0 ? (
            <Bar data={chartData} />
          ) : (
            <p className="text-sm text-slate-400 py-10 text-center">ยังไม่มีข้อมูลการบันทึกอาหารในช่วงนี้</p>
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-4">
          <h3 className="font-semibold">สรุปความแม่นยำตามเป้าหมาย</h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span>อยู่ในเป้าหมาย</span>
              <span className="font-bold text-emerald-600">{report.adherence.daysOnTarget} วัน</span>
            </div>
            <div className="flex justify-between">
              <span>กินเกินเป้าหมาย</span>
              <span className="font-bold text-rose-500">{report.adherence.daysOver} วัน</span>
            </div>
            <div className="flex justify-between">
              <span>กินต่ำกว่าเป้าหมาย</span>
              <span className="font-bold text-amber-500">{report.adherence.daysUnder} วัน</span>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
            <h4 className="text-xs font-semibold text-slate-500">จุดเด่น</h4>
            {report.strengths.map((s: string, i: number) => (
              <div key={i} className="flex gap-2 text-xs text-emerald-700 dark:text-emerald-300">
                <CheckCircle className="w-4 h-4 shrink-0" />
                <span>{s}</span>
              </div>
            ))}
            <h4 className="text-xs font-semibold text-slate-500 pt-2">จุดที่ควรปรับปรุง</h4>
            {report.improvements.map((s: string, i: number) => (
              <div key={i} className="flex gap-2 text-xs text-amber-700 dark:text-amber-300">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{s}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
