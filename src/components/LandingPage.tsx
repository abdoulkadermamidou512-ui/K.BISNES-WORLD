import { ArrowRight, Globe2, Moon, ShieldCheck, Sun } from 'lucide-react';
import { AppView, Language, PlatformSummary, ThemeMode, UserProfile } from '../types';
import { getServiceSpacesMeta, translations } from '../i18n/translations';

interface LandingPageProps {
  lang: Language;
  theme: ThemeMode;
  user: UserProfile | null;
  summary: PlatformSummary | null;
  onNavigate: (view: AppView) => void;
  onToggleLang: () => void;
  onToggleTheme: () => void;
}

export function LandingPage({
  lang,
  theme,
  user,
  summary,
  onNavigate,
  onToggleLang,
  onToggleTheme,
}: LandingPageProps) {
  const t = translations[lang];
  const spaces = getServiceSpacesMeta(lang);

  const pricing = summary?.pricing || {};
  const counts = summary?.counts;

  return (
    <div className="space-y-20 pb-16">
      {/* Workspace utility strip below header */}
      <div className="border-b border-slate-200 dark:border-white/10 bg-slate-100/70 dark:bg-white/[0.02]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-3 text-slate-600 dark:text-slate-300">
            <span>{t.slogan}</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#D4AF37] font-medium">Web / Android / iPhone</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleLang}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 dark:border-white/15 bg-white dark:bg-white/5 text-slate-800 dark:text-slate-100 hover:border-[#087BFF] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Globe2 size={14} />
              <span>{lang === 'fr' ? 'Français (FR)' : 'English (EN)'}</span>
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 dark:border-white/15 bg-white dark:bg-white/5 text-slate-800 dark:text-slate-100 hover:border-[#D4AF37] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
              <span>
                {theme === 'dark'
                  ? lang === 'fr'
                    ? 'Clair'
                    : 'Light'
                  : lang === 'fr'
                  ? 'Sombre'
                  : 'Dark'}
              </span>
            </button>
            {user?.role === 'admin' && (
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#D4AF37]/50 bg-[#D4AF37]/10 text-[#D4AF37] font-medium cursor-pointer whitespace-nowrap shrink-0"
              >
                <ShieldCheck size={14} />
                <span>Admin</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Hero Split */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6 py-4">
            <p className="text-xs font-medium tracking-wider text-[#D4AF37]">
              {t.hero.kicker}
            </p>
            <h1
              className="font-display font-bold tracking-tight text-slate-900 dark:text-white leading-[1.08]"
              style={{ fontSize: 'clamp(2.25rem, 4vw, 3.6rem)', textWrap: 'balance' }}
            >
              {t.hero.title}
            </h1>
            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-xl leading-relaxed">
              {t.hero.subtitle}
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('market')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#087BFF] text-white text-sm font-semibold hover:bg-[#0665d6] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>{t.hero.primaryCta}</span>
                <ArrowRight size={16} />
              </button>

              <button
                type="button"
                onClick={() => onNavigate(user ? 'dashboard' : 'auth')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-slate-300 dark:border-white/20 text-slate-800 dark:text-white text-sm font-medium hover:border-[#D4AF37] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>{user ? t.hero.dashboardCta : t.hero.secondaryCta}</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[300px] lg:min-h-[420px] rounded-xl overflow-hidden border border-slate-200 dark:border-white/15 bg-slate-900">
              <img
                src="/src/assets/images/kbisnes_hero_globe_1796510926633.jpg"
                alt="K.BISNES WORLD Connected Global Network"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#05070D]/80 via-[#05070D]/20 to-transparent" />
              <div className="absolute bottom-5 left-5 right-5 flex items-center justify-between text-xs text-white/90">
                <span>K.BISNES WORLD · Global Platform</span>
                <span className="text-[#D4AF37] font-mono tabular-nums">8 Services</span>
              </div>
            </div>
          </div>
        </div>

        {/* Full-width 4-column live SQL metrics strip below hero */}
        <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 gap-4 border-t border-b border-slate-200 dark:border-white/10 py-6">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t.stats.products}</p>
            <p className="mt-1 font-display text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
              {counts ? counts.products : '—'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t.stats.services}</p>
            <p className="mt-1 font-display text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
              {counts ? counts.services : '—'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t.stats.courses}</p>
            <p className="mt-1 font-display text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
              {counts ? counts.courses : '—'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t.stats.shops}</p>
            <p className="mt-1 font-display text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
              {counts ? counts.shops : '—'}
            </p>
          </div>
        </div>
      </section>

      {/* 8 Integrated Services Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="max-w-2xl space-y-2">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            {t.servicesHeading}
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
            {t.servicesSub}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {spaces.map((space) => (
            <button
              key={space.id}
              type="button"
              onClick={() => onNavigate(space.id)}
              className="group text-left rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] overflow-hidden flex flex-col justify-between kb-card-glow cursor-pointer"
            >
              {space.image ? (
                <div className="h-36 w-full overflow-hidden bg-slate-900 relative">
                  <img
                    src={space.image}
                    alt={space.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
                </div>
              ) : (
                <div className="h-36 w-full bg-gradient-to-br from-[#087BFF]/15 via-slate-900 to-[#D4AF37]/15 flex items-end p-4 border-b border-slate-200 dark:border-white/10">
                  <span className="font-mono text-xs text-[#D4AF37]">{space.index}</span>
                </div>
              )}

              <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <div className="text-xs font-mono text-[#087BFF]">
                    {space.index}
                  </div>
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                    {space.name}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {space.summary}
                  </p>
                </div>

                <div className="pt-2 flex items-center gap-1.5 text-xs font-semibold text-[#087BFF] group-hover:text-[#D4AF37] transition-colors">
                  <span>{t.openSpace}</span>
                  <ArrowRight size={14} />
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Monetization & Configurable Platform Economics */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] p-6 sm:p-8 space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 dark:border-white/10 pb-5">
            <div className="space-y-1">
              <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                {t.monetization.title}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {t.monetization.subtitle}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('pay')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#D4AF37] text-[#05070D] text-xs font-semibold hover:brightness-110 transition cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>K.BISNES PAY</span>
              <ArrowRight size={14} />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            <div className="space-y-1">
              <p className="text-xs text-slate-500 dark:text-slate-400">{t.monetization.salesFee}</p>
              <p className="font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
                {pricing.sales_commission_pct || '5'} %
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-slate-500 dark:text-slate-400">{t.monetization.serviceFee}</p>
              <p className="font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
                {pricing.service_commission_pct || '8'} %
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-slate-500 dark:text-slate-400">{t.monetization.premiumPlan}</p>
              <p className="font-mono text-2xl font-semibold text-[#D4AF37] tabular-nums">
                {pricing.premium_monthly_eur || '29'} EUR{' '}
                <span className="text-xs font-sans text-slate-500 dark:text-slate-400">
                  {t.monetization.perMonth}
                </span>
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-slate-500 dark:text-slate-400">{t.monetization.shopProPlan}</p>
              <p className="font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
                {pricing.shop_pro_monthly_eur || '49'} EUR{' '}
                <span className="text-xs font-sans text-slate-500 dark:text-slate-400">
                  {t.monetization.perMonth}
                </span>
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-slate-500 dark:text-slate-400">{t.monetization.aiProPlan}</p>
              <p className="font-mono text-2xl font-semibold text-[#087BFF] tabular-nums">
                {pricing.ai_pro_monthly_eur || '19'} EUR{' '}
                <span className="text-xs font-sans text-slate-500 dark:text-slate-400">
                  {t.monetization.perMonth}
                </span>
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-slate-500 dark:text-slate-400">{t.monetization.adPlan}</p>
              <p className="font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
                {pricing.sponsored_ad_eur || '19'} EUR{' '}
                <span className="text-xs font-sans text-slate-500 dark:text-slate-400">
                  {t.monetization.perCampaign}
                </span>
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 border-t border-slate-200 dark:border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
        <p>{t.footer.rights}</p>
        <div className="flex flex-wrap items-center gap-5">
          <button
            type="button"
            onClick={() => onNavigate('auth')}
            className="hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
          >
            {t.footer.adminClaim}
          </button>
          <button
            type="button"
            onClick={onToggleLang}
            className="hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
          >
            {lang === 'fr' ? 'English' : 'Français'}
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            className="hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
          >
            {theme === 'dark' ? 'Light' : 'Dark'}
          </button>
        </div>
      </footer>
    </div>
  );
}
