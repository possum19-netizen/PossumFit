import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Flame,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Scale,
  Settings,
  Sparkles,
  Sun,
  User as UserIcon,
  X,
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

const NAV_ITEMS = [
  { id: 'dashboard', label: 'แดชบอร์ด', icon: LayoutDashboard },
  { id: 'diary', label: 'บันทึกอาหาร', icon: BookOpen },
  { id: 'weight', label: 'ติดตามน้ำหนัก', icon: Scale },
  { id: 'reports', label: 'รายงานผล', icon: BarChart3 },
  { id: 'ai', label: 'ผู้ช่วย AI', icon: Sparkles },
  { id: 'profile', label: 'ข้อมูลส่วนตัว', icon: UserIcon },
  { id: 'settings', label: 'ตั้งค่า', icon: Settings },
];

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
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

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50 dark:bg-slate-950">
      {/* Mobile Topbar */}
      <div className="md:hidden flex items-center justify-between px-4 py-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2 font-bold text-lg">
          <Flame className="w-5 h-5 text-emerald-600" /> PossumFit
        </div>
        <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="p-2">
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Sidebar */}
      <aside
        className={`${
          mobileMenuOpen ? 'block' : 'hidden'
        } md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-r border-slate-200/80 dark:border-slate-800 p-4 justify-between z-30`}
      >
        <div>
          <div className="hidden md:flex items-center gap-3 px-2 py-3 mb-5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-md shadow-emerald-500/20">
              <Flame className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-lg tracking-tight leading-tight">PossumFit</div>
              <div className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                Smart Nutrition & Deficit
              </div>
            </div>
          </div>

          <nav className="space-y-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    active
                      ? 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-sm shadow-emerald-500/25'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/80'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 border-t border-slate-200/80 dark:border-slate-800 space-y-3">
          <div className="flex items-center gap-2.5 px-2">
            <div className="w-8 h-8 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 flex items-center justify-center text-xs font-bold shrink-0">
              {user.displayName.slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold truncate text-slate-800 dark:text-slate-200">
                {user.displayName}
              </div>
              <div className="text-[10px] text-slate-400 truncate">{user.email}</div>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setDarkMode(!darkMode)}
              className="flex-1 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center gap-1.5 text-xs font-medium transition"
            >
              {darkMode ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5" />}
              {darkMode ? 'Light' : 'Dark'}
            </button>
            <button
              onClick={handleLogout}
              className="flex-1 py-2 rounded-xl border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center justify-center gap-1.5 text-xs font-medium transition"
            >
              <LogOut className="w-3.5 h-3.5" /> ออก
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 md:pl-64">
        <div className="max-w-6xl mx-auto p-4 sm:p-6 lg:p-8">
          {activeTab === 'dashboard' && <DashboardPage onNavigate={setActiveTab} />}
          {activeTab === 'diary' && <FoodDiaryPage />}
          {activeTab === 'weight' && <WeightTrackingPage />}
          {activeTab === 'reports' && <ReportsPage />}
          {activeTab === 'ai' && <AiAssistantPage onNavigate={setActiveTab} />}
          {activeTab === 'profile' && <ProfilePage />}
          {activeTab === 'settings' && (
            <SettingsPage darkMode={darkMode} onToggleDark={() => setDarkMode(!darkMode)} />
          )}
        </div>
      </main>
    </div>
  );
}

export default App;
