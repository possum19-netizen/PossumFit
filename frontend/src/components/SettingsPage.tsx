import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Cpu,
  Eye,
  EyeOff,
  Key,
  Lock,
  LucideIcon,
  Mail,
  Moon,
  Palette,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  User as UserIcon,
  UserCog,
  X,
} from 'lucide-react';
import { apiRequest, setToken } from '../api/client';
import { User } from '../types';

interface SettingsPageProps {
  user: User;
  onUserUpdated: (user: User) => void;
  darkMode: boolean;
  onToggleDark: () => void;
}

interface AiStatus {
  hasUserKey: boolean;
  hasSystemKey: boolean;
  maskedKey: string | null;
  model: string;
  availableModels: string[];
}

type Notice = { type: 'success' | 'error'; text: string } | null;

/* ---------- Small presentational helpers ---------- */

const inputBase =
  'w-full py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/60 text-sm ' +
  'placeholder:text-slate-400 transition focus:outline-none focus:bg-white dark:focus:bg-slate-800 ' +
  'focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/15';

const Card: React.FC<{
  icon: LucideIcon;
  iconClass: string;
  title: string;
  subtitle: string;
  children: React.ReactNode;
  as?: 'div' | 'form';
  onSubmit?: (e: React.FormEvent) => void;
}> = ({ icon: Icon, iconClass, title, subtitle, children, as = 'div', onSubmit }) => {
  const Tag = as as any;
  return (
    <Tag
      onSubmit={onSubmit}
      className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm hover:shadow-md transition-shadow"
    >
      <div className="flex items-start gap-3 px-6 pt-5 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${iconClass}`}>
          <Icon className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <h3 className="font-semibold leading-tight">{title}</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>
        </div>
      </div>
      <div className="p-6 space-y-4">{children}</div>
    </Tag>
  );
};

const Field: React.FC<{ label: string; hint?: string; children: React.ReactNode }> = ({
  label,
  hint,
  children,
}) => (
  <label className="block">
    <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">{label}</span>
    {children}
    {hint && <span className="block text-[11px] text-slate-400 mt-1">{hint}</span>}
  </label>
);

const IconInput: React.FC<
  React.InputHTMLAttributes<HTMLInputElement> & { icon: LucideIcon }
> = ({ icon: Icon, className = '', ...props }) => (
  <div className="relative">
    <Icon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
    <input {...props} className={`${inputBase} pl-9 pr-3 ${className}`} />
  </div>
);

const PasswordInput: React.FC<React.InputHTMLAttributes<HTMLInputElement>> = (props) => {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
      <input {...props} type={visible ? 'text' : 'password'} className={`${inputBase} pl-9 pr-10`} />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
        aria-label={visible ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
        tabIndex={-1}
      >
        {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </div>
  );
};

function passwordStrength(pw: string): { score: number; label: string; color: string } {
  if (!pw) return { score: 0, label: '', color: '' };
  let score = 0;
  if (pw.length >= 6) score++;
  if (pw.length >= 10) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) score++;
  const levels = [
    { label: 'สั้นเกินไป', color: 'bg-rose-500' },
    { label: 'อ่อน', color: 'bg-rose-500' },
    { label: 'พอใช้', color: 'bg-amber-500' },
    { label: 'ดี', color: 'bg-emerald-500' },
    { label: 'แข็งแรงมาก', color: 'bg-emerald-600' },
  ];
  return { score, ...levels[score] };
}

const primaryBtn =
  'inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white ' +
  'bg-gradient-to-r from-emerald-500 to-teal-600 shadow-sm shadow-emerald-500/25 ' +
  'hover:from-emerald-600 hover:to-teal-700 active:scale-[0.98] transition disabled:opacity-50 disabled:pointer-events-none';

