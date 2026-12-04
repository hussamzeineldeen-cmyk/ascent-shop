'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import {
  calculateCustomizedOrderMinor,
  convertUsdCentsToCurrencyMinor,
  formatMinorMoney,
  type CurrencyCode,
  type DesignSizeTier,
  type PricedLayerInput,
} from '@ascent/pricing';

const POC_EXCHANGE_RATE = { iqdPerUsd: 1310, iqdRoundingStep: 250 };
const POC_BASE_USD_CENTS = 1000;
const POC_DELIVERY_USD_CENTS = 300;

const POC_DESIGNS = [
  { id: 'ascent-03', label: '#03 Crowned Lion Crest' },
  { id: 'ascent-10', label: '#10 Apex Triangle A' },
  { id: 'ascent-41', label: '#41 Monochrome Marble David' },
] as const;

export function TshirtPocStudio() {
  const t = useTranslations('poc');

  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [color, setColor] = useState<'black' | 'white'>('black');
  const [size, setSize] = useState<'S' | 'M' | 'L' | 'XL'>('M');
  const [designId, setDesignId] = useState<string>(POC_DESIGNS[0].id);
  const [designTier, setDesignTier] = useState<DesignSizeTier>('medium');
  const [customName, setCustomName] = useState('');
  const [quantity, setQuantity] = useState(1);

  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [governorate, setGovernorate] = useState('Erbil');
  const [city, setCity] = useState('Erbil');
  const [streetAddress, setStreetAddress] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<{
    medusaOrderId: string;
    snapshotId: string;
    totalFormatted: string;
  } | null>(null);

  const layers: PricedLayerInput[] = useMemo(() => {
    const selectedDesign = POC_DESIGNS.find((d) => d.id === designId) ?? POC_DESIGNS[0];
    const list: PricedLayerInput[] = [
      {
        id: 'poc_front_design',
        kind: 'design',
        side: 'front',
        sizeTier: designTier,
        label: selectedDesign.label,
      },
    ];
    if (customName.trim()) {
      list.push({
        id: 'poc_front_name',
        kind: 'custom_name',
        side: 'front',
        sizeTier: 'small',
        label: customName.trim().slice(0, 24),
      });
    }
    return list;
  }, [designId, designTier, customName]);

  const deliveryFeeMinor = useMemo(
    () => convertUsdCentsToCurrencyMinor(POC_DELIVERY_USD_CENTS, currency, POC_EXCHANGE_RATE),
    [currency],
  );

  const pricing = useMemo(
    () =>
      calculateCustomizedOrderMinor({
        currency,
        exchangeRate: POC_EXCHANGE_RATE,
        deliveryFeeMinor,
        lines: [
          {
            lineId: 'poc_line_1',
            productId: 'prod_ascent_tshirt_poc',
            variantId: `var_tshirt_${color}_${size.toLowerCase()}`,
            basePriceUsdCents: POC_BASE_USD_CENTS,
            quantity,
            layers,
          },
        ],
      }),
    [currency, deliveryFeeMinor, color, size, quantity, layers],
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/ascent/poc-orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currency,
          color,
          size,
          quantity,
          layers,
          customerName,
          customerEmail,
          phone,
          governorate,
          city,
          streetAddress,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        order?: {
          medusaOrderId: string;
          snapshotId: string;
          pricing: { totalMinor: number; currency: CurrencyCode };
        };
      };
      if (!res.ok || !data.ok || !data.order) {
        throw new Error(data.error || `Order failed (${res.status})`);
      }
      setConfirmed({
        medusaOrderId: data.order.medusaOrderId,
        snapshotId: data.order.snapshotId,
        totalFormatted: formatMinorMoney(
          data.order.pricing.totalMinor,
          data.order.pricing.currency,
        ),
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to place COD order.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-8">
      <div className="lg:col-span-6 rounded-2xl border border-neutral-800 bg-neutral-950 p-6 space-y-5 text-start">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-xl font-semibold text-white">{t('productTitle')}</h2>
          <div className="inline-flex rounded-lg border border-neutral-800 p-1 bg-neutral-900">
            {(['USD', 'IQD'] as const).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setCurrency(code)}
                className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                  currency === code
                    ? 'bg-amber-400 text-neutral-950'
                    : 'text-neutral-300 hover:text-white'
                }`}
              >
                {code}
              </button>
            ))}
          </div>
        </div>

        <div
          className={`aspect-[4/3] rounded-xl border border-neutral-800 flex flex-col items-center justify-center p-6 ${
            color === 'black' ? 'bg-neutral-900 text-amber-300' : 'bg-stone-100 text-neutral-900'
          }`}
        >
          <span className="text-xs uppercase tracking-widest opacity-70">
            {color === 'black' ? t('black') : t('white')} · {size}
          </span>
          <p className="mt-3 text-lg font-bold">
            {POC_DESIGNS.find((d) => d.id === designId)?.label}
          </p>
          {customName.trim() && (
            <p className="mt-2 text-sm font-mono tracking-widest">{customName.trim()}</p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <span className="block text-xs text-neutral-400 mb-1.5">{t('colorLabel')}</span>
            <div className="flex gap-2">
              {(['black', 'white'] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`flex-1 py-2 text-xs font-medium rounded-lg border cursor-pointer ${
                    color === c
                      ? 'border-amber-400 bg-amber-400/10 text-amber-300'
                      : 'border-neutral-800 text-neutral-300'
                  }`}
                >
                  {c === 'black' ? t('black') : t('white')}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block text-xs text-neutral-400 mb-1.5">{t('sizeLabel')}</span>
            <div className="flex gap-1.5">
              {(['S', 'M', 'L', 'XL'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSize(s)}
                  className={`flex-1 py-2 text-xs font-medium rounded-lg border cursor-pointer ${
                    size === s
                      ? 'border-blue-500 bg-blue-600 text-white'
                      : 'border-neutral-800 text-neutral-300'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block">
            <span className="block text-xs text-neutral-400 mb-1.5">{t('designLabel')}</span>
            <select
              value={designId}
              onChange={(e) => setDesignId(e.target.value)}
              className="w-full rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm text-white"
            >
              {POC_DESIGNS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="block text-xs text-neutral-400 mb-1.5">{t('tierLabel')}</span>
            <select
              value={designTier}
              onChange={(e) => setDesignTier(e.target.value as DesignSizeTier)}
              className="w-full rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm text-white"
            >
              <option value="small">{t('tierSmall')}</option>
              <option value="medium">{t('tierMedium')}</option>
              <option value="large">{t('tierLarge')}</option>
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block">
            <span className="block text-xs text-neutral-400 mb-1.5">{t('customNameLabel')}</span>
            <input
              type="text"
              maxLength={24}
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder={t('customNamePlaceholder')}
              className="w-full rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm text-white"
            />
          </label>

          <label className="block">
            <span className="block text-xs text-neutral-400 mb-1.5">{t('quantityLabel')}</span>
            <input
              type="number"
              min={1}
              max={500}
              value={quantity}
              onChange={(e) => setQuantity(Math.max(1, Math.min(500, Number(e.target.value) || 1)))}
              className="w-full rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm text-white"
            />
          </label>
        </div>

        <div className="rounded-xl border border-neutral-800 bg-neutral-900/70 p-4 space-y-2 text-sm">
          <div className="flex justify-between text-neutral-300">
            <span>{t('basePrice')}</span>
            <span className="font-mono">{formatMinorMoney(pricing.baseTotalMinor, currency)}</span>
          </div>
          <div className="flex justify-between text-neutral-300">
            <span>{t('customizationPrice')}</span>
            <span className="font-mono">
              +{formatMinorMoney(pricing.customizationTotalMinor, currency)}
            </span>
          </div>
          <div className="flex justify-between text-neutral-300">
            <span>{t('deliveryPrice')}</span>
            <span className="font-mono">+{formatMinorMoney(pricing.deliveryFeeMinor, currency)}</span>
          </div>
          <div className="flex justify-between pt-2 border-t border-neutral-800 font-bold text-amber-300">
            <span>{t('totalPrice')}</span>
            <span className="font-mono">{formatMinorMoney(pricing.totalMinor, currency)}</span>
          </div>
        </div>
      </div>

      <div className="lg:col-span-6 rounded-2xl border border-neutral-800 bg-neutral-950 p-6 text-start">
        <h2 className="text-xl font-semibold text-white mb-4">{t('checkoutTitle')}</h2>

        {confirmed ? (
          <div className="rounded-xl border border-emerald-700/60 bg-emerald-950/50 p-5 space-y-2 text-sm text-emerald-100">
            <p className="font-bold text-base">{t('orderConfirmed')}</p>
            <p>
              {t('orderIdLabel')}: <span className="font-mono">{confirmed.medusaOrderId}</span>
            </p>
            <p>
              {t('snapshotIdLabel')}: <span className="font-mono">{confirmed.snapshotId}</span>
            </p>
            <p className="font-mono font-bold text-amber-300">{confirmed.totalFormatted}</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {errorMsg && (
              <div className="rounded-lg border border-red-700/70 bg-red-950/50 p-3 text-xs text-red-200">
                {errorMsg}
              </div>
            )}

            <label className="block">
              <span className="block text-xs text-neutral-400 mb-1">{t('nameLabel')}</span>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm text-white"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block">
                <span className="block text-xs text-neutral-400 mb-1">{t('emailLabel')}</span>
                <input
                  type="email"
                  required
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  className="w-full rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm text-white"
                />
              </label>
              <label className="block">
                <span className="block text-xs text-neutral-400 mb-1">{t('phoneLabel')}</span>
                <input
                  type="tel"
                  required
                  placeholder="+964 750 829 2450"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm text-white"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block">
                <span className="block text-xs text-neutral-400 mb-1">{t('governorateLabel')}</span>
                <input
                  type="text"
                  required
                  value={governorate}
                  onChange={(e) => setGovernorate(e.target.value)}
                  className="w-full rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm text-white"
                />
              </label>
              <label className="block">
                <span className="block text-xs text-neutral-400 mb-1">{t('cityLabel')}</span>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm text-white"
                />
              </label>
            </div>

            <label className="block">
              <span className="block text-xs text-neutral-400 mb-1">{t('addressLabel')}</span>
              <input
                type="text"
                required
                value={streetAddress}
                onChange={(e) => setStreetAddress(e.target.value)}
                className="w-full rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm text-white"
              />
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-sm font-semibold text-white disabled:opacity-60 cursor-pointer"
            >
              {submitting ? t('submitting') : t('submitOrder')}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
