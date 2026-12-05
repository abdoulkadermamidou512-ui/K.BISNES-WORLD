import { FormEvent, useEffect, useState } from 'react';
import { PackageCheck, Search, Truck } from 'lucide-react';
import { Language, Shipment, UserProfile } from '../types';
import { apiFetch } from '../lib/api';

interface DeliverySpaceProps {
  lang: Language;
  token: string | null;
  user: UserProfile | null;
}

export function DeliverySpace({ lang, token, user }: DeliverySpaceProps) {
  const [trackingQuery, setTrackingQuery] = useState('');
  const [trackedResult, setTrackedResult] = useState<any | null>(null);
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadShipments = async () => {
    if (!token) return;
    try {
      const data = await apiFetch<{ shipments: Shipment[] }>('/api/delivery/shipments', {}, token);
      setShipments(data.shipments);
    } catch (err: any) {
      setError(err.message);
    }
  };

  useEffect(() => {
    loadShipments();
  }, [token]);

  const handleTrack = async (e: FormEvent) => {
    e.preventDefault();
    if (!trackingQuery.trim()) return;
    setError(null);
    setTrackedResult(null);
    try {
      const data = await apiFetch<{ shipment: any }>(
        `/api/delivery/track/${encodeURIComponent(trackingQuery.trim())}`
      );
      setTrackedResult(data.shipment);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleUpdateStatus = async (
    shipmentId: number,
    status: Shipment['status'],
    carrierName: string
  ) => {
    if (!token) return;
    setError(null);
    try {
      await apiFetch(
        `/api/delivery/${shipmentId}/status`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status, carrierName }),
        },
        token
      );
      setNotice(lang === 'fr' ? 'Statut logistique mis à jour.' : 'Delivery status updated.');
      await loadShipments();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const statusLabel = (s: string) => {
    const map: Record<string, { fr: string; en: string }> = {
      preparing: { fr: 'En préparation', en: 'Preparing' },
      in_transit: { fr: 'En transit', en: 'In transit' },
      out_for_delivery: { fr: 'En cours de livraison', en: 'Out for delivery' },
      delivered: { fr: 'Livré', en: 'Delivered' },
    };
    return map[s]?.[lang] || s;
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="border-b border-slate-200 dark:border-white/10 pb-6 space-y-1">
        <p className="text-xs font-mono text-[#087BFF]">08. K.BISNES DELIVERY</p>
        <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">
          {lang === 'fr' ? 'Logistique & Suivi des Livraisons' : 'Logistics & Order Tracking'}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          {lang === 'fr'
            ? 'Suivez n’importe quelle commande par code unique, gérez les expéditions et informez vos acheteurs.'
            : 'Track any order by unique code, update carrier dispatch statuses, and notify buyers.'}
        </p>
      </div>

      {/* Public Tracking Lookup */}
      <form
        onSubmit={handleTrack}
        className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] p-6 space-y-4"
      >
        <label className="block text-sm font-semibold text-slate-900 dark:text-white">
          {lang === 'fr' ? 'Rechercher un numéro de suivi' : 'Track a shipment code'}
        </label>
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 flex items-center gap-2 px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D]">
            <Search size={16} className="text-slate-400" />
            <input
              type="text"
              value={trackingQuery}
              onChange={(e) => setTrackingQuery(e.target.value)}
              placeholder="Ex: KB-A1B2C3-1234"
              className="w-full bg-transparent text-sm font-mono text-slate-900 dark:text-white focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-lg bg-[#087BFF] text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            {lang === 'fr' ? 'Suivre le colis' : 'Track shipment'}
          </button>
        </div>

        {trackedResult && (
          <div className="p-4 rounded-lg border border-[#087BFF]/40 bg-[#087BFF]/10 text-sm space-y-1">
            <p className="font-mono font-semibold text-slate-900 dark:text-white">
              {trackedResult.tracking_code} — {statusLabel(trackedResult.status)}
            </p>
            <p className="text-xs text-slate-700 dark:text-slate-200">
              {trackedResult.product_title} · {trackedResult.carrier_name} ·{' '}
              {trackedResult.destination_country}
            </p>
          </div>
        )}
      </form>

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

      {/* User Shipments */}
      {user && (
        <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-white/10 flex items-center gap-2">
            <Truck size={16} className="text-[#087BFF]" />
            <h2 className="font-display font-semibold text-slate-900 dark:text-white">
              {lang === 'fr' ? 'Expéditions associées à votre compte' : 'Your account shipments'}
            </h2>
          </div>

          {shipments.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400 space-y-2">
              <PackageCheck className="mx-auto text-slate-400" size={26} />
              <p>
                {lang === 'fr'
                  ? 'Aucune expédition active. Toute commande passée sur K.BISNES MARKET crée automatiquement un suivi ici.'
                  : 'No active shipments. Any order placed on K.BISNES MARKET creates a live tracking record here.'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-white/10">
              {shipments.map((s) => {
                const canUpdate = user.role === 'admin' || user.id === s.seller_id;
                return (
                  <div
                    key={s.id}
                    className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 text-sm"
                  >
                    <div className="space-y-1">
                      <p className="font-mono font-semibold text-slate-900 dark:text-white">
                        {s.tracking_code} · {s.product_title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {s.carrier_name} · {s.destination_country} — {s.destination_address}
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="text-xs font-semibold text-[#D4AF37]">
                        {statusLabel(s.status)}
                      </span>
                      {canUpdate && (
                        <select
                          value={s.status}
                          onChange={(e) =>
                            handleUpdateStatus(
                              s.id,
                              e.target.value as Shipment['status'],
                              s.carrier_name
                            )
                          }
                          className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-xs text-slate-900 dark:text-white"
                        >
                          <option value="preparing">{statusLabel('preparing')}</option>
                          <option value="in_transit">{statusLabel('in_transit')}</option>
                          <option value="out_for_delivery">{statusLabel('out_for_delivery')}</option>
                          <option value="delivered">{statusLabel('delivered')}</option>
                        </select>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
