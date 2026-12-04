import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  Flame,
  Grid2x2,
  Loader2,
  Palette,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import lookbookAtelierHeroImg from '../assets/images/lookbook_atelier_hero_1795290434173.jpg';
import {
  GRAPHIC_DESIGNS,
  getDesignPreviewUrl,
  padDesignNumber,
  subscribeDesignImagesReady,
} from '../data/designs';
import {
  APP_OWNER_EMAIL,
  GARMENT_CATALOG,
  LIGHTER_VARIANTS,
  type GarmentCategory,
  type GarmentColor,
  type GarmentType,
  type UserAccount,
} from '../types/studio';
import { hasPhotoClothMockup } from '../data/photoClothAssets';
import { getPhoneCaseModel } from '../data/phoneCatalog';
import { ClothProductThumbnail } from './ClothProductThumbnail';
import { GarmentSilhouetteIcon } from './GarmentSilhouetteIcon';
import { PhoneModelPicker } from './PhoneModelPicker';

export type OnboardingStep = 1 | 2;

type PhoneFolder = 'home' | Exclude<GarmentCategory, 'all'>;

interface OnboardingFlowProps {
  step: OnboardingStep;
  garment: GarmentType | null;
  color: GarmentColor | null;
  lighterColorHex?: string;
  phoneModelId?: string;
  account: UserAccount | null;
  onSelectGarment: (g: GarmentType) => void;
  onSelectColor: (c: GarmentColor) => void;
  onSelectLighterColor?: (hex: string, trimHex: string, edition: GarmentColor) => void;
  onSelectPhoneModel?: (modelId: string) => void;
  onSetStep: (s: OnboardingStep) => void;
  onEnterStudio: () => void;
  onUploadRealGarment?: (file: File) => void;
  realGarmentBusy?: boolean;
  onOpenCatalog: () => void;
  onOpenAccountModal: (options?: {
    mode?: 'register' | 'login';
    prefillEmail?: string;
    tab?: 'inbox' | 'orders' | 'owner' | 'profile';
  }) => void;
}

const FOLDER_META: Record<
  Exclude<GarmentCategory, 'all'>,
  { title: string; subtitle: string; countLabel: string }
> = {
  lighters: {
    title: 'Lighters',
    subtitle: '16 Metallic & Lacquer Colors',
    countLabel: '16',
  },
  clothes: {
    title: 'Clothes',
    subtitle: 'Tees, Polos, Jeans, Cargos, Dresses & Caps',
    countLabel: '13',
  },
  winter: {
    title: 'Winter Stuff',
    subtitle: 'Hoodies, Sweats, Varsity, Puffers & Coats',
    countLabel: '11',
  },
  glass: {
    title: 'Glass & Cups',
    subtitle: 'Mugs, Coffee Cups & Clear Glass',
    countLabel: '6',
  },
  tech_bags: {
    title: 'Phone & Bags',
    subtitle: '128 Phone Cases, Purse & Tote',
    countLabel: '3',
  },
};

const QUICK_LAUNCH_APPS: {
  id: GarmentType | 'catalog';
  shortLabel: string;
  accentHex?: string;
}[] = [
  { id: 'tshirt', shortLabel: 'T-Shirt' },
  { id: 'shirt', shortLabel: 'Shirt' },
  { id: 'hoodie', shortLabel: 'Hoodie' },
  { id: 'cap', shortLabel: 'Cap' },
  { id: 'longsleeve', shortLabel: 'Long Sleeve' },
  { id: 'jacket', shortLabel: 'Bomber' },
  { id: 'puffer_jacket', shortLabel: 'Puffer' },
  { id: 'beanie', shortLabel: 'Beanie' },
  { id: 'phone', shortLabel: 'Phone Case' },
  { id: 'iced_glass', shortLabel: 'Iced Glass' },
  { id: 'tote', shortLabel: 'Tote Bag' },
  { id: 'catalog', shortLabel: '173 Prints' },
];

const BLACK_EDITION_SAMPLES = [
  { num: 3, alt: '03 Crowned Lion Crest artwork' },
  { num: 55, alt: '55 Kinetic Tiger artwork' },
  { num: 82, alt: '82 Neural Lotus artwork' },
];

