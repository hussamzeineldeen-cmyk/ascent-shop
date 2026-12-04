import { getTranslations, setRequestLocale } from 'next-intl/server';
import { StorefrontHeader } from '../../components/StorefrontHeader';
import { TshirtPocStudio } from '../../components/TshirtPocStudio';
import type { Locale } from '../../i18n/routing';

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = rawLocale as Locale;
  setRequestLocale(locale);
  const t = await getTranslations('home');

  return (
    <div className="min-h-screen bg-[#090A0E] text-[#F5F4EE]">
      <StorefrontHeader locale={locale} />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <section className="pb-6 border-b border-neutral-800/80 text-start">
          <p className="text-xs font-mono-tabular text-amber-400">{t('eyebrow')}</p>
          <h1 className="font-display text-3xl sm:text-5xl font-bold mt-2 tracking-tight">
            {t('title')}
          </h1>
          <p className="text-sm sm:text-base text-neutral-400 mt-2 max-w-2xl">
            {t('description')}
          </p>
        </section>

        <TshirtPocStudio />
      </main>
    </div>
  );
}
