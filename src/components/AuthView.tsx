import { FormEvent, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { Language, UserProfile, UserRole } from '../types';
import { COUNTRIES, translations } from '../i18n/translations';
import { apiFetch } from '../lib/api';

interface AuthViewProps {
  lang: Language;
  hasAdmin: boolean;
  onAuthSuccess: (token: string, user: UserProfile) => void;
}

export function AuthView({ lang, hasAdmin, onAuthSuccess }: AuthViewProps) {
  const t = translations[lang].auth;
  const roleLabels = translations[lang].roles;

  const [mode, setMode] = useState<'login' | 'register' | 'recover' | 'admin'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [country, setCountry] = useState('France');
  const [preferredLang, setPreferredLang] = useState<Language>(lang);
  const [role, setRole] = useState<Exclude<UserRole, 'admin'>>('client');
  const [businessName, setBusinessName] = useState('');
  const [setupCode, setSetupCode] = useState('');

  // Password recovery state
  const [recoverStep, setRecoverStep] = useState<1 | 2>(1);
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [previewResetCode, setPreviewResetCode] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        const data = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        onAuthSuccess(data.token, data.user);
      } else if (mode === 'register') {
        const data = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            email,
            password,
            fullName,
            country,
            language: preferredLang,
            role,
            businessName,
          }),
        });
        onAuthSuccess(data.token, data.user);
      } else if (mode === 'admin') {
        const data = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/claim-admin', {
          method: 'POST',
          body: JSON.stringify({ email, password, fullName, setupCode }),
        });
        onAuthSuccess(data.token, data.user);
      } else if (mode === 'recover') {
        if (recoverStep === 1) {
          const data = await apiFetch<{ message: string; previewResetCode?: string }>(
            '/api/auth/recover-request',
            {
              method: 'POST',
              body: JSON.stringify({ email }),
            }
          );
          setInfo(data.message);
          if (data.previewResetCode) {
            setPreviewResetCode(data.previewResetCode);
          }
          setRecoverStep(2);
        } else {
          const data = await apiFetch<{ message: string }>('/api/auth/recover-confirm', {
            method: 'POST',
            body: JSON.stringify({ email, code: resetCode, newPassword }),
          });
          setInfo(data.message);
          setRecoverStep(1);
          setMode('login');
        }
      }
    } catch (err: any) {
      setError(err.message || 'Erreur');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-12">
      <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-white/10 pb-4">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
              setInfo(null);
            }}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              mode === 'login'
                ? 'bg-[#087BFF] text-white'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {t.signInBtn}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
              setInfo(null);
            }}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              mode === 'register'
                ? 'bg-[#087BFF] text-white'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {t.registerBtn}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('admin');
              setError(null);
              setInfo(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              mode === 'admin'
                ? 'bg-[#D4AF37] text-[#05070D]'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <ShieldCheck size={14} />
            <span>{!hasAdmin ? (lang === 'fr' ? 'Créer Admin initial' : 'Initial Admin') : 'Admin'}</span>
          </button>
        </div>

        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            {mode === 'login' && t.signInTitle}
            {mode === 'register' && t.registerTitle}
            {mode === 'recover' && t.recoverTitle}
            {mode === 'admin' && t.adminClaimTitle}
          </h1>
          {mode === 'admin' && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {!hasAdmin
                ? lang === 'fr'
                  ? 'Aucun administrateur enregistré pour l’instant. Créez le premier compte administrateur.'
                  : 'No administrator registered yet. Claim initial administrator access.'
                : lang === 'fr'
                ? 'Requiert le code serveur ADMIN_SETUP_CODE configuré dans les secrets.'
                : 'Requires the server ADMIN_SETUP_CODE secret.'}
            </p>
          )}
        </div>

        {error && (
          <div className="p-3 rounded-lg border border-red-500/40 bg-red-500/10 text-sm text-red-600 dark:text-red-300">
            {error}
          </div>
        )}
        {info && (
          <div className="p-3 rounded-lg border border-[#087BFF]/40 bg-[#087BFF]/10 text-sm text-[#087BFF] dark:text-sky-300 space-y-1">
            <p>{info}</p>
            {previewResetCode && (
              <p className="font-mono font-semibold text-slate-900 dark:text-white">
                Code : {previewResetCode}
              </p>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {(mode === 'register' || mode === 'admin') && (
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                {t.fullName}
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#087BFF]"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              {t.email}
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#087BFF]"
            />
          </div>

          {mode !== 'recover' && (
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                {t.password}
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#087BFF]"
              />
            </div>
          )}

          {mode === 'register' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    {t.role}
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as Exclude<UserRole, 'admin'>)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#087BFF]"
                  >
                    <option value="client">{roleLabels.client}</option>
                    <option value="vendeur">{roleLabels.vendeur}</option>
                    <option value="prestataire">{roleLabels.prestataire}</option>
                    <option value="etudiant">{roleLabels.etudiant}</option>
                    <option value="entreprise">{roleLabels.entreprise}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    {t.country}
                  </label>
                  <select
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#087BFF]"
                  >
                    {COUNTRIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    {t.language}
                  </label>
                  <select
                    value={preferredLang}
                    onChange={(e) => setPreferredLang(e.target.value as Language)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#087BFF]"
                  >
                    <option value="fr">Français</option>
                    <option value="en">English</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    {t.businessName}
                  </label>
                  <input
                    type="text"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#087BFF]"
                  />
                </div>
              </div>
            </>
          )}

          {mode === 'admin' && hasAdmin && (
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                ADMIN_SETUP_CODE
              </label>
              <input
                type="password"
                required
                value={setupCode}
                onChange={(e) => setSetupCode(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#087BFF]"
              />
            </div>
          )}

          {mode === 'recover' && recoverStep === 2 && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  {t.resetCode}
                </label>
                <input
                  type="text"
                  required
                  value={resetCode}
                  onChange={(e) => setResetCode(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:border-[#087BFF]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  {t.newPassword}
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#087BFF]"
                />
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-lg bg-[#087BFF] hover:bg-[#0665d6] text-white text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
          >
            {loading
              ? '...'
              : mode === 'login'
              ? t.signInBtn
              : mode === 'register'
              ? t.registerBtn
              : mode === 'admin'
              ? t.adminClaimTitle
              : recoverStep === 1
              ? t.requestCodeBtn
              : t.confirmResetBtn}
          </button>
        </form>

        <div className="pt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          {mode === 'login' ? (
            <button
              type="button"
              onClick={() => {
                setMode('recover');
                setRecoverStep(1);
                setError(null);
              }}
              className="hover:text-[#087BFF] transition-colors cursor-pointer"
            >
              {t.forgotLink}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className="hover:text-[#087BFF] transition-colors cursor-pointer"
            >
              {t.backToLogin}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
