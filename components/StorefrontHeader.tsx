'use client';

import { useState } from 'react';
import { LogOut, Menu, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link, useRouter } from '../i18n/navigation';
import { routing, type Locale } from '../i18n/routing';
import { useCart } from './CartProvider';

export function StorefrontHeader({
  locale,
  verifiedEmail,
}: {
  locale: Locale;
  verifiedEmail?: string | null;
}) {
  const t = useTranslations('nav');
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { items } = useCart();
  const cartCount = items.reduce((sum, item) => sum + item.quantity, 0);

  const handleSignOut = async () => {
    await fetch('/api/ascent/auth/session', { method: 'DELETE' });
    router.refresh();
  };

  return (
    <header className="sticky top-0 z-40 border-b border-purple-500/20 bg-[#070812]/90 text-slate-100 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <Link
            href="/"
            className="font-display text-2xl font-bold tracking-tight bg-gradient-to-r from-violet-400 via-fuchsia-400 to-sky-400 bg-clip-text text-transparent whitespace-nowrap"
          >
            {t('brand')}
          </Link>

          <nav aria-label="Primary" className="hidden md:flex items-center gap-4 lg:gap-5 text-sm text-slate-300 whitespace-nowrap">
            <Link href="/products" className="hover:text-sky-300 transition-colors">
              {t('catalog')}
            </Link>
            <Link href="/customize/tshirt" className="hover:text-violet-300 transition-colors">{t('studio')}</Link>
            <Link href="/admin" className="hover:text-sky-300 transition-colors">{t('admin')}</Link>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event('ascent:replay-intro'))}
              className="text-xs font-medium text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              Intro
            </button>
          </nav>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <nav aria-label="Language" className="hidden sm:flex items-center gap-1">
            {routing.locales.map((supportedLocale) => (
              <Link
                key={supportedLocale}
                href="/"
                locale={supportedLocale}
                aria-current={supportedLocale === locale ? 'page' : undefined}
                className={`px-2 py-1 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                  supportedLocale === locale
                    ? 'border-sky-400/70 bg-gradient-to-r from-violet-600 to-sky-500 text-white shadow-[0_0_14px_rgba(56,189,248,0.35)]'
                    : 'border-purple-500/25 text-slate-300 hover:border-sky-400/50 hover:text-white'
                }`}
              >
                {supportedLocale.toUpperCase()}
              </Link>
            ))}
          </nav>

          <Link href="/cart" aria-label={`${t('cart')} (${cartCount})`} className="relative inline-flex items-center whitespace-nowrap rounded-full border border-purple-500/35 bg-[#0E1122] px-3 py-1.5 text-xs sm:text-sm font-semibold text-slate-100 hover:border-sky-400">
            {t('cart')}<span className="ms-1.5 inline-flex min-w-5 justify-center rounded-full bg-gradient-to-r from-violet-600 to-sky-500 px-1.5 text-xs text-white">{cartCount}</span>
          </Link>

          {verifiedEmail && (
            <button
              type="button"
              onClick={() => void handleSignOut()}
              title={verifiedEmail}
              className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-lg border border-purple-500/25 text-sky-300 hover:border-rose-400/60 hover:text-rose-200 cursor-pointer"
            >
              <span className="max-w-[115px] truncate">{verifiedEmail}</span>
              <LogOut className="h-3.5 w-3.5 shrink-0" />
            </button>
          )}

          <a
            href="/api/health/commerce"
            className="hidden xl:inline-flex whitespace-nowrap px-3 py-1.5 text-xs rounded-lg border border-purple-500/25 text-slate-300 hover:border-sky-400/50 hover:text-white"
          >
            {t('commerceStatus')}
          </a>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? t('closeMenu') : t('menu')}
            className="md:hidden p-2 rounded-lg border border-purple-500/30 text-slate-200 hover:border-sky-400 cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-purple-500/20 bg-[#0B0D1C] px-4 py-4 space-y-4 text-start">
          <nav aria-label="Mobile" className="flex flex-col gap-3 text-sm font-medium text-slate-200">
            <Link
              href="/products"
              onClick={() => setMobileOpen(false)}
              className="py-1.5 hover:text-sky-300"
            >
              {t('catalog')}
            </Link>
            <Link
              href="/customize/tshirt"
              onClick={() => setMobileOpen(false)}
              className="py-1.5 hover:text-violet-300"
            >
              {t('studio')}
            </Link>
            <Link
              href="/admin"
              onClick={() => setMobileOpen(false)}
              className="py-1.5 hover:text-sky-300"
            >
              {t('admin')}
            </Link>
            <Link href="/cart" onClick={() => setMobileOpen(false)} className="py-1.5 hover:text-stone-950">{t('cart')} ({cartCount})</Link>
            <a
              href="/api/health/commerce"
              className="py-1.5 text-xs text-stone-500 hover:text-stone-900"
            >
              {t('commerceStatus')}
            </a>
          </nav>

          <div className="pt-3 border-t border-stone-200 flex items-center gap-2">
            {routing.locales.map((supportedLocale) => (
              <Link
                key={supportedLocale}
                href="/"
                locale={supportedLocale}
                onClick={() => setMobileOpen(false)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${
                  supportedLocale === locale
                    ? 'border-stone-900 bg-stone-900 text-white'
                    : 'border-stone-300 text-stone-600'
                }`}
              >
                {supportedLocale.toUpperCase()}
              </Link>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}
