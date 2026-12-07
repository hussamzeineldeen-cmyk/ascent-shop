'use client';

import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import dynamic from 'next/dynamic';
import { RotateCcw, RotateCw, Sun, Trash2, Upload, Wind } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRouter } from '../i18n/navigation';
import {
  GARMENT_MODEL_REGISTRY,
  getSupportedPrintSides,
  type GarmentColorId,
  type GarmentLayerVisual,
  type GarmentSizeId,
  type GarmentTypeId,
  type PrintSideId,
  type StageLightingMood,
  type WindMode,
} from '../lib/garment-engine/index';
import {
  formatMinorMoney,
  type CurrencyCode,
  type DesignSizeTier,
  type PricedLayerInput,
} from '../lib/pricing/index';
import { useCart } from './CartProvider';
import { requestCartQuote, type CartItem } from '../lib/cart';
import { DEMO_DESIGN_CATALOG, type DesignCategoryId } from '../lib/design-catalog';

const GarmentStage3D = dynamic(
  () => import('./GarmentStage3D').then((m) => m.GarmentStage3D),
  { ssr: false },
);

const DESIGN_CATEGORIES: Array<{ id: DesignCategoryId; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'brand', label: 'Ascent' },
  { id: 'mythic', label: 'Mythic' },
  { id: 'neon', label: 'Neon' },
  { id: 'sports', label: 'Sports' },
  { id: 'gaming', label: 'Gaming' },
  { id: 'japanese', label: 'Japanese' },
  { id: 'retro', label: 'Retro' },
  { id: 'gothic', label: 'Gothic' },
  { id: 'scifi', label: 'Sci-Fi' },
  { id: 'street', label: 'Street' },
];

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']);

const GARMENT_IDS = Object.keys(GARMENT_MODEL_REGISTRY) as GarmentTypeId[];

