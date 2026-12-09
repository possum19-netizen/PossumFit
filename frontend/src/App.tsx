import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  LayoutDashboard,
  LogOut,
  Moon,
  Scale,
  Sparkles,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import { apiRequest, clearToken, getToken } from './api/client';
import { User } from './types';
import { AuthPage } from './components/AuthPage';
import { DashboardPage } from './components/DashboardPage';
import { FoodDiaryPage } from './components/FoodDiaryPage';
import { WeightTrackingPage } from './components/WeightTrackingPage';
import { ReportsPage } from './components/ReportsPage';
import { AiAssistantPage } from './components/AiAssistantPage';
import { ProfilePage } from './components/ProfilePage';
import { SettingsPage } from './components/SettingsPage';
import { Logo } from './components/Logo';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'ภาพรวม', icon: LayoutDashboard },
  { id: 'diary', label: 'บันทึกอาหาร', icon: BookOpen },
  { id: 'weight', label: 'น้ำหนัก', icon: Scale },
  { id: 'reports', label: 'รายงาน', icon: BarChart3 },
  { id: 'ai', label: 'ผู้ช่วย AI', icon: Sparkles },
  { id: 'profile', label: 'ข้อมูลส่วนตัว', icon: UserIcon },
];

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('possumfit_dark') === 'true');

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('possumfit_dark', String(darkMode));
  }, [darkMode]);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setCheckingAuth(false);
      return;
    }
    apiRequest<User>('/auth/me')
      .then(setUser)
      .catch(() => clearToken())
      .finally(() => setCheckingAuth(false));
  }, []);

  const handleLogout = () => {
    clearToken();
    setUser(null);
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-500">
        กำลังตรวจสอบสิทธิ์การใช้งาน...
      </div>
    );
  }

  if (!user) {
    return <AuthPage onSuccess={setUser} />;
  }

  const navButton = (item: (typeof NAV_ITEMS)[number]) => {
    const Icon = item.icon;
    const active = activeTab === item.id;
    return (
      <button
        key={item.id}
        onClick={() => setActiveTab(item.id)}
        aria-current={active ? 'page' : undefined}
        className={`shrink-0 flex items-center gap-2 px-4 py-2 rounded-full text-sm transition ${
          active
            ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold shadow-sm'
            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
        }`}
      >
        <Icon className="w-4 h-4" />
        {item.label}
      </button>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <header className="sticky top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <button onClick={() => setActiveTab('dashboard')} className="flex items-center gap-2.5 shrink-0">
            <Logo className="w-9 h-9" />
            <span className="font-serif font-bold text-xl tracking-tight">PossumFit</span>
          </button>

          <nav className="hidden lg:flex items-center gap-1 p-1 rounded-full bg-slate-100 dark:bg-slate-800/70">
            {NAV_ITEMS.map(navButton)}
          </nav>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => setDarkMode(!darkMode)}
              className="w-10 h-10 rounded-full flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              aria-label={darkMode ? 'เปลี่ยนเป็นโหมดสว่าง' : 'เปลี่ยนเป็นโหมดมืด'}
            >
              {darkMode ? <Sun className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5" />}
            </button>
            <button
              onClick={() => setActiveTab('settings')}
              className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm transition ${
                activeTab === 'settings'
                  ? 'bg-emerald-600 text-white ring-4 ring-emerald-600/20'
                  : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-100 hover:ring-4 hover:ring-slate-200 dark:hover:ring-slate-700'
              }`}
              aria-label={`ตั้งค่าบัญชีของ ${user.displayName}`}
              title={`${user.displayName} · ${user.email}`}
            >
              {user.displayName.slice(0, 1).toUpperCase()}
            </button>
            <button
              onClick={handleLogout}
              className="w-10 h-10 rounded-full flex items-center justify-center text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
              aria-label="ออกจากระบบ"
              title="ออกจากระบบ"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tab bar for smaller screens: scrolls horizontally */}
        <nav className="lg:hidden no-scrollbar overflow-x-auto border-t border-slate-200/70 dark:border-slate-800">
          <div className="flex gap-1 px-3 py-2 w-max">{NAV_ITEMS.map(navButton)}</div>
        </nav>
      </header>

      <main className="max-w-6xl mx-auto p-4 sm:p-6 lg:p-8">
        {activeTab === 'dashboard' && <DashboardPage user={user} onNavigate={setActiveTab} />}
        {activeTab === 'diary' && <FoodDiaryPage />}
        {activeTab === 'weight' && <WeightTrackingPage />}
        {activeTab === 'reports' && <ReportsPage />}
        {activeTab === 'ai' && <AiAssistantPage onNavigate={setActiveTab} />}
        {activeTab === 'profile' && <ProfilePage />}
        {activeTab === 'settings' && (
          <SettingsPage
            user={user}
            onUserUpdated={setUser}
            darkMode={darkMode}
            onToggleDark={() => setDarkMode(!darkMode)}
          />
        )}
      </main>
    </div>
  );
}

export default App;
