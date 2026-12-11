'use client';

import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import dynamic from 'next/dynamic';
import { Layers, Plus, RotateCcw, RotateCw, Shield, Sun, Trash2, Upload, Wind } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRouter } from '../i18n/navigation';
import {
  FOOTBALL_TEAM_KITS,
  GARMENT_MODEL_REGISTRY,
  getSupportedPrintSides,
  type FootballTeamKit,
  type GarmentCategoryId,
  type GarmentColorId,
  type GarmentLayerVisual,
  type GarmentSizeId,
  type GarmentTypeId,
  type PrintSideId,
  type StageLightingMood,
  type WindMode,
} from '@ascent/garment-engine';
import {
  formatMinorMoney,
  type CurrencyCode,
  type DesignSizeTier,
  type PricedLayerInput,
} from '@ascent/pricing';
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
const GARMENT_CATEGORIES: Array<'all' | GarmentCategoryId> = [
  'all',
  'summer',
  'winter',
  'football',
  'basketball',
  'caps',
  'accessories',
];

interface StudioDesignLayer {
  id: string;
  side: PrintSideId;
  designMode: 'demo' | 'upload';
  designId: string;
  uploadedArtwork: { name: string; dataUrl: string } | null;
  tier: DesignSizeTier;
  scale: number;
  x: number;
  y: number;
  rotationDeg: number;
}

function createDefaultLayer(side: PrintSideId = 'front', id = 'layer-1'): StudioDesignLayer {
  return {
    id,
    side,
    designMode: 'demo',
    designId: 'ascent-03',
    uploadedArtwork: null,
    tier: 'medium',
    scale: 0.85,
    x: 0,
    y: 0.12,
    rotationDeg: 0,
  };
}

