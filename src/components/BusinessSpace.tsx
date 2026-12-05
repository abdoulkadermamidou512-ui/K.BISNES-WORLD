import { FormEvent, useEffect, useState } from 'react';
import { Building2, CheckCircle2, Plus, Store, Trash2 } from 'lucide-react';
import { AppView, Language, Product, Shop, UserProfile } from '../types';
import { COUNTRIES, MARKET_CATEGORIES } from '../i18n/translations';
import { apiFetch } from '../lib/api';

interface BusinessSpaceProps {
  lang: Language;
  token: string | null;
  user: UserProfile | null;
  onNavigate: (view: AppView) => void;
  onRefreshUser: () => void;
}

export function BusinessSpace({
  lang,
  token,
  user,
  onNavigate,
  onRefreshUser,
}: BusinessSpaceProps) {
  const [shops, setShops] = useState<Shop[]>([]);
  const [myProducts, setMyProducts] = useState<Product[]>([]);
  const [mySales, setMySales] = useState<any[]>([]);
  const [netSalesEur, setNetSalesEur] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [shopName, setShopName] = useState('');
  const [shopCategory, setShopCategory] = useState(MARKET_CATEGORIES[0]);
  const [shopCountry, setShopCountry] = useState(user?.country || 'France');
  const [shopDesc, setShopDesc] = useState('');

  const canManageBusiness = Boolean(user && ['vendeur', 'entreprise', 'admin'].includes(user.role));

  const loadData = async () => {
    if (!token || !user) return;
    try {
      const data = await apiFetch<any>('/api/dashboard/overview', {}, token);
      setShops(data.myShops || []);
      setMyProducts(data.myProducts || []);
      setMySales(data.mySales || []);
      setNetSalesEur(data.stats?.netSalesEur || 0);
    } catch (err: any) {
      setError(err.message);
    }
  };

  useEffect(() => {
    loadData();
  }, [token, user?.id]);

  const handleCreateShop = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setError(null);
    try {
      await apiFetch(
        '/api/shops',
        {
          method: 'POST',
          body: JSON.stringify({
            name: shopName,
            category: shopCategory,
            country: shopCountry,
            description: shopDesc,
          }),
        },
        token
      );
      setShopName('');
      setShopDesc('');
      setNotice(lang === 'fr' ? 'Boutique créée avec succès.' : 'Shop created successfully.');
      await loadData();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleDeleteProduct = async (id: number) => {
    if (!token) return;
    try {
      await apiFetch(`/api/market/products/${id}`, { method: 'DELETE' }, token);
      await loadData();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleRequestVerification = async () => {
    if (!token) return;
    try {
      await apiFetch(
        '/api/profile',
        {
          method: 'PUT',
          body: JSON.stringify({ requestProVerification: true }),
        },
        token
      );
      setNotice(
        lang === 'fr'
          ? 'Demande de validation professionnelle soumise à l’administrateur.'
          : 'Professional verification request submitted to administrator.'
      );
      onRefreshUser();
    } catch (err: any) {
      setError(err.message);
    }
  };

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center space-y-4">
        <Building2 className="mx-auto text-[#D4AF37]" size={36} />
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          05. K.BISNES BUSINESS
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          {lang === 'fr'
            ? 'Connectez-vous avec un compte Vendeur ou Entreprise pour créer vos boutiques, gérer vos stocks et suivre vos ventes réelles.'
            : 'Sign in with a Seller or Enterprise account to create shops, manage inventory, and track real sales.'}
        </p>
        <button
          type="button"
          onClick={() => onNavigate('auth')}
          className="px-5 py-2.5 rounded-lg bg-[#087BFF] text-white text-xs font-semibold cursor-pointer"
        >
          {lang === 'fr' ? 'Connexion / Inscription' : 'Sign In / Register'}
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 dark:border-white/10 pb-6">
        <div className="space-y-1">
          <p className="text-xs font-mono text-[#087BFF]">05. K.BISNES BUSINESS</p>
          <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">
            {lang === 'fr' ? 'Espace Entrepreneurs & Boutiques' : 'Entrepreneur & Storefront Hub'}
          </h1>
          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
            <span>{user.business_name || user.full_name}</span>
            <span aria-hidden="true">·</span>
            <span>
              {lang === 'fr' ? 'Statut pro :' : 'Pro status:'}{' '}
              <strong className="text-[#D4AF37]">{user.pro_verification_status}</strong>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {user.pro_verification_status === 'none' && (
            <button
              type="button"
              onClick={handleRequestVerification}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#D4AF37] text-[#D4AF37] text-xs font-semibold cursor-pointer"
            >
              <CheckCircle2 size={14} />
              <span>{lang === 'fr' ? 'Demander validation pro' : 'Request pro verification'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('market')}
            className="px-4 py-2 rounded-lg bg-[#087BFF] text-white text-xs font-semibold cursor-pointer"
          >
            {lang === 'fr' ? 'Publier sur Market' : 'Publish on Market'}
          </button>
        </div>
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

      {/* Real Sales Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'fr' ? 'Mes boutiques' : 'My shops'}
          </p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {shops.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'fr' ? 'Produits en ligne' : 'Listed products'}
          </p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {myProducts.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'fr' ? 'Commandes clients' : 'Customer orders'}
          </p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {mySales.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'fr' ? 'Revenus nets (EUR)' : 'Net revenue (EUR)'}
          </p>
          <p className="mt-1 font-mono text-2xl font-bold text-[#D4AF37] tabular-nums">
            {netSalesEur.toFixed(2)}
          </p>
        </div>
      </div>

      {/* Create Shop Form */}
      {canManageBusiness ? (
        <form
          onSubmit={handleCreateShop}
          className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] p-6 space-y-4"
        >
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <Store size={18} className="text-[#087BFF]" />
            <span>{lang === 'fr' ? 'Créer une nouvelle boutique' : 'Create a new shop'}</span>
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <input
              type="text"
              required
              placeholder={lang === 'fr' ? 'Nom de la boutique' : 'Shop name'}
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              className="px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white"
            />
            <select
              value={shopCategory}
              onChange={(e) => setShopCategory(e.target.value)}
              className="px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white"
            >
              {MARKET_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={shopCountry}
              onChange={(e) => setShopCountry(e.target.value)}
              className="px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white"
            >
              {COUNTRIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <textarea
            required
            rows={2}
            placeholder={lang === 'fr' ? 'Présentation de votre activité...' : 'Storefront description...'}
            value={shopDesc}
            onChange={(e) => setShopDesc(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#087BFF] text-white text-xs font-semibold cursor-pointer"
          >
            <Plus size={14} />
            <span>{lang === 'fr' ? 'Ouvrir la boutique' : 'Launch shop'}</span>
          </button>
        </form>
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] p-6 text-sm text-slate-600 dark:text-slate-300">
          {lang === 'fr'
            ? 'Votre rôle actuel ne permet pas la création de boutique. Créez un compte Vendeur ou Entreprise pour gérer votre commerce.'
            : 'Your current role does not support shop creation. Register a Seller or Enterprise account to manage storefronts.'}
        </div>
      )}

      {/* Inventory & Sales Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] p-6 space-y-4">
          <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            {lang === 'fr' ? 'Catalogue produits' : 'Product inventory'}
          </h3>
          {myProducts.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {lang === 'fr' ? 'Aucun produit publié.' : 'No products published.'}
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-white/10">
              {myProducts.map((p) => (
                <div key={p.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                  <div>
                    <p className="font-medium text-slate-900 dark:text-white">{p.title}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {p.price.toFixed(2)} {p.currency} · Stock : {p.stock}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteProduct(p.id)}
                    className="p-2 text-slate-400 hover:text-red-500 cursor-pointer"
                    title="Supprimer"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] p-6 space-y-4">
          <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            {lang === 'fr' ? 'Commandes reçues' : 'Incoming customer orders'}
          </h3>
          {mySales.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {lang === 'fr' ? 'Aucune vente enregistrée pour le moment.' : 'No sales recorded yet.'}
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-white/10">
              {mySales.map((s) => (
                <div key={s.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                  <div>
                    <p className="font-medium text-slate-900 dark:text-white">
                      #{s.id} · {s.product_title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {s.buyer_name} · {s.tracking_code} ({s.delivery_status})
                    </p>
                  </div>
                  <span className="font-mono font-semibold text-[#D4AF37] tabular-nums">
                    +{Number(s.total_amount - s.commission_amount).toFixed(2)} EUR
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
