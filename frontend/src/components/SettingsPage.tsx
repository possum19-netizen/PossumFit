import React, { useEffect, useState } from 'react';
import { Key, Lock, Moon, ShieldCheck, Sun, Trash2, UserCog } from 'lucide-react';
import { apiRequest, setToken } from '../api/client';
import { User } from '../types';

interface SettingsPageProps {
  user: User;
  onUserUpdated: (user: User) => void;
  darkMode: boolean;
  onToggleDark: () => void;
}

const inputClass =
  'w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm';

export const SettingsPage: React.FC<SettingsPageProps> = ({
  user,
  onUserUpdated,
  darkMode,
  onToggleDark,
}) => {
  const [displayName, setDisplayName] = useState(user.displayName);
  const [email, setEmail] = useState(user.email);
  const [accountPassword, setAccountPassword] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState<'account' | 'password' | null>(null);
  const emailChanged = email.trim().toLowerCase() !== user.email;

  const [status, setStatus] = useState<{
    hasUserKey: boolean;
    hasSystemKey: boolean;
    maskedKey: string | null;
    model: string;
    availableModels: string[];
  } | null>(null);
  const [apiKey, setApiKey] = useState('');
  const [model, setModel] = useState('gemini-3.5-flash-lite');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadSettings = async () => {
    try {
      const res = await apiRequest<any>('/settings/ai');
      setStatus(res);
      setModel(res.model);
    } catch (err: any) {
      setError(err.message);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      const res = await apiRequest<{ message: string }>('/settings/ai', {
        method: 'PUT',
        body: JSON.stringify({
          ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}),
          model,
        }),
      });
      setApiKey('');
      setMessage(res.message);
      loadSettings();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const resetMessages = () => {
    setError('');
    setMessage('');
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    setSaving('account');
    try {
      const res = await apiRequest<{ token: string; user: User; message: string }>('/auth/account', {
        method: 'PUT',
        body: JSON.stringify({
          displayName: displayName.trim(),
          email: email.trim(),
          ...(emailChanged ? { currentPassword: accountPassword } : {}),
        }),
      });
      setToken(res.token);
      onUserUpdated({ ...user, ...res.user });
      setDisplayName(res.user.displayName);
      setEmail(res.user.email);
      setAccountPassword('');
      setMessage(res.message);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(null);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    if (newPassword !== confirmPassword) {
      setError('รหัสผ่านใหม่และการยืนยันรหัสผ่านไม่ตรงกัน');
      return;
    }
    setSaving('password');
    try {
      const res = await apiRequest<{ message: string }>('/auth/password', {
        method: 'PUT',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setMessage(res.message);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(null);
    }
  };

  const handleDeleteKey = async () => {
    await apiRequest('/settings/ai', { method: 'DELETE' });
    setMessage('ลบ API Key ของคุณเรียบร้อยแล้ว');
    loadSettings();
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h2 className="text-2xl font-bold">ตั้งค่า</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          จัดการบัญชีผู้ใช้ การแสดงผล และการเชื่อมต่อ Google Gemini API
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-sm">
          {error}
        </div>
      )}
      {message && (
        <div className="p-3 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-sm">
          {message}
        </div>
      )}

      {/* Account Card */}
      <form
        onSubmit={handleSaveAccount}
        className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-4"
      >
        <h3 className="font-semibold flex items-center gap-2">
          <UserCog className="w-5 h-5 text-emerald-500" />
          บัญชีผู้ใช้
        </h3>

        <div>
          <label className="block text-xs text-slate-500 mb-1">ชื่อที่แสดง</label>
          <input
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            maxLength={120}
            required
            className={inputClass}
          />
        </div>

        <div>
          <label className="block text-xs text-slate-500 mb-1">อีเมลสำหรับเข้าสู่ระบบ</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            maxLength={255}
            required
            autoComplete="username"
            className={inputClass}
          />
        </div>

        {emailChanged && (
          <div>
            <label className="block text-xs text-slate-500 mb-1">
              รหัสผ่านปัจจุบัน (ยืนยันการเปลี่ยนอีเมล)
            </label>
            <input
              type="password"
              value={accountPassword}
              onChange={(e) => setAccountPassword(e.target.value)}
              required
              autoComplete="current-password"
              className={inputClass}
            />
          </div>
        )}

        <button
          type="submit"
          disabled={saving === 'account'}
          className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold"
        >
          {saving === 'account' ? 'กำลังบันทึก...' : 'บันทึกข้อมูลบัญชี'}
        </button>
      </form>

      {/* Password Card */}
      <form
        onSubmit={handleChangePassword}
        className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-4"
      >
        <h3 className="font-semibold flex items-center gap-2">
          <Lock className="w-5 h-5 text-amber-500" />
          เปลี่ยนรหัสผ่าน
        </h3>
        <input type="email" value={user.email} autoComplete="username" readOnly hidden />
        <div>
          <label className="block text-xs text-slate-500 mb-1">รหัสผ่านปัจจุบัน</label>
          <input
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            required
            autoComplete="current-password"
            className={inputClass}
          />
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-slate-500 mb-1">รหัสผ่านใหม่ (อย่างน้อย 6 ตัว)</label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              minLength={6}
              required
              autoComplete="new-password"
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">ยืนยันรหัสผ่านใหม่</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              minLength={6}
              required
              autoComplete="new-password"
              className={inputClass}
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={saving === 'password'}
          className="px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 text-sm font-semibold"
        >
          {saving === 'password' ? 'กำลังบันทึก...' : 'เปลี่ยนรหัสผ่าน'}
        </button>
      </form>

      {/* Theme Card */}
      <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <div>
          <h3 className="font-semibold">โหมดการแสดงผล (Theme)</h3>
          <p className="text-xs text-slate-500">สลับระหว่าง Light Mode และ Dark Mode</p>
        </div>
        <button
          onClick={onToggleDark}
          className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 flex items-center gap-2 text-sm font-medium"
        >
          {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          {darkMode ? 'Light Mode' : 'Dark Mode'}
        </button>
      </div>

      {/* Gemini API Key Card */}
      <form
        onSubmit={handleSave}
        className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-semibold flex items-center gap-2">
            <Key className="w-5 h-5 text-indigo-500" />
            Google Gemini API Key
          </h3>
          {status?.hasUserKey && (
            <span className="text-xs px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              บันทึกแล้ว ({status.maskedKey})
            </span>
          )}
        </div>

        <div>
          <label className="block text-xs text-slate-500 mb-1">
            ใส่ Gemini API Key ใหม่ (เว้นว่างหากต้องการเปลี่ยนเฉพาะ Model)
          </label>
          <input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder="AIza..."
            className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs text-slate-500 mb-1">เลือก Gemini Model</label>
          <select
            value={model}
            onChange={(e) => setModel(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
          >
            {(status?.availableModels || ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-3.1-pro-preview']).map(
              (m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              )
            )}
          </select>
        </div>

        <div className="flex items-center justify-between pt-2">
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold"
          >
            บันทึกการตั้งค่า AI
          </button>
          {status?.hasUserKey && (
            <button
              type="button"
              onClick={handleDeleteKey}
              className="px-3 py-2 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-medium flex items-center gap-1"
            >
              <Trash2 className="w-4 h-4" /> ลบ Key ของฉัน
            </button>
          )}
        </div>
      </form>
    </div>
  );
};