export function TshirtPocStudio({ initialGarment = 'tshirt' }: { initialGarment?: GarmentTypeId }) {
  const t = useTranslations('poc');
  const router = useRouter();
  const { addItem } = useCart();

  const [garment, setGarment] = useState<GarmentTypeId>(initialGarment);
  const [garmentCategory, setGarmentCategory] = useState<'all' | GarmentCategoryId>('all');
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [color, setColor] = useState<GarmentColorId>('black');
  const [size, setSize] = useState<GarmentSizeId>('M');
  const [activeSide, setActiveSide] = useState<PrintSideId>('front');
  const [designCategory, setDesignCategory] = useState<DesignCategoryId>('all');
  const [designLayers, setDesignLayers] = useState<StudioDesignLayer[]>(() => [
    createDefaultLayer('front', 'layer-1'),
  ]);
  const [selectedLayerId, setSelectedLayerId] = useState<string>('layer-1');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [customName, setCustomName] = useState('');
  const [footballTeamId, setFootballTeamId] = useState<string>('iraq');
  const [playerName, setPlayerName] = useState('');
  const [playerNumber, setPlayerNumber] = useState('10');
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
  const isFootballJersey = garment === 'football_jersey';
  const selectedTeamKit: FootballTeamKit | null = useMemo(
    () => (isFootballJersey ? FOOTBALL_TEAM_KITS.find((k) => k.id === footballTeamId) ?? null : null),
    [isFootballJersey, footballTeamId],
  );
  const visibleGarmentIds = useMemo(
    () =>
      garmentCategory === 'all'
        ? GARMENT_IDS
        : GARMENT_IDS.filter((id) => GARMENT_MODEL_REGISTRY[id].category === garmentCategory),
    [garmentCategory],
  );

  const activeLayer = useMemo(
    () => designLayers.find((l) => l.id === selectedLayerId) ?? designLayers[0] ?? null,
    [designLayers, selectedLayerId],
  );

  const updateActiveLayer = (updater: (layer: StudioDesignLayer) => StudioDesignLayer) => {
    if (!activeLayer) return;
    setDesignLayers((prev) => prev.map((l) => (l.id === activeLayer.id ? updater(l) : l)));
  };

  const handleAddLayer = () => {
    const nextId = `layer-${Date.now().toString(36)}`;
    const nextLayer: StudioDesignLayer = {
      ...createDefaultLayer(activeSide, nextId),
      designId: DEMO_DESIGN_CATALOG[designLayers.length % DEMO_DESIGN_CATALOG.length]?.id ?? 'ascent-03',
      y: designLayers.length % 2 === 0 ? 0.12 : -0.18,
    };
    setDesignLayers((prev) => [...prev, nextLayer]);
    setSelectedLayerId(nextId);
  };

  const handleRemoveLayer = (id: string) => {
    setDesignLayers((prev) => {
      const next = prev.filter((l) => l.id !== id);
      if (selectedLayerId === id && next[0]) {
        setSelectedLayerId(next[0].id);
      }
      return next;
    });
  };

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
    setDesignLayers((prev) =>
      prev.map((layer) => (nextSides.includes(layer.side) ? layer : { ...layer, side: 'front' })),
    );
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
        const uploaded = { name: file.name, dataUrl: reader.result };
        if (activeLayer) {
          updateActiveLayer((layer) => ({
            ...layer,
            uploadedArtwork: uploaded,
            designMode: 'upload',
          }));
        } else {
          const nextId = `layer-${Date.now().toString(36)}`;
          setDesignLayers([
            {
              ...createDefaultLayer(activeSide, nextId),
              uploadedArtwork: uploaded,
              designMode: 'upload',
            },
          ]);
          setSelectedLayerId(nextId);
        }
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
    if (!activeLayer) return;
    const dirSign = activeSide === 'back' ? -1 : 1;
    updateActiveLayer((prev) => {
      let nextRot = prev.rotationDeg;
      if (dRotationDeg !== 0) {
        nextRot = Math.round(prev.rotationDeg + dRotationDeg);
        if (nextRot > 180) nextRot -= 360;
        if (nextRot < -180) nextRot += 360;
      }
      let nextScale = prev.scale;
      let nextTier = prev.tier;
      if (dScale !== 0) {
        nextScale = Math.max(0.42, Math.min(1.32, Number((prev.scale + dScale).toFixed(3))));
        nextTier = nextScale <= 0.7 ? 'small' : nextScale <= 0.98 ? 'medium' : 'large';
      }
      return {
        ...prev,
        x: Math.max(-0.65, Math.min(0.65, Number((prev.x + dx * dirSign).toFixed(3)))),
        y: Math.max(-0.65, Math.min(0.65, Number((prev.y + dy).toFixed(3)))),
        rotationDeg: nextRot,
        scale: nextScale,
        tier: nextTier,
      };
    });
  };

  const visualLayers: GarmentLayerVisual[] = useMemo(() => {
    const list: GarmentLayerVisual[] = designLayers.map((layer) => {
      const selectedDesign = DEMO_DESIGN_CATALOG.find((d) => d.id === layer.designId);
      const useUploaded = layer.designMode === 'upload' && layer.uploadedArtwork !== null;
      return {
        id: layer.id,
        side: layer.side,
        kind: 'design',
        label: useUploaded
          ? layer.uploadedArtwork!.name
          : (selectedDesign?.label ?? '#03 Crowned Lion Crest'),
        artworkSrc: useUploaded ? layer.uploadedArtwork!.dataUrl : (selectedDesign?.artworkSrc ?? null),
        x: layer.x,
        y: layer.y,
        scale: layer.scale,
        rotationDeg: layer.rotationDeg,
      };
    });
    if (customName.trim()) {
      const baseX = activeLayer?.x ?? 0;
      const baseY = activeLayer?.y ?? 0.12;
      list.push({
        id: 'poc_name_layer',
        side: activeSide,
        kind: 'custom_name',
        label: customName.trim().slice(0, 24),
        customText: customName.trim().slice(0, 24),
        x: baseX,
        y: Math.max(-0.85, baseY - 0.55),
        scale: 0.72,
        rotationDeg: 0,
      });
    }
    if (isFootballJersey && playerName.trim()) {
      list.push({
        id: 'football_player_name',
        side: 'back',
        kind: 'custom_name',
        label: `Player: ${playerName.trim().toUpperCase().slice(0, 18)}`,
        customText: playerName.trim().toUpperCase().slice(0, 18),
        x: 0,
        y: 0.36,
        scale: 0.76,
        rotationDeg: 0,
      });
    }
    if (isFootballJersey && playerNumber.trim()) {
      list.push({
        id: 'football_player_number',
        side: 'back',
        kind: 'custom_name',
        label: `#${playerNumber.trim().slice(0, 3)}`,
        customText: playerNumber.trim().slice(0, 3),
        x: 0,
        y: -0.06,
        scale: 1.32,
        rotationDeg: 0,
      });
    }
    return list;
  }, [designLayers, activeLayer, activeSide, customName, isFootballJersey, playerName, playerNumber]);

  const pricedLayers: PricedLayerInput[] = useMemo(
    () =>
      visualLayers.map((l) => {
        const matched = designLayers.find((dl) => dl.id === l.id);
        return {
          id: l.id,
          kind: l.kind,
          side: l.side,
          sizeTier: l.kind === 'custom_name' ? 'small' : (matched?.tier ?? 'medium'),
          label: l.label,
        };
      }),
    [visualLayers, designLayers],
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
          teamKit={selectedTeamKit}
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
        <div id="garment-select" className="space-y-2.5">
          <span className="block text-xs text-neutral-400">{t('garmentLabel')}</span>
          <div className="flex flex-wrap gap-1.5">
            {GARMENT_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setGarmentCategory(cat)}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-full border cursor-pointer ${
                  garmentCategory === cat
                    ? 'border-sky-400/70 bg-gradient-to-r from-violet-600/35 to-sky-500/30 text-sky-200'
                    : 'border-purple-500/25 bg-[#070812] text-slate-300 hover:border-purple-400/50'
                }`}
              >
                {t(`categories.${cat}`)}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {visibleGarmentIds.map((gId) => (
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

        {/* Football / Soccer Country, Club, Player Name & Number (ONLY for football_jersey) */}
        {isFootballJersey && (
          <div className="rounded-xl border border-sky-400/35 bg-gradient-to-br from-[#0B1226] to-[#11142B] p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-sky-400" />
              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-sky-300">
                {t('footballKitTitle')}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="block">
                <span className="block text-xs text-slate-300 mb-1">{t('footballTeamLabel')}</span>
                <select
                  value={footballTeamId}
                  onChange={(e) => setFootballTeamId(e.target.value)}
                  className="w-full rounded-lg border border-sky-400/30 bg-[#070812] px-3 py-2 text-xs text-white"
                >
                  <option value="none">Custom Color</option>
                  {FOOTBALL_TEAM_KITS.map((kit) => (
                    <option key={kit.id} value={kit.id}>
                      {kit.name} ({kit.shortCode})
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="block text-xs text-slate-300 mb-1">{t('playerNameLabel')}</span>
                <input
                  type="text"
                  maxLength={18}
                  value={playerName}
                  onFocus={() => setActiveSide('back')}
                  onChange={(e) => {
                    setPlayerName(e.target.value);
                    setActiveSide('back');
                  }}
                  placeholder="MESSI / ALI"
                  className="w-full rounded-lg border border-sky-400/30 bg-[#070812] px-3 py-2 text-xs uppercase text-white"
                />
              </label>
              <label className="block">
                <span className="block text-xs text-slate-300 mb-1">{t('playerNumberLabel')}</span>
                <input
                  type="text"
                  maxLength={3}
                  value={playerNumber}
                  onFocus={() => setActiveSide('back')}
                  onChange={(e) => {
                    setPlayerNumber(e.target.value.replace(/\D/g, '').slice(0, 3));
                    setActiveSide('back');
                  }}
                  placeholder="10"
                  className="w-full rounded-lg border border-sky-400/30 bg-[#070812] px-3 py-2 text-xs font-mono text-white"
                />
              </label>
            </div>
          </div>
        )}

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
                    onClick={() => {
                      setActiveSide(s);
                      updateActiveLayer((layer) => ({ ...layer, side: s }));
                    }}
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

        {/* Multi-Layer Stack */}
        <div className="rounded-xl border border-purple-500/25 bg-[#070812]/80 p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-violet-400" />
              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-200">
                {t('layersTitle')} ({designLayers.length})
              </span>
            </div>
            <button
              type="button"
              onClick={handleAddLayer}
              className="inline-flex items-center gap-1 rounded-lg border border-sky-400/50 bg-sky-500/15 px-2.5 py-1 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{t('addLayer')}</span>
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {designLayers.map((layer, idx) => {
              const selectedDesign = DEMO_DESIGN_CATALOG.find((d) => d.id === layer.designId);
              const label =
                layer.designMode === 'upload' && layer.uploadedArtwork
                  ? layer.uploadedArtwork.name
                  : (selectedDesign?.label ?? layer.designId);
              const isSelected = activeLayer?.id === layer.id;
              return (
                <div
                  key={layer.id}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs ${
                    isSelected
                      ? 'border-sky-400 bg-violet-600/25 text-white'
                      : 'border-purple-500/25 bg-[#0E1122] text-slate-300'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedLayerId(layer.id);
                      setActiveSide(layer.side);
                    }}
                    className="cursor-pointer truncate max-w-[160px]"
                  >
                    #{idx + 1} {label} ({t(`zones.${layer.side}`)})
                  </button>
                  <button
                    type="button"
                    aria-label={t('removeLayer')}
                    onClick={() => handleRemoveLayer(layer.id)}
                    className="text-slate-400 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Design & Placement Controls */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-neutral-400">{t('designLabel')}</span>
            <div className="inline-flex rounded-lg border border-neutral-800 bg-neutral-900 p-1">
              <button
                type="button"
                onClick={() => updateActiveLayer((l) => ({ ...l, designMode: 'demo' }))}
                className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                  (activeLayer?.designMode ?? 'demo') === 'demo' ? 'bg-gradient-to-r from-violet-600 to-sky-500 text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                {t('demoDesignsTab')}
              </button>
              <button
                type="button"
                onClick={() => updateActiveLayer((l) => ({ ...l, designMode: 'upload' }))}
                className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                  activeLayer?.designMode === 'upload' ? 'bg-gradient-to-r from-violet-600 to-sky-500 text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                {t('customUploadTab')}
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {(activeLayer?.designMode ?? 'demo') === 'demo' ? (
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
                      onClick={() => {
                        if (activeLayer) {
                          updateActiveLayer((l) => ({ ...l, designId: d.id, designMode: 'demo' }));
                        } else {
                          const nextId = `layer-${Date.now().toString(36)}`;
                          setDesignLayers([
                            { ...createDefaultLayer(activeSide, nextId), designId: d.id },
                          ]);
                          setSelectedLayerId(nextId);
                        }
                      }}
                      className={`group relative aspect-square overflow-hidden rounded-lg border bg-black p-1 cursor-pointer transition ${
                        activeLayer?.designId === d.id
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
                {activeLayer?.uploadedArtwork ? (
                  <div className="flex items-center justify-between gap-3 rounded-lg border border-amber-400/40 bg-neutral-900 px-3 py-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <img src={activeLayer.uploadedArtwork.dataUrl} alt={activeLayer.uploadedArtwork.name} className="h-8 w-8 rounded object-contain bg-neutral-800" />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-white">{activeLayer.uploadedArtwork.name}</p>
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
                        onClick={() => updateActiveLayer((l) => ({ ...l, uploadedArtwork: null, designMode: 'demo' }))}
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
                value={activeLayer?.tier ?? 'medium'}
                onChange={(e) => {
                  const nextTier = e.target.value as DesignSizeTier;
                  const nextScale = nextTier === 'small' ? 0.58 : nextTier === 'large' ? 1.12 : 0.85;
                  updateActiveLayer((l) => ({ ...l, tier: nextTier, scale: nextScale }));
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
                updateActiveLayer((l) => ({
                  ...l,
                  x: 0,
                  y: 0.12,
                  rotationDeg: 0,
                  tier: 'medium',
                  scale: 0.85,
                }));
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
                value={activeLayer?.x ?? 0}
                onChange={(e) => updateActiveLayer((l) => ({ ...l, x: parseFloat(e.target.value) }))}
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
                value={activeLayer?.y ?? 0.12}
                onChange={(e) => updateActiveLayer((l) => ({ ...l, y: parseFloat(e.target.value) }))}
                className="w-full accent-violet-500"
              />
            </label>
            <label className="block">
              <span className="block text-xs text-slate-400 mb-1">
                {t('rotation')} ({activeLayer?.rotationDeg ?? 0}°)
              </span>
              <input
                type="range"
                min={-180}
                max={180}
                step={5}
                value={activeLayer?.rotationDeg ?? 0}
                onChange={(e) => updateActiveLayer((l) => ({ ...l, rotationDeg: parseInt(e.target.value, 10) }))}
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
            <div className="flex justify-between gap-4"><span>{t('basePrice')}</span><span className="font-mono-tabular">{quote ? formatMinorMoney(quote.baseTotalMinor, currency) : '—'}</span></div>
            <div className="flex justify-between gap-4"><span>{t('customizationPrice')}</span><span className="font-mono-tabular">{quote ? formatMinorMoney(quote.customizationTotalMinor, currency) : '—'}</span></div>
            <div className="flex justify-between gap-4 border-t border-purple-500/20 pt-4 text-base font-semibold text-sky-300"><span>{t('totalPrice')}</span><span className="font-mono-tabular">{quoting ? t('updatingPrice') : quote ? formatMinorMoney(quote.totalMinor, currency) : '—'}</span></div>
          </div>
          {quoteError && <p role="alert" className="mt-4 rounded-lg border border-rose-400/30 bg-rose-950/40 p-3 text-sm text-rose-200">{quoteError}</p>}
          <button type="button" onClick={handleAddToCart} disabled={adding || quoting || !quote} className="mt-6 hidden w-full rounded-full bg-gradient-to-r from-violet-600 via-purple-600 to-sky-500 px-5 py-3.5 text-sm font-bold text-white shadow-[0_0_24px_rgba(139,92,246,0.45)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50 lg:block">
            {adding ? t('addingToCart') : t('addToCart')}
          </button>
          <p className="mt-3 text-center text-xs text-slate-400">{t('priceVerified')}</p>
        </div>
      </aside>
      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-4 border-t border-purple-500/30 bg-[#070812]/95 px-4 py-3 pb-[max(.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(139,92,246,0.18)] backdrop-blur lg:hidden">
        <div className="min-w-0 text-start"><p className="text-[10px] font-semibold uppercase tracking-[.15em] text-sky-400">{t('totalPrice')}</p><p className="truncate text-sm font-bold text-white">{quoting ? t('updatingPrice') : quote ? formatMinorMoney(quote.totalMinor, currency) : '—'}</p></div>
        <button type="button" onClick={handleAddToCart} disabled={adding || quoting || !quote} className="shrink-0 rounded-full bg-gradient-to-r from-violet-600 to-sky-500 px-5 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{adding ? t('addingToCart') : t('addToCart')}</button>
      </div>
    </div>
  );
}
