import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { GARMENT_MODEL_REGISTRY, type GarmentTypeId } from '../../../../lib/garment-engine/index';
import { StorefrontHeader } from '../../../../components/StorefrontHeader';
import { TshirtPocStudio } from '../../../../components/TshirtPocStudio';
import { Link } from '../../../../i18n/navigation';
import type { Locale } from '../../../../i18n/routing';

export default async function CustomizePage({ params }: { params: Promise<{ locale: string; garment: string }> }) {
  const { locale, garment: rawGarment } = await params;
  setRequestLocale(locale as Locale);
  if (!Object.hasOwn(GARMENT_MODEL_REGISTRY, rawGarment)) notFound();
  const t = await getTranslations('catalog');
  return <div className="min-h-screen bg-[#070812] text-slate-100"><StorefrontHeader locale={locale as Locale} /><main className="mx-auto max-w-7xl px-4 py-7 pb-28 sm:px-6 lg:pb-7"><div className="mb-6 text-start"><Link href={`/products/${rawGarment}`} className="text-sm text-sky-300 underline underline-offset-4 hover:text-white">{t('backToProduct')}</Link><h1 className="mt-3 font-display text-4xl font-medium text-white">{t('customizerTitle')}</h1><p className="mt-2 text-sm text-slate-300">{t('customizerDescription')}</p></div><TshirtPocStudio initialGarment={rawGarment as GarmentTypeId} /></main></div>;
}
