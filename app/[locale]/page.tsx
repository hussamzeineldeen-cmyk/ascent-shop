import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { EmailVerificationGate } from '../../components/EmailVerificationGate';
import { StorefrontHeader } from '../../components/StorefrontHeader';
import { StorefrontProductGrid } from '../../components/StorefrontProductGrid';
import { Link } from '../../i18n/navigation';
import type { Locale } from '../../i18n/routing';
import { getVerifiedCustomerSession } from '../../lib/email-otp';

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const t = await getTranslations('home');
  const catalog = await getTranslations('catalog');
  const session = await getVerifiedCustomerSession();

  return (
    <div className="min-h-screen bg-[#070812] text-slate-100">
      <StorefrontHeader locale={locale as Locale} verifiedEmail={session?.email ?? null} />
      <main className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
        {!session ? (
          <EmailVerificationGate />
        ) : (
          <>
            <section className="relative overflow-hidden border-b border-purple-500/20 py-14 sm:py-20 lg:py-24">
              <div className="absolute -end-16 -top-12 h-80 w-80 rounded-full bg-purple-600/25 blur-3xl" />
              <div className="absolute start-1/4 -bottom-16 h-72 w-72 rounded-full bg-sky-500/20 blur-3xl" />
              <div className="relative grid items-center gap-10 lg:grid-cols-[1.15fr_0.85fr]">
                <div className="text-start">
                  <p className="text-xs font-semibold uppercase tracking-[.22em] text-sky-400">{t('eyebrow')}</p>
                  <h1 className="mt-4 font-display text-5xl font-medium leading-[.98] tracking-tight text-white sm:text-7xl">{t('title')}</h1>
                  <p className="mt-5 max-w-2xl text-base leading-7 text-slate-300 sm:text-lg">{t('description')}</p>
                  <div className="mt-8 flex flex-wrap items-center gap-4">
                    <Link href="/products" className="inline-flex items-center gap-3 rounded-full bg-gradient-to-r from-violet-600 via-purple-600 to-sky-500 px-6 py-3.5 text-sm font-semibold text-white shadow-[0_0_24px_rgba(139,92,246,0.45)] transition hover:brightness-110">{catalog('shopCollection')}<ArrowUpRight className="h-4 w-4" /></Link>
                    <Link href="/customize/hoodie" className="inline-flex items-center gap-2 rounded-full border border-purple-500/35 bg-[#0E1122] px-5 py-3.5 text-sm font-semibold text-sky-300 transition hover:border-sky-400 hover:text-white">{t('atelierNote')}<ArrowDownRight className="h-4 w-4 text-violet-400" /></Link>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 rounded-3xl border border-purple-500/25 bg-[#0E1122]/85 p-4 shadow-[0_0_40px_rgba(56,189,248,0.14)] backdrop-blur">
                  <Link href="/customize/tshirt" className="group overflow-hidden rounded-2xl border border-purple-500/20 bg-[#14172B]">
                    <img src="/images/garments/tshirt.jpg" alt="T-Shirt" className="h-36 w-full object-cover transition duration-500 group-hover:scale-105" />
                  </Link>
                  <Link href="/customize/hoodie" className="group overflow-hidden rounded-2xl border border-purple-500/20 bg-[#14172B]">
                    <img src="/images/garments/hoodie.jpg" alt="Hoodie" className="h-36 w-full object-cover transition duration-500 group-hover:scale-105" />
                  </Link>
                  <Link href="/customize/jacket" className="group overflow-hidden rounded-2xl border border-purple-500/20 bg-[#14172B]">
                    <img src="/images/garments/jacket.jpg" alt="Jacket" className="h-36 w-full object-cover transition duration-500 group-hover:scale-105" />
                  </Link>
                  <Link href="/customize/mug" className="group overflow-hidden rounded-2xl border border-purple-500/20 bg-[#14172B]">
                    <img src="/images/garments/mug.jpg" alt="Mug" className="h-36 w-full object-cover transition duration-500 group-hover:scale-105" />
                  </Link>
                </div>
              </div>
            </section>
            <div className="flex flex-wrap items-end justify-between gap-4 pt-10 text-start">
              <div><p className="text-xs font-semibold uppercase tracking-[.2em] text-violet-400">{catalog('atelierCollection')}</p><h2 className="mt-2 font-display text-4xl font-medium text-white">{catalog('title')}</h2></div>
              <Link href="/products" className="text-sm font-semibold text-sky-300 underline decoration-purple-500/40 underline-offset-4 hover:text-sky-200">{catalog('viewAll')}</Link>
            </div>
            <StorefrontProductGrid />
          </>
        )}
      </main>
    </div>
  );
}
