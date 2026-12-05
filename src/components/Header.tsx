import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { AppView, Language, ThemeMode, UserProfile } from '../types';
import { translations } from '../i18n/translations';
import { BrandLogo } from './BrandLogo';

interface HeaderProps {
  lang: Language;
  theme: ThemeMode;
  activeView: AppView;
  user: UserProfile | null;
  onNavigate: (view: AppView) => void;
  onToggleLang: () => void;
  onToggleTheme: () => void;
}

export function Header({
  lang,
  theme,
  activeView,
  user,
  onNavigate,
  onToggleLang,
  onToggleTheme,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const t = translations[lang];

  const handleNav = (view: AppView) => {
    setMobileOpen(false);
    onNavigate(view);
  };

  const navItems: Array<{ view: AppView; label: string }> = [
    { view: 'home', label: t.nav.home },
    { view: 'services', label: t.nav.services },
    { view: 'market', label: t.nav.market },
    { view: 'ai', label: t.nav.ai },
    { view: 'dashboard', label: t.nav.dashboard },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-white/10 bg-white/90 dark:bg-[#05070D]/90 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line brand mark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="flex items-center gap-3 text-left whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#087BFF]"
        >
          <BrandLogo size={32} />
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
            K.BISNES WORLD
          </span>
        </button>

        {/* Zone 2: 5 concise single-line nav links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
          {navItems.map((item) => {
            const active = activeView === item.view;
            return (
              <button
                key={item.view}
                type="button"
                onClick={() => handleNav(item.view)}
                className={`whitespace-nowrap shrink-0 pb-1 border-b-2 transition-colors cursor-pointer ${
                  active
                    ? 'border-[#087BFF] text-slate-900 dark:text-white'
                    : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action (plus mobile menu toggle on small screens) */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleNav(user ? 'dashboard' : 'auth')}
            className="hidden md:inline-flex items-center justify-center px-4 py-2 text-xs font-semibold rounded-lg bg-[#087BFF] text-white hover:bg-[#0665d6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {user ? t.nav.account : t.nav.login}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Menu"
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 dark:border-white/15 text-slate-800 dark:text-white cursor-pointer"
          >
            {mobileOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 dark:border-white/10 bg-white dark:bg-[#05070D] px-4 py-4 space-y-3">
          <div className="flex flex-col gap-1">
            {navItems.map((item) => (
              <button
                key={item.view}
                type="button"
                onClick={() => handleNav(item.view)}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                  activeView === item.view
                    ? 'bg-[#087BFF]/10 text-[#087BFF]'
                    : 'text-slate-700 dark:text-slate-200'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-white/10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleLang}
                className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200"
              >
                {lang === 'fr' ? 'FR / EN' : 'EN / FR'}
              </button>
              <button
                type="button"
                onClick={onToggleTheme}
                className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200"
              >
                {theme === 'dark' ? (lang === 'fr' ? 'Mode Clair' : 'Light Mode') : (lang === 'fr' ? 'Mode Sombre' : 'Dark Mode')}
              </button>
            </div>
            <button
              type="button"
              onClick={() => handleNav(user ? 'dashboard' : 'auth')}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#087BFF] text-white"
            >
              {user ? t.nav.account : t.nav.login}
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
