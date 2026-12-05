import { FormEvent, useEffect, useState } from 'react';
import { Plus, Search, ShoppingBag, Store, X } from 'lucide-react';
import { AppView, Language, Product, Shop, UserProfile } from '../types';
import { COUNTRIES, MARKET_CATEGORIES } from '../i18n/translations';
import { apiFetch } from '../lib/api';

interface MarketSpaceProps {
  lang: Language;
  token: string | null;
  user: UserProfile | null;
  onNavigate: (view: AppView) => void;
}

export function MarketSpace({ lang, token, user, onNavigate }: MarketSpaceProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [shops, setShops] = useState<Shop[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [query, setQuery] = useState('');
  const [countryFilter, setCountryFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [shopFilter, setShopFilter] = useState<number>(0);

  const [showPublish, setShowPublish] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('10');
  const [category, setCategory] = useState(MARKET_CATEGORIES[0]);
  const [country, setCountry] = useState(user?.country || 'France');
  const [selectedShopId, setSelectedShopId] = useState('');
  const [imageUrl, setImageUrl] = useState('');

  // Order modal
  const [orderingProduct, setOrderingProduct] = useState<Product | null>(null);
  const [orderQty, setOrderQty] = useState(1);
  const [shippingAddress, setShippingAddress] = useState('');
  const [shippingCountry, setShippingCountry] = useState(user?.country || 'France');

  const canPublish = Boolean(user && ['vendeur', 'entreprise', 'admin'].includes(user.role));

  const loadMarket = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set('q', query.trim());
      if (countryFilter !== 'ALL') params.set('country', countryFilter);
      if (categoryFilter !== 'ALL') params.set('category', categoryFilter);
      if (shopFilter > 0) params.set('shopId', String(shopFilter));

      const [prodData, shopData] = await Promise.all([
        apiFetch<{ products: Product[] }>(`/api/market/products?${params.toString()}`),
        apiFetch<{ shops: Shop[] }>('/api/shops'),
      ]);
      setProducts(prodData.products);
      setShops(shopData.shops);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMarket();
  }, [countryFilter, categoryFilter, shopFilter]);

  const handlePublish = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setError(null);
    try {
      await apiFetch(
        '/api/market/products',
        {
          method: 'POST',
          body: JSON.stringify({
            title,
            description,
            price: Number(price),
            stock: Number(stock),
            category,
            country,
            shopId: selectedShopId ? Number(selectedShopId) : null,
            imageUrl,
          }),
        },
        token
      );
      setShowPublish(false);
      setTitle('');
      setDescription('');
      setPrice('');
      setImageUrl('');
      setNotice(lang === 'fr' ? 'Produit publié sur K.BISNES MARKET.' : 'Product published to K.BISNES MARKET.');
      await loadMarket();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handlePlaceOrder = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !orderingProduct) return;
    setError(null);
    try {
      const res = await apiFetch<{
        orderId: number;
        trackingCode: string;
        invoiceNumber: string;
      }>(
        '/api/market/orders',
        {
          method: 'POST',
          body: JSON.stringify({
            productId: orderingProduct.id,
            quantity: orderQty,
            shippingAddress,
            shippingCountry,
          }),
        },
        token
      );
      setOrderingProduct(null);
      setShippingAddress('');
      setOrderQty(1);
      setNotice(
        lang === 'fr'
          ? `Commande #${res.orderId} enregistrée · Facture ${res.invoiceNumber} · Suivi livraison : ${res.trackingCode}`
          : `Order #${res.orderId} saved · Invoice ${res.invoiceNumber} · Tracking: ${res.trackingCode}`
      );
      await loadMarket();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const myShops = shops.filter((s) => user && s.owner_id === user.id);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 dark:border-white/10 pb-6">
        <div className="space-y-1">
          <p className="text-xs font-mono text-[#087BFF]">01. K.BISNES MARKET</p>
          <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">
            {lang === 'fr' ? 'Marketplace Internationale' : 'International Marketplace'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {lang === 'fr'
              ? 'Publiez vos produits, filtrez par pays et catégorie, explorez les boutiques et suivez vos commandes.'
              : 'Publish products, filter by country and category, browse storefronts, and manage orders.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {canPublish ? (
            <button
              type="button"
              onClick={() => setShowPublish((v) => !v)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#087BFF] text-white text-xs font-semibold hover:bg-[#0665d6] cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus size={15} />
              <span>{lang === 'fr' ? 'Publier un produit' : 'Publish product'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate(user ? 'business' : 'auth')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 text-xs font-medium text-slate-800 dark:text-white hover:border-[#D4AF37] cursor-pointer whitespace-nowrap shrink-0"
            >
              <Store size={15} />
              <span>
                {user
                  ? lang === 'fr'
                    ? 'Espace Vendeur / Business'
                    : 'Seller / Business Hub'
                  : lang === 'fr'
                  ? 'Connexion pour acheter ou vendre'
                  : 'Sign in to buy or sell'}
              </span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg border border-red-500/40 bg-red-500/10 text-sm text-red-600 dark:text-red-300">
          {error}
        </div>
      )}
      {notice && (
        <div className="p-3.5 rounded-lg border border-[#D4AF37]/50 bg-[#D4AF37]/10 text-sm text-slate-900 dark:text-white flex items-center justify-between gap-4">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => onNavigate('pay')}
            className="text-xs font-semibold text-[#087BFF] underline cursor-pointer shrink-0"
          >
            K.BISNES PAY
          </button>
        </div>
      )}

      {/* Publish product panel */}
      {showPublish && canPublish && (
        <form
          onSubmit={handlePublish}
          className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              {lang === 'fr' ? 'Nouveau produit' : 'New product listing'}
            </h2>
            <button type="button" onClick={() => setShowPublish(false)} className="text-slate-400 cursor-pointer">
              <X size={18} />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <input
              type="text"
              required
              placeholder={lang === 'fr' ? 'Titre du produit' : 'Product title'}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white"
            />
            <input
              type="number"
              required
              min="1"
              step="0.01"
              placeholder={lang === 'fr' ? 'Prix (EUR)' : 'Price (EUR)'}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white"
            />
            <input
              type="number"
              required
              min="1"
              placeholder="Stock"
              value={stock}
              onChange={(e) => setStock(e.target.value)}
              className="px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white"
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white"
            >
              {MARKET_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white"
            >
              {COUNTRIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={selectedShopId}
              onChange={(e) => setSelectedShopId(e.target.value)}
              className="px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white"
            >
              <option value="">{lang === 'fr' ? 'Boutique (optionnel)' : 'Shop (optional)'}</option>
              {myShops.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <input
            type="url"
            placeholder={lang === 'fr' ? 'URL image HTTPS (optionnel)' : 'HTTPS image URL (optional)'}
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white"
          />
          <textarea
            required
            rows={3}
            placeholder={lang === 'fr' ? 'Description détaillée du produit...' : 'Detailed product description...'}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white"
          />
          <button
            type="submit"
            className="px-5 py-2.5 rounded-lg bg-[#087BFF] text-white text-xs font-semibold cursor-pointer"
          >
            {lang === 'fr' ? 'Enregistrer et publier' : 'Save & Publish'}
          </button>
        </form>
      )}

      {/* Search & Filters */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-5 flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0B0F1A]">
          <Search size={16} className="text-slate-400 shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadMarket()}
            placeholder={lang === 'fr' ? 'Rechercher un produit...' : 'Search products...'}
            className="w-full bg-transparent text-sm text-slate-900 dark:text-white focus:outline-none"
          />
          <button
            type="button"
            onClick={loadMarket}
            className="text-xs font-semibold text-[#087BFF] cursor-pointer shrink-0"
          >
            OK
          </button>
        </div>

        <select
          value={countryFilter}
          onChange={(e) => setCountryFilter(e.target.value)}
          className="md:col-span-3 px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0B0F1A] text-sm text-slate-900 dark:text-white"
        >
          <option value="ALL">{lang === 'fr' ? 'Tous les pays' : 'All countries'}</option>
          {COUNTRIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="md:col-span-2 px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0B0F1A] text-sm text-slate-900 dark:text-white"
        >
          <option value="ALL">{lang === 'fr' ? 'Toutes catégories' : 'All categories'}</option>
          {MARKET_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={shopFilter}
          onChange={(e) => setShopFilter(Number(e.target.value))}
          className="md:col-span-2 px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0B0F1A] text-sm text-slate-900 dark:text-white"
        >
          <option value={0}>{lang === 'fr' ? 'Toutes boutiques' : 'All shops'}</option>
          {shops.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      {/* Product Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-72 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-200/40 dark:bg-white/5 animate-pulse" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] p-10 text-center space-y-3">
          <ShoppingBag className="mx-auto text-slate-400" size={28} />
          <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            {lang === 'fr' ? 'Aucun produit enregistré pour ces critères' : 'No products listed for these filters'}
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {lang === 'fr'
              ? 'Les vendeurs et entreprises inscrits peuvent publier leurs offres réelles dès maintenant.'
              : 'Registered sellers and enterprises can publish real product listings right away.'}
          </p>
          {canPublish && (
            <button
              type="button"
              onClick={() => setShowPublish(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#087BFF] text-white text-xs font-semibold cursor-pointer"
            >
              <Plus size={14} />
              <span>{lang === 'fr' ? 'Publier le premier produit' : 'Publish first product'}</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {products.map((p) => (
            <div
              key={p.id}
              className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] overflow-hidden flex flex-col justify-between kb-card-glow"
            >
              {p.image_url ? (
                <div className="h-48 w-full bg-slate-900 overflow-hidden">
                  <img
                    src={p.image_url}
                    alt={p.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : (
                <div className="h-48 w-full bg-gradient-to-br from-[#087BFF]/15 via-slate-900 to-[#D4AF37]/10 flex items-center justify-center border-b border-slate-200 dark:border-white/10">
                  <ShoppingBag className="text-[#D4AF37]/70" size={36} />
                </div>
              )}

              <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                    <span>{p.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{p.country}</span>
                    {p.shop_name && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#D4AF37]">{p.shop_name}</span>
                      </>
                    )}
                  </div>
                  <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                    {p.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 line-clamp-2">
                    {p.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-200 dark:border-white/10 flex items-center justify-between gap-4">
                  <div>
                    <p className="font-mono text-lg font-semibold text-slate-900 dark:text-white tabular-nums">
                      {p.price.toFixed(2)} {p.currency}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      Stock : {p.stock} · {p.seller_business || p.seller_name}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={p.stock < 1}
                    onClick={() => {
                      if (!user) {
                        onNavigate('auth');
                        return;
                      }
                      setOrderingProduct(p);
                      setOrderQty(1);
                    }}
                    className="px-4 py-2 rounded-lg bg-[#087BFF] hover:bg-[#0665d6] text-white text-xs font-semibold disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {lang === 'fr' ? 'Commander' : 'Order'}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Registered Shops Strip */}
      {shops.length > 0 && (
        <div className="pt-6 border-t border-slate-200 dark:border-white/10 space-y-4">
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            {lang === 'fr' ? 'Boutiques internationales' : 'International shops'}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {shops.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setShopFilter(shopFilter === s.id ? 0 : s.id)}
                className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                  shopFilter === s.id
                    ? 'border-[#087BFF] bg-[#087BFF]/5'
                    : 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A]'
                }`}
              >
                <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                  <span>{s.country}</span>
                  <span aria-hidden="true">·</span>
                  <span>{s.category}</span>
                  {s.verified === 1 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#D4AF37] font-medium">
                        {lang === 'fr' ? 'Vérifiée' : 'Verified'}
                      </span>
                    </>
                  )}
                </div>
                <p className="mt-1 font-display font-semibold text-slate-900 dark:text-white">
                  {s.name}
                </p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                  {s.description}
                </p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Checkout / Order Modal */}
      {orderingProduct && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handlePlaceOrder}
            className="w-full max-w-md rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F1A] p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                {lang === 'fr' ? 'Finaliser la commande' : 'Place order'}
              </h3>
              <button type="button" onClick={() => setOrderingProduct(null)} className="text-slate-400 cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {orderingProduct.title} — <span className="font-mono font-semibold">{orderingProduct.price} {orderingProduct.currency}</span>
            </p>
            <div>
              <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                {lang === 'fr' ? 'Quantité' : 'Quantity'}
              </label>
              <input
                type="number"
                min={1}
                max={orderingProduct.stock}
                value={orderQty}
                onChange={(e) => setOrderQty(Math.max(1, Number(e.target.value)))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                {lang === 'fr' ? 'Pays de livraison' : 'Shipping country'}
              </label>
              <select
                value={shippingCountry}
                onChange={(e) => setShippingCountry(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white"
              >
                {COUNTRIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                {lang === 'fr' ? 'Adresse complète de livraison' : 'Full shipping address'}
              </label>
              <textarea
                required
                rows={2}
                value={shippingAddress}
                onChange={(e) => setShippingAddress(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white"
              />
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'fr'
                ? 'Une facture officielle K.BISNES PAY et un code de suivi K.BISNES DELIVERY seront générés automatiquement.'
                : 'An official K.BISNES PAY invoice and K.BISNES DELIVERY tracking code will be generated automatically.'}
            </p>
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-[#087BFF] text-white text-sm font-semibold cursor-pointer"
            >
              {lang === 'fr'
                ? `Confirmer (${(orderingProduct.price * orderQty).toFixed(2)} ${orderingProduct.currency})`
                : `Confirm (${(orderingProduct.price * orderQty).toFixed(2)} ${orderingProduct.currency})`}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
