import React, { useEffect, useState } from 'react';
import { Send, Sparkles } from 'lucide-react';
import { apiRequest } from '../api/client';

const QUICK_PROMPTS = [
  'วันนี้กินเกินแคลอรี่หรือยัง',
  'มื้อเย็นควรกินอะไรดี ตามแคลอรี่ที่เหลือ',
  'วันนี้โปรตีนยังขาดอีกกี่กรัม',
  'อาหารที่กินวันนี้มีสารอาหารสมดุลหรือไม่',
  'วิเคราะห์อาหารย้อนหลัง 7 วัน',
  'วิเคราะห์ว่าทำไมแนวโน้มน้ำหนักไม่ลดตามเป้าหมาย',
];

export const AiAssistantPage: React.FC<{ onNavigate: (tab: string) => void }> = ({
  onNavigate,
}) => {
  const [messages, setMessages] = useState<Array<{ role: 'user' | 'assistant'; content: string }>>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest<{ messages: Array<{ role: 'user' | 'assistant'; content: string }> }>('/ai/history')
      .then((res) => setMessages(res.messages))
      .catch(() => {});
  }, []);

  const sendQuestion = async (question: string) => {
    if (!question.trim() || loading) return;
    setError('');
    setMessages((prev) => [...prev, { role: 'user', content: question }]);
    setInput('');
    setLoading(true);
    try {
      const today = new Date().toISOString().slice(0, 10);
      const res = await apiRequest<{ answer: string }>('/ai/chat', {
        method: 'POST',
        body: JSON.stringify({ question, date: today }),
      });
      setMessages((prev) => [...prev, { role: 'assistant', content: res.answer }]);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-indigo-500" />
            AI Nutrition Assistant (Google Gemini)
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            วิเคราะห์จากข้อมูลจริงในระบบของคุณ (โปรไฟล์, บันทึกอาหาร, แนวโน้มน้ำหนัก)
          </p>
        </div>
        <button
          onClick={() => onNavigate('settings')}
          className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium"
        >
          ตั้งค่า Gemini API Key
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-sm">
          {error}
        </div>
      )}

      {/* Quick Prompts */}
      <div className="flex flex-wrap gap-2">
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q}
            onClick={() => sendQuestion(q)}
            className="px-3 py-1.5 rounded-full bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 text-xs hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Chat Box */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col h-[520px]">
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.length === 0 && (
            <div className="text-center text-sm text-slate-400 py-16">
              เลือกคำถามแนะนำด้านบน หรือพิมพ์คำถามเกี่ยวกับโภชนาการของคุณได้เลย
            </div>
          )}
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[80%] px-4 py-3 rounded-2xl text-sm whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100'
                }`}
              >
                {m.content}
              </div>
            </div>
          ))}
          {loading && (
            <div className="text-xs text-slate-400">กำลังวิเคราะห์ข้อมูลด้วย Google Gemini...</div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendQuestion(input);
          }}
          className="p-3 border-t border-slate-200 dark:border-slate-800 flex gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="พิมพ์คำถามของคุณ..."
            className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium flex items-center gap-1.5 disabled:opacity-50"
          >
            <Send className="w-4 h-4" /> ส่ง
          </button>
        </form>
      </div>
    </div>
  );
};
