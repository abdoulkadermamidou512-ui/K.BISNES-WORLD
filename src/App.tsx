import { useEffect, useState } from 'react';
import { AppView, Language, PlatformSummary, ThemeMode, UserProfile } from './types';
import { apiFetch } from './lib/api';
import { Header } from './components/Header';
import { LandingPage } from './components/LandingPage';
import { AuthView } from './components/AuthView';
import { MarketSpace } from './components/MarketSpace';
import { AiSpace } from './components/AiSpace';
import { ServicesSpace } from './components/ServicesSpace';
import { AcademySpace } from './components/AcademySpace';
import { BusinessSpace } from './components/BusinessSpace';
import { SocialSpace } from './components/SocialSpace';
import { PaySpace } from './components/PaySpace';
import { DeliverySpace } from './components/DeliverySpace';
import { DashboardView } from './components/DashboardView';
import { AdminView } from './components/AdminView';

const SERVICE_TABS: Array<{ id: AppView; label: string }> = [
  { id: 'market', label: 'Market' },
  { id: 'ai', label: 'AI' },
  { id: 'services', label: 'Services' },
  { id: 'academy', label: 'Academy' },
  { id: 'business', label: 'Business' },
  { id: 'social', label: 'Social' },
  { id: 'pay', label: 'Pay' },
  { id: 'delivery', label: 'Delivery' },
];

export default function App() {
  const [lang, setLang] = useState<Language>('fr');
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [activeView, setActiveView] = useState<AppView>('home');

  // Auth token kept strictly in React memory (never localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [summary, setSummary] = useState<PlatformSummary | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  const loadSummary = async () => {
    try {
      const data = await apiFetch<PlatformSummary>('/api/platform/summary');
      setSummary(data);
    } catch {
      // ignore transient error on initial load
    }
  };

  useEffect(() => {
    loadSummary();
  }, [activeView]);

  const refreshUser = async () => {
    if (!token) return;
    try {
      const res = await apiFetch<{ user: UserProfile }>('/api/auth/me', {}, token);
      setUser(res.user);
    } catch {
      // ignore
    }
  };

  const handleNavigate = (view: AppView) => {
    if (view === 'dashboard' && !user) {
      setActiveView('auth');
    } else if (view === 'admin' && user?.role !== 'admin') {
      setActiveView('auth');
    } else {
      setActiveView(view);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAuthSuccess = (newToken: string, authedUser: UserProfile) => {
    setToken(newToken);
    setUser(authedUser);
    if (authedUser.language === 'en' || authedUser.language === 'fr') {
      setLang(authedUser.language);
    }
    setActiveView(authedUser.role === 'admin' ? 'admin' : 'dashboard');
    loadSummary();
  };

  const handleLogout = () => {
    setToken(null);
    setUser(null);
    setActiveView('home');
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#05070D] dark:text-white transition-colors">
      <Header
        lang={lang}
        theme={theme}
        activeView={activeView}
        user={user}
        onNavigate={handleNavigate}
        onToggleLang={() => setLang((l) => (l === 'fr' ? 'en' : 'fr'))}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
      />

      {/* Secondary 8-Service Switcher Bar on internal views */}
      {activeView !== 'home' && (
        <div className="border-b border-slate-200 dark:border-white/10 bg-white/70 dark:bg-[#0B0F1A]/70">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex items-center justify-between gap-4 overflow-x-auto">
            <div className="flex items-center gap-1.5">
              {SERVICE_TABS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    activeView === item.id
                      ? 'bg-[#087BFF] text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setLang((l) => (l === 'fr' ? 'en' : 'fr'))}
                className="px-2.5 py-1 rounded border border-slate-200 dark:border-white/15 text-xs text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                {lang.toUpperCase()}
              </button>
              <button
                type="button"
                onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                className="px-2.5 py-1 rounded border border-slate-200 dark:border-white/15 text-xs text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                {theme === 'dark' ? 'Light' : 'Dark'}
              </button>
            </div>
          </div>
        </div>
      )}

      {activeView === 'home' && (
        <LandingPage
          lang={lang}
          theme={theme}
          user={user}
          summary={summary}
          onNavigate={handleNavigate}
          onToggleLang={() => setLang((l) => (l === 'fr' ? 'en' : 'fr'))}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        />
      )}

      {activeView === 'auth' && (
        <AuthView
          lang={lang}
          hasAdmin={Boolean(summary?.counts.hasAdmin)}
          onAuthSuccess={handleAuthSuccess}
        />
      )}

      {activeView === 'market' && (
        <MarketSpace lang={lang} token={token} user={user} onNavigate={handleNavigate} />
      )}

      {activeView === 'ai' && <AiSpace lang={lang} token={token} />}

      {activeView === 'services' && (
        <ServicesSpace lang={lang} token={token} user={user} onNavigate={handleNavigate} />
      )}

      {activeView === 'academy' && (
        <AcademySpace lang={lang} token={token} user={user} onNavigate={handleNavigate} />
      )}

      {activeView === 'business' && (
        <BusinessSpace
          lang={lang}
          token={token}
          user={user}
          onNavigate={handleNavigate}
          onRefreshUser={refreshUser}
        />
      )}

      {activeView === 'social' && (
        <SocialSpace lang={lang} token={token} user={user} onNavigate={handleNavigate} />
      )}

      {activeView === 'pay' && (
        <PaySpace lang={lang} token={token} user={user} onNavigate={handleNavigate} />
      )}

      {activeView === 'delivery' && (
        <DeliverySpace lang={lang} token={token} user={user} />
      )}

      {activeView === 'dashboard' && token && user && (
        <DashboardView
          lang={lang}
          token={token}
          user={user}
          onNavigate={handleNavigate}
          onLogout={handleLogout}
          onUserUpdated={(u) => {
            setUser(u);
            setLang(u.language);
          }}
        />
      )}

      {activeView === 'admin' && token && user && (
        <AdminView lang={lang} token={token} user={user} />
      )}
    </div>
  );
}