/* ---------- Page ---------- */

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
  const [saving, setSaving] = useState<'account' | 'password' | 'ai' | null>(null);

  const [status, setStatus] = useState<AiStatus | null>(null);
  const [apiKey, setApiKey] = useState('');
  const [model, setModel] = useState('gemini-3.5-flash-lite');
  const [notice, setNotice] = useState<Notice>(null);

  const emailChanged = email.trim().toLowerCase() !== user.email;
  const accountDirty = displayName.trim() !== user.displayName || emailChanged;
  const strength = passwordStrength(newPassword);
  const confirmMismatch = confirmPassword.length > 0 && confirmPassword !== newPassword;

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(t);
  }, [notice]);

  const loadSettings = async () => {
    try {
      const res = await apiRequest<AiStatus>('/settings/ai');
      setStatus(res);
      setModel(res.model);
    } catch (err: any) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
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
      setNotice({ type: 'success', text: res.message });
    } catch (err: any) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setSaving(null);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    if (newPassword !== confirmPassword) {
      setNotice({ type: 'error', text: 'รหัสผ่านใหม่และการยืนยันรหัสผ่านไม่ตรงกัน' });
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
      setNotice({ type: 'success', text: res.message });
    } catch (err: any) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setSaving(null);
    }
  };

  const handleSaveAi = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setSaving('ai');
    try {
      const res = await apiRequest<{ message: string }>('/settings/ai', {
        method: 'PUT',
        body: JSON.stringify({
          ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}),
          model,
        }),
      });
      setApiKey('');
      setNotice({ type: 'success', text: res.message });
      loadSettings();
    } catch (err: any) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setSaving(null);
    }
  };

  const handleDeleteKey = async () => {
    if (!window.confirm('ต้องการลบ Gemini API Key ของคุณใช่หรือไม่?')) return;
    try {
      await apiRequest('/settings/ai', { method: 'DELETE' });
      setNotice({ type: 'success', text: 'ลบ API Key ของคุณเรียบร้อยแล้ว' });
      loadSettings();
    } catch (err: any) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const aiReady = status?.hasUserKey || status?.hasSystemKey;

  return (
    <div className="space-y-6">
      {/* Profile hero */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-700 text-white p-6 sm:p-8 shadow-lg shadow-emerald-600/20">
        <div className="absolute -top-16 -right-16 w-56 h-56 rounded-full bg-white/10" />
        <div className="absolute -bottom-20 right-24 w-40 h-40 rounded-full bg-white/5" />
        <div className="relative flex flex-col sm:flex-row sm:items-center gap-5">
          <div className="w-20 h-20 rounded-2xl bg-white/20 backdrop-blur ring-4 ring-white/25 flex items-center justify-center text-3xl font-bold shrink-0">
            {(user.displayName || '?').slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium uppercase tracking-wider text-white/75">ตั้งค่าบัญชี</p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight truncate">{user.displayName}</h2>
            <p className="text-sm text-white/85 flex items-center gap-1.5 mt-1 truncate">
              <Mail className="w-4 h-4 shrink-0" /> {user.email}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className="text-xs px-3 py-1.5 rounded-full bg-white/15 backdrop-blur flex items-center gap-1.5">
              {darkMode ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
              {darkMode ? 'Dark' : 'Light'}
            </span>
            <span className="text-xs px-3 py-1.5 rounded-full bg-white/15 backdrop-blur flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              {aiReady ? 'AI พร้อมใช้งาน' : 'ยังไม่ตั้งค่า AI'}
            </span>
          </div>
        </div>
      </div>

      {/* Notice */}
      {notice && (
        <div
          role="status"
          className={`flex items-start gap-3 p-4 rounded-2xl border text-sm shadow-sm ${
            notice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-900 dark:text-emerald-200'
              : 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/40 dark:border-rose-900 dark:text-rose-200'
          }`}
        >
          {notice.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 shrink-0" />
          )}
          <span className="flex-1 pt-0.5">{notice.text}</span>
          <button onClick={() => setNotice(null)} className="opacity-60 hover:opacity-100" aria-label="ปิด">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Left column: account + password */}
        <div className="space-y-6">
          <Card
            as="form"
            onSubmit={handleSaveAccount}
            icon={UserCog}
            iconClass="bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
            title="ข้อมูลบัญชี"
            subtitle="ชื่อที่แสดงในแอปและอีเมลสำหรับเข้าสู่ระบบ"
          >
            <Field label="ชื่อที่แสดง">
              <IconInput
                icon={UserIcon}
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                maxLength={120}
                required
              />
            </Field>

            <Field label="อีเมลสำหรับเข้าสู่ระบบ">
              <IconInput
                icon={Mail}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                maxLength={255}
                required
                autoComplete="username"
              />
            </Field>

            {emailChanged && (
              <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900/60 space-y-2">
                <p className="text-xs text-amber-800 dark:text-amber-200 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" /> ยืนยันตัวตนด้วยรหัสผ่านปัจจุบันเพื่อเปลี่ยนอีเมล
                </p>
                <PasswordInput
                  value={accountPassword}
                  onChange={(e) => setAccountPassword(e.target.value)}
                  placeholder="รหัสผ่านปัจจุบัน"
                  required
                  autoComplete="current-password"
                />
              </div>
            )}

            <div className="flex justify-end pt-1">
              <button type="submit" disabled={!accountDirty || saving === 'account'} className={primaryBtn}>
                {saving === 'account' ? 'กำลังบันทึก...' : 'บันทึกข้อมูลบัญชี'}
              </button>
            </div>
          </Card>

          <Card
            as="form"
            onSubmit={handleChangePassword}
            icon={Lock}
            iconClass="bg-amber-100 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400"
            title="เปลี่ยนรหัสผ่าน"
            subtitle="แนะนำให้ใช้อย่างน้อย 10 ตัว ผสมตัวพิมพ์ใหญ่ ตัวเลข และสัญลักษณ์"
          >
            <input type="email" value={user.email} autoComplete="username" readOnly hidden />
            <Field label="รหัสผ่านปัจจุบัน">
              <PasswordInput
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
                autoComplete="current-password"
              />
            </Field>

            <Field label="รหัสผ่านใหม่">
              <PasswordInput
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                minLength={6}
                required
                autoComplete="new-password"
              />
            </Field>
            {newPassword && (
              <div className="-mt-1">
                <div className="flex gap-1">
                  {[1, 2, 3, 4].map((i) => (
                    <div
                      key={i}
                      className={`h-1.5 flex-1 rounded-full transition-colors ${
                        i <= strength.score ? strength.color : 'bg-slate-200 dark:bg-slate-700'
                      }`}
                    />
                  ))}
                </div>
                <p className="text-[11px] text-slate-500 mt-1">ความแข็งแรง: {strength.label}</p>
              </div>
            )}

            <Field label="ยืนยันรหัสผ่านใหม่">
              <PasswordInput
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                minLength={6}
                required
                autoComplete="new-password"
              />
            </Field>
            {confirmMismatch && (
              <p className="-mt-2 text-xs text-rose-600 dark:text-rose-400">รหัสผ่านไม่ตรงกัน</p>
            )}

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={!currentPassword || newPassword.length < 6 || confirmMismatch || saving === 'password'}
                className={primaryBtn}
              >
                {saving === 'password' ? 'กำลังบันทึก...' : 'เปลี่ยนรหัสผ่าน'}
              </button>
            </div>
          </Card>
        </div>

        {/* Right column: theme + AI */}
        <div className="space-y-6">
          <Card
            icon={Palette}
            iconClass="bg-violet-100 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400"
            title="การแสดงผล"
            subtitle="เลือกธีมที่สบายตาสำหรับคุณ"
          >
            <div className="grid grid-cols-2 gap-3">
              {[
                { dark: false, label: 'Light', icon: Sun, preview: 'bg-slate-50 border-slate-200', bar: 'bg-slate-200' },
                { dark: true, label: 'Dark', icon: Moon, preview: 'bg-slate-900 border-slate-700', bar: 'bg-slate-700' },
              ].map((opt) => {
                const active = darkMode === opt.dark;
                const Icon = opt.icon;
                return (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => !active && onToggleDark()}
                    className={`p-3 rounded-2xl border-2 text-left transition ${
                      active
                        ? 'border-emerald-500 ring-4 ring-emerald-500/15'
                        : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                    }`}
                  >
                    <div className={`h-16 rounded-xl border p-2 space-y-1.5 ${opt.preview}`}>
                      <div className="h-2 w-10 rounded-full bg-emerald-500" />
                      <div className={`h-2 w-full rounded-full ${opt.bar}`} />
                      <div className={`h-2 w-2/3 rounded-full ${opt.bar}`} />
                    </div>
                    <div className="flex items-center justify-between mt-2.5">
                      <span className="text-sm font-medium flex items-center gap-1.5">
                        <Icon className={`w-4 h-4 ${opt.dark ? 'text-indigo-400' : 'text-amber-500'}`} />
                        {opt.label}
                      </span>
                      {active && <CheckCircle2 className="w-4 h-4 text-emerald-500" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </Card>

          <Card
            as="form"
            onSubmit={handleSaveAi}
            icon={Sparkles}
            iconClass="bg-indigo-100 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400"
            title="Google Gemini AI"
            subtitle="Key ถูกเข้ารหัส AES-256-GCM และเรียกผ่าน Backend เท่านั้น"
          >
            <div
              className={`flex items-center gap-3 p-3 rounded-xl text-sm ${
                status?.hasUserKey
                  ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
                  : 'bg-slate-50 text-slate-600 dark:bg-slate-800/60 dark:text-slate-300'
              }`}
            >
              <ShieldCheck className="w-5 h-5 shrink-0" />
              <span className="flex-1 min-w-0 truncate">
                {status?.hasUserKey
                  ? `ใช้ Key ของคุณ (${status.maskedKey})`
                  : status?.hasSystemKey
                    ? 'ใช้ Key ของระบบ — ใส่ Key ของคุณเองได้ด้านล่าง'
                    : 'ยังไม่มี API Key — ใส่ Key เพื่อใช้งานผู้ช่วย AI'}
              </span>
              {status?.hasUserKey && (
                <button
                  type="button"
                  onClick={handleDeleteKey}
                  className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-100 dark:hover:bg-rose-950/60"
                  title="ลบ Key ของฉัน"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>

            <Field label="Gemini API Key ใหม่" hint="เว้นว่างไว้หากต้องการเปลี่ยนเฉพาะ Model">
              <IconInput
                icon={Key}
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="AIza..."
                autoComplete="off"
              />
            </Field>

            <Field label="Gemini Model">
              <div className="relative">
                <Cpu className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  className={`${inputBase} pl-9 pr-3 appearance-none cursor-pointer`}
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
            </Field>

            <div className="flex justify-end pt-1">
              <button type="submit" disabled={saving === 'ai'} className={primaryBtn}>
                {saving === 'ai' ? 'กำลังบันทึก...' : 'บันทึกการตั้งค่า AI'}
              </button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};
