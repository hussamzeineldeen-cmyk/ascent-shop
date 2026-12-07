import { Check } from 'lucide-react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { StorefrontHeader } from '../../../../components/StorefrontHeader';
import { Link } from '../../../../i18n/navigation';
import type { Locale } from '../../../../i18n/routing';

export default async function OrderConfirmationPage({ params, searchParams }: { params: Promise<{ locale: string; orderId: string }>; searchParams: Promise<{ currency?: string; total?: string }> }) {
  const [{ locale, orderId }, query] = await Promise.all([params, searchParams]);
  setRequestLocale(locale as Locale);
  const t = await getTranslations('checkout');
  const currency = query.currency === 'IQD' ? 'IQD' : 'USD';
  const minor = Number(query.total);
  const total = Number.isFinite(minor) ? new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: currency === 'IQD' ? 0 : 2 }).format(minor / (currency === 'IQD' ? 1 : 100)) : null;
  return <div className="min-h-screen bg-[#070812] text-slate-100"><StorefrontHeader locale={locale as Locale} /><main className="mx-auto max-w-3xl px-4 py-20 text-center sm:px-6"><span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-sky-400/40 bg-violet-500/20 text-sky-300 shadow-[0_0_24px_rgba(56,189,248,0.3)]"><Check className="h-8 w-8" /></span><p className="mt-7 text-xs font-semibold uppercase tracking-[.2em] text-sky-400">{t('orderReceived')}</p><h1 className="mt-3 font-display text-5xl font-medium text-white">{t('thankYou')}</h1><p className="mx-auto mt-4 max-w-xl text-slate-300">{t('confirmationMessage')}</p><div className="mx-auto mt-8 max-w-lg rounded-2xl border border-purple-500/25 bg-[#0E1122] p-6 text-start"><p className="text-sm text-slate-400">{t('orderReference')}</p><p className="mt-1 break-all font-mono text-sm text-sky-300">{orderId}</p>{total && <p className="mt-4 flex justify-between border-t border-purple-500/20 pt-4 font-semibold text-white"><span>{t('total')}</span><span>{total}</span></p>}</div><Link href="/products" className="mt-8 inline-flex rounded-full bg-gradient-to-r from-violet-600 via-purple-600 to-sky-500 px-6 py-3.5 text-sm font-semibold text-white shadow-[0_0_24px_rgba(139,92,246,0.45)] hover:brightness-110">{t('continueShopping')}</Link></main></div>;
}
