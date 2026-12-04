import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Columns2,
  Download,
  Flame,
  Moon,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Sun,
  User,
  X,
  ZoomIn,
} from 'lucide-react';
import { formatDesignLabel, GRAPHIC_DESIGNS } from '../data/designs';
import { getPhoneCaseModel, PHONE_BRANDS } from '../data/phoneCatalog';
import {
  calculateGarmentCustomizationPrice,
  DESIGN_TIER_LABELS,
  getLayerPrice,
  inferLayerKind,
  NAME_TIER_LABELS,
  resolveEffectiveLayerTier,
} from '../lib/pricing';
import {
  BODY_POSE_OPTIONS,
  formatSideLabel,
  GARMENT_CATALOG,
  getPrintableSidesForGarment,
  isWearableGarment,
  LIGHTER_VARIANTS,
  SIZE_SPECS,
  type BodyPoseMode,
  type StageLightingMood,
  type StudioConfig,
  type WindMode,
} from '../types/studio';
import {
  GarmentViewport3D,
  type GarmentCameraPreset,
  type GarmentViewportHandle,
} from './GarmentViewport3D';

interface QuickLookModalProps {
  open: boolean;
  config: StudioConfig;
  initialLightingMood: StageLightingMood;
  windMode: WindMode;
  onClose: () => void;
}

type AnglePreset = '360' | GarmentCameraPreset;

