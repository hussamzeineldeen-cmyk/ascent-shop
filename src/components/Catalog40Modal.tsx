import { useEffect, useMemo, useState } from 'react';
import { Download, Search, Sparkles, X } from 'lucide-react';
import {
  ALL_CATALOG_SPECS,
  GRAPHIC_DESIGNS,
  exportCatalogPngDataUrl,
  getDesignPreviewUrl,
  padDesignNumber,
  subscribeDesignImagesReady,
  type DesignCollection,
  type UnifiedCatalogSpec,
} from '../data/designs';
import type { GarmentColor } from '../types/studio';

interface Catalog40ModalProps {
  open: boolean;
  currentColor: GarmentColor;
  activeDesignId?: string | null;
  onClose: () => void;
  onApplyDesign: (spec: UnifiedCatalogSpec, editionColor: GarmentColor) => void;
}

type BackdropMode = 'white' | 'transparent' | 'black';

const COLLECTION_TABS: { id: DesignCollection; label: string }[] = [
  { id: 'all', label: 'All 173 Prints' },
  { id: 'men', label: 'Archive 01–20' },
  { id: 'women', label: 'Atelier 21–40' },
  { id: 'drop', label: 'Drop + Photo (#41–50, #151–153)' },
  { id: 'street51', label: 'Street 51–75' },
  { id: 'cyber76', label: 'Cyber 76–100' },
  { id: 'botanical101', label: 'Flora 101–125' },
  { id: 'heritage126', label: 'Heritage 126–150' },
  { id: 'chrome154', label: 'Chrome & Crests 154–173' },
];

