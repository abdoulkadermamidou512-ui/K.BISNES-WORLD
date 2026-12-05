import { FormEvent, useEffect, useState } from 'react';
import { ShieldCheck, Trash2 } from 'lucide-react';
import { Language, UserProfile } from '../types';
import { apiFetch } from '../lib/api';

interface AdminViewProps {
  lang: Language;
  token: string;
  user: UserProfile;
}

export function AdminView({ lang, token, user }: AdminViewProps) {
  const [overview, setOverview] = useState<any>(null);
  const [settingsForm, setSettingsForm] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadAdmin = async () => {
    setError(null);
    try {
      const data = await apiFetch('/api/admin/overview', {}, token);
      setOverview(data);
      setSettingsForm(data.settings || {});
    } catch (err: any) {
      setError(err.message);
    }
  };

  useEffect(() => {
    if (user.role === 'admin') loadAdmin();
  }, [token, user.role]);

  if (user.role !== 'admin') {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center text-sm text-red-500">
        {lang === 'fr' ? 'Accès administrateur strictement protégé.' : 'Strictly restricted administrator access.'}
      </div>
    );
  }

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch(
        '/api/admin/settings',
        {
          method: 'PATCH',
          body: JSON.stringify(settingsForm),
        },
        token
      );
      setNotice(lang === 'fr' ? 'Tarifs et commissions mis à jour.' : 'Rates & commissions updated.');
      await loadAdmin();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleUserUpdate = async (
    targetId: number,
    patch: { role?: string; pro_verification_status?: string; subscription_tier?: string }
  ) => {
    await apiFetch(
      `/api/admin/users/${targetId}`,
      {
        method: 'PATCH',
        body: JSON.stringify(patch),
      },
      token
    );
    await loadAdmin();
  };

  const handleDeleteProduct = async (productId: number) => {
    await apiFetch(`/api/market/products/${productId}`, { method: 'DELETE' }, token);
    await loadAdmin();
  };

  const handleModeratePost = async (postId: number, status: 'published' | 'hidden') => {
    await apiFetch(
      `/api/admin/posts/${postId}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      },
      token
    );
    await loadAdmin();
  };

  const handleResolveReport = async (reportId: number, status: 'resolved' | 'dismissed') => {
    await apiFetch(
      `/api/admin/reports/${reportId}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      },
      token
    );
    await loadAdmin();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="border-b border-slate-200 dark:border-white/10 pb-5 space-y-1">
        <p className="text-xs font-mono text-[#D4AF37] flex items-center gap-1.5">
          <ShieldCheck size={14} />
          <span>ADMINISTRATION K.BISNES WORLD</span>
        </p>
        <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">
          {lang === 'fr' ? 'Console de Gouvernance & Monétisation' : 'Governance & Monetization Console'}
        </h1>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg border border-red-500/40 bg-red-500/10 text-sm text-red-600 dark:text-red-300">
          {error}
        </div>
      )}
      {notice && (
        <div className="p-3.5 rounded-lg border border-[#D4AF37]/50 bg-[#D4AF37]/10 text-sm text-slate-900 dark:text-white">
          {notice}
        </div>
      )}

      {overview && (
        <>
          {/* Platform Statistics */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Utilisateurs</p>
              <p className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                {overview.users.length}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Commandes totales</p>
              <p className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                {overview.revenueStats.total_orders}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Volume brut (EUR)</p>
              <p className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                {Number(overview.revenueStats.gross_volume).toFixed(2)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Commissions (EUR)</p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#D4AF37] tabular-nums">
                {Number(overview.revenueStats.platform_commissions).toFixed(2)}
              </p>
            </div>
          </div>

          {/* Configurable Monetization Pricing */}
          <form
            onSubmit={handleSaveSettings}
            className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] p-6 space-y-4"
          >
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {lang === 'fr' ? 'Configuration des commissions & tarifs' : 'Commission & pricing configuration'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                ['sales_commission_pct', 'Commission ventes Market (%)'],
                ['service_commission_pct', 'Commission Services (%)'],
                ['premium_monthly_eur', 'Abonnement Premium (EUR)'],
                ['shop_pro_monthly_eur', 'Boutique Pro (EUR)'],
                ['ai_pro_monthly_eur', 'Pack IA Avancé (EUR)'],
                ['sponsored_ad_eur', 'Publicité Pro (EUR)'],
              ].map(([key, label]) => (
                <div key={key}>
                  <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                    {label}
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={settingsForm[key] || ''}
                    onChange={(e) =>
                      setSettingsForm((prev) => ({ ...prev, [key]: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm font-mono text-slate-900 dark:text-white"
                  />
                </div>
              ))}
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-lg bg-[#087BFF] text-white text-xs font-semibold cursor-pointer"
            >
              {lang === 'fr' ? 'Appliquer les tarifs' : 'Apply pricing'}
            </button>
          </form>

          {/* User Management & Pro Validation */}
          <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-white/10">
              <h2 className="font-display font-semibold text-slate-900 dark:text-white">
                {lang === 'fr' ? 'Gestion des comptes & validations pro' : 'Users & pro verification'}
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="px-5 py-3">Utilisateur</th>
                    <th className="px-5 py-3">Rôle</th>
                    <th className="px-5 py-3">Validation Pro</th>
                    <th className="px-5 py-3">Abonnement</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                  {overview.users.map((u: any) => (
                    <tr key={u.id}>
                      <td className="px-5 py-3">
                        <p className="font-semibold text-slate-900 dark:text-white">{u.full_name}</p>
                        <p className="text-slate-500 dark:text-slate-400">
                          {u.email} · {u.country}
                        </p>
                      </td>
                      <td className="px-5 py-3">
                        <select
                          value={u.role}
                          onChange={(e) => handleUserUpdate(u.id, { role: e.target.value })}
                          className="px-2 py-1 rounded border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-slate-900 dark:text-white"
                        >
                          <option value="client">Client</option>
                          <option value="vendeur">Vendeur</option>
                          <option value="prestataire">Prestataire</option>
                          <option value="etudiant">Étudiant</option>
                          <option value="entreprise">Entreprise</option>
                          <option value="admin">Admin</option>
                        </select>
                      </td>
                      <td className="px-5 py-3">
                        <select
                          value={u.pro_verification_status}
                          onChange={(e) =>
                            handleUserUpdate(u.id, { pro_verification_status: e.target.value })
                          }
                          className="px-2 py-1 rounded border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-slate-900 dark:text-white"
                        >
                          <option value="none">Aucun</option>
                          <option value="pending">En attente</option>
                          <option value="verified">Vérifié</option>
                          <option value="rejected">Refusé</option>
                        </select>
                      </td>
                      <td className="px-5 py-3">
                        <select
                          value={u.subscription_tier}
                          onChange={(e) =>
                            handleUserUpdate(u.id, { subscription_tier: e.target.value })
                          }
                          className="px-2 py-1 rounded border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-slate-900 dark:text-white"
                        >
                          <option value="free">Gratuit</option>
                          <option value="premium">Premium</option>
                          <option value="shop_pro">Boutique Pro</option>
                          <option value="enterprise">Enterprise</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Products & Content Moderation */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] p-6 space-y-4">
              <h3 className="font-display font-semibold text-slate-900 dark:text-white">
                {lang === 'fr' ? 'Modération produits Market' : 'Market products moderation'}
              </h3>
              {overview.products.length === 0 ? (
                <p className="text-xs text-slate-500">Aucun produit.</p>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-white/10">
                  {overview.products.map((p: any) => (
                    <div key={p.id} className="py-2.5 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-medium text-slate-900 dark:text-white">{p.title}</p>
                        <p className="text-slate-500">{p.seller_name} · {p.price} EUR</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteProduct(p.id)}
                        className="p-1.5 text-red-500 cursor-pointer"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] p-6 space-y-4">
              <h3 className="font-display font-semibold text-slate-900 dark:text-white">
                {lang === 'fr' ? 'Signalements & Publications' : 'Reports & Posts'}
              </h3>
              {overview.reports.length === 0 && overview.posts.length === 0 ? (
                <p className="text-xs text-slate-500">Aucun signalement ni publication.</p>
              ) : (
                <div className="space-y-3">
                  {overview.reports.map((r: any) => (
                    <div
                      key={r.id}
                      className="p-3 rounded-lg border border-red-500/30 bg-red-500/5 text-xs space-y-2"
                    >
                      <p className="font-semibold text-slate-900 dark:text-white">
                        Signalement #{r.id} ({r.target_type} #{r.target_id}) — {r.status}
                      </p>
                      <p className="text-slate-600 dark:text-slate-300">{r.reason}</p>
                      {r.status === 'open' && (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleResolveReport(r.id, 'resolved')}
                            className="px-2.5 py-1 rounded bg-[#087BFF] text-white cursor-pointer"
                          >
                            Résoudre
                          </button>
                          <button
                            type="button"
                            onClick={() => handleResolveReport(r.id, 'dismissed')}
                            className="px-2.5 py-1 rounded border border-slate-300 dark:border-white/15 cursor-pointer"
                          >
                            Classer
                          </button>
                        </div>
                      )}
                    </div>
                  ))}

                  {overview.posts.map((post: any) => (
                    <div
                      key={post.id}
                      className="py-2 flex items-center justify-between text-xs border-t border-slate-200 dark:border-white/10"
                    >
                      <div className="min-w-0 pr-3">
                        <p className="font-medium text-slate-900 dark:text-white truncate">
                          {post.author_name} : {post.content}
                        </p>
                        <p className="text-slate-500">Statut : {post.status}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleModeratePost(
                            post.id,
                            post.status === 'published' ? 'hidden' : 'published'
                          )
                        }
                        className="px-2.5 py-1 rounded border border-slate-300 dark:border-white/15 shrink-0 cursor-pointer"
                      >
                        {post.status === 'published' ? 'Masquer' : 'Publier'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
