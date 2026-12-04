import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '../../i18n/navigation';
import { routing, type Locale } from '../../i18n/routing';

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const t = await getTranslations('home');

  return (
    <main>
      <nav aria-label="Language">
        {routing.locales.map((supportedLocale) => (
          <Link
            key={supportedLocale}
            href="/"
            locale={supportedLocale}
            aria-current={supportedLocale === locale ? 'page' : undefined}
          >
            {supportedLocale.toUpperCase()}
          </Link>
        ))}
      </nav>
      <section>
        <p>{t('eyebrow')}</p>
        <h1>{t('title')}</h1>
        <p>{t('description')}</p>
        <p>{t('commerceStatus')}: <a href="/api/health/commerce">check</a></p>
      </section>
    </main>
  );
}