export function Catalog40Modal({
  open,
  currentColor,
  activeDesignId,
  onClose,
  onApplyDesign,
}: Catalog40ModalProps) {
  const [collectionTab, setCollectionTab] = useState<DesignCollection>('all');
  const [backdrop, setBackdrop] = useState<BackdropMode>('transparent');
  const [searchQuery, setSearchQuery] = useState('');
  const [imgVersion, setImgVersion] = useState(0);

  useEffect(() => {
    if (!open) return;
    return subscribeDesignImagesReady(() => setImgVersion((v) => v + 1));
  }, [open]);

  const inkEdition: GarmentColor = backdrop === 'black' ? 'black' : 'white';

  const visibleSpecs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase().replace(/^#/, '');
    return ALL_CATALOG_SPECS.filter((spec) => {
      if (collectionTab !== 'all' && spec.collection !== collectionTab) return false;
      if (!q) return true;
      const numStr = padDesignNumber(spec.number);
      return (
        spec.name.toLowerCase().includes(q) ||
        spec.styleTitle.toLowerCase().includes(q) ||
        spec.category.toLowerCase().includes(q) ||
        numStr.includes(q) ||
        String(spec.number) === q
      );
    });
  }, [collectionTab, searchQuery]);

  if (!open) return null;

  const handleDownloadPng = (spec: UnifiedCatalogSpec) => {
    const pngUrl = exportCatalogPngDataUrl(spec, inkEdition);
    if (!pngUrl) return;
    const link = document.createElement('a');
    link.href = pngUrl;
    link.download = `ascent-${padDesignNumber(spec.number)}-${spec.slug}-${inkEdition}.png`;
    link.click();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="ASCENT 173 Studio Illustration Catalog"
      className="fixed inset-0 z-50 bg-[#090A0E]/96 flex flex-col"
    >
      {/* Top Editorial Gallery Bar */}
      <header className="shrink-0 border-b border-[#1E222E] bg-[#090A0E] px-4 sm:px-8 py-4">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-[#D4AF37] font-mono-tabular">
              <span>ASCENT 173 STUDIO ARTWORK VAULT</span>
              <span aria-hidden="true">·</span>
              <span>#01–#173 ZERO-BACKGROUND CUTOUTS</span>
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#F5F4EE] mt-0.5">
              173 Original Fashion &amp; Object Graphics
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden md:inline text-xs text-[#8F93A2]">
              Auto-isolated DTF &amp; UV plates · Transparent PNG ready
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close catalog"
              className="min-h-[42px] px-3.5 rounded-xl border border-[#252834] bg-[#12141C] text-[#F5F4EE] hover:border-[#D4AF37] inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>Close</span>
            </button>
          </div>
        </div>

        {/* Filter Controls Row */}
        <div className="max-w-7xl mx-auto mt-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Collection Filter Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {COLLECTION_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCollectionTab(tab.id)}
                className={`px-3 min-h-[40px] text-xs font-semibold rounded-xl border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  collectionTab === tab.id
                    ? 'bg-[#2563EB] text-white border-[#2563EB]'
                    : 'bg-[#12141C] text-[#A3A7B5] border-[#252834] hover:text-[#F5F4EE] hover:border-[#4A4F62]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Search & Sheet Backdrop Selector */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 sm:w-56 min-w-[180px]">
              <Search className="w-3.5 h-3.5 text-[#8F93A2] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search #number, name or theme..."
                className="w-full min-h-[40px] pl-8 pr-3 text-xs bg-[#12141C] text-[#F5F4EE] border border-[#252834] rounded-xl focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div
              className="flex items-center p-1 bg-[#12141C] border border-[#252834] rounded-xl"
              role="group"
              aria-label="Artwork sheet backdrop"
            >
              {(
                [
                  { id: 'transparent', label: 'Cutout Alpha' },
                  { id: 'white', label: 'Chalk' },
                  { id: 'black', label: 'Obsidian' },
                ] as { id: BackdropMode; label: string }[]
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setBackdrop(mode.id)}
                  className={`px-2.5 min-h-[32px] text-[11px] font-semibold rounded-lg whitespace-nowrap cursor-pointer transition-colors ${
                    backdrop === mode.id
                      ? 'bg-[#F5F4EE] text-[#090A0E]'
                      : 'text-[#9AA0B0] hover:text-[#F5F4EE]'
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      {/* Gallery Grid */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-6 sm:py-8">
        <div className="max-w-7xl mx-auto">
          {visibleSpecs.length === 0 ? (
            <div className="py-20 text-center text-sm text-[#8F93A2]">
              No designs match &ldquo;{searchQuery}&rdquo;. Clear search to view all 173 graphics.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {visibleSpecs.map((spec) => {
                const numStr = padDesignNumber(spec.number);
                const designEntry = GRAPHIC_DESIGNS.find(
                  (d) => d.id === `ascent-${numStr}-${inkEdition}`,
                );
                const previewUrl = designEntry
                  ? getDesignPreviewUrl(designEntry, inkEdition, 240)
                  : '';
                void imgVersion;

                const isActive =
                  activeDesignId === `ascent-${numStr}-black` ||
                  activeDesignId === `ascent-${numStr}-white`;

                const plateBgClass =
                  backdrop === 'black'
                    ? 'bg-[#121317]'
                    : backdrop === 'white'
                      ? 'bg-[#F7F6F1]'
                      : 'checkerboard-alpha';

                return (
                  <article
                    key={spec.number}
                    className={`rounded-2xl border bg-[#12141C] overflow-hidden flex flex-col transition-transform duration-150 hover:-translate-y-0.5 ${
                      isActive ? 'border-[#D4AF37] ring-1 ring-[#D4AF37]/40' : 'border-[#222634]'
                    }`}
                  >
                    <div className={`aspect-square w-full p-4 flex items-center justify-center ${plateBgClass}`}>
                      {previewUrl ? (
                        <img
                          src={previewUrl}
                          alt={`Design ${numStr}: ${spec.name} — ${spec.styleTitle}`}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <div className="w-full h-full rounded-xl bg-gradient-to-br from-[#232632] to-[#14161D]" />
                      )}
                    </div>

                    <div className="p-4 flex-1 flex flex-col justify-between gap-3 border-t border-[#222532]">
                      <div>
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-mono-tabular text-lg font-bold leading-none text-[#D4AF37]">
                            #{numStr}
                          </span>
                          <div className="flex items-center gap-1.5 text-[11px] font-mono-tabular text-[#9AA0B0]">
                            <span className="capitalize">{spec.category}</span>
                            <span aria-hidden="true">·</span>
                            <span className="capitalize">{spec.finish}</span>
                          </div>
                        </div>
                        <h3 className="font-display text-base font-semibold text-[#F5F5F0] mt-1.5">
                          {spec.name}
                        </h3>
                        <p className="text-xs text-[#8F93A2] mt-0.5">{spec.styleTitle}</p>
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            onApplyDesign(spec, backdrop === 'black' ? 'black' : currentColor)
                          }
                          className="flex-1 min-h-[40px] px-3 text-xs font-semibold bg-[#2563EB] text-white rounded-lg hover:bg-[#1D4ED8] transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Apply to 3D</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadPng(spec)}
                          title={`Download #${numStr} ${spec.name} transparent PNG`}
                          aria-label={`Download PNG for Design ${numStr} ${spec.name}`}
                          className="min-h-[40px] min-w-[40px] px-2.5 text-xs font-medium text-[#C9CDD8] bg-[#0B0C10] border border-[#272B38] rounded-lg hover:border-[#D4AF37] hover:text-[#F5F5F0] inline-flex items-center justify-center cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