export function QuickLookModal({
  open,
  config,
  initialLightingMood,
  windMode,
  onClose,
}: QuickLookModalProps) {
  const previewViewportRef = useRef<GarmentViewportHandle | null>(null);

  const [spinActive, setSpinActive] = useState(true);
  const [spinSpeed, setSpinSpeed] = useState<1.8 | 3.6>(1.8);
  const [activeAngle, setActiveAngle] = useState<AnglePreset>('360');
  const [previewLighting, setPreviewLighting] =
    useState<StageLightingMood>(initialLightingMood);
  const [previewShowBody, setPreviewShowBody] = useState(
    Boolean(config.showHumanBody && config.bodyProfile.bodyScan),
  );
  const [previewPose, setPreviewPose] = useState<BodyPoseMode>(
    config.poseMode ?? 'stand',
  );
  const [previewLighterOpen, setPreviewLighterOpen] = useState(
    Boolean(config.lighterOpen),
  );
  const [previewLighterFlame, setPreviewLighterFlame] = useState(
    Boolean(config.lighterFlame),
  );
  const [compareOriginalSplit, setCompareOriginalSplit] = useState(false);
  const [compareSide, setCompareSide] = useState<'front' | 'back'>('front');
  const [exportSuccess, setExportSuccess] = useState(false);

  // Sync fresh defaults each time the Quick Look modal opens
  useEffect(() => {
    if (!open) return;
    setSpinActive(true);
    setSpinSpeed(1.8);
    setActiveAngle('360');
    setPreviewLighting(initialLightingMood);
    setPreviewShowBody(Boolean(config.showHumanBody && config.bodyProfile.bodyScan));
    setPreviewPose(config.poseMode ?? 'stand');
    setPreviewLighterOpen(Boolean(config.lighterOpen));
    setPreviewLighterFlame(Boolean(config.lighterFlame));
    setCompareOriginalSplit(false);
    setCompareSide('front');
    setExportSuccess(false);
  }, [
    open,
    initialLightingMood,
    config.showHumanBody,
    config.bodyProfile.bodyScan,
    config.poseMode,
    config.lighterOpen,
    config.lighterFlame,
  ]);

  // Escape key closes Quick Look cleanly
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, onClose]);

  const garmentMeta = useMemo(
    () =>
      GARMENT_CATALOG.find((g) => g.id === config.garment) ?? GARMENT_CATALOG[0],
    [config.garment],
  );

  const phoneModel = useMemo(
    () =>
      config.garment === 'phone' ? getPhoneCaseModel(config.phoneModelId) : null,
    [config.garment, config.phoneModelId],
  );

  const phoneBrandLabel = useMemo(() => {
    if (!phoneModel) return null;
    return (
      PHONE_BRANDS.find((b) => b.id === phoneModel.brand)?.label ?? 'Phone Case'
    );
  }, [phoneModel]);

  const lighterVariant = useMemo(() => {
    if (config.garment !== 'lighter') return null;
    const targetHex = (
      config.lighterColorHex ?? LIGHTER_VARIANTS[0].hex
    ).toLowerCase();
    return (
      LIGHTER_VARIANTS.find((v) => v.hex.toLowerCase() === targetHex) ??
      LIGHTER_VARIANTS[0]
    );
  }, [config.garment, config.lighterColorHex]);

  const realGarmentActive = Boolean(
    config.realGarment?.frontImageDataUrl && config.realGarment.previewIn3D,
  );
  const realSpec = config.realGarment?.spec;
  const printableSides = useMemo(
    () =>
      realGarmentActive
        ? (['front', 'back'] as const)
        : getPrintableSidesForGarment(config.garment),
    [realGarmentActive, config.garment],
  );

  const pricingBreakdown = useMemo(
    () =>
      calculateGarmentCustomizationPrice({
        garment: config.garment,
        color: config.color,
        size: config.size,
        layers: config.layers,
        lighterColorHex: config.lighterColorHex,
      }),
    [config.garment, config.color, config.size, config.layers, config.lighterColorHex],
  );

  const layerSummaries = useMemo(
    () =>
      config.layers.map((layer) => {
        const meta = GRAPHIC_DESIGNS.find((d) => d.id === layer.designId) ?? null;
        const kind = inferLayerKind(layer);
        const tier = resolveEffectiveLayerTier(layer);
        const tierLabel =
          kind === 'custom_name'
            ? NAME_TIER_LABELS[tier === 'xlarge' ? 'large' : tier]
            : DESIGN_TIER_LABELS[tier];
        const price = getLayerPrice(kind, tier);
        return {
          id: layer.id,
          kind,
          tierLabel,
          price,
          sideLabel: formatSideLabel(layer.side, config.garment),
          designLabel:
            kind === 'custom_name'
              ? `Name: "${layer.customText || layer.label || 'Custom'}"`
              : meta
                ? formatDesignLabel(meta)
                : layer.designId,
          scalePct: Math.round(layer.scale * 100),
          rotationDeg: Math.round(layer.rotation),
          cutoutActive: layer.removeBg !== false,
        };
      }),
    [config.layers, config.garment],
  );

  if (!open) return null;

  const wearable = !realGarmentActive && isWearableGarment(config.garment);
  const unitPrice = pricingBreakdown.unitPrice;
  const editionSummary = realGarmentActive && realSpec
    ? realSpec.colorNotes
    : lighterVariant
      ? lighterVariant.label
      : config.color === 'black'
        ? 'Obsidian Black Edition'
        : 'Gallery White Edition';
  const formFactorLabel = phoneModel
    ? phoneModel.formFactor === 'flip'
      ? 'Clamshell Flip Case'
      : phoneModel.formFactor === 'fold'
        ? phoneModel.isTriFold
          ? 'Tri-Fold Chassis Case'
          : 'Book Fold Case'
        : 'Precision Bar Case'
    : null;

  const handleSelectAngle = (preset: GarmentCameraPreset) => {
    setSpinActive(false);
    setActiveAngle(preset);
    previewViewportRef.current?.focusPreset(preset);
  };

  const handleEnableTurntable = () => {
    setActiveAngle('360');
    setSpinActive(true);
  };

  const handleExportSnapshot = () => {
    const dataUrl = previewViewportRef.current?.captureSnapshot();
    if (!dataUrl) return;
    const slug =
      config.garment === 'phone' && phoneModel
        ? `phone-${phoneModel.id}`
        : config.garment;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `ascent-quick-look-${slug}-${config.color}.png`;
    link.click();
    setExportSuccess(true);
    window.setTimeout(() => setExportSuccess(false), 1800);
  };

  const stageBgClass =
    previewLighting === 'gallery_daylight'
      ? 'bg-[#EAE8E1]'
      : previewLighting === 'warm_editorial'
        ? 'bg-[#14100E]'
        : 'bg-[#0D0F15]';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-look-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2 sm:p-4 lg:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[1160px] h-[min(92dvh,760px)] bg-[#111319] border border-[#272B38] rounded-2xl shadow-2xl overflow-hidden flex flex-col lg:grid lg:grid-cols-[1.45fr_1fr] text-[#F5F5F0]"
      >
        {/* Left: 360-Degree Rotating 3D Preview Stage */}
        <div className={`relative flex-1 min-h-[320px] lg:min-h-0 ${stageBgClass}`}>
          <GarmentViewport3D
            ref={previewViewportRef}
            garment={config.garment}
            color={config.color}
            size={config.size}
            activeSide={config.activeSide}
            layers={config.layers}
            selectedLayerId={null}
            showHumanBody={Boolean(previewShowBody && config.bodyProfile.bodyScan)}
            poseMode={previewPose}
            bodyProfile={config.bodyProfile}
            lighterOpen={previewLighterOpen}
            lighterFlame={previewLighterFlame}
            lighterColorHex={config.lighterColorHex}
            fabricToneHex={config.fabricToneHex}
            phoneModelId={config.phoneModelId}
            interactionMode="rotate"
            autoSpin={spinActive}
            autoSpinSpeed={spinSpeed}
            readOnlyPreview
            showHandles={false}
            lightingMood={previewLighting}
            windMode={windMode}
            realGarment={config.realGarment}
            onSelectLayer={() => {}}
            onDesignMove={() => {}}
          />

          {/* Top-Left Stage Caption */}
          <div className="pointer-events-none absolute top-3.5 left-4 right-14 z-10 flex flex-wrap items-center gap-2 text-xs">
            <span
              className={`font-semibold ${
                previewLighting === 'gallery_daylight'
                  ? 'text-[#121317]'
                  : 'text-[#F5F5F0]'
              }`}
            >
              360° Quick Look
            </span>
            <span
              aria-hidden="true"
              className={
                previewLighting === 'gallery_daylight'
                  ? 'text-[#525661]'
                  : 'text-[#6D7384]'
              }
            >
              ·
            </span>
            <span
              className={
                previewLighting === 'gallery_daylight'
                  ? 'text-[#4B4E56]'
                  : 'text-[#9AA0B0]'
              }
            >
              Drag to orbit · Scroll to zoom
            </span>
          </div>

          {/* Compare Original Toggle on Stage for Real Garments */}
          {realGarmentActive && (
            <button
              type="button"
              onClick={() => setCompareOriginalSplit((v) => !v)}
              className={`absolute top-3 right-14 lg:right-3 z-20 px-2.5 min-h-[36px] text-[11px] font-semibold rounded-xl border inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-md ${
                compareOriginalSplit
                  ? 'bg-[#D4AF37] text-[#090A0E] border-[#D4AF37]'
                  : 'bg-[#111319] text-[#F5F5F0] border-[#2C3142] hover:border-[#D4AF37]'
              }`}
            >
              <Columns2 className="w-3.5 h-3.5" />
              <span>{compareOriginalSplit ? 'Hide Original' : 'Compare Original'}</span>
            </button>
          )}

          {/* Side-by-Side Original Source Overlay Card on Quick Look Stage */}
          {realGarmentActive && compareOriginalSplit && config.realGarment && (
            <div className="absolute top-14 left-3 z-20 w-[180px] sm:w-[210px] rounded-xl bg-[#111319] border border-[#2C3142] p-2.5 shadow-2xl space-y-2">
              <div className="flex items-center justify-between gap-1 text-[10px]">
                <span className="font-semibold text-emerald-400 inline-flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3 shrink-0" />
                  Untouched Original
                </span>
                {config.realGarment.backImageDataUrl && (
                  <div className="flex items-center gap-0.5 bg-[#0B0C10] border border-[#272B38] rounded p-0.5">
                    {(['front', 'back'] as const).map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setCompareSide(s)}
                        className={`px-1.5 py-0.5 rounded text-[9px] font-semibold capitalize cursor-pointer ${
                          compareSide === s
                            ? 'bg-[#D4AF37] text-[#090A0E]'
                            : 'text-[#8F93A2]'
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="aspect-[4/5] w-full rounded-lg overflow-hidden border border-[#272B38] bg-[#161922] flex items-center justify-center">
                <img
                  src={
                    compareSide === 'back' && config.realGarment.backImageDataUrl
                      ? config.realGarment.backImageDataUrl
                      : config.realGarment.frontImageDataUrl
                  }
                  alt="Locked untouched original garment"
                  className="w-full h-full object-contain"
                />
              </div>
            </div>
          )}

          {/* Mobile Close Button on Stage Corner */}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Quick Look"
            className="lg:hidden absolute top-3 right-3 z-20 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-[#111319]/95 border border-[#2C3142] text-[#F5F5F0] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Bottom-Center Turntable Controls Dock (solid surface, zero backdrop-blur over WebGL) */}
          <div className="absolute bottom-3 left-2 right-2 z-20 flex justify-center pointer-events-none">
            <div className="pointer-events-auto max-w-full overflow-x-auto no-scrollbar bg-[#0F1117]/95 border border-[#272B38] rounded-xl p-1 shadow-2xl flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  if (spinActive) {
                    setSpinActive(false);
                  } else {
                    handleEnableTurntable();
                  }
                }}
                className={`px-3 min-h-[36px] text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  spinActive
                    ? 'bg-[#2563EB] text-white'
                    : 'bg-[#171A24] text-[#E5E7EB] hover:bg-[#1F2432]'
                }`}
              >
                {spinActive ? (
                  <Pause className="w-3.5 h-3.5" />
                ) : (
                  <Play className="w-3.5 h-3.5" />
                )}
                <span>{spinActive ? 'Pause 360°' : 'Spin 360°'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSpinSpeed((prev) => (prev === 1.8 ? 3.6 : 1.8));
                  if (!spinActive) handleEnableTurntable();
                }}
                aria-label="Toggle turntable speed"
                className="px-2.5 min-h-[36px] text-xs font-mono-tabular font-semibold rounded-lg bg-[#171A24] text-[#D4AF37] border border-[#272B38] hover:border-[#D4AF37] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {spinSpeed === 3.6 ? '2x' : '1x'}
              </button>

              <span className="w-px h-5 bg-[#272B38] mx-0.5 shrink-0" />

              {printableSides.map((side) => (
                <button
                  key={side}
                  type="button"
                  onClick={() => handleSelectAngle(side)}
                  className={`px-2.5 min-h-[36px] text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    !spinActive && activeAngle === side
                      ? 'bg-[#D4AF37] text-[#090A0E] font-semibold'
                      : 'text-[#C9CDD8] hover:bg-[#1A1E29]'
                  }`}
                >
                  {formatSideLabel(side, config.garment)}
                </button>
              ))}

              <button
                type="button"
                onClick={() => handleSelectAngle('collar')}
                className={`px-2.5 min-h-[36px] text-xs font-medium rounded-lg inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  !spinActive && activeAngle === 'collar'
                    ? 'bg-[#D4AF37] text-[#090A0E] font-semibold'
                    : 'text-[#C9CDD8] hover:bg-[#1A1E29]'
                }`}
              >
                <ZoomIn className="w-3.5 h-3.5" />
                <span>Detail</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  previewViewportRef.current?.resetCamera();
                  handleEnableTurntable();
                }}
                aria-label="Reset camera and resume spin"
                title="Reset angle & resume 360° spin"
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#9AA0B0] hover:text-[#F5F5F0] hover:bg-[#1A1E29] shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Right: Configured Spec & Inspection Panel */}
        <div className="flex flex-col bg-[#111319] border-t lg:border-t-0 lg:border-l border-[#222532] min-h-0 max-h-[44dvh] lg:max-h-none">
          <div className="px-5 py-4 border-b border-[#222532] flex items-start justify-between gap-4 shrink-0">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#9AA0B0]">
                <span className="text-[#D4AF37] font-medium">
                  {realGarmentActive ? 'Real Product 3D' : 'Quick Look'}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {realGarmentActive
                    ? 'Source-of-Truth Photos'
                    : (phoneBrandLabel ?? garmentMeta.badge)}
                </span>
                {!realGarmentActive && formFactorLabel && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{formFactorLabel}</span>
                  </>
                )}
              </div>

              <h2
                id="quick-look-title"
                className="font-display text-xl font-bold tracking-tight text-[#F5F5F0] text-balance"
              >
                {realGarmentActive && realSpec
                  ? realSpec.title
                  : phoneModel
                    ? `${garmentMeta.label} — ${phoneModel.name}`
                    : garmentMeta.label}
              </h2>

              <div className="flex flex-wrap items-center gap-2 text-xs text-[#A3A7B5]">
                <span className="font-mono-tabular text-sm font-bold text-[#F5F5F0]">
                  ${unitPrice.toFixed(2)}
                </span>
                <span aria-hidden="true">·</span>
                <span>{editionSummary}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {realGarmentActive
                    ? config.realGarment?.backImageDataUrl
                      ? 'Front + Back Photos'
                      : 'Front Photo Locked'
                    : SIZE_SPECS[config.size].label}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Quick Look"
              className="hidden lg:flex min-w-[40px] min-h-[40px] items-center justify-center rounded-xl text-[#9AA0B0] hover:text-[#F5F5F0] hover:bg-[#1B1E28] shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
            {/* Stage Lighting & Hardware / Body Inspection Controls */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#C9CDD8]">Stage Lighting</span>
                <span className="text-[#8F93A2]">Non-destructive preview</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#0B0C10] border border-[#222532] rounded-xl">
                {(
                  [
                    { id: 'obsidian_rim', label: 'Obsidian', icon: 'moon' },
                    { id: 'gallery_daylight', label: 'Daylight', icon: 'sun' },
                    { id: 'warm_editorial', label: 'Warm', icon: 'moon' },
                  ] as { id: StageLightingMood; label: string; icon: 'sun' | 'moon' }[]
                ).map((mood) => {
                  const active = previewLighting === mood.id;
                  return (
                    <button
                      key={mood.id}
                      type="button"
                      onClick={() => setPreviewLighting(mood.id)}
                      className={`min-h-[38px] px-2 text-xs font-medium rounded-lg inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#2563EB] text-white'
                          : 'text-[#9AA0B0] hover:text-[#F5F5F0]'
                      }`}
                    >
                      {mood.icon === 'sun' ? (
                        <Sun className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <Moon className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>{mood.label}</span>
                    </button>
                  );
                })}
              </div>

              {wearable && config.bodyProfile.bodyScan && (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => setPreviewShowBody((v) => !v)}
                    className={`w-full min-h-[40px] px-3 text-xs font-semibold rounded-xl border inline-flex items-center justify-between cursor-pointer transition-colors ${
                      previewShowBody
                        ? 'bg-[#171C2B] border-[#2563EB] text-[#F5F5F0]'
                        : 'bg-[#0B0C10] border-[#222532] text-[#9AA0B0] hover:text-[#F5F5F0]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      <User className="w-3.5 h-3.5 text-[#D4AF37]" />
                      <span>3D Body Fit Inspection</span>
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[#D4AF37]">
                      {previewShowBody ? 'Body On' : 'Garment Only'}
                    </span>
                  </button>

                  {previewShowBody && (
                    <div className="grid grid-cols-4 gap-1 p-1 bg-[#0B0C10] border border-[#222532] rounded-xl">
                      {BODY_POSE_OPTIONS.map((pose) => {
                        const active = previewPose === pose.id;
                        return (
                          <button
                            key={pose.id}
                            type="button"
                            onClick={() => setPreviewPose(pose.id)}
                            className={`min-h-[32px] px-1.5 text-[11px] font-medium rounded-lg whitespace-nowrap cursor-pointer transition-colors ${
                              active
                                ? 'bg-[#D4AF37] text-[#090A0E] font-semibold'
                                : 'text-[#9AA0B0] hover:text-[#F5F5F0]'
                            }`}
                          >
                            {pose.shortLabel}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {config.garment === 'lighter' && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewLighterOpen((prev) => {
                        const next = !prev;
                        if (!next) setPreviewLighterFlame(false);
                        return next;
                      });
                    }}
                    className={`min-h-[40px] px-3 text-xs font-semibold rounded-xl border cursor-pointer transition-colors ${
                      previewLighterOpen
                        ? 'bg-[#2563EB] border-[#2563EB] text-white'
                        : 'bg-[#0B0C10] border-[#222532] text-[#D8DCE6] hover:border-[#D4AF37]'
                    }`}
                  >
                    {previewLighterOpen ? 'Close Lid' : 'Flip Lid Open'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPreviewLighterOpen(true);
                      setPreviewLighterFlame((prev) => !prev);
                    }}
                    className={`min-h-[40px] px-3 text-xs font-semibold rounded-xl border inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      previewLighterOpen && previewLighterFlame
                        ? 'bg-amber-600 border-amber-500 text-white'
                        : 'bg-[#0B0C10] border-[#222532] text-[#D4AF37] hover:border-[#D4AF37]'
                    }`}
                  >
                    <Flame className="w-3.5 h-3.5" />
                    <span>
                      {previewLighterOpen && previewLighterFlame
                        ? 'Extinguish'
                        : 'Test Flame'}
                    </span>
                  </button>
                </div>
              )}
            </div>

            {/* Specification Summary */}
            {realGarmentActive && realSpec && config.realGarment ? (
              <div className="pt-4 border-t border-[#222532] space-y-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-semibold text-[#C9CDD8]">Source-of-Truth Lock</h3>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Exact Garment
                  </span>
                </div>

                {/* Locked Original vs Latest Output Thumbnails */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <span className="block text-[10px] text-[#8F93A2] uppercase">
                      Original Front
                    </span>
                    <div className="aspect-[4/5] max-h-[120px] rounded-lg overflow-hidden border border-[#272B38] bg-[#0B0C10] flex items-center justify-center">
                      <img
                        src={config.realGarment.frontImageDataUrl}
                        alt="Original front garment"
                        className="w-full h-full object-contain"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <span className="block text-[10px] text-[#D4AF37] uppercase">
                      {config.realGarment.lastResult
                        ? config.realGarment.lastResult.fallbackToOriginal
                          ? 'Fallback Original'
                          : 'Verified Output'
                        : config.realGarment.backImageDataUrl
                          ? 'Original Back'
                          : 'True-Image 3D'}
                    </span>
                    <div className="aspect-[4/5] max-h-[120px] rounded-lg overflow-hidden border border-[#272B38] bg-[#0B0C10] flex items-center justify-center">
                      <img
                        src={
                          config.realGarment.lastResult
                            ? config.realGarment.lastResult.renderedDataUrl
                            : config.realGarment.backImageDataUrl ||
                              config.realGarment.frontImageDataUrl
                        }
                        alt="Garment verification preview"
                        className="w-full h-full object-contain"
                      />
                    </div>
                  </div>
                </div>

                {config.realGarment.lastResult && (
                  <div className="grid grid-cols-5 gap-1 text-[10px] pt-1">
                    {(
                      [
                        { label: 'Shape', val: config.realGarment.lastResult.audit.shapeFit },
                        { label: 'Fabric', val: config.realGarment.lastResult.audit.fabricTexture },
                        { label: 'Details', val: config.realGarment.lastResult.audit.structuralDetails },
                        { label: 'Color', val: config.realGarment.lastResult.audit.colorMatch },
                        { label: 'Logos', val: config.realGarment.lastResult.audit.graphicsAndLogos },
                      ] as const
                    ).map((axis) => (
                      <div
                        key={axis.label}
                        className="px-1 py-1 rounded bg-[#0B0C10] border border-[#222532] text-center"
                      >
                        <span className="block text-[#8F93A2] truncate">{axis.label}</span>
                        <span
                          className={`font-mono-tabular font-semibold ${
                            axis.val >= 90 ? 'text-emerald-400' : 'text-amber-300'
                          }`}
                        >
                          {axis.val}%
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-2 text-[#9AA0B0]">
                  <div>
                    <span className="block text-[11px] text-[#8F93A2]">Fabric &amp; Seams</span>
                    <span className="text-[#F5F5F0] font-medium">{realSpec.fabricDetails}</span>
                  </div>
                  <div>
                    <span className="block text-[11px] text-[#8F93A2]">Collar, Sleeves &amp; Details</span>
                    <span className="text-[#F5F5F0] font-medium">{realSpec.structuralDetails}</span>
                  </div>
                  <div>
                    <span className="block text-[11px] text-[#8F93A2]">Logos &amp; Graphics</span>
                    <span className="text-[#F5F5F0] font-medium">{realSpec.graphicsSummary}</span>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div className="pt-4 border-t border-[#222532] space-y-2 text-xs">
                  <h3 className="font-semibold text-[#C9CDD8]">Configuration Summary</h3>
                  <div className="space-y-1.5 text-[#9AA0B0]">
                    <div className="flex items-center justify-between gap-3">
                      <span>Product</span>
                      <span className="text-[#F5F5F0] font-medium text-right">
                        {phoneModel ? phoneModel.name : garmentMeta.label}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span>Surface &amp; Finish</span>
                      <span className="text-[#F5F5F0] font-medium text-right">
                        {editionSummary}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span>Size &amp; Fit</span>
                      <span className="text-[#F5F5F0] font-medium text-right">
                        {SIZE_SPECS[config.size].fitNote}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span>Base Product</span>
                      <span className="font-mono-tabular text-[#F5F5F0] font-medium">
                        ${pricingBreakdown.basePrice.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span>Print Layers ({config.layers.length})</span>
                      <span className="font-mono-tabular text-[#D4AF37] font-semibold">
                        +${pricingBreakdown.customizationTotal.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3 pt-1 border-t border-[#1E222E]">
                      <span className="font-semibold text-[#F5F5F0]">Total Configured Price</span>
                      <span className="font-mono-tabular text-[#D4AF37] font-bold">
                        ${pricingBreakdown.unitPrice.toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Placed Graphics Breakdown */}
                <div className="pt-4 border-t border-[#222532] space-y-2.5">
                  <h3 className="text-xs font-semibold text-[#C9CDD8]">
                    Placed Customizations ({layerSummaries.length})
                  </h3>
                  {layerSummaries.length === 0 ? (
                    <p className="text-xs text-[#8F93A2] leading-relaxed">
                      Clean blank finish at base price (${pricingBreakdown.basePrice.toFixed(2)}). Add designs or custom names in the studio toolbar.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#1E222E] border-y border-[#1E222E]">
                      {layerSummaries.map((item) => (
                        <div
                          key={item.id}
                          className="py-2 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-medium text-[#F5F5F0] truncate">
                              {item.designLabel}
                            </p>
                            <p className="text-[11px] text-[#8F93A2]">
                              {item.sideLabel}
                              <span aria-hidden="true"> · </span>
                              {item.tierLabel}
                              <span aria-hidden="true"> · </span>
                              {item.cutoutActive ? 'Cutout' : 'Full Frame'}
                            </p>
                          </div>
                          <span className="font-mono-tabular text-[11px] text-[#D4AF37] font-semibold shrink-0">
                            +${item.price} · {item.scalePct}%
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Modal Footer Actions (Zero Cart Action Required) */}
          <div className="px-5 py-3.5 border-t border-[#222532] bg-[#0D0F15] flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleExportSnapshot}
              className="flex-1 min-h-[42px] px-3.5 text-xs font-semibold bg-[#171A24] hover:bg-[#1F2432] text-[#F5F5F0] border border-[#2C3142] rounded-xl inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>{exportSuccess ? 'Snapshot Saved' : 'Export PNG'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[42px] px-4 text-xs font-semibold bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-xl inline-flex items-center justify-center whitespace-nowrap cursor-pointer transition-colors"
            >
              Continue Editing
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
