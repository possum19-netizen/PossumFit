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

type RangeId = '1w' | '1m' | '3m' | '6m' | '1y' | 'all';
type ViewId = 'day' | 'week' | 'month';

const RANGES: Array<{ id: RangeId; label: string; days: number | null; view: ViewId }> = [
  { id: '1w', label: '7 วัน', days: 7, view: 'day' },
  { id: '1m', label: '1 เดือน', days: 30, view: 'day' },
  { id: '3m', label: '3 เดือน', days: 90, view: 'week' },
  { id: '6m', label: '6 เดือน', days: 182, view: 'week' },
  { id: '1y', label: '1 ปี', days: 365, view: 'month' },
  { id: 'all', label: 'ทั้งหมด', days: null, view: 'month' },
];

const VIEWS: Array<{ id: ViewId; label: string }> = [
  { id: 'day', label: 'รายวัน' },
  { id: 'week', label: 'รายสัปดาห์' },
  { id: 'month', label: 'รายเดือน' },
];

const toIso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Monday of the week the date falls in. */
const weekStart = (iso: string) => {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return toIso(d);
};

const thaiDate = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' });

export const WeightTrackingPage: React.FC = () => {
  const [data, setData] = useState<any | null>(null);
  const [logDate, setLogDate] = useState(new Date().toISOString().slice(0, 10));
  const [weightKg, setWeightKg] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [range, setRange] = useState<RangeId>('3m');
  const [view, setView] = useState<ViewId>('week');

  // Picking a range also picks a sensible grouping; the user can still change it afterwards.
  const changeRange = (id: RangeId) => {
    setRange(id);
    setView(RANGES.find((r) => r.id === id)!.view);
  };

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

  const allSeries: Array<{ logDate: string; weightKg: number; movingAvg7d: number }> =
    data?.analysis?.series || [];

  // Keep only the chosen time range, counted back from today.
  const cutoff = (() => {
    const r = RANGES.find((x) => x.id === range)!;
    if (r.days == null) return '';
    const d = new Date();
    d.setDate(d.getDate() - (r.days - 1));
    return toIso(d);
  })();
  const series = allSeries.filter((s) => s.logDate >= cutoff);

  // Group into days, weeks (starting Monday) or months, averaging each group.
  const groups = (() => {
    const map = new Map<string, number[]>();
    for (const s of series) {
      const key = view === 'day' ? s.logDate : view === 'week' ? weekStart(s.logDate) : s.logDate.slice(0, 7);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(s.weightKg);
    }
    return [...map.entries()].map(([key, ws]) => ({
      key,
      avg: Math.round((ws.reduce((a, b) => a + b, 0) / ws.length) * 10) / 10,
      min: Math.min(...ws),
      max: Math.max(...ws),
      count: ws.length,
    }));
  })();

  const groupLabel = (key: string) => {
    if (view === 'month') {
      return new Date(`${key}-01T00:00:00`).toLocaleDateString('th-TH', { month: 'short', year: '2-digit' });
    }
    return view === 'week' ? `สัปดาห์ ${thaiDate(key)}` : thaiDate(key);
  };

  const rangeStats = series.length
    ? {
        first: series[0].weightKg,
        last: series[series.length - 1].weightKg,
        min: Math.min(...series.map((s) => s.weightKg)),
        max: Math.max(...series.map((s) => s.weightKg)),
      }
    : null;
  const rangeChange = rangeStats ? Math.round((rangeStats.last - rangeStats.first) * 10) / 10 : 0;

  const chartData = {
    labels: groups.map((g) => groupLabel(g.key)),
    datasets: [
      {
        label:
          view === 'day' ? 'น้ำหนักจริง (kg)' : view === 'week' ? 'เฉลี่ยรายสัปดาห์ (kg)' : 'เฉลี่ยรายเดือน (kg)',
        data: groups.map((g) => g.avg),
        borderColor: '#4d7360',
        backgroundColor: '#4d7360',
        pointRadius: groups.length > 60 ? 0 : 3,
        tension: 0.25,
      },
      // The 7-day moving average only makes sense next to daily points.
      ...(view === 'day'
        ? [
            {
              label: 'ค่าเฉลี่ย 7 วัน (kg)',
              data: series.map((s) => s.movingAvg7d),
              borderColor: '#b4432a',
              backgroundColor: '#b4432a',
              borderDash: [5, 5],
              pointRadius: 0,
              tension: 0.3,
            },
          ]
        : []),
      ...(data?.targetWeightKg
        ? [
            {
              label: 'เป้าหมาย (kg)',
              data: groups.map(() => data.targetWeightKg),
              borderColor: '#d9a441',
              backgroundColor: '#d9a441',
              borderDash: [2, 4],
              pointRadius: 0,
            },
          ]
        : []),
    ],
  };

  const chartOptions: any = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { position: 'bottom', labels: { boxWidth: 12, usePointStyle: true } },
      tooltip: {
        callbacks: {
          afterBody: (items: any[]) => {
            const g = groups[items[0]?.dataIndex];
            if (!g || view === 'day') return '';
            return `ต่ำสุด ${g.min} – สูงสุด ${g.max} kg (ชั่ง ${g.count} ครั้ง)`;
          },
        },
      },
    },
    scales: {
      x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 8 } },
      y: { grid: { color: 'rgba(163,144,128,0.15)' }, ticks: { callback: (v: any) => `${v} kg` } },
    },
  };

  const pill = (active: boolean) =>
    `px-3 py-1.5 rounded-full text-xs font-medium transition ${
      active ? 'bg-white dark:bg-slate-700 shadow-sm' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
    }`;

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

        <div className="lg:col-span-2 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-semibold">กราฟแนวโน้มน้ำหนัก</h3>
            <div className="flex rounded-full bg-slate-100 dark:bg-slate-800 p-1">
              {VIEWS.map((v) => (
                <button key={v.id} onClick={() => setView(v.id)} className={pill(view === v.id)}>
                  {v.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-1 rounded-2xl bg-slate-100 dark:bg-slate-800 p-1 w-fit">
            {RANGES.map((r) => (
              <button key={r.id} onClick={() => changeRange(r.id)} className={pill(range === r.id)}>
                {r.label}
              </button>
            ))}
          </div>

          {rangeStats && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-2.5">
                <p className="text-xs text-slate-500">เปลี่ยนไป</p>
                <p className={`font-bold ${rangeChange < 0 ? 'text-emerald-600' : rangeChange > 0 ? 'text-indigo-600' : ''}`}>
                  {rangeChange > 0 ? '+' : ''}
                  {rangeChange} kg
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-2.5">
                <p className="text-xs text-slate-500">เริ่ม → ล่าสุด</p>
                <p className="font-bold">
                  {rangeStats.first} → {rangeStats.last}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-2.5">
                <p className="text-xs text-slate-500">ต่ำสุด</p>
                <p className="font-bold">{rangeStats.min} kg</p>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-2.5">
                <p className="text-xs text-slate-500">สูงสุด</p>
                <p className="font-bold">{rangeStats.max} kg</p>
              </div>
            </div>
          )}

          {groups.length > 0 ? (
            <div className="h-72">
              <Line data={chartData as any} options={chartOptions} />
            </div>
          ) : (
            <p className="text-sm text-slate-400 py-12 text-center">
              {allSeries.length > 0
                ? 'ไม่มีข้อมูลน้ำหนักในช่วงเวลานี้ ลองเลือกช่วงที่ยาวขึ้น'
                : 'ยังไม่มีข้อมูลน้ำหนักสำหรับแสดงกราฟ'}
            </p>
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
