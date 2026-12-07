import { ArrowUpRight } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { GARMENT_MODEL_REGISTRY, type GarmentTypeId } from '../lib/garment-engine/index';
import { Link } from '../i18n/navigation';

export async function StorefrontProductGrid() {
  const t = await getTranslations('catalog');
  const garmentNames = await getTranslations('poc.garments');
  const garmentIds = Object.keys(GARMENT_MODEL_REGISTRY) as GarmentTypeId[];

  return (
    <section aria-label={t('title')} className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {garmentIds.map((garment, index) => (
        <article key={garment} className="group overflow-hidden rounded-[1.6rem] border border-purple-500/20 bg-[#0E1122] shadow-[0_12px_35px_rgba(15,23,42,0.45)] transition hover:-translate-y-1 hover:border-sky-400/60 hover:shadow-[0_0_28px_rgba(56,189,248,0.22)]">
          <Link href={`/products/${garment}`} className="block focus-visible:outline-offset-[-4px]">
            <div className="relative h-64 overflow-hidden bg-[#14172B]">
              <img
                src={`/images/garments/${garment}.jpg`}
                alt={garmentNames(garment)}
                loading={index < 3 ? 'eager' : 'lazy'}
                className="h-full w-full object-cover object-center transition duration-500 group-hover:scale-105"
              />
              <span className="absolute start-5 top-5 rounded-full border border-purple-400/35 bg-[#070812]/80 px-3 py-1 text-[10px] font-semibold uppercase tracking-[.18em] text-sky-300 backdrop-blur-sm">{t('madeForYou')}</span>
              <ArrowUpRight aria-hidden="true" className="absolute end-5 top-5 h-5 w-5 text-slate-900/80 transition group-hover:-translate-y-1 group-hover:translate-x-1" />
            </div>
            <div className="p-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium uppercase tracking-[.16em] text-violet-400">{t('atelierCollection')}</p>
                  <h2 className="mt-2 font-display text-2xl font-semibold text-white">{garmentNames(garment)}</h2>
                </div>
                <span className="mt-1 text-xs font-medium text-sky-300">{t('from')} ${((GARMENT_MODEL_REGISTRY[garment].basePriceUsdCents) / 100).toFixed(0)}</span>
              </div>
              <p className="mt-3 text-sm leading-6 text-slate-300">{t('cardDescription')}</p>
              <span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-sky-300 group-hover:text-violet-300">{t('viewPiece')}<ArrowUpRight aria-hidden="true" className="h-4 w-4" /></span>
            </div>
          </Link>
        </article>
      ))}
    </section>
  );
}
