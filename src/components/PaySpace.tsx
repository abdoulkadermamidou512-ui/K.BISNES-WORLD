import { useEffect, useState } from 'react';
import { CreditCard, FileText, ShieldAlert } from 'lucide-react';
import { AppView, Invoice, Language, UserProfile } from '../types';
import { apiFetch } from '../lib/api';

interface PaySpaceProps {
  lang: Language;
  token: string | null;
  user: UserProfile | null;
  onNavigate: (view: AppView) => void;
}

export function PaySpace({ lang, token, user, onNavigate }: PaySpaceProps) {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [pricing, setPricing] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadPay = async () => {
    if (!token) return;
    try {
      const data = await apiFetch<{ invoices: Invoice[]; pricing: Record<string, string> }>(
        '/api/pay/invoices',
        {},
        token
      );
      setInvoices(data.invoices);
      setPricing(data.pricing);
    } catch (err: any) {
      setError(err.message);
    }
  };

  useEffect(() => {
    loadPay();
  }, [token]);

  const handleRequestPlanInvoice = async (plan: string) => {
    if (!token) {
      onNavigate('auth');
      return;
    }
    setError(null);
    try {
      const res = await apiFetch<{ invoiceNumber: string; amount: number }>(
        '/api/pay/subscription-invoice',
        {
          method: 'POST',
          body: JSON.stringify({ plan }),
        },
        token
      );
      setNotice(
        lang === 'fr'
          ? `Facture ${res.invoiceNumber} (${res.amount} EUR) émise dans votre registre. Aucun prélèvement n’est simulé : connectez un prestataire de paiement agréé (ex. Stripe) pour le règlement réel.`
          : `Invoice ${res.invoiceNumber} (${res.amount} EUR) issued. No simulated charge occurs: connect an authorized payment processor (e.g. Stripe) for real settlement.`
      );
      await loadPay();
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="border-b border-slate-200 dark:border-white/10 pb-6 space-y-1">
        <p className="text-xs font-mono text-[#087BFF]">07. K.BISNES PAY</p>
        <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">
          {lang === 'fr' ? 'Paiements, Factures & Conformité' : 'Payments, Invoices & Compliance'}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          {lang === 'fr'
            ? 'Historique des factures, calcul transparent des commissions et protection anti-fraude sans aucune transaction simulée.'
            : 'Invoice ledger, transparent commission breakdown, and fraud protection with zero simulated financial transactions.'}
        </p>
      </div>

      {/* Compliance & Anti-fraud Notice */}
      <div className="rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 p-5 flex items-start gap-4">
        <ShieldAlert className="text-[#D4AF37] shrink-0 mt-0.5" size={20} />
        <div className="text-sm text-slate-800 dark:text-slate-100 space-y-1">
          <p className="font-semibold">
            {lang === 'fr'
              ? 'Architecture conforme : règlements exclusivement via prestataires agréés'
              : 'Compliant architecture: settlement strictly via authorized payment providers'}
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            {lang === 'fr'
              ? 'Toutes les commandes Market, prestations Services et abonnements génèrent ici des factures officielles horodatées. Les paiements par carte ou virement nécessitent l’activation d’un prestataire autorisé (Stripe / PayPal / PSP local) côté serveur.'
              : 'All Market orders, Service bookings, and subscriptions generate timestamped official invoices here. Real card or bank settlement requires connecting an authorized server-side PSP (Stripe / PayPal).'}
          </p>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg border border-red-500/40 bg-red-500/10 text-sm text-red-600 dark:text-red-300">
          {error}
        </div>
      )}
      {notice && (
        <div className="p-3.5 rounded-lg border border-[#087BFF]/40 bg-[#087BFF]/10 text-sm text-slate-900 dark:text-white">
          {notice}
        </div>
      )}

      {/* Subscription & Ad Plans */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            key: 'premium',
            title: 'K.BISNES Premium',
            price: pricing.premium_monthly_eur || '29',
            desc: lang === 'fr' ? 'Avantages acheteur & support prioritaire' : 'Buyer perks & priority support',
          },
          {
            key: 'shop_pro',
            title: 'Boutique Pro',
            price: pricing.shop_pro_monthly_eur || '49',
            desc: lang === 'fr' ? 'Outils multi-boutiques & analytique' : 'Multi-storefront tools & analytics',
          },
          {
            key: 'ai_pro',
            title: 'K.BISNES AI Pro',
            price: pricing.ai_pro_monthly_eur || '19',
            desc: lang === 'fr' ? 'Quotas étendus analyse & voix IA' : 'Extended document & voice AI quotas',
          },
          {
            key: 'sponsored_ad',
            title: lang === 'fr' ? 'Publicité Pro' : 'Sponsored Ad',
            price: pricing.sponsored_ad_eur || '19',
            desc: lang === 'fr' ? 'Mise en avant sur la marketplace' : 'Marketplace spotlight campaign',
          },
        ].map((plan) => (
          <div
            key={plan.key}
            className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] p-5 flex flex-col justify-between space-y-4"
          >
            <div className="space-y-1">
              <p className="font-display font-semibold text-slate-900 dark:text-white">
                {plan.title}
              </p>
              <p className="font-mono text-2xl font-bold text-[#D4AF37] tabular-nums">
                {plan.price} EUR
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{plan.desc}</p>
            </div>
            <button
              type="button"
              onClick={() => handleRequestPlanInvoice(plan.key)}
              className="w-full py-2 rounded-lg bg-[#087BFF] text-white text-xs font-semibold cursor-pointer"
            >
              {lang === 'fr' ? 'Émettre une facture' : 'Issue invoice'}
            </button>
          </div>
        ))}
      </div>

      {/* Invoices Table */}
      {!user ? (
        <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] p-8 text-center space-y-3">
          <CreditCard className="mx-auto text-slate-400" size={28} />
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {lang === 'fr'
              ? 'Connectez-vous pour consulter vos factures et votre historique de transactions.'
              : 'Sign in to view your invoices and transaction history.'}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('auth')}
            className="px-4 py-2 rounded-lg bg-[#087BFF] text-white text-xs font-semibold cursor-pointer"
          >
            {lang === 'fr' ? 'Connexion' : 'Sign In'}
          </button>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-white/10 flex items-center gap-2">
            <FileText size={16} className="text-[#087BFF]" />
            <h2 className="font-display font-semibold text-slate-900 dark:text-white">
              {lang === 'fr' ? 'Registre des factures' : 'Invoice Ledger'}
            </h2>
          </div>

          {invoices.length === 0 ? (
            <p className="p-6 text-sm text-slate-500 dark:text-slate-400">
              {lang === 'fr' ? 'Aucune facture générée pour ce compte.' : 'No invoices generated for this account yet.'}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="px-5 py-3 font-medium">N° Facture</th>
                    <th className="px-5 py-3 font-medium">Description</th>
                    <th className="px-5 py-3 font-medium text-right">Commission</th>
                    <th className="px-5 py-3 font-medium text-right">Total</th>
                    <th className="px-5 py-3 font-medium">Statut</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                  {invoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50 dark:hover:bg-white/[0.02]">
                      <td className="px-5 py-3 font-mono text-slate-900 dark:text-white">
                        {inv.invoice_number}
                      </td>
                      <td className="px-5 py-3 text-slate-700 dark:text-slate-200">
                        <p>{inv.description}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {inv.provider_notice}
                        </p>
                      </td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {inv.platform_fee.toFixed(2)} {inv.currency}
                      </td>
                      <td className="px-5 py-3 text-right font-mono font-semibold tabular-nums text-[#D4AF37]">
                        {inv.total.toFixed(2)} {inv.currency}
                      </td>
                      <td className="px-5 py-3 text-slate-600 dark:text-slate-300">
                        {inv.payment_status === 'awaiting_provider'
                          ? lang === 'fr'
                            ? 'En attente PSP agréé'
                            : 'Awaiting PSP settlement'
                          : inv.payment_status}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
