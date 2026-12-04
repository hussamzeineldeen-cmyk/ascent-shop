'use client';

import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '../i18n/navigation';
import { routing, type Locale } from '../i18n/routing';

export function StorefrontHeader({ locale }: { locale: Locale }) {
  const t = useTranslations('nav');
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-neutral-800/90 bg-[#090A0E]/95 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <Link
            href="/"
            className="font-display text-2xl font-bold tracking-tight text-[#F5F4EE] whitespace-nowrap"
          >
            {t('brand')}
          </Link>

          <nav aria-label="Primary" className="hidden md:flex items-center gap-5 text-sm text-neutral-300">
            <a href="#studio" className="hover:text-amber-300 transition-colors">
              {t('studio')}
            </a>
            <a href="#garment-select" className="hover:text-amber-300 transition-colors">
              {t('catalog')}
            </a>
            <a href="#cod-checkout" className="hover:text-amber-300 transition-colors">
              {t('checkout')}
            </a>
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <nav aria-label="Language" className="hidden sm:flex items-center gap-1.5">
            {routing.locales.map((supportedLocale) => (
              <Link
                key={supportedLocale}
                href="/"
                locale={supportedLocale}
                aria-current={supportedLocale === locale ? 'page' : undefined}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                  supportedLocale === locale
                    ? 'border-amber-400 bg-amber-400/15 text-amber-300'
                    : 'border-neutral-800 text-neutral-400 hover:text-white'
                }`}
              >
                {supportedLocale.toUpperCase()}
              </Link>
            ))}
          </nav>

          <a
            href="/api/health/commerce"
            className="hidden md:inline-flex px-3 py-1.5 text-xs rounded-lg border border-neutral-800 text-neutral-300 hover:border-neutral-600"
          >
            {t('commerceStatus')}
          </a>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? t('closeMenu') : t('menu')}
            className="md:hidden p-2 rounded-lg border border-neutral-800 text-neutral-200 hover:border-amber-400 cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-neutral-800 bg-[#0D0F15] px-4 py-4 space-y-4 text-start">
          <nav aria-label="Mobile" className="flex flex-col gap-3 text-sm font-medium text-neutral-200">
            <a
              href="#studio"
              onClick={() => setMobileOpen(false)}
              className="py-1.5 hover:text-amber-300"
            >
              {t('studio')}
            </a>
            <a
              href="#garment-select"
              onClick={() => setMobileOpen(false)}
              className="py-1.5 hover:text-amber-300"
            >
              {t('catalog')}
            </a>
            <a
              href="#cod-checkout"
              onClick={() => setMobileOpen(false)}
              className="py-1.5 hover:text-amber-300"
            >
              {t('checkout')}
            </a>
            <a
              href="/api/health/commerce"
              className="py-1.5 text-xs text-neutral-400 hover:text-neutral-200"
            >
              {t('commerceStatus')}
            </a>
          </nav>

          <div className="pt-3 border-t border-neutral-800 flex items-center gap-2">
            {routing.locales.map((supportedLocale) => (
              <Link
                key={supportedLocale}
                href="/"
                locale={supportedLocale}
                onClick={() => setMobileOpen(false)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${
                  supportedLocale === locale
                    ? 'border-amber-400 bg-amber-400/15 text-amber-300'
                    : 'border-neutral-800 text-neutral-400'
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
