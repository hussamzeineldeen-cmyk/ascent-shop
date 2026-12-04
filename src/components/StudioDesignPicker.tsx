import { memo, type ChangeEvent, type RefObject } from 'react';
import {
  Eraser,
  Grid2X2,
  ImagePlus,
  Layers,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Type,
} from 'lucide-react';
import {
  GRAPHIC_DESIGNS,
  getDesignPreviewUrl,
  padDesignNumber,
  type DesignCategory,
  type DesignCollection,
  type GraphicDesign,
} from '../data/designs';
import {
  getLayerPrice,
  inferLayerKind,
  NAME_TIER_PRICES,
  resolveEffectiveLayerTier,
} from '../lib/pricing';
import {
  formatSideLabel,
  type BgRemovalMode,
  type DesignSide,
  type GarmentColor,
  type GarmentType,
  type NameSizeTier,
  type PlacedDesign,
} from '../types/studio';

const CATEGORY_DEFS: { id: DesignCategory; label: string }[] = [
  { id: 'all', label: 'All Styles' },
  { id: 'featured', label: 'Featured' },
  { id: 'street', label: 'Street' },
  { id: 'emblem', label: 'Emblem' },
  { id: 'geometric', label: 'Geometric' },
  { id: 'typography', label: 'Type' },
  { id: 'botanical', label: 'Flora' },
];

const COLLECTION_DEFS: { id: DesignCollection; label: string }[] = [
  { id: 'all', label: 'All 173' },
  { id: 'men', label: '01–20' },
  { id: 'women', label: '21–40' },
  { id: 'drop', label: 'Drop + Photo' },
  { id: 'street51', label: '51–75' },
  { id: 'cyber76', label: '76–100' },
  { id: 'botanical101', label: '101–125' },
  { id: 'heritage126', label: '126–150' },
  { id: 'chrome154', label: '154–173 Chrome' },
];

interface StudioDesignPickerProps {
  garment: GarmentType;
  color: GarmentColor;
  activeSide: DesignSide;
  sideLayers: PlacedDesign[];
  selectedLayer: PlacedDesign | null;
  stackMode: 'replace' | 'add';
  searchQuery: string;
  colorEditionCount: number;
  filteredDesigns: GraphicDesign[];
  collectionFilter: DesignCollection;
  category: DesignCategory;
  expandDesigns: boolean;
  uploadPanelOpen: boolean;
  uploadBusy: boolean;
  uploadError: string | null;
  pendingUploadPreview: string | null;
  customDesignName: string;
  nameSizeTier: NameSizeTier;
  removeUploadBg: boolean;
  uploadBgMode: BgRemovalMode;
  uploadBgTolerance: number;
  uploadInputRef: RefObject<HTMLInputElement | null>;
  onSelectColor: (c: GarmentColor) => void;
  onSetCollectionFilter: (col: DesignCollection) => void;
  onSetCategory: (cat: DesignCategory) => void;
  onSetSearchQuery: (q: string) => void;
  onSetStackMode: (mode: 'replace' | 'add') => void;
  onSelectLayer: (layerId: string) => void;
  onDeleteLayer: (layerId: string) => void;
  onToggleUploadPanel: () => void;
  onOpenCatalog: () => void;
  onToggleExpand: () => void;
  onSelectDesign: (id: string) => void;
  onPickGalleryFile: (e: ChangeEvent<HTMLInputElement>) => void;
  onChangeCustomName: (name: string) => void;
  onChangeNameSizeTier: (tier: NameSizeTier) => void;
  onToggleRemoveUploadBg: (checked: boolean) => void;
  onChangeUploadBgMode: (mode: BgRemovalMode) => void;
  onChangeUploadBgTolerance: (tol: number) => void;
  onApplyNamePrintOnly: () => void;
  onApplyGalleryUpload: () => void;
  onLockPendingUploadAsRealGarment: () => void;
  lockingRealGarment?: boolean;
  onToggleActiveRemoveBg: () => void;
}

