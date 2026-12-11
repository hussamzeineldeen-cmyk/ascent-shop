import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { GARMENT_MODEL_REGISTRY, type GarmentTypeId } from '@ascent/garment-engine';
import { StorefrontHeader } from '../../../../components/StorefrontHeader';
import { getGarmentImageSrc } from '../../../../lib/garment-images';
import { Link } from '../../../../i18n/navigation';
import type { Locale } from '../../../../i18n/routing';

export default async function ProductPage({ params }: { params: Promise<{ locale: string; garment: string }> }) {
  const { locale, garment: rawGarment } = await params;
  setRequestLocale(locale as Locale);
  if (!Object.hasOwn(GARMENT_MODEL_REGISTRY, rawGarment)) notFound();
  const garment = rawGarment as GarmentTypeId;
  const t = await getTranslations('catalog');
  const g = await getTranslations('poc.garments');
  const model = GARMENT_MODEL_REGISTRY[garment];
  return <div className="min-h-screen bg-[#070812] text-slate-100"><StorefrontHeader locale={locale as Locale} /><main className="mx-auto max-w-7xl px-4 py-8 sm:px-6"><Link href="/products" className="inline-flex items-center gap-2 text-sm text-sky-300 hover:text-white"><ArrowLeft className="h-4 w-4" />{t('backToCollection')}</Link><div className="mt-7 grid gap-10 lg:grid-cols-[1.1fr_.9fr]"><div className="relative aspect-[4/3] min-h-[420px] overflow-hidden rounded-[2rem] border border-purple-500/25 bg-[#14172B]"><img src={getGarmentImageSrc(garment)} alt={g(garment)} className="h-full w-full object-cover object-center" /></div><section className="self-center text-start"><p className="text-xs font-semibold uppercase tracking-[.2em] text-violet-400">{t('atelierCollection')}</p><h1 className="mt-3 font-display text-5xl font-medium text-white">{g(garment)}</h1><p className="mt-4 text-sm font-medium text-sky-300">{t('from')} ${Math.round(model.basePriceUsdCents / 100)}</p><p className="mt-6 max-w-xl leading-7 text-slate-300">{t('productDescription')}</p><ul className="mt-7 space-y-3 border-y border-purple-500/20 py-5 text-sm text-slate-200"><li>• {t('madeToOrder')}</li><li>• {t('customPrints')}</li><li>• {t('codAvailable')}</li></ul><p className="mt-6 text-sm text-slate-400">{t('sizeAvailable')}: {model.availableSizes.join(' · ')}</p><Link href={`/customize/${garment}`} className="mt-8 inline-flex items-center gap-3 rounded-full bg-gradient-to-r from-violet-600 via-purple-600 to-sky-500 px-6 py-3.5 text-sm font-semibold text-white shadow-[0_0_24px_rgba(139,92,246,0.45)] transition hover:brightness-110">{t('customizePiece')}<ArrowUpRight className="h-4 w-4" /></Link></section></div></main></div>;
}
