'use client';

import { useMemo, useState, type FormEvent } from 'react';
import dynamic from 'next/dynamic';
import { RotateCcw, RotateCw, Sun, Wind } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
  GARMENT_MODEL_REGISTRY,
  getSupportedPrintSides,
  type GarmentLayerVisual,
  type GarmentSizeId,
  type GarmentTypeId,
  type PrintSideId,
  type StageLightingMood,
  type WindMode,
} from '@ascent/garment-engine';
import {
  calculateCustomizedOrderMinor,
  convertUsdCentsToCurrencyMinor,
  formatMinorMoney,
  type CurrencyCode,
  type DesignSizeTier,
  type PricedLayerInput,
} from '@ascent/pricing';

const GarmentStage3D = dynamic(
  () => import('./GarmentStage3D').then((m) => m.GarmentStage3D),
  { ssr: false },
);

const POC_EXCHANGE_RATE = { iqdPerUsd: 1310, iqdRoundingStep: 250 };
const POC_DELIVERY_USD_CENTS = 300;

const POC_DESIGNS = [
  { id: 'ascent-03', label: '#03 Crowned Lion Crest' },
  { id: 'ascent-10', label: '#10 Apex Triangle A' },
  { id: 'ascent-41', label: '#41 Monochrome Marble David' },
] as const;

const GARMENT_IDS = Object.keys(GARMENT_MODEL_REGISTRY) as GarmentTypeId[];

