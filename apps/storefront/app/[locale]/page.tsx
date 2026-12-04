import { getTranslations, setRequestLocale } from 'next-intl/server';
import { TshirtPocStudio } from '../../components/TshirtPocStudio';
import { Link } from '../../i18n/navigation';
import { routing, type Locale } from '../../i18n/routing';

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const t = useTranslationsSafe(await getTranslations('home'));

  return (
    <main className="min-h-screen bg-[#090A0E] text-neutral-100 px-4 sm:px-8 py-8">
      <div className="max-w-6xl mx-auto">
        <header className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-neutral-800">
          <div>
            <p className="text-xs font-mono text-amber-400">{t('eyebrow')}</p>
            <h1 className="text-2xl sm:text-3xl font-bold mt-1">{t('title')}</h1>
            <p className="text-sm text-neutral-400 mt-1">{t('description')}</p>
          </div>
          <nav aria-label="Language" className="flex items-center gap-2">
            {routing.locales.map((supportedLocale) => (
              <Link
                key={supportedLocale}
                href="/"
                locale={supportedLocale}
                aria-current={supportedLocale === locale ? 'page' : undefined}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${
                  supportedLocale === locale
                    ? 'border-amber-400 bg-amber-400/15 text-amber-300'
                    : 'border-neutral-800 text-neutral-400 hover:text-white'
                }`}
              >
                {supportedLocale.toUpperCase()}
              </Link>
            ))}
            <a
              href="/api/health/commerce"
              className="ms-2 px-3 py-1.5 text-xs rounded-lg border border-neutral-800 text-neutral-300 hover:border-neutral-600"
            >
              {t('commerceStatus')}
            </a>
          </nav>
        </header>

        <TshirtPocStudio />
      </div>
    </main>
  );
}

function useTranslationsSafe(t: Awaited<ReturnType<typeof getTranslations>>) {
  return t;
}