export function TshirtPocStudio({ initialGarment = 'tshirt' }: { initialGarment?: GarmentTypeId }) {
  const t = useTranslations('poc');
  const router = useRouter();
  const { addItem } = useCart();

  const [garment, setGarment] = useState<GarmentTypeId>(initialGarment);
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [color, setColor] = useState<GarmentColorId>('black');
  const [size, setSize] = useState<GarmentSizeId>('M');
  const [activeSide, setActiveSide] = useState<PrintSideId>('front');
  const [designMode, setDesignMode] = useState<'demo' | 'upload'>('demo');
  const [designCategory, setDesignCategory] = useState<DesignCategoryId>('all');
  const [designId, setDesignId] = useState<string>('ascent-03');
  const [uploadedArtwork, setUploadedArtwork] = useState<{ name: string; dataUrl: string } | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [designTier, setDesignTier] = useState<DesignSizeTier>('medium');
  const [designScale, setDesignScale] = useState<number>(0.85);
  const [customName, setCustomName] = useState('');
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0.12);
  const [rotationDeg, setRotationDeg] = useState(0);
  const [quantity, setQuantity] = useState(1);

  const [lightingMood, setLightingMood] = useState<StageLightingMood>('gallery_daylight');
  const [windMode, setWindMode] = useState<WindMode>('still');
  const [autoSpin, setAutoSpin] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);

  const [quote, setQuote] = useState<{ baseTotalMinor: number; customizationTotalMinor: number; totalMinor: number } | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [quoting, setQuoting] = useState(true);
  const [adding, setAdding] = useState(false);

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

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!ALLOWED_IMAGE_TYPES.has(file.type) || file.size > MAX_UPLOAD_BYTES) {
      setUploadError(t('invalidImageFile'));
      return;
    }
    setUploadError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setUploadedArtwork({ name: file.name, dataUrl: reader.result });
        setDesignMode('upload');
      }
    };
    reader.readAsDataURL(file);
  };

  const filteredDesigns = useMemo(
    () =>
      designCategory === 'all'
        ? DEMO_DESIGN_CATALOG
        : DEMO_DESIGN_CATALOG.filter((d) => d.category === designCategory),
    [designCategory],
  );

  const handleDesignTransform = ({
    dx,
    dy,
    dRotationDeg,
    dScale = 0,
  }: {
    dx: number;
    dy: number;
    dRotationDeg: number;
    dScale?: number;
  }) => {
    const dirSign = activeSide === 'back' ? -1 : 1;
    setOffsetX((prev) => Math.max(-0.65, Math.min(0.65, Number((prev + dx * dirSign).toFixed(3)))));
    setOffsetY((prev) => Math.max(-0.65, Math.min(0.65, Number((prev + dy).toFixed(3)))));
    if (dRotationDeg !== 0) {
      setRotationDeg((prev) => {
        let next = Math.round(prev + dRotationDeg);
        if (next > 180) next -= 360;
        if (next < -180) next += 360;
        return next;
      });
    }
    if (dScale !== 0) {
      setDesignScale((prev) => {
        const next = Math.max(0.42, Math.min(1.32, Number((prev + dScale).toFixed(3))));
        setDesignTier(next <= 0.7 ? 'small' : next <= 0.98 ? 'medium' : 'large');
        return next;
      });
    }
  };

  const visualLayers: GarmentLayerVisual[] = useMemo(() => {
    const selectedDesign = DEMO_DESIGN_CATALOG.find((d) => d.id === designId);
    const useUploaded = designMode === 'upload' && uploadedArtwork !== null;
    const list: GarmentLayerVisual[] = [
      {
        id: 'poc_design_layer',
        side: activeSide,
        kind: 'design',
        label: useUploaded ? uploadedArtwork.name : (selectedDesign?.label ?? '#03 Crowned Lion Crest'),
        artworkSrc: useUploaded ? uploadedArtwork.dataUrl : (selectedDesign?.artworkSrc ?? null),
        x: offsetX,
        y: offsetY,
        scale: designScale,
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
  }, [designMode, designId, uploadedArtwork, designScale, activeSide, offsetX, offsetY, rotationDeg, customName]);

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

  useEffect(() => {
    let active = true;
    setQuoting(true);
    setQuoteError(null);
    requestCartQuote([{ id: 'studio-preview', garment, color, size, quantity, layers: pricedLayers }], currency)
      .then((nextQuote) => { if (active) setQuote(nextQuote); })
      .catch((error: unknown) => { if (active) setQuoteError(error instanceof Error ? error.message : t('quoteUnavailable')); })
      .finally(() => { if (active) setQuoting(false); });
    return () => { active = false; };
  }, [garment, color, size, quantity, pricedLayers, currency, t]);

  const handleAddToCart = async () => {
    setAdding(true);
    setQuoteError(null);
    try {
      await requestCartQuote([{ id: 'studio-preview', garment, color, size, quantity, layers: pricedLayers }], currency);
      const item: CartItem = { id: crypto.randomUUID(), garment, color, size, quantity, layers: pricedLayers };
      addItem(item);
      router.push('/cart');
    } catch (error) {
      setQuoteError(error instanceof Error ? error.message : t('quoteUnavailable'));
    } finally {
      setAdding(false);
    }
  };

  return (
    <div id="studio" className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-6">
      {/* Left: Interactive 3D Viewport + Studio Controls */}
      <div className="lg:col-span-7 rounded-2xl border border-purple-500/25 bg-[#0E1122] p-4 sm:p-6 space-y-5 text-start shadow-[0_0_32px_rgba(139,92,246,0.12)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-bold text-white">{t('productTitle')}</h2>
          <div className="inline-flex rounded-lg border border-purple-500/30 p-1 bg-[#070812]">
            {(['USD', 'IQD'] as const).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setCurrency(code)}
                className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                  currency === code
                    ? 'bg-gradient-to-r from-violet-600 to-sky-500 text-white'
                    : 'text-slate-300 hover:text-white'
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
          onDesignTransform={handleDesignTransform}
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
                    ? 'border-sky-400/70 bg-gradient-to-r from-violet-600/30 to-sky-500/25 text-sky-200'
                    : 'border-purple-500/20 bg-[#070812]/70 text-slate-300 hover:border-purple-400/50'
                }`}
              >
                {t(`garments.${gId}`)}
              </button>
            ))}
          </div>
        </div>

        {/* Print Zone + Color + Size */}
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <span className="block text-xs text-slate-400 mb-1.5">{t('zoneLabel')}</span>
              <div className="flex flex-wrap gap-1.5">
                {supportedSides.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setActiveSide(s)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border cursor-pointer transition-colors ${
                      activeSide === s
                        ? 'border-sky-400/70 bg-gradient-to-r from-violet-600 to-sky-500 text-white shadow-[0_0_12px_rgba(56,189,248,0.28)]'
                        : 'border-purple-500/25 bg-[#070812] text-slate-300 hover:border-purple-400/50'
                    }`}
                  >
                    {t(`zones.${s}`)}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-xs text-slate-400 mb-1.5">{t('sizeLabel')}</span>
              <div className="flex flex-wrap gap-1.5">
                {modelDef.availableSizes.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSize(s)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border cursor-pointer transition-colors ${
                      size === s
                        ? 'border-sky-400/70 bg-gradient-to-r from-violet-600 to-sky-500 text-white shadow-[0_0_12px_rgba(56,189,248,0.28)]'
                        : 'border-purple-500/25 bg-[#070812] text-slate-300 hover:border-purple-400/50'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <span className="block text-xs text-slate-400 mb-1.5">{t('colorLabel')}</span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(
                [
                  { id: 'black', swatch: '#17191C' },
                  { id: 'white', swatch: '#EEECE5' },
                  { id: 'neon_purple', swatch: '#7C3AED' },
                  { id: 'neon_blue', swatch: '#0EA5E9' },
                ] as const
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setColor(c.id)}
                  className={`inline-flex items-center justify-center gap-1.5 py-2 px-2.5 text-xs font-medium rounded-lg border cursor-pointer whitespace-nowrap transition-colors ${
                    color === c.id
                      ? 'border-sky-400/70 bg-gradient-to-r from-violet-600/30 to-sky-500/25 text-sky-200 shadow-[0_0_12px_rgba(139,92,246,0.25)]'
                      : 'border-purple-500/25 bg-[#070812] text-slate-300 hover:border-purple-400/50'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="h-3 w-3 shrink-0 rounded-full border border-white/30"
                    style={{ backgroundColor: c.swatch }}
                  />
                  <span>{t(c.id)}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Design & Placement Controls */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-neutral-400">{t('designLabel')}</span>
            <div className="inline-flex rounded-lg border border-neutral-800 bg-neutral-900 p-1">
              <button
                type="button"
                onClick={() => setDesignMode('demo')}
                className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                  designMode === 'demo' ? 'bg-gradient-to-r from-violet-600 to-sky-500 text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                {t('demoDesignsTab')}
              </button>
              <button
                type="button"
                onClick={() => setDesignMode('upload')}
                className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                  designMode === 'upload' ? 'bg-gradient-to-r from-violet-600 to-sky-500 text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                {t('customUploadTab')}
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {designMode === 'demo' ? (
              <div className="space-y-2.5">
                <div className="flex flex-wrap gap-1.5">
                  {DESIGN_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setDesignCategory(cat.id)}
                      className={`px-2.5 py-1 text-[11px] font-medium rounded-full border cursor-pointer ${
                        designCategory === cat.id
                          ? 'border-sky-400/70 bg-gradient-to-r from-violet-600/35 to-sky-500/30 text-sky-200'
                          : 'border-purple-500/25 bg-[#070812] text-slate-300 hover:border-purple-400/50'
                      }`}
                    >
                      {cat.id === 'all' ? t('allDesigns') : cat.label}
                    </button>
                  ))}
                </div>
                <div className="grid max-h-52 grid-cols-5 sm:grid-cols-6 gap-2 overflow-y-auto rounded-xl border border-purple-500/20 bg-[#070812]/80 p-2">
                  {filteredDesigns.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      title={d.label}
                      onClick={() => setDesignId(d.id)}
                      className={`group relative aspect-square overflow-hidden rounded-lg border bg-black p-1 cursor-pointer transition ${
                        designId === d.id
                          ? 'border-sky-400 ring-2 ring-violet-500/60'
                          : 'border-purple-500/20 hover:border-sky-400/50'
                      }`}
                    >
                      <img
                        src={d.artworkSrc}
                        alt={d.label}
                        loading="lazy"
                        className="h-full w-full object-contain transition group-hover:scale-105"
                      />
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div>
                <span className="block text-xs text-neutral-400 mb-1.5">{t('uploadDesignLabel')}</span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={handleFileChange}
                  className="hidden"
                />
                {uploadedArtwork ? (
                  <div className="flex items-center justify-between gap-3 rounded-lg border border-amber-400/40 bg-neutral-900 px-3 py-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <img src={uploadedArtwork.dataUrl} alt={uploadedArtwork.name} className="h-8 w-8 rounded object-contain bg-neutral-800" />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-white">{uploadedArtwork.name}</p>
                        <p className="text-[11px] text-amber-300">{t('uploadedDesignActive')}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="rounded-md border border-neutral-700 px-2 py-1 text-xs text-neutral-200 hover:border-neutral-500 cursor-pointer"
                      >
                        <Upload className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={t('removeUpload')}
                        onClick={() => { setUploadedArtwork(null); setDesignMode('demo'); }}
                        className="rounded-md border border-neutral-700 px-2 py-1 text-xs text-red-300 hover:border-red-400 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-neutral-700 bg-neutral-900/70 px-3 py-2 text-sm text-neutral-200 transition hover:border-amber-400 hover:text-amber-300 cursor-pointer"
                  >
                    <Upload className="h-4 w-4" />
                    <span>{t('uploadDesignButton')}</span>
                  </button>
                )}
                {uploadError && <p role="alert" className="mt-1.5 text-xs text-red-400">{uploadError}</p>}
              </div>
            )}

            <label className="block">
              <span className="block text-xs text-neutral-400 mb-1.5">{t('tierLabel')}</span>
              <select
                value={designTier}
                onChange={(e) => {
                  const nextTier = e.target.value as DesignSizeTier;
                  setDesignTier(nextTier);
                  setDesignScale(nextTier === 'small' ? 0.58 : nextTier === 'large' ? 1.12 : 0.85);
                }}
                className="w-full rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm text-white"
              >
                <option value="small">{t('tierSmall')}</option>
                <option value="medium">{t('tierMedium')}</option>
                <option value="large">{t('tierLarge')}</option>
              </select>
            </label>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-end">
            <button
              type="button"
              onClick={() => {
                setOffsetX(0);
                setOffsetY(0.12);
                setRotationDeg(0);
                setDesignTier('medium');
                setDesignScale(0.85);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-purple-500/25 bg-[#070812] px-2.5 py-1 text-[11px] font-medium text-sky-300 hover:border-sky-400 cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              <span>{t('resetCamera')}</span>
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="block">
              <span className="block text-xs text-slate-400 mb-1">{t('positionX')}</span>
              <input
                type="range"
                min={-0.65}
                max={0.65}
                step={0.05}
                value={offsetX}
                onChange={(e) => setOffsetX(parseFloat(e.target.value))}
                className="w-full accent-violet-500"
              />
            </label>
            <label className="block">
              <span className="block text-xs text-slate-400 mb-1">{t('positionY')}</span>
              <input
                type="range"
                min={-0.65}
                max={0.65}
                step={0.05}
                value={offsetY}
                onChange={(e) => setOffsetY(parseFloat(e.target.value))}
                className="w-full accent-violet-500"
              />
            </label>
            <label className="block">
              <span className="block text-xs text-slate-400 mb-1">
                {t('rotation')} ({rotationDeg}Â°)
              </span>
              <input
                type="range"
                min={-180}
                max={180}
                step={5}
                value={rotationDeg}
                onChange={(e) => setRotationDeg(parseInt(e.target.value, 10))}
                className="w-full accent-sky-400"
              />
            </label>
          </div>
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
              max={50}
              value={quantity}
              onChange={(e) => setQuantity(Math.max(1, Math.min(50, Number(e.target.value) || 1)))}
              className="w-full rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm text-white"
            />
          </label>
        </div>
      </div>

      <aside className="lg:col-span-5 text-start lg:sticky lg:top-24 lg:self-start">
        <div className="rounded-2xl border border-purple-500/30 bg-[#0E1122] p-6 text-white shadow-[0_0_32px_rgba(56,189,248,0.14)]">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sky-400">{t('pricePreview')}</p>
          <h2 className="mt-2 font-display text-3xl font-semibold">{t(`garments.${garment}`)}</h2>
          <div className="mt-6 space-y-3 text-sm text-slate-300">
            <div className="flex justify-between gap-4"><span>{t('basePrice')}</span><span className="font-mono-tabular">{quote ? formatMinorMoney(quote.baseTotalMinor, currency) : 'â€”'}</span></div>
            <div className="flex justify-between gap-4"><span>{t('customizationPrice')}</span><span className="font-mono-tabular">{quote ? formatMinorMoney(quote.customizationTotalMinor, currency) : 'â€”'}</span></div>
            <div className="flex justify-between gap-4 border-t border-purple-500/20 pt-4 text-base font-semibold text-sky-300"><span>{t('totalPrice')}</span><span className="font-mono-tabular">{quoting ? t('updatingPrice') : quote ? formatMinorMoney(quote.totalMinor, currency) : 'â€”'}</span></div>
          </div>
          {quoteError && <p role="alert" className="mt-4 rounded-lg border border-rose-400/30 bg-rose-950/40 p-3 text-sm text-rose-200">{quoteError}</p>}
          <button type="button" onClick={handleAddToCart} disabled={adding || quoting || !quote} className="mt-6 hidden w-full rounded-full bg-gradient-to-r from-violet-600 via-purple-600 to-sky-500 px-5 py-3.5 text-sm font-bold text-white shadow-[0_0_24px_rgba(139,92,246,0.45)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50 lg:block">
            {adding ? t('addingToCart') : t('addToCart')}
          </button>
          <p className="mt-3 text-center text-xs text-slate-400">{t('priceVerified')}</p>
        </div>
      </aside>
      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-4 border-t border-purple-500/30 bg-[#070812]/95 px-4 py-3 pb-[max(.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(139,92,246,0.18)] backdrop-blur lg:hidden">
        <div className="min-w-0 text-start"><p className="text-[10px] font-semibold uppercase tracking-[.15em] text-sky-400">{t('totalPrice')}</p><p className="truncate text-sm font-bold text-white">{quoting ? t('updatingPrice') : quote ? formatMinorMoney(quote.totalMinor, currency) : 'â€”'}</p></div>
        <button type="button" onClick={handleAddToCart} disabled={adding || quoting || !quote} className="shrink-0 rounded-full bg-gradient-to-r from-violet-600 to-sky-500 px-5 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{adding ? t('addingToCart') : t('addToCart')}</button>
      </div>
    </div>
  );
}
