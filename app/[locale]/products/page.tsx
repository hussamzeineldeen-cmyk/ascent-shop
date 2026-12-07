import { getTranslations, setRequestLocale } from 'next-intl/server';
import { StorefrontHeader } from '../../../components/StorefrontHeader';
import { StorefrontProductGrid } from '../../../components/StorefrontProductGrid';
import type { Locale } from '../../../i18n/routing';

export default async function ProductsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const t = await getTranslations('catalog');
  return <div className="min-h-screen bg-[#070812] text-slate-100"><StorefrontHeader locale={locale as Locale} /><main className="mx-auto max-w-7xl px-4 py-12 sm:px-6"><p className="text-xs font-semibold uppercase tracking-[.2em] text-sky-400">{t('atelierCollection')}</p><h1 className="mt-3 font-display text-5xl font-medium text-white">{t('title')}</h1><p className="mt-4 max-w-2xl text-slate-300">{t('description')}</p><StorefrontProductGrid /></main></div>;
}
