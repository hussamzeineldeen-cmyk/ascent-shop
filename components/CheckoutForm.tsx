'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from '../i18n/navigation';
import { formatMinorMoney } from '../lib/pricing/index';
import { requestCartQuote } from '../lib/cart';
import { useCart } from './CartProvider';

const GOVERNORATES = ['Baghdad', 'Basra', 'Duhok', 'Erbil', 'Karbala', 'Kirkuk', 'Najaf', 'Nineveh', 'Sulaymaniyah', 'Other'] as const;

export function CheckoutForm() {
  const t = useTranslations('checkout');
  const productNames = useTranslations('poc.garments');
  const router = useRouter();
  const { items, ready, clearCart } = useCart();
  const [currency, setCurrency] = useState<'USD' | 'IQD'>('USD');
  const [quote, setQuote] = useState<Awaited<ReturnType<typeof requestCartQuote>> | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [loadingQuote, setLoadingQuote] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [governorate, setGovernorate] = useState('Erbil');
  const [city, setCity] = useState('Erbil');
  const [streetAddress, setStreetAddress] = useState('');

  useEffect(() => {
    if (!ready || items.length === 0) { setQuote(null); return; }
    let active = true;
    setLoadingQuote(true);
    setQuote(null);
    setQuoteError(null);
    requestCartQuote(items, currency, true)
      .then((result) => { if (active) setQuote(result); })
      .catch((reason: unknown) => { if (active) setQuoteError(reason instanceof Error ? reason.message : t('quoteError')); })
      .finally(() => { if (active) setLoadingQuote(false); });
    return () => { active = false; };
  }, [ready, items, currency, t]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (items.length === 0) return;
    if (!/^\+?964[\d\s()-]{7,12}$/.test(phone.trim())) {
      setError(t('phoneError'));
      return;
    }
    setSubmitting(true);
    try {
      const response = await fetch('/api/ascent/poc-orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currency, items, customerName: name, customerEmail: email, phone, governorate, city, streetAddress }),
      });
      const data = await response.json().catch(() => ({})) as { ok?: boolean; error?: string; order?: { medusaOrderId: string; pricing: { totalMinor: number; currency: 'USD' | 'IQD' } } };
      if (!response.ok || !data.ok || !data.order) throw new Error(data.error || t('orderError'));
      clearCart();
      router.push(`/order-confirmation/${data.order.medusaOrderId}?currency=${data.order.pricing.currency}&total=${data.order.pricing.totalMinor}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : t('orderError'));
    } finally {
      setSubmitting(false);
    }
  };

  if (!ready) return <p className="mt-8 rounded-2xl border border-purple-500/20 bg-[#0E1122] p-8 text-slate-400">{t('loadingCart')}</p>;
  if (items.length === 0) return <div className="mt-8 rounded-2xl border border-purple-500/20 bg-[#0E1122] p-8 text-start"><p className="text-slate-200">{t('emptyCheckout')}</p><a href="/products" className="mt-4 inline-block font-semibold text-sky-300 underline">{t('shopCollection')}</a></div>;

  return <form onSubmit={submit} className="mt-8 grid gap-8 lg:grid-cols-[1fr_340px]">
    <div className="space-y-7 rounded-2xl border border-purple-500/25 bg-[#0E1122] p-5 sm:p-8 text-start">
      <section><h2 className="font-display text-2xl text-white">{t('contactDetails')}</h2><div className="mt-5 grid gap-4 sm:grid-cols-2"><label className="block sm:col-span-2"><span className="mb-1.5 block text-sm text-slate-300">{t('nameLabel')}</span><input autoComplete="name" required value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-xl border border-purple-500/30 bg-[#070812] px-3.5 py-3 text-white" /></label><label className="block"><span className="mb-1.5 block text-sm text-slate-300">{t('emailLabel')}</span><input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-xl border border-purple-500/30 bg-[#070812] px-3.5 py-3 text-white" /></label><label className="block"><span className="mb-1.5 block text-sm text-slate-300">{t('phoneLabel')}</span><input type="tel" autoComplete="tel" inputMode="tel" placeholder="+964 750 000 0000" required value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full rounded-xl border border-purple-500/30 bg-[#070812] px-3.5 py-3 text-white" /></label></div></section>
      <section className="border-t border-purple-500/20 pt-6"><h2 className="font-display text-2xl text-white">{t('deliveryAddress')}</h2><div className="mt-5 grid gap-4 sm:grid-cols-2"><label className="block"><span className="mb-1.5 block text-sm text-slate-300">{t('governorateLabel')}</span><select required value={governorate} onChange={(e) => setGovernorate(e.target.value)} className="w-full rounded-xl border border-purple-500/30 bg-[#070812] px-3.5 py-3 text-white">{GOVERNORATES.map((value) => <option key={value} value={value}>{t(`governorates.${value}`)}</option>)}</select></label><label className="block"><span className="mb-1.5 block text-sm text-slate-300">{t('cityLabel')}</span><input autoComplete="address-level2" required value={city} onChange={(e) => setCity(e.target.value)} className="w-full rounded-xl border border-purple-500/30 bg-[#070812] px-3.5 py-3 text-white" /></label><label className="block sm:col-span-2"><span className="mb-1.5 block text-sm text-slate-300">{t('addressLabel')}</span><input autoComplete="street-address" required value={streetAddress} onChange={(e) => setStreetAddress(e.target.value)} className="w-full rounded-xl border border-purple-500/30 bg-[#070812] px-3.5 py-3 text-white" /></label></div></section>
      <section className="border-t border-purple-500/20 pt-6"><h2 className="font-display text-2xl text-white">{t('paymentMethod')}</h2><div className="mt-4 rounded-xl border border-sky-400/30 bg-[#070812] p-4"><p className="font-semibold text-sky-300">{t('codTitle')}</p><p className="mt-1 text-sm text-slate-300">{t('codDescription')}</p></div></section>
      {(error || quoteError) && <p role="alert" className="rounded-xl border border-rose-500/40 bg-rose-950/50 p-3 text-sm text-rose-200">{error || quoteError}</p>}
    </div>
    <aside className="h-fit rounded-2xl border border-purple-500/25 bg-[#0E1122] p-6 text-start lg:sticky lg:top-24"><h2 className="font-display text-2xl text-white">{t('orderSummary')}</h2><ul className="mt-5 space-y-3 border-b border-purple-500/20 pb-5">{items.map((item) => <li key={item.id} className="flex justify-between gap-3 text-sm"><span className="text-slate-300">{productNames(item.garment)} Â· {item.size} Ã— {item.quantity}</span><span className="text-sky-300">{t(item.color)}</span></li>)}</ul><div className="mt-5 flex justify-between text-sm"><span className="text-slate-400">{t('currency')}</span><select value={currency} onChange={(e) => setCurrency(e.target.value as 'USD' | 'IQD')} className="rounded-lg border border-purple-500/30 bg-[#070812] px-2 py-1 text-white"><option value="USD">USD</option><option value="IQD">IQD</option></select></div><dl className="mt-5 space-y-3 text-sm"><div className="flex justify-between"><dt className="text-slate-400">{t('subtotal')}</dt><dd className="text-slate-100">{quote ? formatMinorMoney(quote.baseTotalMinor + quote.customizationTotalMinor, currency) : 'â€”'}</dd></div><div className="flex justify-between"><dt className="text-slate-400">{t('delivery')}</dt><dd className="text-slate-100">{quote ? formatMinorMoney(quote.deliveryFeeMinor, currency) : 'â€”'}</dd></div><div className="flex justify-between border-t border-purple-500/20 pt-4 text-base font-bold"><dt className="text-white">{t('total')}</dt><dd className="text-sky-300">{loadingQuote ? 'â€¦' : quote ? formatMinorMoney(quote.totalMinor, currency) : 'â€”'}</dd></div></dl><button type="submit" disabled={submitting || loadingQuote || !quote} className="mt-6 w-full rounded-full bg-gradient-to-r from-violet-600 via-purple-600 to-sky-500 px-5 py-3.5 text-sm font-semibold text-white shadow-[0_0_20px_rgba(139,92,246,0.45)] hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50">{submitting ? t('placingOrder') : t('placeOrder')}</button><p className="mt-3 text-center text-xs leading-5 text-slate-400">{t('quoteNote')}</p></aside>
  </form>;
}
