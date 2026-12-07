import { getTranslations, setRequestLocale } from 'next-intl/server';
import { StorefrontHeader } from '../../../components/StorefrontHeader';
import { AdminPanel } from '../../../components/AdminPanel';
import type { Locale } from '../../../i18n/routing';

export default async function AdminRoute({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const t = await getTranslations('nav');

  return (
    <div className="min-h-screen bg-[#070812] text-slate-100">
      <StorefrontHeader locale={locale as Locale} />
      <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-400">
          Ascent Atelier · Control Center
        </p>
        <h1 className="mt-2 font-display text-5xl font-medium text-white">{t('admin')}</h1>
        <AdminPanel />
      </main>
    </div>
  );
}
