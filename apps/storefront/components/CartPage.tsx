'use client';

import { Minus, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '../i18n/navigation';
import { formatMinorMoney } from '@ascent/pricing';
import { getGarmentImageSrc } from '../lib/garment-images';
import { requestCartQuote } from '../lib/cart';
import { useCart } from './CartProvider';

export function CartPage() {
  const t = useTranslations('checkout');
  const productNames = useTranslations('poc.garments');
  const { items, ready, removeItem, setQuantity } = useCart();
  const [currency, setCurrency] = useState<'USD' | 'IQD'>('USD');
  const [quote, setQuote] = useState<Awaited<ReturnType<typeof requestCartQuote>> | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!ready || items.length === 0) { setQuote(null); return; }
    let active = true;
    setLoading(true);
    setQuote(null);
    setQuoteError(null);
    requestCartQuote(items, currency, true)
      .then((result) => { if (active) setQuote(result); })
      .catch((error: unknown) => { if (active) setQuoteError(error instanceof Error ? error.message : t('quoteError')); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [ready, items, currency, t]);

  return <section className="mt-6 grid gap-10 lg:grid-cols-[1fr_340px]">
    <div>
      {!ready ? <p className="rounded-2xl border border-purple-500/20 bg-[#0E1122] p-8 text-slate-400">{t('loadingCart')}</p> : items.length === 0 ? <div className="rounded-3xl border border-purple-500/20 bg-[#0E1122] p-10 text-center"><h2 className="font-display text-3xl text-white">{t('emptyCart')}</h2><p className="mt-3 text-slate-300">{t('emptyCartHint')}</p><Link href="/products" className="mt-6 inline-flex rounded-full bg-gradient-to-r from-violet-600 to-sky-500 px-6 py-3 text-sm font-semibold text-white">{t('shopCollection')}</Link></div> : <ul className="space-y-4">{items.map((item) => <li key={item.id} className="grid gap-4 rounded-2xl border border-purple-500/20 bg-[#0E1122] p-4 sm:grid-cols-[110px_1fr_auto] sm:items-center"><div className="h-28 overflow-hidden rounded-xl bg-[#14172B]"><img src={getGarmentImageSrc(item.garment)} alt={productNames(item.garment)} className="h-full w-full object-cover object-center" /></div><div className="text-start"><h2 className="font-display text-2xl text-white">{productNames(item.garment)}</h2><p className="mt-1 text-sm text-slate-300">{t('color')}: {t(item.color)} · {t('size')}: {item.size}</p><p className="mt-1 text-xs text-slate-400">{item.layers.map((layer) => layer.label).filter(Boolean).join(' · ')}</p><div className="mt-4 flex items-center gap-2"><button type="button" aria-label={t('decreaseQuantity')} onClick={() => setQuantity(item.id, item.quantity - 1)} className="rounded-full border border-purple-500/35 p-1.5 text-slate-200 hover:border-sky-400"><Minus className="h-3.5 w-3.5" /></button><span className="min-w-7 text-center text-sm tabular-nums text-white">{item.quantity}</span><button type="button" aria-label={t('increaseQuantity')} onClick={() => setQuantity(item.id, item.quantity + 1)} className="rounded-full border border-purple-500/35 p-1.5 text-slate-200 hover:border-sky-400"><Plus className="h-3.5 w-3.5" /></button><button type="button" onClick={() => removeItem(item.id)} className="ms-3 inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-rose-400"><Trash2 className="h-3.5 w-3.5" />{t('remove')}</button></div></div><p className="text-start text-sm font-semibold text-sky-300 sm:text-end">{quote ? formatMinorMoney(quote.items.find((line) => line.lineId === item.id)?.lineSubtotalMinor ?? 0, currency) : '—'}</p></li>)}</ul>}
    </div>
    <aside className="h-fit rounded-2xl border border-purple-500/25 bg-[#0E1122] p-6 text-start lg:sticky lg:top-24"><h2 className="font-display text-2xl text-white">{t('orderSummary')}</h2><div className="mt-5 flex items-center justify-between text-sm"><span className="text-slate-400">{t('currency')}</span><div className="flex rounded-full border border-purple-500/30 p-1">{(['USD', 'IQD'] as const).map((code) => <button key={code} type="button" aria-pressed={currency === code} onClick={() => setCurrency(code)} className={`rounded-full px-3 py-1 text-xs font-semibold ${currency === code ? 'bg-gradient-to-r from-violet-600 to-sky-500 text-white' : 'text-slate-300'}`}>{code}</button>)}</div></div><dl className="mt-6 space-y-3 text-sm"><div className="flex justify-between"><dt className="text-slate-400">{t('subtotal')}</dt><dd className="text-slate-100">{quote ? formatMinorMoney(quote.baseTotalMinor + quote.customizationTotalMinor, currency) : '—'}</dd></div><div className="flex justify-between"><dt className="text-slate-400">{t('delivery')}</dt><dd className="text-slate-100">{quote ? formatMinorMoney(quote.deliveryFeeMinor, currency) : '—'}</dd></div><div className="flex justify-between border-t border-purple-500/20 pt-4 text-base font-bold"><dt className="text-white">{t('total')}</dt><dd className="text-sky-300">{loading ? '…' : quote ? formatMinorMoney(quote.totalMinor, currency) : '—'}</dd></div></dl>{quoteError && <p role="alert" className="mt-4 text-sm text-rose-400">{quoteError}</p>}<p className="mt-4 text-xs leading-5 text-slate-400">{t('quoteNote')}</p><Link aria-disabled={items.length === 0 || loading || !quote} href="/checkout" className={`mt-6 inline-flex w-full justify-center rounded-full bg-gradient-to-r from-violet-600 via-purple-600 to-sky-500 px-5 py-3.5 text-sm font-semibold text-white shadow-[0_0_20px_rgba(139,92,246,0.4)] ${items.length === 0 || loading || !quote ? 'pointer-events-none opacity-50' : 'hover:brightness-110'}`}>{t('continueToCheckout')}</Link></aside>
  </section>;
}
