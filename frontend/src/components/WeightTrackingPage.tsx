import React, { useEffect, useState } from 'react';
import { Line } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { Plus, Scale, Trash2, TrendingDown } from 'lucide-react';
import { apiRequest } from '../api/client';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend);

export const WeightTrackingPage: React.FC = () => {
  const [data, setData] = useState<any | null>(null);
  const [logDate, setLogDate] = useState(new Date().toISOString().slice(0, 10));
  const [weightKg, setWeightKg] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const loadWeight = async () => {
    try {
      const res = await apiRequest('/weight');
      setData(res);
    } catch (err: any) {
      setError(err.message);
    }
  };

  useEffect(() => {
    loadWeight();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/weight', {
        method: 'POST',
        body: JSON.stringify({ logDate, weightKg: Number(weightKg), note }),
      });
      setWeightKg('');
      setNote('');
      loadWeight();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleDelete = async (id: string) => {
    await apiRequest(`/weight/${id}`, { method: 'DELETE' });
    loadWeight();
  };

  const series = data?.analysis?.series || [];
  const chartData = {
    labels: series.map((s: any) => s.logDate),
    datasets: [
      {
        label: 'น้ำหนักจริง (kg)',
        data: series.map((s: any) => s.weightKg),
        borderColor: '#4d7360',
        backgroundColor: '#4d7360',
        tension: 0.25,
      },
      {
        label: 'ค่าเฉลี่ย 7 วัน (kg)',
        data: series.map((s: any) => s.movingAvg7d),
        borderColor: '#b4432a',
        borderDash: [5, 5],
        tension: 0.3,
      },
      ...(data?.targetWeightKg
        ? [
            {
              label: 'เป้าหมาย (kg)',
              data: series.map(() => data.targetWeightKg),
              borderColor: '#d9a441',
              borderDash: [2, 4],
              pointRadius: 0,
            },
          ]
        : []),
    ],
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">ติดตามน้ำหนัก (Weight Tracking)</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          วิเคราะห์แนวโน้มด้วยค่าเฉลี่ย 7 วัน (Trend Analysis) ไม่ตัดสินผลจากน้ำหนักวันเดียว
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-sm">
          {error}
        </div>
      )}

      {/* Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <p className="text-xs text-slate-500">น้ำหนักล่าสุด</p>
          <p className="text-2xl font-bold mt-1">
            {data?.analysis?.latestWeight ? `${data.analysis.latestWeight} kg` : '-'}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            เป้าหมาย: {data?.targetWeightKg ? `${data.targetWeightKg} kg` : '-'}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <p className="text-xs text-slate-500">ค่าเฉลี่ย 7 วันล่าสุด</p>
          <p className="text-2xl font-bold text-indigo-600 dark:text-indigo-400 mt-1">
            {data?.analysis?.latest7dAvg ? `${data.analysis.latest7dAvg} kg` : '-'}
          </p>
          <p className="text-xs text-slate-400 mt-1">ลดความผันผวนของน้ำในร่างกาย</p>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <p className="text-xs text-slate-500">ดัชนีมวลกาย (BMI)</p>
          <p className="text-2xl font-bold mt-1">{data?.bmi ? data.bmi.bmi : '-'}</p>
          <p className="text-xs text-slate-400 mt-1">{data?.bmi?.category || 'กรุณาตั้งค่าส่วนสูงในโปรไฟล์'}</p>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <p className="text-xs text-slate-500">การเปลี่ยนแปลง TDEE ตามน้ำหนัก</p>
          <p className="text-2xl font-bold mt-1">
            {data?.tdeeComparison ? `${data.tdeeComparison.currentTdee} kcal` : '-'}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            {data?.tdeeComparison
              ? `เปลี่ยน ${data.tdeeComparison.delta >= 0 ? '+' : ''}${data.tdeeComparison.delta} kcal จากวันแรก`
              : 'บันทึกอย่างน้อย 1 วัน'}
          </p>
        </div>
      </div>

      {data?.analysis?.trendSummary && (
        <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 flex items-center gap-3 text-sm">
          <TrendingDown className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>{data.analysis.trendSummary}</span>
        </div>
      )}

      {/* Log Form + Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form
          onSubmit={handleSubmit}
          className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4 h-fit"
        >
          <h3 className="font-semibold flex items-center gap-2">
            <Scale className="w-5 h-5 text-emerald-500" /> บันทึกน้ำหนัก
          </h3>
          <div>
            <label className="block text-xs mb-1">วันที่</label>
            <input
              type="date"
              required
              value={logDate}
              onChange={(e) => setLogDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs mb-1">น้ำหนัก (kg)</label>
            <input
              type="number"
              step="0.1"
              required
              placeholder="เช่น 74.5"
              value={weightKg}
              onChange={(e) => setWeightKg(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs mb-1">บันทึกเพิ่มเติม</label>
            <input
              type="text"
              placeholder="เช่น ชั่งตอนเช้าหลังตื่นนอน"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> บันทึกน้ำหนัก
          </button>
        </form>

        <div className="lg:col-span-2 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <h3 className="font-semibold mb-4">กราฟแนวโน้มน้ำหนัก</h3>
          {series.length > 0 ? (
            <Line data={chartData} options={{ responsive: true }} />
          ) : (
            <p className="text-sm text-slate-400 py-12 text-center">ยังไม่มีข้อมูลน้ำหนักสำหรับแสดงกราฟ</p>
          )}
        </div>
      </div>

      {/* History Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-800/60 font-semibold text-sm">
          ประวัติน้ำหนักย้อนหลัง
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {(data?.logs || []).slice().reverse().map((l: any) => (
            <div key={l.id} className="px-5 py-3 flex items-center justify-between text-sm">
              <div>
                <span className="font-medium">{l.logDate}</span>
                {l.note && <span className="text-xs text-slate-400 ml-3">{l.note}</span>}
              </div>
              <div className="flex items-center gap-4">
                <span className="font-bold">{l.weightKg} kg</span>
                <button
                  onClick={() => handleDelete(l.id)}
                  className="text-slate-400 hover:text-rose-500"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