export function TshirtPocStudio() {
  const t = useTranslations('poc');

  const [garment, setGarment] = useState<GarmentTypeId>('tshirt');
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [color, setColor] = useState<'black' | 'white'>('black');
  const [size, setSize] = useState<GarmentSizeId>('M');
  const [activeSide, setActiveSide] = useState<PrintSideId>('front');
  const [designId, setDesignId] = useState<string>(POC_DESIGNS[0].id);
  const [designTier, setDesignTier] = useState<DesignSizeTier>('medium');
  const [customName, setCustomName] = useState('');
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0.12);
  const [rotationDeg, setRotationDeg] = useState(0);
  const [quantity, setQuantity] = useState(1);

  const [lightingMood, setLightingMood] = useState<StageLightingMood>('obsidian_rim');
  const [windMode, setWindMode] = useState<WindMode>('breeze');
  const [autoSpin, setAutoSpin] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);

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

  const modelDef = GARMENT_MODEL_REGISTRY[garment];
  const supportedSides = useMemo(() => getSupportedPrintSides(garment), [garment]);

  const handleSelectGarment = (nextGarment: GarmentTypeId) => {
    setGarment(nextGarment);
    const nextDef = GARMENT_MODEL_REGISTRY[nextGarment];
    if (!nextDef.availableSizes.includes(size)) {
      setSize(nextDef.availableSizes[0] ?? 'M');
    }
    const nextSides = getSupportedPrintSides(nextGarment);
    if (!nextSides.includes(activeSide)) {
      setActiveSide('front');
    }
  };

  const visualLayers: GarmentLayerVisual[] = useMemo(() => {
    const selectedDesign = POC_DESIGNS.find((d) => d.id === designId) ?? POC_DESIGNS[0];
    const scale = designTier === 'small' ? 0.58 : designTier === 'large' ? 1.12 : 0.85;
    const list: GarmentLayerVisual[] = [
      {
        id: 'poc_design_layer',
        side: activeSide,
        kind: 'design',
        label: selectedDesign.label,
        x: offsetX,
        y: offsetY,
        scale,
        rotationDeg,
      },
    ];
    if (customName.trim()) {
      list.push({
        id: 'poc_name_layer',
        side: activeSide,
        kind: 'custom_name',
        label: customName.trim().slice(0, 24),
        customText: customName.trim().slice(0, 24),
        x: offsetX,
        y: Math.max(-0.85, offsetY - 0.55),
        scale: 0.72,
        rotationDeg: 0,
      });
    }
    return list;
  }, [designId, designTier, activeSide, offsetX, offsetY, rotationDeg, customName]);

  const pricedLayers: PricedLayerInput[] = useMemo(
    () =>
      visualLayers.map((l) => ({
        id: l.id,
        kind: l.kind,
        side: l.side,
        sizeTier: l.kind === 'custom_name' ? 'small' : designTier,
        label: l.label,
      })),
    [visualLayers, designTier],
  );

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
            productId: `prod_ascent_${garment}`,
            variantId: `var_${garment}_${color}_${size.toLowerCase()}`,
            basePriceUsdCents: modelDef.basePriceUsdCents,
            quantity,
            layers: pricedLayers,
          },
        ],
      }),
    [currency, deliveryFeeMinor, garment, color, size, modelDef.basePriceUsdCents, quantity, pricedLayers],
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
          size: size === 'OS' || size === 'XS' || size === 'XXL' ? 'M' : size,
          quantity,
          layers: pricedLayers,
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
    <div id="studio" className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-6">
      {/* Left: Interactive 3D Viewport + Studio Controls */}
      <div className="lg:col-span-7 rounded-2xl border border-neutral-800 bg-neutral-950 p-4 sm:p-6 space-y-5 text-start">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-bold text-white">{t('productTitle')}</h2>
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

        <GarmentStage3D
          garment={garment}
          color={color}
          size={size}
          activeSide={activeSide}
          layers={visualLayers}
          lightingMood={lightingMood}
          windMode={windMode}
          autoSpin={autoSpin}
          resetSignal={resetSignal}
          fallbackLabel={t('webglFallback')}
        />

        {/* Stage Toolbar: Lighting, Wind, Spin, Reset */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setLightingMood((prev) =>
                  prev === 'obsidian_rim'
                    ? 'gallery_daylight'
                    : prev === 'gallery_daylight'
                      ? 'warm_editorial'
                      : 'obsidian_rim',
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border border-neutral-800 bg-neutral-900 text-neutral-200 hover:border-amber-400 cursor-pointer"
            >
              <Sun className="w-3.5 h-3.5 text-amber-400" />
              <span>{t(`lighting.${lightingMood}`)}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setWindMode((prev) =>
                  prev === 'breeze' ? 'runway' : prev === 'runway' ? 'still' : 'breeze',
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border border-neutral-800 bg-neutral-900 text-neutral-200 hover:border-amber-400 cursor-pointer"
            >
              <Wind className="w-3.5 h-3.5 text-sky-400" />
              <span>{t(`wind.${windMode}`)}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAutoSpin((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border cursor-pointer ${
                autoSpin
                  ? 'border-amber-400 bg-amber-400/15 text-amber-300'
                  : 'border-neutral-800 bg-neutral-900 text-neutral-300'
              }`}
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>{t('autoSpin')}</span>
            </button>
            <button
              type="button"
              onClick={() => setResetSignal((n) => n + 1)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border border-neutral-800 bg-neutral-900 text-neutral-300 hover:text-white cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t('resetCamera')}</span>
            </button>
          </div>
        </div>

        {/* Garment Model Picker */}
        <div id="garment-select">
          <span className="block text-xs text-neutral-400 mb-2">{t('garmentLabel')}</span>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
            {GARMENT_IDS.map((gId) => (
              <button
                key={gId}
                type="button"
                onClick={() => handleSelectGarment(gId)}
                className={`px-2.5 py-2 text-xs font-medium rounded-lg border text-center cursor-pointer transition-colors ${
                  garment === gId
                    ? 'border-amber-400 bg-amber-400/15 text-amber-300'
                    : 'border-neutral-800 bg-neutral-900/60 text-neutral-300 hover:border-neutral-700'
                }`}
              >
                {t(`garments.${gId}`)}
              </button>
            ))}
          </div>
        </div>

        {/* Print Zone + Color + Size */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <span className="block text-xs text-neutral-400 mb-1.5">{t('zoneLabel')}</span>
            <div className="flex flex-wrap gap-1.5">
              {supportedSides.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setActiveSide(s)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                    activeSide === s
                      ? 'border-blue-500 bg-blue-600 text-white'
                      : 'border-neutral-800 text-neutral-300'
                  }`}
                >
                  {t(`zones.${s}`)}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block text-xs text-neutral-400 mb-1.5">{t('colorLabel')}</span>
            <div className="flex gap-2">
              {(['black', 'white'] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`flex-1 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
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
            <div className="flex flex-wrap gap-1">
              {modelDef.availableSizes.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSize(s)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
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

        {/* Design & Placement Controls */}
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

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <label className="block">
            <span className="block text-xs text-neutral-400 mb-1">{t('positionX')}</span>
            <input
              type="range"
              min={-0.65}
              max={0.65}
              step={0.05}
              value={offsetX}
              onChange={(e) => setOffsetX(parseFloat(e.target.value))}
              className="w-full accent-amber-400"
            />
          </label>
          <label className="block">
            <span className="block text-xs text-neutral-400 mb-1">{t('positionY')}</span>
            <input
              type="range"
              min={-0.65}
              max={0.65}
              step={0.05}
              value={offsetY}
              onChange={(e) => setOffsetY(parseFloat(e.target.value))}
              className="w-full accent-amber-400"
            />
          </label>
          <label className="block">
            <span className="block text-xs text-neutral-400 mb-1">
              {t('rotation')} ({rotationDeg}°)
            </span>
            <input
              type="range"
              min={-45}
              max={45}
              step={5}
              value={rotationDeg}
              onChange={(e) => setRotationDeg(parseInt(e.target.value, 10))}
              className="w-full accent-amber-400"
            />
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
      </div>

      {/* Right: Live Price Breakdown + COD Checkout */}
      <div id="cod-checkout" className="lg:col-span-5 space-y-6 text-start">
        <div className="rounded-2xl border border-neutral-800 bg-neutral-950 p-6 space-y-3 text-sm">
          <div className="flex justify-between text-neutral-300">
            <span>{t('basePrice')}</span>
            <span className="font-mono-tabular">
              {formatMinorMoney(pricing.baseTotalMinor, currency)}
            </span>
          </div>
          <div className="flex justify-between text-neutral-300">
            <span>{t('customizationPrice')}</span>
            <span className="font-mono-tabular">
              +{formatMinorMoney(pricing.customizationTotalMinor, currency)}
            </span>
          </div>
          <div className="flex justify-between text-neutral-300">
            <span>{t('deliveryPrice')}</span>
            <span className="font-mono-tabular">
              +{formatMinorMoney(pricing.deliveryFeeMinor, currency)}
            </span>
          </div>
          <div className="flex justify-between pt-3 border-t border-neutral-800 font-bold text-base text-amber-300">
            <span>{t('totalPrice')}</span>
            <span className="font-mono-tabular">
              {formatMinorMoney(pricing.totalMinor, currency)}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-neutral-800 bg-neutral-950 p-6">
          <h2 className="font-display text-2xl font-bold text-white mb-4">
            {t('checkoutTitle')}
          </h2>

          {confirmed ? (
            <div className="rounded-xl border border-emerald-700/60 bg-emerald-950/50 p-5 space-y-2 text-sm text-emerald-100">
              <p className="font-bold text-base">{t('orderConfirmed')}</p>
              <p>
                {t('orderIdLabel')}:{' '}
                <span className="font-mono-tabular">{confirmed.medusaOrderId}</span>
              </p>
              <p>
                {t('snapshotIdLabel')}:{' '}
                <span className="font-mono-tabular">{confirmed.snapshotId}</span>
              </p>
              <p className="font-mono-tabular font-bold text-amber-300">
                {confirmed.totalFormatted}
              </p>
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
                  <span className="block text-xs text-neutral-400 mb-1">
                    {t('governorateLabel')}
                  </span>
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
    </div>
  );
}
