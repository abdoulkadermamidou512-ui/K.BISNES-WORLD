import { FormEvent, useEffect, useState } from 'react';
import { Briefcase, Plus, X } from 'lucide-react';
import { AppView, Language, ServiceOffer, UserProfile } from '../types';
import { COUNTRIES, SERVICE_SPECIALTIES } from '../i18n/translations';
import { apiFetch } from '../lib/api';

interface ServicesSpaceProps {
  lang: Language;
  token: string | null;
  user: UserProfile | null;
  onNavigate: (view: AppView) => void;
}

export function ServicesSpace({ lang, token, user, onNavigate }: ServicesSpaceProps) {
  const [services, setServices] = useState<ServiceOffer[]>([]);
  const [specialtyFilter, setSpecialtyFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [showPublish, setShowPublish] = useState(false);
  const [title, setTitle] = useState('');
  const [specialty, setSpecialty] = useState(SERVICE_SPECIALTIES[0]);
  const [description, setDescription] = useState('');
  const [startingPrice, setStartingPrice] = useState('');
  const [deliveryDays, setDeliveryDays] = useState('5');
  const [country, setCountry] = useState(user?.country || 'France');

  // Booking modal
  const [bookingService, setBookingService] = useState<ServiceOffer | null>(null);
  const [brief, setBrief] = useState('');
  const [budget, setBudget] = useState('');

  const canPublish = Boolean(user && ['prestataire', 'entreprise', 'admin'].includes(user.role));

  const loadServices = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (specialtyFilter !== 'ALL') params.set('specialty', specialtyFilter);
      const data = await apiFetch<{ services: ServiceOffer[] }>(`/api/services?${params.toString()}`);
      setServices(data.services);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadServices();
  }, [specialtyFilter]);

  const handlePublish = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setError(null);
    try {
      await apiFetch(
        '/api/services',
        {
          method: 'POST',
          body: JSON.stringify({
            title,
            specialty,
            description,
            startingPrice: Number(startingPrice),
            deliveryDays: Number(deliveryDays),
            country,
          }),
        },
        token
      );
      setShowPublish(false);
      setTitle('');
      setDescription('');
      setStartingPrice('');
      setNotice(lang === 'fr' ? 'Prestation publiée avec succès.' : 'Service offer published.');
      await loadServices();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleRequestQuote = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !bookingService) return;
    setError(null);
    try {
      const res = await apiFetch<{ requestId: number; invoiceNumber: string }>(
        `/api/services/${bookingService.id}/request`,
        {
          method: 'POST',
          body: JSON.stringify({ brief, budget: Number(budget) }),
        },
        token
      );
      setBookingService(null);
      setBrief('');
      setBudget('');
      setNotice(
        lang === 'fr'
          ? `Demande #${res.requestId} transmise au prestataire · Devis/Facture ${res.invoiceNumber}`
          : `Request #${res.requestId} sent · Quote/Invoice ${res.invoiceNumber}`
      );
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 dark:border-white/10 pb-6">
        <div className="space-y-1">
          <p className="text-xs font-mono text-[#087BFF]">03. K.BISNES SERVICES</p>
          <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">
            {lang === 'fr' ? 'Prestations Professionnelles' : 'Professional Services'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {lang === 'fr'
              ? 'Graphisme, développement informatique, marketing, traduction, montage vidéo et assistance professionnelle.'
              : 'Graphic design, software development, marketing, translation, video editing, and executive assistance.'}
          </p>
        </div>

        {canPublish ? (
          <button
            type="button"
            onClick={() => setShowPublish((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#087BFF] text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus size={15} />
            <span>{lang === 'fr' ? 'Proposer un service' : 'Offer a service'}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onNavigate(user ? 'dashboard' : 'auth')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 text-xs font-medium text-slate-800 dark:text-white cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>
              {user
                ? lang === 'fr'
                  ? 'Espace Prestataire requis pour publier'
                  : 'Provider role required to publish'
                : lang === 'fr'
                ? 'Connexion Prestataire'
                : 'Provider Sign In'}
            </span>
          </button>
        )}
      </div>

      {/* Specialty filter tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSpecialtyFilter('ALL')}
          className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
            specialtyFilter === 'ALL'
              ? 'bg-[#087BFF] text-white'
              : 'border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] text-slate-700 dark:text-slate-200'
          }`}
        >
          {lang === 'fr' ? 'Toutes spécialités' : 'All specialties'}
        </button>
        {SERVICE_SPECIALTIES.map((sp) => (
          <button
            key={sp}
            type="button"
            onClick={() => setSpecialtyFilter(sp)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              specialtyFilter === sp
                ? 'bg-[#087BFF] text-white'
                : 'border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] text-slate-700 dark:text-slate-200'
            }`}
          >
            {sp}
          </button>
        ))}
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

      {showPublish && canPublish && (
        <form
          onSubmit={handlePublish}
          className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] p-6 space-y-4"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input
              type="text"
              required
              placeholder={lang === 'fr' ? 'Intitulé de la prestation' : 'Service title'}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white"
            />
            <select
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value)}
              className="px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white"
            >
              {SERVICE_SPECIALTIES.map((sp) => (
                <option key={sp} value={sp}>
                  {sp}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <input
              type="number"
              required
              min="1"
              placeholder={lang === 'fr' ? 'Tarif de départ (EUR)' : 'Starting price (EUR)'}
              value={startingPrice}
              onChange={(e) => setStartingPrice(e.target.value)}
              className="px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white"
            />
            <input
              type="number"
              required
              min="1"
              placeholder={lang === 'fr' ? 'Délai (jours)' : 'Delivery (days)'}
              value={deliveryDays}
              onChange={(e) => setDeliveryDays(e.target.value)}
              className="px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white"
            />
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
          </div>
          <textarea
            required
            rows={3}
            placeholder={lang === 'fr' ? 'Détails de la prestation, livrables inclus...' : 'Service scope and deliverables...'}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white"
          />
          <button
            type="submit"
            className="px-5 py-2.5 rounded-lg bg-[#087BFF] text-white text-xs font-semibold cursor-pointer"
          >
            {lang === 'fr' ? 'Publier la prestation' : 'Publish service'}
          </button>
        </form>
      )}

      {loading ? (
        <div className="h-48 rounded-xl border border-slate-200 dark:border-white/10 animate-pulse" />
      ) : services.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] p-10 text-center space-y-2">
          <Briefcase className="mx-auto text-slate-400" size={28} />
          <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            {lang === 'fr' ? 'Aucune prestation publiée dans cette spécialité' : 'No services published in this specialty yet'}
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {lang === 'fr'
              ? 'Les prestataires et entreprises peuvent publier leurs offres professionnelles.'
              : 'Providers and enterprises can publish real professional service offers.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {services.map((s) => (
            <div
              key={s.id}
              className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B0F1A] p-6 flex flex-col justify-between space-y-4 kb-card-glow"
            >
              <div className="space-y-2">
                <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                  <span>{s.specialty}</span>
                  <span aria-hidden="true">·</span>
                  <span>{s.country}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{s.delivery_days}j</span>
                </div>
                <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  {s.title}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300">{s.description}</p>
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-white/10 flex items-center justify-between">
                <div>
                  <p className="font-mono text-base font-semibold text-[#D4AF37] tabular-nums">
                    {lang === 'fr' ? 'À partir de ' : 'From '}
                    {s.starting_price.toFixed(0)} {s.currency}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {s.provider_business || s.provider_name}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!user) {
                      onNavigate('auth');
                      return;
                    }
                    setBookingService(s);
                    setBudget(String(s.starting_price));
                  }}
                  className="px-4 py-2 rounded-lg bg-[#087BFF] text-white text-xs font-semibold cursor-pointer"
                >
                  {lang === 'fr' ? 'Commander' : 'Request'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {bookingService && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleRequestQuote}
            className="w-full max-w-md rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F1A] p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                {bookingService.title}
              </h3>
              <button type="button" onClick={() => setBookingService(null)} className="text-slate-400 cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <div>
              <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                {lang === 'fr' ? 'Budget proposé (EUR)' : 'Proposed budget (EUR)'}
              </label>
              <input
                type="number"
                required
                min={1}
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                {lang === 'fr' ? 'Cahier des charges / besoin' : 'Project brief'}
              </label>
              <textarea
                required
                rows={4}
                minLength={10}
                value={brief}
                onChange={(e) => setBrief(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-50 dark:bg-[#05070D] text-sm text-slate-900 dark:text-white"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-[#087BFF] text-white text-sm font-semibold cursor-pointer"
            >
              {lang === 'fr' ? 'Envoyer la demande & générer le devis' : 'Submit request & generate quote'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
