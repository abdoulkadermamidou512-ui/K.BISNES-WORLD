import { FormEvent, useEffect, useState } from 'react';
import {
  Award,
  Bell,
  Briefcase,
  LayoutDashboard,
  LogOut,
  Mail,
  Package,
  Settings,
  ShoppingBag,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { AppView, Language, UserProfile } from '../types';
import { COUNTRIES, translations } from '../i18n/translations';
import { apiFetch } from '../lib/api';

interface DashboardViewProps {
  lang: Language;
  token: string;
  user: UserProfile;
  onNavigate: (view: AppView) => void;
  onLogout: () => void;
  onUserUpdated: (user: UserProfile) => void;
}

type Tab =
  | 'overview'
  | 'orders'
  | 'sales'
  | 'products'
  | 'services'
  | 'messages'
  | 'notifications'
  | 'revenue'
  | 'settings';

export function DashboardView({
  lang,
  token,
  user,
  onNavigate,
  onLogout,
  onUserUpdated,
}: DashboardViewProps) {
  const [tab, setTab] = useState<Tab>('overview');
  const [data, setData] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [directory, setDirectory] = useState<any[]>([]);

  // Compose message
  const [recipientId, setRecipientId] = useState('');
  const [msgSubject, setMsgSubject] = useState('');
  const [msgBody, setMsgBody] = useState('');

  // Profile settings
  const [fullName, setFullName] = useState(user.full_name);
  const [country, setCountry] = useState(user.country);
  const [language, setLanguage] = useState<Language>(user.language);
  const [businessName, setBusinessName] = useState(user.business_name);
  const [bio, setBio] = useState(user.bio);
  const [avatarUrl, setAvatarUrl] = useState(user.avatar_url);

  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAll = async () => {
    try {
      const [ov, msgs, notifs, dir] = await Promise.all([
        apiFetch('/api/dashboard/overview', {}, token),
        apiFetch<{ messages: any[] }>('/api/messages', {}, token),
        apiFetch<{ notifications: any[] }>('/api/notifications', {}, token),
        apiFetch<{ users: any[] }>('/api/social/directory', {}, token),
      ]);
      setData(ov);
      setMessages(msgs.messages);
      setNotifications(notifs.notifications);
      setDirectory(dir.users.filter((u) => u.id !== user.id));
    } catch (err: any) {
      setError(err.message);
    }
  };

  useEffect(() => {
    loadAll();
  }, [token, user.id]);

  const handleSendMessage = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch(
        '/api/messages',
        {
          method: 'POST',
          body: JSON.stringify({
            recipientId: Number(recipientId),
            subject: msgSubject,
            body: msgBody,
          }),
        },
        token
      );
      setMsgSubject('');
      setMsgBody('');
      setNotice(lang === 'fr' ? 'Message envoyé.' : 'Message sent.');
      await loadAll();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleMarkNotificationsRead = async () => {
    await apiFetch('/api/notifications/read-all', { method: 'PATCH' }, token);
    await loadAll();
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await apiFetch<{ user: UserProfile }>(
        '/api/profile',
        {
          method: 'PUT',
          body: JSON.stringify({
            full_name: fullName,
            country,
            language,
            business_name: businessName,
            bio,
            avatar_url: avatarUrl,
          }),
        },
        token
      );
      onUserUpdated(res.user);
      setNotice(lang === 'fr' ? 'Paramètres enregistrés.' : 'Settings saved.');
    } catch (err: any) {
      setError(err.message);
    }
  };

  const navTabs: Array<{ id: Tab; labelFr: string; labelEn: string; icon: any }> = [
    { id: 'overview', labelFr: 'Vue générale', labelEn: 'Overview', icon: LayoutDashboard },
    { id: 'orders', labelFr: 'Mes commandes', labelEn: 'My orders', icon: ShoppingBag },
    { id: 'sales', labelFr: 'Mes ventes', labelEn: 'My sales', icon: TrendingUp },
    { id: 'products', labelFr: 'Mes produits', labelEn: 'My products', icon: Package },
    { id: 'services', labelFr: 'Mes services', labelEn: 'My services', icon: Briefcase },
    { id: 'messages', labelFr: 'Mes messages', labelEn: 'Messages', icon: Mail },
    { id: 'notifications', labelFr: 'Notifications', labelEn: 'Notifications', icon: Bell },
    { id: 'revenue', labelFr: 'Mes revenus', labelEn: 'Revenue', icon: Wallet },
    { id: 'settings', labelFr: 'Paramètres', labelEn: 'Settings', icon: Settings },
  ];

  const stats = data?.stats;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Sidebar */}
        <aside className="lg:col-span-3 space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] p-5 space-y-3">
            <div className="flex items-center gap-3">
              {user.avatar_url ? (
                <img
                  src={user.avatar_url}
                  alt={user.full_name}
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-lg object-cover border border-slate-200 dark:border-white/15"
                />
              ) : (
                <div className="w-11 h-11 rounded-lg bg-[#087BFF]/15 text-[#087BFF] flex items-center justify-center font-display font-bold">
                  {user.full_name.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="font-display font-semibold text-sm text-slate-900 dark:text-white truncate">
                  {user.full_name}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {translations[lang].roles[user.role]} · {user.country}
                </p>
              </div>
            </div>

            {user.role === 'admin' && (
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className="w-full py-2 rounded-lg bg-[#D4AF37] text-[#05070D] text-xs font-semibold cursor-pointer"
              >
                {lang === 'fr' ? 'Ouvrir Console Admin' : 'Open Admin Console'}
              </button>
            )}
          </div>

          <nav className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] p-2 space-y-1">
            {navTabs.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#087BFF] text-white'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5'
                  }`}
                >
                  <Icon size={15} />
                  <span>{lang === 'fr' ? item.labelFr : item.labelEn}</span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={onLogout}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer"
            >
              <LogOut size={15} />
              <span>{translations[lang].auth.logout}</span>
            </button>
          </nav>
        </aside>

        {/* Main Workspace */}
        <main className="lg:col-span-9 space-y-6">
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

          {tab === 'overview' && (
            <div className="space-y-6">
              <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                {lang === 'fr' ? 'Vue générale du compte' : 'Account Overview'}
              </h1>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] p-4">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {lang === 'fr' ? 'Commandes' : 'Orders'}
                  </p>
                  <p className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                    {stats ? stats.ordersCount : 0}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] p-4">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {lang === 'fr' ? 'Ventes' : 'Sales'}
                  </p>
                  <p className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                    {stats ? stats.salesCount : 0}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] p-4">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {lang === 'fr' ? 'Revenus nets (EUR)' : 'Net revenue (EUR)'}
                  </p>
                  <p className="mt-1 font-mono text-2xl font-bold text-[#D4AF37] tabular-nums">
                    {stats ? stats.netSalesEur.toFixed(2) : '0.00'}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] p-4">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {lang === 'fr' ? 'Certificats' : 'Certificates'}
                  </p>
                  <p className="mt-1 font-mono text-2xl font-bold text-[#087BFF] tabular-nums">
                    {stats ? stats.certificatesCount : 0}
                  </p>
                </div>
              </div>

              {(data?.myCertificates || []).length > 0 && (
                <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] p-5 space-y-3">
                  <h2 className="font-display font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <Award size={16} className="text-[#D4AF37]" />
                    <span>{lang === 'fr' ? 'Certificats K.BISNES Academy' : 'K.BISNES Academy Certificates'}</span>
                  </h2>
                  {data.myCertificates.map((c: any) => (
                    <div key={c.id} className="text-sm flex items-center justify-between py-2 border-t border-slate-200 dark:border-white/10">
                      <span className="text-slate-800 dark:text-slate-200">
                        {lang === 'fr' ? c.title_fr : c.title_en}
                      </span>
                      <span className="font-mono text-xs text-[#D4AF37]">{c.certificate_code}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'orders' && (
            <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] p-6 space-y-4">
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                {lang === 'fr' ? 'Mes commandes' : 'My orders'}
              </h2>
              {(data?.myOrders || []).length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {lang === 'fr' ? 'Aucune commande passée.' : 'No orders placed yet.'}
                </p>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-white/10">
                  {data.myOrders.map((o: any) => (
                    <div key={o.id} className="py-3 flex items-center justify-between text-sm">
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {o.product_title} × {o.quantity}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Suivi : {o.tracking_code} · Statut : {o.delivery_status}
                        </p>
                      </div>
                      <span className="font-mono font-semibold tabular-nums text-[#D4AF37]">
                        {Number(o.total_amount).toFixed(2)} {o.currency}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'sales' && (
            <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] p-6 space-y-4">
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                {lang === 'fr' ? 'Mes ventes' : 'My sales'}
              </h2>
              {(data?.mySales || []).length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {lang === 'fr' ? 'Aucune vente enregistrée.' : 'No sales recorded yet.'}
                </p>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-white/10">
                  {data.mySales.map((s: any) => (
                    <div key={s.id} className="py-3 flex items-center justify-between text-sm">
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {s.product_title} × {s.quantity}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Acheteur : {s.buyer_name} · Suivi : {s.tracking_code}
                        </p>
                      </div>
                      <span className="font-mono font-semibold tabular-nums text-[#D4AF37]">
                        {Number(s.total_amount - s.commission_amount).toFixed(2)} {s.currency}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'products' && (
            <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  {lang === 'fr' ? 'Mes produits' : 'My products'}
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('market')}
                  className="px-3.5 py-2 rounded-lg bg-[#087BFF] text-white text-xs font-semibold cursor-pointer"
                >
                  {lang === 'fr' ? 'Gérer sur Market' : 'Manage on Market'}
                </button>
              </div>
              {(data?.myProducts || []).length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {lang === 'fr' ? 'Aucun produit publié.' : 'No products listed.'}
                </p>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-white/10">
                  {data.myProducts.map((p: any) => (
                    <div key={p.id} className="py-3 flex items-center justify-between text-sm">
                      <span className="text-slate-900 dark:text-white">{p.title}</span>
                      <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {p.price} {p.currency} · Stock {p.stock}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'services' && (
            <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] p-6 space-y-4">
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                {lang === 'fr' ? 'Mes prestations & demandes' : 'My services & requests'}
              </h2>
              {(data?.myServiceRequests || []).length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {lang === 'fr' ? 'Aucune demande de service.' : 'No service requests yet.'}
                </p>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-white/10">
                  {data.myServiceRequests.map((sr: any) => (
                    <div key={sr.id} className="py-3 flex items-center justify-between text-sm">
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {sr.service_title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {sr.client_name} → {sr.provider_name} · {sr.status}
                        </p>
                      </div>
                      <span className="font-mono text-[#D4AF37] tabular-nums">{sr.budget} EUR</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'messages' && (
            <div className="space-y-6">
              <form
                onSubmit={handleSendMessage}
                className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] p-6 space-y-4"
              >
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  {lang === 'fr' ? 'Nouveau message' : 'New message'}
                </h2>
                <select
                  required
                  value={recipientId}
                  onChange={(e) => setRecipientId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white"
                >
                  <option value="">
                    {lang === 'fr' ? 'Sélectionner un destinataire' : 'Select recipient'}
                  </option>
                  {directory.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.full_name} ({u.role} · {u.country})
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder={lang === 'fr' ? 'Objet' : 'Subject'}
                  value={msgSubject}
                  onChange={(e) => setMsgSubject(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white"
                />
                <textarea
                  required
                  rows={3}
                  placeholder={lang === 'fr' ? 'Votre message...' : 'Your message...'}
                  value={msgBody}
                  onChange={(e) => setMsgBody(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white"
                />
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-lg bg-[#087BFF] text-white text-xs font-semibold cursor-pointer"
                >
                  {lang === 'fr' ? 'Envoyer' : 'Send'}
                </button>
              </form>

              <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] p-6 space-y-3">
                <h3 className="font-display font-semibold text-slate-900 dark:text-white">
                  {lang === 'fr' ? 'Boîte de réception & envois' : 'Inbox & sent'}
                </h3>
                {messages.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    {lang === 'fr' ? 'Aucun message.' : 'No messages.'}
                  </p>
                ) : (
                  messages.map((m) => (
                    <div
                      key={m.id}
                      className="p-3.5 rounded-lg border border-slate-200 dark:border-white/10 text-sm space-y-1"
                    >
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {m.sender_name} → {m.recipient_name}
                        {m.subject ? ` · ${m.subject}` : ''}
                      </p>
                      <p className="text-slate-800 dark:text-slate-200">{m.body}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === 'notifications' && (
            <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  {lang === 'fr' ? 'Mes notifications' : 'Notifications'}
                </h2>
                <button
                  type="button"
                  onClick={handleMarkNotificationsRead}
                  className="text-xs font-semibold text-[#087BFF] cursor-pointer"
                >
                  {lang === 'fr' ? 'Tout marquer comme lu' : 'Mark all read'}
                </button>
              </div>
              {notifications.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {lang === 'fr' ? 'Aucune notification.' : 'No notifications.'}
                </p>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-white/10">
                  {notifications.map((n) => (
                    <div key={n.id} className="py-3 text-sm space-y-0.5">
                      <p className="font-semibold text-slate-900 dark:text-white">{n.title}</p>
                      <p className="text-xs text-slate-600 dark:text-slate-300">{n.body}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'revenue' && (
            <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] p-6 space-y-4">
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                {lang === 'fr' ? 'Mes revenus & commissions' : 'My revenue & commissions'}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-lg border border-slate-200 dark:border-white/10">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {lang === 'fr' ? 'Revenus nets cumulés' : 'Cumulative net earnings'}
                  </p>
                  <p className="mt-1 font-mono text-2xl font-bold text-[#D4AF37] tabular-nums">
                    {stats ? stats.netSalesEur.toFixed(2) : '0.00'} EUR
                  </p>
                </div>
                <div className="p-4 rounded-lg border border-slate-200 dark:border-white/10">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {lang === 'fr' ? 'Commissions plateforme appliquées' : 'Platform commissions'}
                  </p>
                  <p className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                    {stats ? stats.commissionsPaidEur.toFixed(2) : '0.00'} EUR
                  </p>
                </div>
              </div>
            </div>
          )}

          {tab === 'settings' && (
            <form
              onSubmit={handleSaveProfile}
              className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] p-6 space-y-4"
            >
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                {lang === 'fr' ? 'Paramètres du compte' : 'Account settings'}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                    {translations[lang].auth.fullName}
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                    {translations[lang].auth.businessName}
                  </label>
                  <input
                    type="text"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                    {translations[lang].auth.country}
                  </label>
                  <select
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white"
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
                    {translations[lang].auth.language}
                  </label>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as Language)}
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white"
                  >
                    <option value="fr">Français</option>
                    <option value="en">English</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                  {lang === 'fr' ? 'URL Photo de profil (HTTPS)' : 'Profile photo URL (HTTPS)'}
                </label>
                <input
                  type="url"
                  value={avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">Bio</label>
                <textarea
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white"
                />
              </div>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-lg bg-[#087BFF] text-white text-xs font-semibold cursor-pointer"
              >
                {lang === 'fr' ? 'Enregistrer les modifications' : 'Save changes'}
              </button>
            </form>
          )}
        </main>
      </div>
    </div>
  );
}
