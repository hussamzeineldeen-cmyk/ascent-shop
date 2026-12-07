import { getTranslations, setRequestLocale } from 'next-intl/server';
import { StorefrontHeader } from '../../../components/StorefrontHeader';
import { CheckoutForm } from '../../../components/CheckoutForm';
import type { Locale } from '../../../i18n/routing';

export default async function CheckoutPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const t = await getTranslations('checkout');
  return <div className="min-h-screen bg-[#070812] text-slate-100"><StorefrontHeader locale={locale as Locale} /><main className="mx-auto max-w-7xl px-4 py-10 sm:px-6"><p className="text-xs font-semibold uppercase tracking-[.2em] text-sky-400">{t('secureCheckout')}</p><h1 className="mt-2 font-display text-5xl font-medium text-white">{t('checkoutTitle')}</h1><p className="mt-3 text-sm text-slate-300">{t('checkoutDescription')}</p><CheckoutForm /></main></div>;
}