const DesignCardGrid = memo(function DesignCardGrid({
  designs,
  selectedId,
  clothColor,
  expandDesigns,
  onSelect,
}: {
  designs: GraphicDesign[];
  selectedId: string | null;
  clothColor: GarmentColor;
  expandDesigns: boolean;
  onSelect: (id: string) => void;
}) {
  return (
    <div
      className={
        expandDesigns
          ? 'grid grid-cols-4 sm:grid-cols-7 gap-2 pr-0.5'
          : 'flex items-center gap-2 overflow-x-auto pb-1'
      }
    >
      {designs.map((design) => {
        const isSelected = selectedId === design.id;
        const previewUrl = design.imageSrc
          ? design.imageSrc
          : getDesignPreviewUrl(design, clothColor, 180);
        const tagLabel = design.isCustomUpload
          ? 'Custom'
          : design.isAiGenerated
            ? 'AI'
            : `#${padDesignNumber(design.index)}`;
        return (
          <button
            key={design.id}
            type="button"
            onClick={() => onSelect(design.id)}
            title={`${tagLabel} · ${design.name}`}
            className={`shrink-0 rounded-xl border p-1.5 text-left transition-colors cursor-pointer ${
              expandDesigns ? 'w-full' : 'w-[84px] sm:w-[92px]'
            } ${
              isSelected
                ? 'border-[#D4AF37] ring-1 ring-[#D4AF37]/40 bg-[#0B0C10]'
                : 'border-[#252834] bg-[#0B0C10] hover:border-[#6C7388]'
            }`}
          >
            <div className="flex items-center justify-between px-0.5 pb-1">
              <span className="font-mono-tabular text-xs font-bold leading-none text-[#D4AF37]">
                {tagLabel}
              </span>
              {design.collection && (
                <span className="text-[9px] uppercase tracking-wider text-[#7C8296]">
                  {design.collection === 'drop'
                    ? 'Drop'
                    : design.collection === 'street51'
                      ? 'Str'
                      : design.collection === 'cyber76'
                        ? 'Cyb'
                        : design.collection === 'botanical101'
                          ? 'Flr'
                          : design.collection === 'heritage126'
                            ? 'Hrt'
                            : design.collection === 'chrome154'
                              ? 'Chr'
                              : design.collection === 'men'
                                ? 'Arc'
                                : 'Atl'}
                </span>
              )}
            </div>
            <div
              className={`aspect-square w-full rounded-lg overflow-hidden ${
                clothColor === 'black' ? 'bg-[#16181F]' : 'bg-[#F4F4F0]'
              }`}
            >
              <img
                src={previewUrl}
                alt={`${tagLabel} ${design.name}`}
                referrerPolicy="no-referrer"
                loading="lazy"
                className="w-full h-full object-contain p-1"
              />
            </div>
            <p className="mt-1 text-[10px] font-medium text-[#F5F5F0] truncate">
              {design.name}
            </p>
          </button>
        );
      })}
    </div>
  );
});