const WHITE_EDITION_SAMPLES = [
  { num: 22, alt: '22 Pink Monarch Butterfly artwork' },
  { num: 104, alt: '104 Crane Horizon artwork' },
  { num: 132, alt: '132 Obsidian Sun Dial artwork' },
];

export function OnboardingFlow({
  step,
  garment,
  color,
  lighterColorHex,
  phoneModelId,
  account,
  onSelectGarment,
  onSelectColor,
  onSelectLighterColor,
  onSelectPhoneModel,
  onSetStep,
  onEnterStudio,
  onUploadRealGarment,
  realGarmentBusy,
  onOpenCatalog,
  onOpenAccountModal,
}: OnboardingFlowProps) {
  const realGarmentInputRef = useRef<HTMLInputElement | null>(null);
  const [activeFolder, setActiveFolder] = useState<PhoneFolder>('home');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [, setLookbookTick] = useState(0);

  const handleRealGarmentPick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file && onUploadRealGarment) {
      onUploadRealGarment(file);
    }
  };

  useEffect(() => {
    const unsub = subscribeDesignImagesReady(() => setLookbookTick((n) => n + 1));
    return unsub;
  }, []);

  const selectedGarmentMeta = GARMENT_CATALOG.find((item) => item.id === garment);
  const isAppOwner = account?.email.toLowerCase() === APP_OWNER_EMAIL;

  const folderItems =
    activeFolder === 'home' || activeFolder === 'lighters'
      ? []
      : GARMENT_CATALOG.filter((item) => item.category === activeFolder);

  const handleChooseLighterColor = (
    hex: string,
    trimHex: string,
    edition: GarmentColor,
  ) => {
    if (onSelectLighterColor) {
      onSelectLighterColor(hex, trimHex, edition);
    } else {
      onSelectGarment('lighter');
      onSelectColor(edition);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#090A0E] text-[#F5F4EE] flex flex-col">
      <input
        ref={realGarmentInputRef}
        type="file"
        accept="image/*"
        onChange={handleRealGarmentPick}
        className="hidden"
      />
      {/* Clean Architectural Header */}
      <header className="w-full border-b border-[#1E222E] bg-[#090A0E]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 sm:py-3.5 flex items-center justify-between gap-3 sm:gap-8">
          <span className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#F5F4EE] whitespace-nowrap shrink-0">
            Ascent Shop
          </span>

          <nav
            aria-label="Design setup steps"
            className="hidden md:flex items-center gap-6 text-sm text-[#8F93A2]"
          >
            <button
              type="button"
              onClick={() => {
                setActiveFolder('home');
                onSetStep(1);
              }}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                step === 1 ? 'text-[#F5F4EE] font-semibold' : 'hover:text-[#F5F4EE]'
              }`}
            >
              01. 4×4 App Grid
            </button>
            <button
              type="button"
              disabled={!garment}
              onClick={() => garment && onSetStep(2)}
              className={`whitespace-nowrap shrink-0 transition-colors ${
                !garment
                  ? 'opacity-35 cursor-not-allowed'
                  : step === 2
                    ? 'text-[#F5F4EE] font-semibold cursor-pointer'
                    : 'hover:text-[#F5F4EE] cursor-pointer'
              }`}
            >
              02. Edition Finish
            </button>

            <button
              type="button"
              onClick={onOpenCatalog}
              className="whitespace-nowrap shrink-0 hover:text-[#D4AF37] transition-colors cursor-pointer text-[#C9CDD8]"
            >
              01–173 Catalog
            </button>

            <button
              type="button"
              onClick={() =>
                onOpenAccountModal({
                  mode: account ? undefined : 'register',
                  tab: isAppOwner ? 'owner' : 'orders',
                })
              }
              className="whitespace-nowrap shrink-0 hover:text-[#F5F4EE] transition-colors cursor-pointer inline-flex items-center gap-1.5 text-[#C9CDD8]"
            >
              <UserCheck className="w-3.5 h-3.5 text-[#D4AF37]" />
              {account
                ? isAppOwner
                  ? 'Owner Orders'
                  : account.displayName
                : 'Account'}
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                onOpenAccountModal({
                  mode: account ? undefined : 'register',
                  tab: isAppOwner ? 'owner' : 'orders',
                })
              }
              className="md:hidden px-3 py-2 min-h-[40px] text-xs font-semibold text-[#C9CDD8] bg-[#12141C] border border-[#222634] rounded-lg inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <UserCheck className="w-3.5 h-3.5 text-[#D4AF37]" />
              {account ? (isAppOwner ? 'Owner' : 'Account') : 'Account'}
            </button>

            <button
              type="button"
              onClick={onEnterStudio}
              className="px-3.5 sm:px-4 py-2 min-h-[40px] text-xs font-semibold bg-[#2563EB] text-white rounded-lg hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Open 3D Studio
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col justify-center max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {step === 1 ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-9 items-center">
            {/* Editorial Overview + Lookbook Preview */}
            <div className="lg:col-span-6 flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <p className="text-xs font-mono-tabular text-[#D4AF37]">
                  ASCENT ATELIER · 34 3D ITEMS · 128 PHONE MODELS · 173 CUTOUT PRINTS
                </p>
                <h1
                  className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#F5F4EE] leading-[1.03]"
                  style={{ textWrap: 'balance' }}
                >
                  Tap an App Square. Sketch Your Face in 3D.
                </h1>
                <p className="font-editorial italic text-lg sm:text-xl text-[#C8C3B8] leading-snug">
                  All-category 3D clothing, 128 smartphone cases &amp; 16 lighter finishes
                </p>
                <p className="text-sm text-[#989DAC] max-w-xl leading-relaxed">
                  Open any folder inside the 4×4 launcher: tap Clothes for T-Shirts, Polos, Jeans, Cargo Pants, Joggers, Dresses, Skirts &amp; Caps, Winter Stuff for Hoodies, Zip Hoodies, Sweatshirts, Varsity Jackets, Puffers &amp; Overcoats, Lighters for 16 finishes, Glass &amp; Cups for drinkware, or Phone &amp; Bags for 128 cases.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onEnterStudio}
                  className="px-5 py-3 min-h-[44px] text-sm font-semibold bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-xl inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <span>Launch 3D Studio</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                {onUploadRealGarment && (
                  <button
                    type="button"
                    disabled={Boolean(realGarmentBusy)}
                    onClick={() => realGarmentInputRef.current?.click()}
                    className="px-5 py-3 min-h-[44px] text-sm font-semibold bg-[#D4AF37] hover:bg-[#E2BF4E] text-[#090A0E] rounded-xl inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    {realGarmentBusy ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <ShieldCheck className="w-4 h-4" />
                    )}
                    <span>{realGarmentBusy ? 'Locking Garment...' : 'Preserve Real Garment'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenCatalog}
                  className="px-5 py-3 min-h-[44px] text-sm font-semibold bg-[#12141C] hover:border-[#D4AF37] text-[#F5F4EE] border border-[#272C3B] rounded-xl transition-colors cursor-pointer"
                >
                  Browse 173 Prints
                </button>
              </div>

              <div className="relative rounded-2xl overflow-hidden border border-[#232736] bg-[#12141C] h-44 sm:h-52">
                {!heroImgFailed ? (
                  <img
                    src={lookbookAtelierHeroImg}
                    alt="Ascent Shop studio collection on stone plinth"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#1C202C] via-[#12141B] to-[#090A0E]" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#090A0E]/92 via-[#090A0E]/20 to-transparent" />
                <div className="absolute bottom-3 left-4 right-4 flex items-baseline justify-between text-xs border-t border-white/10 pt-2.5">
                  <span className="font-editorial italic text-base text-[#F5F4EE]">
                    3D Sketch Face · Press-by-Hand Print Editor
                  </span>
                  <span className="font-mono-tabular text-[#D4AF37]">#01–#173</span>
                </div>
              </div>
            </div>

            {/* PHONE-STYLE 4x4 SQUARE APP GRID LAUNCHER */}
            <section
              aria-labelledby="phone-grid-heading"
              className="lg:col-span-6 flex justify-center"
            >
              <div className="w-full max-w-[440px] rounded-[2rem] border-2 border-[#272B38] bg-[#11131A] shadow-2xl p-4 sm:p-5 space-y-3.5">
                {/* Smartphone Top Bar & Folder Navigation */}
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#202432]">
                  {activeFolder === 'home' ? (
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-lg bg-[#2563EB]/20 border border-[#2563EB]/50 flex items-center justify-center">
                        <Grid2x2 className="w-3.5 h-3.5 text-[#60A5FA]" />
                      </div>
                      <div>
                        <h2
                          id="phone-grid-heading"
                          className="font-display text-sm font-bold text-[#F5F4EE] leading-tight"
                        >
                          Ascent Apps · 4×4
                        </h2>
                        <p className="text-[10px] text-[#8F93A2]">
                          Tap a folder or any square app tile
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveFolder('home')}
                        className="px-2.5 min-h-[34px] text-xs font-semibold rounded-lg bg-[#1A1E2A] border border-[#2B3144] text-[#F5F4EE] hover:border-[#D4AF37] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                        Home
                      </button>
                      <div>
                        <h2
                          id="phone-grid-heading"
                          className="font-display text-sm font-bold text-[#D4AF37] leading-tight"
                        >
                          {FOLDER_META[activeFolder].title}
                        </h2>
                        <p className="text-[10px] text-[#8F93A2]">
                          {FOLDER_META[activeFolder].subtitle}
                        </p>
                      </div>
                    </div>
                  )}

                  <span className="text-[10px] font-mono-tabular text-[#D4AF37] shrink-0">
                    {activeFolder === 'home'
                      ? '16 TILES'
                      : `${FOLDER_META[activeFolder].countLabel} ITEMS`}
                  </span>
                </div>

                {/* Folder Quick-Switch Strip */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  {(
                    [
                      { id: 'home', label: 'Home 4×4' },
                      { id: 'lighters', label: 'Lighters' },
                      { id: 'clothes', label: 'Clothes' },
                      { id: 'winter', label: 'Winter' },
                      { id: 'glass', label: 'Glass & Cups' },
                      { id: 'tech_bags', label: 'Phone & Bags' },
                    ] as { id: PhoneFolder; label: string }[]
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setActiveFolder(f.id)}
                      className={`px-2.5 min-h-[30px] text-[11px] font-semibold rounded-lg border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        activeFolder === f.id
                          ? 'bg-[#2563EB] text-white border-[#2563EB]'
                          : 'bg-[#0B0C10] text-[#9AA0B0] border-[#242836] hover:text-[#F5F4EE]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                {/* VIEW A: HOME 4x4 APP GRID (4 Folder Tiles + 12 Direct Square App Tiles = 16) */}
                {activeFolder === 'home' && (
                  <div className="grid grid-cols-4 gap-2 sm:gap-2.5">
                    {/* 1. Lighters Folder (16 Colors) */}
                    <button
                      type="button"
                      onClick={() => setActiveFolder('lighters')}
                      className="group aspect-square rounded-2xl bg-[#181B25] border border-[#D4AF37]/45 hover:border-[#D4AF37] p-1.5 flex flex-col items-center justify-between cursor-pointer transition-transform active:scale-95"
                    >
                      <div className="grid grid-cols-2 gap-1 w-9 h-9 p-1 rounded-xl bg-[#0D0F15] border border-[#282D3C]">
                        <span className="rounded-sm bg-[#16181F] border border-[#D4AF37]/40" />
                        <span className="rounded-sm bg-[#C8A349]" />
                        <span className="rounded-sm bg-[#991B24]" />
                        <span className="rounded-sm bg-[#1D4ED8]" />
                      </div>
                      <span className="text-[10px] font-semibold text-[#F5F4EE] truncate w-full text-center">
                        Lighters
                      </span>
                    </button>

                    {/* 2. Clothes Folder (Tees, Shirts, Pants, Shorts, Cap — ZERO Hoodie/Jacket) */}
                    <button
                      type="button"
                      onClick={() => setActiveFolder('clothes')}
                      className="group aspect-square rounded-2xl bg-[#181B25] border border-[#2B3144] hover:border-[#60A5FA] p-1.5 flex flex-col items-center justify-between cursor-pointer transition-transform active:scale-95"
                    >
                      <div className="grid grid-cols-2 gap-0.5 w-9 h-9 p-1 rounded-xl bg-[#0D0F15] border border-[#282D3C] place-items-center text-[#E4E7F0]">
                        <GarmentSilhouetteIcon garment="tshirt" className="w-3.5 h-3.5" />
                        <GarmentSilhouetteIcon garment="shirt" className="w-3.5 h-3.5" />
                        <GarmentSilhouetteIcon garment="pant" className="w-3.5 h-3.5" />
                        <GarmentSilhouetteIcon garment="cap" className="w-3.5 h-3.5" />
                      </div>
                      <span className="text-[10px] font-semibold text-[#F5F4EE] truncate w-full text-center">
                        Clothes
                      </span>
                    </button>

                    {/* 3. Winter Stuff Folder (Hoodie, Bomber, Puffer, Sweater, Fleece, Overcoat, Beanie, Scarf) */}
                    <button
                      type="button"
                      onClick={() => setActiveFolder('winter')}
                      className="group aspect-square rounded-2xl bg-[#181B25] border border-[#2B3144] hover:border-[#60A5FA] p-1.5 flex flex-col items-center justify-between cursor-pointer transition-transform active:scale-95"
                    >
                      <div className="grid grid-cols-2 gap-0.5 w-9 h-9 p-1 rounded-xl bg-[#0D0F15] border border-[#282D3C] place-items-center text-[#93C5FD]">
                        <GarmentSilhouetteIcon garment="hoodie" className="w-3.5 h-3.5" />
                        <GarmentSilhouetteIcon garment="puffer_jacket" className="w-3.5 h-3.5" />
                        <GarmentSilhouetteIcon garment="sweater" className="w-3.5 h-3.5" />
                        <GarmentSilhouetteIcon garment="beanie" className="w-3.5 h-3.5" />
                      </div>
                      <span className="text-[10px] font-semibold text-[#F5F4EE] truncate w-full text-center">
                        Winter
                      </span>
                    </button>

                    {/* 4. Glass & Cups Folder (Mug, Coffee Cup, Crystal Glass, Iced Glass, Thermo, Wine) */}
                    <button
                      type="button"
                      onClick={() => setActiveFolder('glass')}
                      className="group aspect-square rounded-2xl bg-[#181B25] border border-[#2B3144] hover:border-[#60A5FA] p-1.5 flex flex-col items-center justify-between cursor-pointer transition-transform active:scale-95"
                    >
                      <div className="grid grid-cols-2 gap-0.5 w-9 h-9 p-1 rounded-xl bg-[#0D0F15] border border-[#282D3C] place-items-center text-[#A5F3FC]">
                        <GarmentSilhouetteIcon garment="mug" className="w-3.5 h-3.5" />
                        <GarmentSilhouetteIcon garment="coffee_cup" className="w-3.5 h-3.5" />
                        <GarmentSilhouetteIcon garment="glass_tumbler" className="w-3.5 h-3.5" />
                        <GarmentSilhouetteIcon garment="wine_glass" className="w-3.5 h-3.5" />
                      </div>
                      <span className="text-[10px] font-semibold text-[#F5F4EE] truncate w-full text-center">
                        Glass
                      </span>
                    </button>

                    {/* 5-16. Direct Square App Icons */}
                    {QUICK_LAUNCH_APPS.map((app) => {
                      if (app.id === 'catalog') {
                        return (
                          <button
                            key="catalog"
                            type="button"
                            onClick={onOpenCatalog}
                            className="aspect-square rounded-2xl bg-[#181B25] border border-[#D4AF37]/40 hover:border-[#D4AF37] p-1.5 flex flex-col items-center justify-between cursor-pointer transition-transform active:scale-95"
                          >
                            <div className="w-9 h-9 rounded-xl bg-[#0D0F15] border border-[#282D3C] flex items-center justify-center">
                              <Palette className="w-4 h-4 text-[#D4AF37]" />
                            </div>
                            <span className="text-[10px] font-semibold text-[#D4AF37] truncate w-full text-center">
                              {app.shortLabel}
                            </span>
                          </button>
                        );
                      }
                      const meta = GARMENT_CATALOG.find((g) => g.id === app.id);
                      if (!meta) return null;
                      const isSelected = garment === meta.id;
                      const hasPhoto = hasPhotoClothMockup(meta.id);
                      return (
                        <button
                          key={meta.id}
                          type="button"
                          onClick={() => {
                            onSelectGarment(meta.id);
                            onSetStep(2);
                          }}
                          className={`aspect-square rounded-2xl border p-1.5 flex flex-col items-center justify-between cursor-pointer transition-transform active:scale-95 ${
                            isSelected
                              ? 'bg-[#2563EB] text-white border-[#2563EB]'
                              : 'bg-[#181B25] text-[#F5F4EE] border-[#252A38] hover:border-[#F5F4EE]'
                          }`}
                        >
                          <div
                            className={`rounded-xl border border-white/10 flex items-center justify-center overflow-hidden ${
                              hasPhoto ? 'w-11 h-11 bg-[#5F6166]' : 'w-9 h-9 bg-[#0D0F15]/80'
                            }`}
                          >
                            <ClothProductThumbnail
                              garment={meta.id}
                              color={color ?? 'black'}
                              className="w-full h-full object-cover"
                              iconClassName="w-5 h-5"
                            />
                          </div>
                          <span className="text-[10px] font-semibold truncate w-full text-center leading-tight">
                            {app.shortLabel}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* VIEW B: LIGHTERS FOLDER (ONLY 16 LIGHTER COLORS IN 4x4 GRID) */}
                {activeFolder === 'lighters' && (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-4 gap-2 sm:gap-2.5">
                      {LIGHTER_VARIANTS.map((variant) => {
                        const isPicked =
                          garment === 'lighter' &&
                          lighterColorHex?.toLowerCase() === variant.hex.toLowerCase();
                        return (
                          <button
                            key={variant.id}
                            type="button"
                            onClick={() =>
                              handleChooseLighterColor(
                                variant.hex,
                                variant.trimHex,
                                variant.edition,
                              )
                            }
                            className={`aspect-square rounded-2xl border p-1.5 flex flex-col items-center justify-between cursor-pointer transition-transform active:scale-95 ${
                              isPicked
                                ? 'bg-[#2563EB]/25 border-[#D4AF37] ring-2 ring-[#D4AF37]/50'
                                : 'bg-[#181B25] border-[#252A38] hover:border-[#D4AF37]'
                            }`}
                          >
                            {/* Miniature flip-lighter icon tinted in exact metallic hex */}
                            <div className="relative w-8 h-9 flex flex-col items-center justify-center">
                              <Flame
                                className="w-2.5 h-2.5 mb-0.5"
                                style={{ color: variant.trimHex }}
                              />
                              <div
                                className="w-5 h-6 rounded-sm border shadow-inner flex flex-col justify-between p-0.5"
                                style={{
                                  backgroundColor: variant.hex,
                                  borderColor: variant.trimHex,
                                }}
                              >
                                <span
                                  className="block w-full h-0.5 rounded-full opacity-80"
                                  style={{ backgroundColor: variant.trimHex }}
                                />
                              </div>
                            </div>
                            <span className="text-[9px] font-semibold text-[#E8E9EE] truncate w-full text-center leading-tight">
                              {variant.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-[11px] text-center text-[#8F93A2]">
                      Tap any of the 16 lighter finishes to open the 3D Lighter Customizer
                    </p>
                  </div>
                )}

                {/* VIEW C: CATEGORY FOLDER GRID (CLOTHES, WINTER, GLASS, PHONE & BAGS) */}
                {activeFolder !== 'home' && activeFolder !== 'lighters' && (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-4 gap-2 sm:gap-2.5">
                      {folderItems.map((item) => {
                        const isSelected = garment === item.id;
                        const hasPhoto = hasPhotoClothMockup(item.id);
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              onSelectGarment(item.id);
                              onSetStep(2);
                            }}
                            className={`aspect-square rounded-2xl border p-1.5 flex flex-col items-center justify-between cursor-pointer transition-transform active:scale-95 ${
                              isSelected
                                ? 'bg-[#2563EB] text-white border-[#2563EB]'
                                : 'bg-[#181B25] text-[#F5F4EE] border-[#252A38] hover:border-[#D4AF37]'
                            }`}
                          >
                            <div
                              className={`rounded-xl border border-white/10 flex items-center justify-center overflow-hidden ${
                                hasPhoto ? 'w-11 h-11 bg-[#5F6166]' : 'w-9 h-9 bg-[#0D0F15]/85'
                              }`}
                            >
                              <ClothProductThumbnail
                                garment={item.id}
                                color={color ?? 'black'}
                                className="w-full h-full object-cover"
                                iconClassName="w-5 h-5"
                              />
                            </div>
                            <div className="w-full text-center leading-tight">
                              <span className="block text-[10px] font-semibold truncate">
                                {item.label}
                              </span>
                              <span className="block text-[9px] font-mono-tabular text-[#D4AF37]">
                                ${item.price}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {/* 128-Model Brand Picker inside Phone & Bags folder */}
                    {activeFolder === 'tech_bags' && (
                      <PhoneModelPicker
                        compact
                        selectedModelId={phoneModelId}
                        onSelectModel={(modelId) => {
                          onSelectPhoneModel?.(modelId);
                          onSelectGarment('phone');
                        }}
                      />
                    )}

                    {/* Quick Phone Dock Row */}
                    <div className="pt-2 border-t border-[#202432] flex items-center justify-between text-[11px] text-[#8F93A2]">
                      <span>
                        {activeFolder === 'tech_bags'
                          ? 'Pick any phone model, then tap Phone Case above'
                          : 'Tap an item to choose Black / White edition'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveFolder('home')}
                        className="text-[#60A5FA] hover:underline cursor-pointer font-semibold"
                      >
                        All Folders
                      </button>
                    </div>
                  </div>
                )}

                {/* Phone Home Indicator Bar */}
                <div className="pt-1 flex justify-center">
                  <button
                    type="button"
                    aria-label="Return to home 4x4 grid"
                    onClick={() => setActiveFolder('home')}
                    className="w-24 h-1.5 rounded-full bg-[#2E3446] hover:bg-[#D4AF37] transition-colors cursor-pointer"
                  />
                </div>
              </div>
            </section>
          </div>
        ) : (
          /* STEP 02: BLACK / WHITE MATERIAL EDITION */
          <section aria-labelledby="step-color-heading" className="space-y-5 sm:space-y-6">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <div className="flex items-center gap-3 sm:gap-4">
                <button
                  type="button"
                  onClick={() => onSetStep(1)}
                  className="inline-flex items-center gap-1.5 min-h-[40px] text-sm font-medium text-[#A3A7B5] hover:text-[#F5F4EE] cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back to 4×4 Apps
                </button>
                <h2 id="step-color-heading" className="font-display text-xl sm:text-2xl font-semibold">
                  02. Choose edition finish &amp; open 3D studio
                </h2>
              </div>
              <div className="text-xs text-[#8F93A2] flex items-center gap-2">
                <span>
                  {selectedGarmentMeta?.label ?? 'T-Shirt'}
                  {selectedGarmentMeta?.id === 'phone'
                    ? ` · ${getPhoneCaseModel(phoneModelId).name}`
                    : ''}{' '}
                  (${selectedGarmentMeta?.price ?? 10})
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">Step 02 of 02</span>
              </div>
            </div>

            {selectedGarmentMeta?.id === 'phone' && (
              <div className="max-w-4xl">
                <PhoneModelPicker
                  selectedModelId={phoneModelId}
                  onSelectModel={(modelId) => onSelectPhoneModel?.(modelId)}
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 max-w-4xl">
              {(['black', 'white'] as GarmentColor[]).map((swatch) => {
                const isSelected = color === swatch;
                const isBlack = swatch === 'black';
                const sampleTiles = isBlack ? BLACK_EDITION_SAMPLES : WHITE_EDITION_SAMPLES;
                return (
                  <button
                    key={swatch}
                    type="button"
                    onClick={() => onSelectColor(swatch)}
                    className={`group text-left p-5 sm:p-7 rounded-2xl border transition-transform duration-150 cursor-pointer flex flex-col justify-between min-h-[225px] sm:min-h-[255px] hover:-translate-y-0.5 ${
                      isBlack
                        ? 'bg-[#12141C] text-[#F5F4EE] border-[#222634] hover:border-[#D4AF37]'
                        : 'bg-[#F5F3EE] text-[#090A0E] border-[#D4D1C7] hover:border-[#2563EB]'
                    } ${isSelected ? 'ring-2 ring-[#2563EB]' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div
                        className={`w-11 h-11 rounded-lg border ${
                          isBlack
                            ? 'bg-[#090A0D] border-[#2E3038]'
                            : 'bg-white border-[#D4D1C7]'
                        }`}
                      />
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                          isBlack ? 'text-[#D4AF37]' : 'text-[#2563EB]'
                        }`}
                      >
                        {isBlack ? 'Unlock 173 Black Prints' : 'Unlock 173 White Prints'}
                        <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 my-3">
                      {(['tshirt', 'shirt', 'hoodie'] as const).map((gId) => (
                        <div
                          key={gId}
                          className={`aspect-square rounded-lg overflow-hidden border border-[#2C303D] flex items-center justify-center ${
                            hasPhotoClothMockup(gId)
                              ? 'bg-[#5F6166]'
                              : isBlack
                                ? 'bg-[#181B25]'
                                : 'bg-[#EAE7DF]'
                          }`}
                        >
                          <ClothProductThumbnail
                            garment={gId}
                            color={swatch}
                            side="front"
                            className="w-full h-full object-cover"
                            iconClassName={`w-8 h-8 ${isBlack ? 'text-[#F5F4EE]' : 'text-[#12141C]'}`}
                          />
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-3 gap-2 mb-3">
                      {sampleTiles.map((tile) => {
                        const numStr = padDesignNumber(tile.num);
                        const designEntry = GRAPHIC_DESIGNS.find(
                          (d) => d.id === `ascent-${numStr}-${swatch}`,
                        );
                        const previewSrc = designEntry
                          ? getDesignPreviewUrl(designEntry, swatch, 180)
                          : '';
                        return (
                          <div
                            key={tile.alt}
                            className={`aspect-square rounded-lg overflow-hidden border p-1.5 flex items-center justify-center ${
                              isBlack
                                ? 'border-[#252834] bg-[#090A0E]'
                                : 'border-[#D4D1C7] bg-white'
                            }`}
                          >
                            {previewSrc && (
                              <img
                                src={previewSrc}
                                alt={tile.alt}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-contain"
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <div>
                      <h3 className="font-display text-2xl sm:text-3xl font-bold capitalize">
                        {swatch} Edition
                      </h3>
                      <p
                        className={`text-sm mt-1 ${
                          isBlack ? 'text-[#A3A7B5]' : 'text-[#3F4148]'
                        }`}
                      >
                        {isBlack
                          ? 'Deep Obsidian Matte · 173 zero-BG prints + 3D Body Sketch'
                          : 'Chalk Optical Finish · 173 zero-BG prints + 3D Body Sketch'}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        <footer className="mt-8 pt-5 border-t border-[#1C202B] flex flex-wrap items-center justify-between gap-3 text-xs text-[#7D8294]">
          <span className="font-editorial italic text-sm text-[#A9AEB9]">
            Ascent Shop Atelier · Crafted in Real-Time WebGL
          </span>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-tabular">
            <span>34 3D Products</span>
            <span aria-hidden="true">·</span>
            <span>128 Phone Cases</span>
            <span aria-hidden="true">·</span>
            <span>3D Face Sketch-to-Body</span>
            <span aria-hidden="true">·</span>
            <span>Zero-BG Cutouts</span>
          </div>
        </footer>
      </main>
    </div>
  );
}