export function StudioDesignPicker({
  garment,
  color,
  activeSide,
  sideLayers,
  selectedLayer,
  stackMode,
  searchQuery,
  colorEditionCount,
  filteredDesigns,
  collectionFilter,
  category,
  expandDesigns,
  uploadPanelOpen,
  uploadBusy,
  uploadError,
  pendingUploadPreview,
  customDesignName,
  nameSizeTier,
  removeUploadBg,
  uploadBgMode,
  uploadBgTolerance,
  uploadInputRef,
  onSelectColor,
  onSetCollectionFilter,
  onSetCategory,
  onSetSearchQuery,
  onSetStackMode,
  onSelectLayer,
  onDeleteLayer,
  onToggleUploadPanel,
  onOpenCatalog,
  onToggleExpand,
  onSelectDesign,
  onPickGalleryFile,
  onChangeCustomName,
  onChangeNameSizeTier,
  onToggleRemoveUploadBg,
  onChangeUploadBgMode,
  onChangeUploadBgTolerance,
  onApplyNamePrintOnly,
  onApplyGalleryUpload,
  onLockPendingUploadAsRealGarment,
  lockingRealGarment,
  onToggleActiveRemoveBg,
}: StudioDesignPickerProps) {
  const zoneName = formatSideLabel(activeSide, garment);

  return (
    <>
      <input
        ref={uploadInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
        onChange={onPickGalleryFile}
        className="hidden"
      />

      {/* Zone Layers Strip: select any placed layer or tap + Stack Layer to add multiple prints/photos */}
      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#222532]">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <span className="text-[11px] font-semibold text-[#8F93A2] inline-flex items-center gap-1 shrink-0">
            <Layers className="w-3.5 h-3.5 text-[#D4AF37]" />
            {zoneName}:
          </span>
          {sideLayers.length === 0 ? (
            <span className="text-[11px] text-[#7C8296]">No layers yet</span>
          ) : (
            sideLayers.map((layer, idx) => {
              const meta = GRAPHIC_DESIGNS.find((d) => d.id === layer.designId);
              const isSelected = selectedLayer?.id === layer.id;
              const layerKind = inferLayerKind(layer);
              const layerTier = resolveEffectiveLayerTier(layer);
              const layerPrice = getLayerPrice(layerKind, layerTier);
              const tierCode =
                layerTier === 'small'
                  ? 'S'
                  : layerTier === 'medium'
                    ? 'M'
                    : layerTier === 'large'
                      ? 'L'
                      : 'XL';
              const shortTag =
                layerKind === 'custom_name'
                  ? `Name·${(layer.customText || layer.label || 'Custom').slice(0, 8)}`
                  : meta
                    ? meta.isCustomUpload
                      ? meta.name.slice(0, 10)
                      : meta.isAiGenerated
                        ? `AI·${meta.name.slice(0, 8)}`
                        : `#${padDesignNumber(meta.index)}`
                    : `Layer ${idx + 1}`;
              return (
                <div
                  key={layer.id}
                  className={`inline-flex items-center rounded-lg border shrink-0 ${
                    isSelected
                      ? 'bg-[#1D2433] border-[#D4AF37] text-[#F5F5F0]'
                      : 'bg-[#0B0C10] border-[#272B38] text-[#A3A7B5]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectLayer(layer.id);
                      onSetStackMode('replace');
                    }}
                    className="px-2 min-h-[30px] text-[11px] font-mono-tabular font-semibold cursor-pointer inline-flex items-center gap-1"
                  >
                    <span>{shortTag}</span>
                    <span className="text-[10px] text-[#D4AF37]">
                      {tierCode} ${layerPrice}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteLayer(layer.id)}
                    aria-label={`Delete layer ${shortTag}`}
                    className="px-1.5 min-h-[30px] text-red-400 hover:text-red-300 border-l border-[#272B38] cursor-pointer flex items-center"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        <button
          type="button"
          onClick={() => onSetStackMode(stackMode === 'add' ? 'replace' : 'add')}
          title="Add extra graphics or uploaded photos without replacing the current layer"
          className={`px-2.5 min-h-[30px] text-[11px] font-semibold rounded-lg border inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors ${
            stackMode === 'add'
              ? 'bg-[#D4AF37] text-[#090A0E] border-[#D4AF37]'
              : 'bg-[#0B0C10] text-[#D4AF37] border-[#D4AF37]/50 hover:border-[#D4AF37]'
          }`}
        >
          <Plus className="w-3 h-3" />
          <span>{stackMode === 'add' ? 'Stacking Next' : 'Add Layer'}</span>
        </button>
      </div>

      {/* Filter & Actions Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 flex-1 min-w-[200px]">
          {(['black', 'white'] as GarmentColor[]).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => onSelectColor(c)}
              className={`px-2.5 min-h-[34px] text-xs font-semibold rounded-lg border inline-flex items-center gap-1.5 capitalize shrink-0 cursor-pointer ${
                color === c
                  ? 'border-[#D4AF37] bg-[#0B0C10] text-[#F5F4EE]'
                  : 'border-[#272B38] text-[#8F93A2] hover:text-[#F5F5F0]'
              }`}
            >
              <span
                className={`w-2.5 h-2.5 rounded-full border ${
                  c === 'black'
                    ? 'bg-[#090A0D] border-[#52545C]'
                    : 'bg-[#F5F5F0] border-[#D4D4CC]'
                }`}
              />
              {c}
            </button>
          ))}

          <span className="text-[#3C404E]" aria-hidden="true">|</span>

          {COLLECTION_DEFS.map((col) => (
            <button
              key={col.id}
              type="button"
              onClick={() => onSetCollectionFilter(col.id)}
              className={`px-2 min-h-[34px] text-[11px] font-semibold rounded-lg shrink-0 cursor-pointer transition-colors ${
                collectionFilter === col.id
                  ? 'bg-[#D4AF37] text-[#0B0C10]'
                  : 'text-[#C9CDD8] hover:text-[#F5F5F0] hover:bg-[#1C202B]'
              }`}
            >
              {col.id === 'all' ? `All (${colorEditionCount})` : col.label}
            </button>
          ))}

          <span className="text-[#3C404E]" aria-hidden="true">|</span>

          {CATEGORY_DEFS.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSetCategory(cat.id)}
              className={`px-2 min-h-[34px] text-[11px] font-medium rounded-lg shrink-0 cursor-pointer transition-colors ${
                category === cat.id
                  ? 'bg-[#2563EB] text-white'
                  : 'text-[#8F93A2] hover:text-[#F5F5F0] hover:bg-[#1C202B]'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="relative w-28 sm:w-36">
            <Search className="w-3 h-3 text-[#8F93A2] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSetSearchQuery(e.target.value)}
              placeholder="# or name"
              className="w-full min-h-[34px] pl-7 pr-2 text-[11px] bg-[#0B0C10] text-[#F5F5F0] border border-[#272B38] rounded-lg focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          {selectedLayer && (
            <button
              type="button"
              onClick={onToggleActiveRemoveBg}
              title="Toggle removing placed artwork background on 3D surface"
              className={`px-2 min-h-[34px] text-[11px] font-semibold rounded-lg border shrink-0 inline-flex items-center gap-1 cursor-pointer transition-colors ${
                selectedLayer.removeBg !== false
                  ? 'bg-emerald-600 text-white border-emerald-500'
                  : 'text-[#C9CDD8] bg-[#0E1016] border-[#272B38] hover:border-[#D4AF37]'
              }`}
            >
              <Eraser className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {selectedLayer.removeBg !== false ? 'Cutout On' : 'Cut BG'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleUploadPanel}
            className={`px-2.5 min-h-[34px] text-[11px] font-semibold rounded-lg border shrink-0 inline-flex items-center gap-1 cursor-pointer ${
              uploadPanelOpen
                ? 'bg-[#2563EB] text-white border-[#2563EB]'
                : 'text-[#F5F5F0] bg-[#0E1016] border-[#D4AF37]/60 hover:border-[#D4AF37]'
            }`}
          >
            <ImagePlus className="w-3.5 h-3.5" />
            <span className="hidden xs:inline">Upload</span>
          </button>
          <button
            type="button"
            onClick={onOpenCatalog}
            className="px-2.5 min-h-[34px] text-[11px] font-semibold text-[#F5F5F0] bg-[#0E1016] border border-[#272B38] hover:border-[#D4AF37] rounded-lg shrink-0 cursor-pointer"
          >
            173 Vault
          </button>
          <button
            type="button"
            onClick={onToggleExpand}
            className="px-2 min-h-[34px] text-[11px] font-semibold text-[#D4AF37] bg-[#0E1016] border border-[#272B38] rounded-lg shrink-0 inline-flex items-center gap-1 cursor-pointer"
          >
            <Grid2X2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{expandDesigns ? 'Strip' : 'Grid'}</span>
          </button>
        </div>
      </div>

      {/* User Gallery Upload, Custom Name & Live Background Removal Composer */}
      {uploadPanelOpen && (
        <div className="p-3 rounded-xl bg-[#0B0C10] border border-[#2C3140] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#F5F5F0]">
              Upload Photo or Custom Name · Automatic Background Cutout
            </span>
            <button
              type="button"
              onClick={() => uploadInputRef.current?.click()}
              disabled={uploadBusy}
              className="px-3 min-h-[36px] text-xs font-semibold bg-[#1A1D28] text-[#D4AF37] border border-[#D4AF37]/50 hover:border-[#D4AF37] rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ImagePlus className="w-3.5 h-3.5" />
              {pendingUploadPreview ? 'Change Photo' : 'Choose From Gallery'}
            </button>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
            {pendingUploadPreview && (
              <div className="w-20 h-20 rounded-xl border border-[#2C3140] shrink-0 p-1.5 flex items-center justify-center checkerboard-alpha">
                <img
                  src={pendingUploadPreview}
                  alt="Uploaded custom graphic preview"
                  className="w-full h-full object-contain"
                />
              </div>
            )}

            <div className="flex-1 min-w-0 space-y-2">
              <input
                type="text"
                maxLength={48}
                value={customDesignName}
                onChange={(e) => onChangeCustomName(e.target.value)}
                placeholder="Enter your custom design name (e.g. Hussam, Custom Drop)..."
                className="w-full px-3 py-2 text-base sm:text-xs bg-[#14161D] text-[#F5F5F0] border border-[#2C303D] rounded-lg focus:outline-none focus:border-[#D4AF37]"
              />

              {pendingUploadPreview && (
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => onToggleRemoveUploadBg(!removeUploadBg)}
                    className={`px-2.5 min-h-[32px] text-[11px] font-semibold rounded-lg border inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                      removeUploadBg
                        ? 'bg-emerald-600 text-white border-emerald-500'
                        : 'bg-[#14161D] text-[#C9CDD8] border-[#2C303D] hover:border-[#D4AF37]'
                    }`}
                  >
                    <Eraser className="w-3 h-3" />
                    {removeUploadBg ? 'Background Stripped ✓' : 'Untouched Pixels Locked'}
                  </button>

                  {removeUploadBg && (
                    <>
                      <div className="flex items-center p-0.5 bg-[#14161D] border border-[#272B38] rounded-lg">
                        {(
                          [
                            { id: 'edge', label: 'Smart Edge' },
                            { id: 'white', label: 'White' },
                            { id: 'dark', label: 'Dark' },
                          ] as { id: BgRemovalMode; label: string }[]
                        ).map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => onChangeUploadBgMode(m.id)}
                            className={`px-2 min-h-[26px] text-[10px] font-semibold rounded cursor-pointer ${
                              uploadBgMode === m.id
                                ? 'bg-[#2563EB] text-white'
                                : 'text-[#8F93A2] hover:text-[#F5F5F0]'
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>

                      <label className="flex items-center gap-1.5 text-[11px] text-[#A3A7B5]">
                        <span>Trim</span>
                        <input
                          type="range"
                          min={15}
                          max={85}
                          step={1}
                          value={uploadBgTolerance}
                          onChange={(e) => onChangeUploadBgTolerance(Number(e.target.value))}
                          className="ascent-slider w-20"
                        />
                      </label>
                    </>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                {!pendingUploadPreview && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-[#8F93A2]">Name Size:</span>
                    {(['small', 'medium', 'large'] as NameSizeTier[]).map((tier) => (
                      <button
                        key={tier}
                        type="button"
                        onClick={() => onChangeNameSizeTier(tier)}
                        className={`px-2 min-h-[30px] text-[11px] font-semibold rounded-lg border capitalize cursor-pointer ${
                          nameSizeTier === tier
                            ? 'bg-[#D4AF37] text-[#090A0E] border-[#D4AF37]'
                            : 'bg-[#14161D] text-[#C9CDD8] border-[#2C303D] hover:border-[#D4AF37]'
                        }`}
                      >
                        {tier} (${NAME_TIER_PRICES[tier]})
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-1.5 ml-auto">
                  {!pendingUploadPreview && (
                    <button
                      type="button"
                      onClick={onApplyNamePrintOnly}
                      className="px-3 min-h-[36px] text-xs font-semibold bg-[#1B1E28] text-[#F5F5F0] border border-[#2E3342] hover:border-[#D4AF37] rounded-lg inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Type className="w-3.5 h-3.5 text-[#D4AF37]" />
                      Add Name (${NAME_TIER_PRICES[nameSizeTier]})
                    </button>
                  )}
                  {pendingUploadPreview && (
                    <>
                      <button
                        type="button"
                        disabled={Boolean(lockingRealGarment)}
                        onClick={onLockPendingUploadAsRealGarment}
                        className="px-3.5 min-h-[36px] text-xs font-semibold bg-[#D4AF37] text-[#090A0E] hover:bg-[#E2BF4E] rounded-lg inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>
                          {lockingRealGarment
                            ? 'Locking Source...'
                            : 'Lock as Real Garment (3D + Studio)'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={onApplyGalleryUpload}
                        className="px-3.5 min-h-[36px] text-xs font-semibold bg-[#2563EB] text-white hover:bg-[#1D4ED8] rounded-lg inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        Add Patch to {zoneName}
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>

          {uploadError && <p className="text-xs text-red-400">{uploadError}</p>}
        </div>
      )}

      <DesignCardGrid
        designs={filteredDesigns}
        selectedId={selectedLayer?.designId ?? null}
        clothColor={color}
        expandDesigns={expandDesigns}
        onSelect={onSelectDesign}
      />
    </>
  );
}
