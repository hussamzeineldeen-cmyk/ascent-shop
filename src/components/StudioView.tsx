import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import {
  Camera,
  CheckCircle2,
  ChevronDown,
  Columns2,
  Copy,
  CreditCard,
  Download,
  Eraser,
  ExternalLink,
  Eye,
  EyeOff,
  Flame,
  FlipHorizontal2,
  Loader2,
  MessageCircle,
  Minus,
  Moon,
  Move,
  Palette,
  Plus,
  RotateCcw,
  RotateCw,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Sun,
  SwitchCamera,
  Trash2,
  Upload,
  User,
  Waves,
  Wind,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  GRAPHIC_DESIGNS,
  formatDesignLabel,
  getDesignsForColor,
  padDesignNumber,
  registerCustomGalleryDesign,
  resolveDesignForColor,
  subscribeDesignImagesReady,
  type DesignCategory,
  type DesignCollection,
} from '../data/designs';
import { inspectRealGarment, scanBodyFor3D } from '../lib/aiClient';
import { readGarmentFileAsDataUrl } from '../lib/realGarmentComposer';
import {
  buildWhatsAppOrderText,
  buildWhatsAppOrderUrl,
  cleanCardDigits,
  detectCardBrand,
  formatCardNumberDisplay,
  formatExpiryInput,
  openWhatsAppOrderSummary,
  processGalleryImageFile,
  renderCustomNameTypographyDataUrl,
  validateCreditCard,
} from '../lib/checkoutPayment';
import {
  calculateGarmentCustomizationPrice,
  DESIGN_TIER_LABELS,
  DESIGN_TIER_PRICES,
  getLayerPrice,
  getPresetScaleForTier,
  inferLayerKind,
  NAME_TIER_LABELS,
  NAME_TIER_PRICES,
  resolveEffectiveLayerTier,
  scaleToSizeTier,
  validateAndRecomputeCartOrder,
} from '../lib/pricing';
import { validatePhoneNumber } from '../lib/firebase';
import {
  APP_OWNER_EMAIL,
  BODY_POSE_OPTIONS,
  formatSideLabel,
  GARMENT_CATALOG,
  GARMENT_COLOR_PRESETS,
  getPrintableSidesForGarment,
  getValidSizeForGarment,
  isWearableGarment,
  LIGHTER_VARIANTS,
  OWNER_WHATSAPP_DISPLAY,
  SIZE_SPECS,
  SKIN_TONE_PRESETS,
  type BgRemovalMode,
  type BodyPoseMode,
  type CartItem,
  type DesignSide,
  type DesignSizeTier,
  type FaceSketchStyle,
  type GarmentCategory,
  type GarmentColor,
  type GarmentSize,
  type InteractionMode,
  type LayerSizeTier,
  type NameSizeTier,
  type OrderRecord,
  type PaymentMethod,
  type PlacedDesign,
  type StageLightingMood,
  type StudioConfig,
  type UserAccount,
  type WindMode,
} from '../types/studio';
import { useClothPhysics } from '../hooks/useClothPhysics';
import { hasPhotoClothMockup } from '../data/photoClothAssets';
import {
  DEFAULT_PHONE_MODEL_ID,
  getPhoneCaseModel,
} from '../data/phoneCatalog';
import { ClothProductThumbnail } from './ClothProductThumbnail';
import { GarmentSilhouetteIcon } from './GarmentSilhouetteIcon';
import { PhoneModelPicker } from './PhoneModelPicker';
import { QuickLookModal } from './QuickLookModal';
import { RealGarmentStudioPanel } from './RealGarmentStudioPanel';
import { StudioDesignPicker } from './StudioDesignPicker';
import {
  GarmentViewport3D,
  type GarmentViewportHandle,
} from './GarmentViewport3D';

interface StudioViewProps {
  config: StudioConfig;
  account: UserAccount | null;
  cart: CartItem[];
  initialSheet?: ActiveSheet;
  onConsumeInitialSheet?: () => void;
  onChangeConfig: (updater: (prev: StudioConfig) => StudioConfig) => void;
  onAddToCart: (thumbnailDataUrl: string) => void;
  onUpdateCartQuantity: (id: string, delta: number) => void;
  onRemoveCartItem: (id: string) => void;
  onPlaceOrder: (shipping: {
    customerName: string;
    customerEmail: string;
    phone: string;
    phoneVerified: boolean;
    shippingAddress: string;
    city: string;
    paymentMethod: PaymentMethod;
    cardBrand?: string;
    cardLast4?: string;
    whatsappNotified?: boolean;
  }) => Promise<OrderRecord>;
  onOpenCatalog: () => void;
  onOpenAccountModal: (tab?: 'inbox' | 'orders' | 'owner' | 'profile') => void;
  onBackToWelcome: () => void;
}

type ActiveSheet = 'designs' | 'cloth' | 'scan' | 'adjust' | 'ai' | null;

const PRODUCT_FILTER_TABS: { id: GarmentCategory; label: string }[] = [
  { id: 'all', label: 'All (34)' },
  { id: 'lighters', label: 'Lighters (16)' },
  { id: 'clothes', label: 'Clothes (13)' },
  { id: 'winter', label: 'Winter (11)' },
  { id: 'glass', label: 'Glass & Cups (6)' },
  { id: 'tech_bags', label: 'Phone & Bags (3)' },
];

function createLayerId(): string {
  return `layer_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

async function downscaleFaceFileToJpeg(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode selected face photo.'));
      el.src = objectUrl;
    });
    const maxDim = 512;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const w = Math.max(64, Math.round(img.width * scale));
    const h = Math.max(64, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL('image/jpeg', 0.88);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function StudioView({
  config,
  account,
  cart,
  initialSheet = null,
  onConsumeInitialSheet,
  onChangeConfig,
  onAddToCart,
  onUpdateCartQuantity,
  onRemoveCartItem,
  onPlaceOrder,
  onOpenCatalog,
  onOpenAccountModal,
  onBackToWelcome,
}: StudioViewProps) {
  const viewportRef = useRef<GarmentViewportHandle | null>(null);
  const [stripHidden, setStripHidden] = useState(false);
  const [activeSheet, setActiveSheet] = useState<ActiveSheet>(initialSheet);
  const [expandDesigns, setExpandDesigns] = useState(false);
  const [collectionFilter, setCollectionFilter] = useState<DesignCollection>('all');
  const [category, setCategory] = useState<DesignCategory>('all');
  const [designSearchQuery, setDesignSearchQuery] = useState('');
  const [stackMode, setStackMode] = useState<'replace' | 'add'>('replace');
  const [garmentCategoryFilter, setGarmentCategoryFilter] =
    useState<GarmentCategory>('all');
  const [interactionMode, setInteractionMode] = useState<InteractionMode>('rotate');
  const [showHandles, setShowHandles] = useState(true);
  const [autoSpin, setAutoSpin] = useState(false);
  const [lightingMood, setLightingMood] = useState<StageLightingMood>('gallery_daylight');
  const [windMode, setWindMode] = useState<WindMode>('breeze');
  const [clothPhysicsEnabled, setClothPhysicsEnabled] = useState(true);
  const [garmentMenuOpen, setGarmentMenuOpen] = useState(false);
  const [quickLookOpen, setQuickLookOpen] = useState(false);

  const clothPhysics = useClothPhysics({
    garment: config.garment,
    enabled: clothPhysicsEnabled,
    windMode,
  });

  // 3D Body Scanner & Live AR Camera Mirror state
  const bodyScanUploadInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const [cameraStreamState, setCameraStreamState] = useState<MediaStream | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scanBusy, setScanBusy] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanGuidePhase, setScanGuidePhase] = useState<'align' | 'turn'>('align');
  const [pendingRawScanUrl, setPendingRawScanUrl] = useState<string | null>(null);
  const [arMirrorActive, setArMirrorActive] = useState(false);
  const [arFacingMode, setArFacingMode] = useState<'user' | 'environment'>('user');
  const [arTrackingState, setArTrackingState] = useState<{
    status: 'loading' | 'searching' | 'locked' | 'error';
    armsOccluding: boolean;
    hasHips: boolean;
    errorMessage?: string;
  }>({
    status: 'loading',
    armsOccluding: false,
    hasHips: false,
  });
  const [arScale, setArScale] = useState(1.0);
  const [arOffsetY, setArOffsetY] = useState(0.0);
  const [compareRealOriginalOpen, setCompareRealOriginalOpen] = useState(false);
  const [compareRealSide, setCompareRealSide] = useState<'front' | 'back'>('front');
  const [lockingRealGarment, setLockingRealGarment] = useState(false);

  const [aiCatalogBump, setAiCatalogBump] = useState(0);

  // User gallery upload, custom design name & live background removal state
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadPanelOpen, setUploadPanelOpen] = useState(false);
  const [customDesignName, setCustomDesignName] = useState('');
  const [nameSizeTier, setNameSizeTier] = useState<NameSizeTier>('medium');
  const [pendingUploadFile, setPendingUploadFile] = useState<File | null>(null);
  const [rawUploadPreview, setRawUploadPreview] = useState<string | null>(null);
  const [pendingUploadPreview, setPendingUploadPreview] = useState<string | null>(null);
  const [removeUploadBg, setRemoveUploadBg] = useState(true);
  const [uploadBgMode, setUploadBgMode] = useState<BgRemovalMode>('edge');
  const [uploadBgTolerance, setUploadBgTolerance] = useState(42);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [pricePopoverOpen, setPricePopoverOpen] = useState(false);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [checkoutMode, setCheckoutMode] = useState(false);
  const [addFeedback, setAddFeedback] = useState(false);

  // Dual checkout state
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('credit_card');
  const [cardHolderName, setCardHolderName] = useState(account?.displayName || '');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvc, setCardCvc] = useState('');

  const [customerName, setCustomerName] = useState(account?.displayName || '');
  const [customerEmail, setCustomerEmail] = useState(account?.email || '');
  const [phone, setPhone] = useState(account?.phone || '');
  const [phoneVerified, setPhoneVerified] = useState(Boolean(account?.phoneVerified));
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [phoneFeedback, setPhoneFeedback] = useState<string | null>(null);
  const [shippingAddress, setShippingAddress] = useState('');
  const [city, setCity] = useState('');
  const [placingOrder, setPlacingOrder] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);
  const [copiedWhatsappMsg, setCopiedWhatsappMsg] = useState(false);
  const [whatsappOrderNote, setWhatsappOrderNote] = useState('');

  const isAppOwner = account?.email.toLowerCase() === APP_OWNER_EMAIL;
  const detectedCardBrand = useMemo(
    () => detectCardBrand(cleanCardDigits(cardNumber)),
    [cardNumber],
  );

  const stopCameraStream = useCallback(() => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((track) => track.stop());
      cameraStreamRef.current = null;
    }
    setCameraStreamState(null);
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraOpen(false);
    setArMirrorActive(false);
    setArTrackingState({
      status: 'loading',
      armsOccluding: false,
      hasHips: false,
    });
  }, []);

  useEffect(() => {
    return () => stopCameraStream();
  }, [stopCameraStream]);

  useEffect(() => {
    if (activeSheet !== 'scan' && !arMirrorActive) {
      stopCameraStream();
    }
  }, [activeSheet, arMirrorActive, stopCameraStream]);

  useEffect(() => {
    if (initialSheet) {
      setActiveSheet(initialSheet);
      onConsumeInitialSheet?.();
    }
  }, [initialSheet, onConsumeInitialSheet]);

  useEffect(() => {
    if (!cameraOpen) {
      setScanGuidePhase('align');
      return;
    }
    let alignedTicks = 0;
    const probeCanvas = document.createElement('canvas');
    probeCanvas.width = 48;
    probeCanvas.height = 48;
    const probeCtx = probeCanvas.getContext('2d');

    const timer = window.setInterval(() => {
      const vid = videoRef.current;
      if (!vid || vid.videoWidth === 0 || !probeCtx) return;
      probeCtx.drawImage(vid, 0, 0, 48, 48);
      const px = probeCtx.getImageData(0, 0, 48, 48).data;
      // Compare center torso zone vs outer edges to verify subject entered frame
      let centerSum = 0;
      let centerCount = 0;
      let edgeSum = 0;
      let edgeCount = 0;
      for (let y = 0; y < 48; y++) {
        for (let x = 0; x < 48; x++) {
          const i = (y * 48 + x) * 4;
          const lum = px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114;
          if (x >= 16 && x <= 31 && y >= 14 && y <= 40) {
            centerSum += lum;
            centerCount++;
          } else if (x <= 5 || x >= 42) {
            edgeSum += lum;
            edgeCount++;
          }
        }
      }
      const centerAvg = centerSum / Math.max(1, centerCount);
      const edgeAvg = edgeSum / Math.max(1, edgeCount);
      const hasSubjectContrast = Math.abs(centerAvg - edgeAvg) > 10 || centerAvg > 28;
      if (hasSubjectContrast) {
        alignedTicks += 1;
        if (alignedTicks >= 4) {
          setScanGuidePhase('turn');
        }
      }
    }, 300);

    return () => window.clearInterval(timer);
  }, [cameraOpen]);

  useEffect(() => {
    const unsub = subscribeDesignImagesReady(() => setAiCatalogBump((n) => n + 1));
    return unsub;
  }, []);

  useEffect(() => {
    if (account) {
      if (!customerName) setCustomerName(account.displayName);
      if (!customerEmail) setCustomerEmail(account.email);
      if (!phone && account.phone) {
        setPhone(account.phone);
        setPhoneVerified(Boolean(account.phoneVerified));
      }
    }
  }, [account, customerName, customerEmail, phone]);

  const printableSides = useMemo(
    () => getPrintableSidesForGarment(config.garment),
    [config.garment],
  );

  const sideLayers = useMemo(
    () => config.layers.filter((l) => l.side === config.activeSide),
    [config.layers, config.activeSide],
  );

  const selectedLayer: PlacedDesign | null = useMemo(() => {
    if (config.selectedLayerId) {
      const found = config.layers.find((l) => l.id === config.selectedLayerId);
      if (found) return found;
    }
    return sideLayers[sideLayers.length - 1] ?? null;
  }, [config.selectedLayerId, config.layers, sideLayers]);

  const activeDesignMeta = useMemo(
    () =>
      selectedLayer
        ? GRAPHIC_DESIGNS.find((d) => d.id === selectedLayer.designId) ?? null
        : null,
    [selectedLayer, aiCatalogBump],
  );

  const activeGarmentMeta = useMemo(
    () =>
      GARMENT_CATALOG.find((g) => g.id === config.garment) ?? GARMENT_CATALOG[0],
    [config.garment],
  );

  const visibleProductCatalog = useMemo(
    () =>
      garmentCategoryFilter === 'all'
        ? GARMENT_CATALOG
        : GARMENT_CATALOG.filter((item) => item.category === garmentCategoryFilter),
    [garmentCategoryFilter],
  );

  const colorEditionDesigns = useMemo(
    () => getDesignsForColor(config.color),
    [config.color, aiCatalogBump],
  );

  const filteredDesigns = useMemo(() => {
    const q = designSearchQuery.trim().toLowerCase().replace(/^#/, '');
    return colorEditionDesigns.filter((d) => {
      if (
        collectionFilter !== 'all' &&
        !d.isAiGenerated &&
        !d.isCustomUpload &&
        d.collection !== collectionFilter
      ) {
        return false;
      }
      if (category !== 'all' && d.category !== category) return false;
      if (q) {
        const numStr = d.index > 0 ? padDesignNumber(d.index) : '';
        return (
          d.name.toLowerCase().includes(q) ||
          (d.styleTitle?.toLowerCase().includes(q) ?? false) ||
          numStr.includes(q) ||
          String(d.index) === q
        );
      }
      return true;
    });
  }, [category, collectionFilter, colorEditionDesigns, designSearchQuery]);

  const pricingBreakdown = useMemo(
    () =>
      calculateGarmentCustomizationPrice({
        garment: config.garment,
        color: config.color,
        size: config.size,
        layers: config.layers,
        lighterColorHex: config.lighterColorHex,
      }),
    [
      config.garment,
      config.color,
      config.size,
      config.layers,
      config.lighterColorHex,
    ],
  );

  const cartOrderSummary = useMemo(
    () => validateAndRecomputeCartOrder(cart),
    [cart],
  );

  const cartCount = cartOrderSummary.itemsCount;
  const cartSubtotal = cartOrderSummary.totalAmount;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (quickLookOpen) {
        return;
      }
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setStripHidden((v) => !v);
      } else if (e.key === 'Escape') {
        setActiveSheet(null);
        setGarmentMenuOpen(false);
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedLayer) {
        onChangeConfig((prev) => ({
          ...prev,
          layers: prev.layers.filter((l) => l.id !== selectedLayer.id),
          selectedLayerId: null,
        }));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onChangeConfig, quickLookOpen, selectedLayer]);

  const handleSelectColor = (nextColor: GarmentColor) => {
    setCategory('all');
    onChangeConfig((prev) => ({
      ...prev,
      color: nextColor,
      layers: prev.layers.map((layer) => ({
        ...layer,
        designId: resolveDesignForColor(layer.designId, nextColor),
      })),
    }));
  };

  const handleSelectProduct = (productId: StudioConfig['garment']) => {
    const validSides = getPrintableSidesForGarment(productId);
    onChangeConfig((prev) => ({
      ...prev,
      garment: productId,
      size: getValidSizeForGarment(productId, prev.size),
      activeSide: validSides.includes(prev.activeSide) ? prev.activeSide : 'front',
      phoneModelId:
        productId === 'phone'
          ? prev.phoneModelId || DEFAULT_PHONE_MODEL_ID
          : prev.phoneModelId,
    }));
  };

  const handleApplyPhotoPackDesigns = (
    targetGarment?: 'tshirt' | 'shirt' | 'hoodie',
  ) => {
    setAutoSpin(false);
    onChangeConfig((prev) => {
      const nextGarment =
        targetGarment ??
        (prev.garment === 'tshirt' || prev.garment === 'shirt' || prev.garment === 'hoodie'
          ? prev.garment
          : 'hoodie');
      const edition = prev.color;
      const frontId = `ascent-151-${edition}`;
      const sleeveId = `ascent-152-${edition}`;
      const frontLayer: PlacedDesign = {
        id: createLayerId(),
        designId: frontId,
        side: 'front',
        x: 0,
        y: 0.16,
        scale: 0.96,
        rotation: 0,
        removeBg: true,
        bgMode: 'edge',
        bgTolerance: 42,
      };
      const sleeveLayer: PlacedDesign = {
        id: createLayerId(),
        designId: sleeveId,
        side: 'right_sleeve',
        x: 0,
        y: 0.08,
        scale: 0.88,
        rotation: 0,
        removeBg: true,
        bgMode: 'edge',
        bgTolerance: 42,
      };
      return {
        ...prev,
        garment: nextGarment,
        size: getValidSizeForGarment(nextGarment, prev.size),
        activeSide: 'front',
        layers: [frontLayer, sleeveLayer],
        selectedLayerId: frontLayer.id,
      };
    });
    clothPhysics.triggerShake(0.65);
    viewportRef.current?.focusSide('front');
  };

  const handleSelectSide = (side: DesignSide) => {
    setAutoSpin(false);
    onChangeConfig((prev) => {
      const sideHits = prev.layers.filter((l) => l.side === side);
      const nextSelected =
        sideHits.find((l) => l.id === prev.selectedLayerId)?.id ??
        sideHits[sideHits.length - 1]?.id ??
        null;
      return { ...prev, activeSide: side, selectedLayerId: nextSelected };
    });
    viewportRef.current?.focusSide(side);
  };

  const handleCycleSide = () => {
    const idx = printableSides.indexOf(config.activeSide);
    const nextSide = printableSides[(idx + 1) % printableSides.length] ?? 'front';
    handleSelectSide(nextSide);
  };

  const getDefaultPlacementForGarment = (garment: StudioConfig['garment'], countOnSide: number) => {
    const isSleeve =
      config.activeSide === 'left_sleeve' || config.activeSide === 'right_sleeve';
    const baseY =
      isSleeve
        ? 0.05
        : garment === 'pant' ||
            garment === 'jeans' ||
            garment === 'cargo_pants' ||
            garment === 'joggers' ||
            garment === 'sweatpants' ||
            garment === 'skirt' ||
            garment === 'shorts'
          ? 0.08
          : garment === 'overcoat'
            ? 0.12
            : garment === 'beanie' || garment === 'scarf'
              ? 0.04
              : garment === 'purse' ||
                  garment === 'tote' ||
                  garment === 'mug' ||
                  garment === 'coffee_cup' ||
                  garment === 'glass_tumbler' ||
                  garment === 'iced_glass' ||
                  garment === 'thermo_cup' ||
                  garment === 'wine_glass' ||
                  garment === 'lighter' ||
                  garment === 'phone'
                ? 0
                : 0.14;
    const baseScale = isSleeve
      ? 0.72
      : garment === 'cap' ||
          garment === 'beanie' ||
          garment === 'scarf' ||
          garment === 'purse' ||
          garment === 'lighter' ||
          garment === 'coffee_cup' ||
          garment === 'glass_tumbler' ||
          garment === 'iced_glass' ||
          garment === 'thermo_cup' ||
          garment === 'wine_glass'
        ? 0.76
        : garment === 'phone'
          ? 0.84
          : 0.85;
    const staggerX = countOnSide === 0 ? 0 : ((countOnSide % 3) - 1) * 0.24;
    const staggerY = countOnSide === 0 ? baseY : baseY - Math.min(2, countOnSide) * 0.18;
    return { x: staggerX, y: staggerY, scale: baseScale };
  };

  const handleSelectDesign = useCallback(
    (designId: string) => {
      const designMeta = GRAPHIC_DESIGNS.find((d) => d.id === designId);
      const designLabel = formatDesignLabel(designMeta);
      onChangeConfig((prev) => {
        const curSide = prev.activeSide;
        const onSide = prev.layers.filter((l) => l.side === curSide);
        const existingTarget =
          stackMode === 'replace'
            ? (prev.layers.find(
                (l) => l.id === prev.selectedLayerId && l.side === curSide,
              ) ?? onSide[onSide.length - 1])
            : undefined;

        if (existingTarget) {
          return {
            ...prev,
            layers: prev.layers.map((l) =>
              l.id === existingTarget.id
                ? {
                    ...l,
                    designId,
                    kind: 'design' as const,
                    label: designLabel,
                    sizeTier:
                      l.sizeTier ?? scaleToSizeTier(l.scale, 'design'),
                    removeBg: l.removeBg !== false,
                  }
                : l,
            ),
            selectedLayerId: existingTarget.id,
          };
        }

        const def = getDefaultPlacementForGarment(prev.garment, onSide.length);
        const created: PlacedDesign = {
          id: createLayerId(),
          designId,
          side: curSide,
          kind: 'design',
          sizeTier: scaleToSizeTier(def.scale, 'design'),
          label: designLabel,
          x: def.x,
          y: def.y,
          scale: def.scale,
          rotation: 0,
          removeBg: true,
          bgMode: 'edge',
          bgTolerance: 42,
        };
        return {
          ...prev,
          layers: [...prev.layers, created],
          selectedLayerId: created.id,
        };
      });
      if (stackMode === 'add') setStackMode('replace');
      clothPhysics.triggerShake(0.42);
    },
    [clothPhysics, onChangeConfig, stackMode, config.activeSide],
  );

  const handleMoveLayer = useCallback(
    (layerId: string, x: number, y: number) => {
      onChangeConfig((prev) => ({
        ...prev,
        layers: prev.layers.map((l) => (l.id === layerId ? { ...l, x, y } : l)),
      }));
    },
    [onChangeConfig],
  );

  const handleTransformLayer = useCallback(
    (layerId: string, patch: Partial<PlacedDesign>) => {
      onChangeConfig((prev) => ({
        ...prev,
        layers: prev.layers.map((l) => {
          if (l.id !== layerId) return l;
          const nextPatch: Partial<PlacedDesign> = { ...patch };
          if (patch.scale !== undefined && patch.sizeTier === undefined) {
            nextPatch.sizeTier = scaleToSizeTier(patch.scale, inferLayerKind(l));
          }
          return { ...l, ...nextPatch };
        }),
      }));
    },
    [onChangeConfig],
  );

  const handleDeleteLayer = useCallback(
    (layerId: string) => {
      onChangeConfig((prev) => {
        const nextLayers = prev.layers.filter((l) => l.id !== layerId);
        const remainingOnSide = nextLayers.filter((l) => l.side === prev.activeSide);
        return {
          ...prev,
          layers: nextLayers,
          selectedLayerId: remainingOnSide[remainingOnSide.length - 1]?.id ?? null,
        };
      });
    },
    [onChangeConfig],
  );

  const updateSelectedLayer = useCallback(
    (patch: Partial<PlacedDesign>) => {
      if (!selectedLayer) return;
      handleTransformLayer(selectedLayer.id, patch);
    },
    [handleTransformLayer, selectedLayer],
  );

  const handleMirrorToOppositeSide = () => {
    if (!selectedLayer) return;
    const dstSide: DesignSide =
      config.activeSide === 'front'
        ? 'back'
        : config.activeSide === 'back'
          ? 'front'
          : config.activeSide === 'left_sleeve'
            ? 'right_sleeve'
            : 'left_sleeve';
    const cloned: PlacedDesign = {
      ...selectedLayer,
      id: createLayerId(),
      side: dstSide,
    };
    onChangeConfig((prev) => ({
      ...prev,
      layers: [...prev.layers, cloned],
    }));
  };

  const handleAddToCartClick = () => {
    const dataUrl = viewportRef.current?.captureSnapshot() ?? '';
    onAddToCart(dataUrl);
    setAddFeedback(true);
    window.setTimeout(() => setAddFeedback(false), 1600);
  };

  const handleExportPng = () => {
    const dataUrl = viewportRef.current?.captureSnapshot();
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `ascent-${config.garment}-${config.color}.png`;
    link.click();
  };

  const refreshPendingUploadPreview = async (
    file: File,
    removeBg: boolean,
    mode: BgRemovalMode,
    tolerance: number,
  ) => {
    setUploadBusy(true);
    try {
      const reprocessed = await processGalleryImageFile(file, {
        removeWhiteBackground: removeBg,
        mode,
        tolerance,
      });
      setPendingUploadPreview(reprocessed);
    } catch {
      // ignore preview reprocess errors
    } finally {
      setUploadBusy(false);
    }
  };

  const handlePickGalleryFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError(null);
    setUploadBusy(true);
    try {
      const [rawUrl, previewUrl] = await Promise.all([
        processGalleryImageFile(file, { removeWhiteBackground: false }),
        processGalleryImageFile(file, {
          removeWhiteBackground: removeUploadBg,
          mode: uploadBgMode,
          tolerance: uploadBgTolerance,
        }),
      ]);
      setPendingUploadFile(file);
      setRawUploadPreview(rawUrl);
      setPendingUploadPreview(previewUrl);
      if (!customDesignName.trim()) {
        const base = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
        setCustomDesignName(base.slice(0, 36) || 'My Custom Upload');
      }
      setUploadPanelOpen(true);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Could not load image.');
    } finally {
      setUploadBusy(false);
    }
  };

  const handleToggleRemoveUploadBg = (checked: boolean) => {
    setRemoveUploadBg(checked);
    if (pendingUploadFile) {
      void refreshPendingUploadPreview(
        pendingUploadFile,
        checked,
        uploadBgMode,
        uploadBgTolerance,
      );
    }
  };

  const handleChangeUploadBgMode = (mode: BgRemovalMode) => {
    setUploadBgMode(mode);
    if (pendingUploadFile && removeUploadBg) {
      void refreshPendingUploadPreview(pendingUploadFile, true, mode, uploadBgTolerance);
    }
  };

  const handleChangeUploadBgTolerance = (tolerance: number) => {
    setUploadBgTolerance(tolerance);
    if (pendingUploadFile && removeUploadBg) {
      void refreshPendingUploadPreview(pendingUploadFile, true, uploadBgMode, tolerance);
    }
  };

  const appendCustomDataUrlLayer = (
    dataUrl: string,
    name: string,
    styleTitle: string,
    options?: {
      removeBg: boolean;
      bgMode: BgRemovalMode;
      bgTolerance: number;
      kind?: 'design' | 'custom_name';
      customText?: string;
      sizeTier?: LayerSizeTier;
      scale?: number;
    },
  ) => {
    const created = registerCustomGalleryDesign({
      name,
      dataUrl,
      activeColor: config.color,
      finish: 'satin',
      styleTitle,
    });
    setAiCatalogBump((n) => n + 1);
    onChangeConfig((prev) => {
      const curSide = prev.activeSide;
      const onSide = prev.layers.filter((l) => l.side === curSide);
      const def = getDefaultPlacementForGarment(prev.garment, onSide.length);
      const kind = options?.kind ?? 'design';
      const scale = options?.scale ?? def.scale;
      const sizeTier = options?.sizeTier ?? scaleToSizeTier(scale, kind);
      const layer: PlacedDesign = {
        id: createLayerId(),
        designId: created.id,
        side: curSide,
        kind,
        sizeTier,
        label: name,
        ...(options?.customText ? { customText: options.customText } : {}),
        x: def.x,
        y: def.y,
        scale,
        rotation: 0,
        removeBg: options ? options.removeBg : true,
        bgMode: options?.bgMode ?? 'edge',
        bgTolerance: options?.bgTolerance ?? 42,
      };
      return {
        ...prev,
        layers: [...prev.layers, layer],
        selectedLayerId: layer.id,
      };
    });
    clothPhysics.triggerShake(0.85);
  };

  const handleApplyGalleryUpload = () => {
    setUploadError(null);
    const trimmedName = customDesignName.trim();
    if (!trimmedName) {
      setUploadError('Please enter your custom design name.');
      return;
    }
    if (!rawUploadPreview && !pendingUploadPreview) {
      setUploadError('Choose a photo from your gallery or click Add Name Layer.');
      return;
    }
    appendCustomDataUrlLayer(
      rawUploadPreview || pendingUploadPreview || '',
      trimmedName,
      'Custom Gallery Upload',
      {
        removeBg: removeUploadBg,
        bgMode: uploadBgMode,
        bgTolerance: uploadBgTolerance,
        kind: 'design',
      },
    );
    setPendingUploadFile(null);
    setRawUploadPreview(null);
    setPendingUploadPreview(null);
    setCustomDesignName('');
    setUploadPanelOpen(false);
  };

  const handleApplyNamePrintOnly = () => {
    setUploadError(null);
    const trimmedName = customDesignName.trim();
    if (!trimmedName) {
      setUploadError('Type your custom name first.');
      return;
    }
    const nameDataUrl = renderCustomNameTypographyDataUrl(trimmedName, config.color);
    const nameScale = getPresetScaleForTier(nameSizeTier, 'custom_name');
    appendCustomDataUrlLayer(nameDataUrl, trimmedName, 'Custom Name Print', {
      removeBg: true,
      bgMode: 'edge',
      bgTolerance: 40,
      kind: 'custom_name',
      customText: trimmedName,
      sizeTier: nameSizeTier,
      scale: nameScale,
    });
    setPendingUploadFile(null);
    setRawUploadPreview(null);
    setPendingUploadPreview(null);
    setCustomDesignName('');
    setUploadPanelOpen(false);
  };

  const handleLockPendingUploadAsRealGarment = async () => {
    if (!pendingUploadFile && !rawUploadPreview) return;
    setUploadError(null);
    setLockingRealGarment(true);
    try {
      const sourceUrl = pendingUploadFile
        ? await readGarmentFileAsDataUrl(pendingUploadFile, 1280)
        : rawUploadPreview!;
      const fallbackTitle =
        customDesignName.trim() ||
        pendingUploadFile?.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 48) ||
        'Uploaded Real Garment';

      onChangeConfig((prev) => ({
        ...prev,
        realGarment: {
          frontImageDataUrl: sourceUrl,
          backImageDataUrl: prev.realGarment?.backImageDataUrl ?? null,
          previewIn3D: true,
          keepBackground: false,
          edgeTolerance: 32,
          spec: {
            title: fallbackTitle,
            category: 'tshirt',
            colorNotes: 'Original uploaded colorway',
            fabricDetails: 'Preserved original fabric texture, weave, and stitching',
            structuralDetails: 'Exact original collar, sleeves, cuffs, pockets, and hem',
            graphicsSummary: 'Preserved original logos, graphics, and text placement',
            backgroundStyle: 'solid_light',
            foregroundBox: [0.08, 0.1, 0.92, 0.9],
          },
          lastResult: null,
        },
      }));

      setPendingUploadFile(null);
      setRawUploadPreview(null);
      setPendingUploadPreview(null);
      setCustomDesignName('');
      setUploadPanelOpen(false);
      setActiveSheet('ai');
      setAutoSpin(false);
      viewportRef.current?.focusSide('front');

      void inspectRealGarment(sourceUrl)
        .then((inspected) => {
          onChangeConfig((prev) =>
            prev.realGarment && prev.realGarment.frontImageDataUrl === sourceUrl
              ? {
                  ...prev,
                  realGarment: {
                    ...prev.realGarment,
                    spec: inspected,
                  },
                }
              : prev,
          );
        })
        .catch(() => {
          // Keep source-of-truth photo locked if inspection endpoint is unavailable
        });
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Could not lock uploaded garment photo.',
      );
    } finally {
      setLockingRealGarment(false);
    }
  };

  // Camera 3D Body Scan + Scanned 3D Avatar + Live AR Camera Mirror Pipeline
  const ensureLiveCameraStream = useCallback(
    async (
      preferredFacingMode?: 'user' | 'environment',
      forceRestart = false,
    ): Promise<MediaStream | null> => {
      setCameraError(null);
      const targetFacing = preferredFacingMode ?? arFacingMode;
      if (
        !forceRestart &&
        cameraStreamRef.current &&
        cameraStreamRef.current.getTracks().some((t) => t.readyState === 'live')
      ) {
        setCameraStreamState(cameraStreamRef.current);
        return cameraStreamRef.current;
      }
      if (forceRestart && cameraStreamRef.current) {
        cameraStreamRef.current.getTracks().forEach((track) => track.stop());
        cameraStreamRef.current = null;
        setCameraStreamState(null);
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          'Live camera access is unavailable in this browser. Upload a photo instead.',
        );
        return null;
      }
      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: targetFacing },
              width: { ideal: 960 },
              height: { ideal: 720 },
            },
            audio: false,
          });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
        }
        cameraStreamRef.current = stream;
        setCameraStreamState(stream);
        return stream;
      } catch (err) {
        setCameraError(
          err instanceof Error ? err.message : 'Camera permission was declined.',
        );
        return null;
      }
    },
    [arFacingMode],
  );

  const handleToggleArCameraFacing = useCallback(async () => {
    const nextFacing = arFacingMode === 'user' ? 'environment' : 'user';
    setArFacingMode(nextFacing);
    if (arMirrorActive || cameraOpen) {
      const stream = await ensureLiveCameraStream(nextFacing, true);
      if (stream && cameraOpen && videoRef.current) {
        videoRef.current.srcObject = stream;
        void videoRef.current.play().catch(() => {});
      }
    }
  }, [arFacingMode, arMirrorActive, cameraOpen, ensureLiveCameraStream]);

  const handleStartLiveCamera = useCallback(async () => {
    setScanError(null);
    setArMirrorActive(false);
    const stream = await ensureLiveCameraStream();
    if (!stream) return;
    setCameraOpen(true);
    window.requestAnimationFrame(() => {
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        void videoRef.current.play().catch(() => {});
      }
    });
  }, [ensureLiveCameraStream]);

  const handleEnableArMirror = useCallback(async () => {
    setScanError(null);
    setArTrackingState({
      status: 'loading',
      armsOccluding: false,
      hasHips: false,
    });
    const stream = await ensureLiveCameraStream();
    if (!stream) return;
    setCameraOpen(false);
    setAutoSpin(false);
    onChangeConfig((prev) => ({
      ...prev,
      garment: isWearableGarment(prev.garment) ? prev.garment : 'shirt',
    }));
    setArMirrorActive(true);
    viewportRef.current?.focusSide('front');
  }, [ensureLiveCameraStream, onChangeConfig]);

  const handleSwitchToScannedAvatar = useCallback(() => {
    setArMirrorActive(false);
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((track) => track.stop());
      cameraStreamRef.current = null;
      setCameraStreamState(null);
    }
    setCameraOpen(false);
    onChangeConfig((prev) => ({
      ...prev,
      showHumanBody: Boolean(prev.bodyProfile.bodyScan),
      garment: isWearableGarment(prev.garment) ? prev.garment : 'shirt',
    }));
    viewportRef.current?.focusSide('front');
  }, [onChangeConfig]);

  const handleClearBodyScan = useCallback(() => {
    stopCameraStream();
    setScanError(null);
    setPendingRawScanUrl(null);
    onChangeConfig((prev) => ({
      ...prev,
      showHumanBody: false,
      poseMode: 'stand',
      bodyProfile: {
        ...prev.bodyProfile,
        facePhotoDataUrl: null,
        faceLandmarks: null,
        bodyScan: null,
      },
    }));
  }, [onChangeConfig, stopCameraStream]);

  const handleScanBodyDataUrl = async (scanDataUrl: string) => {
    setScanError(null);
    setPendingRawScanUrl(scanDataUrl);
    setScanBusy(true);
    try {
      const scan = await scanBodyFor3D(scanDataUrl);
      onChangeConfig((prev) => ({
        ...prev,
        showHumanBody: true,
        garment: isWearableGarment(prev.garment) ? prev.garment : 'shirt',
        bodyProfile: {
          skinToneHex: scan.skinToneHex || prev.bodyProfile.skinToneHex,
          hairToneHex: scan.hairToneHex || prev.bodyProfile.hairToneHex || '#1C1A19',
          facePhotoDataUrl: scanDataUrl,
          faceLandmarks: scan.faceLandmarks,
          sketchStyle: prev.bodyProfile.sketchStyle ?? 'pencil',
          bodyScan: scan.proportions,
        },
      }));
      setArMirrorActive(false);
      setPendingRawScanUrl(null);
      setAutoSpin(false);
      viewportRef.current?.focusSide('front');
      clothPhysics.triggerShake(0.6);
    } catch (err) {
      setScanError(
        err instanceof Error
          ? err.message
          : 'Could not detect body proportions from this camera frame.',
      );
    } finally {
      setScanBusy(false);
    }
  };

  const handleCaptureScanFrame = () => {
    const vid = videoRef.current;
    if (!vid || vid.videoWidth === 0) return;
    const w = Math.min(640, vid.videoWidth);
    const h = Math.round((vid.videoHeight / vid.videoWidth) * w);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    // Mirror horizontally only when using front-facing selfie camera
    if (arFacingMode === 'user') {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(vid, 0, 0, w, h);
    const jpegUrl = canvas.toDataURL('image/jpeg', 0.88);
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((track) => track.stop());
      cameraStreamRef.current = null;
      setCameraStreamState(null);
    }
    setCameraOpen(false);
    void handleScanBodyDataUrl(jpegUrl);
  };

  const handlePickBodyScanFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const resized = await downscaleFaceFileToJpeg(file);
      await handleScanBodyDataUrl(resized);
    } catch (err) {
      setScanError(err instanceof Error ? err.message : 'Could not read photo.');
    }
  };

  const handleApplyFallbackCenteredScan = () => {
    if (!pendingRawScanUrl) return;
    onChangeConfig((prev) => ({
      ...prev,
      showHumanBody: true,
      garment: isWearableGarment(prev.garment) ? prev.garment : 'shirt',
      bodyProfile: {
        ...prev.bodyProfile,
        facePhotoDataUrl: pendingRawScanUrl,
        hairToneHex: prev.bodyProfile.hairToneHex || '#1C1A19',
        sketchStyle: prev.bodyProfile.sketchStyle ?? 'pencil',
        faceLandmarks: {
          skinToneHex: prev.bodyProfile.skinToneHex,
          hairToneHex: prev.bodyProfile.hairToneHex || '#1C1A19',
          leftEye: [0.39, 0.43],
          rightEye: [0.61, 0.43],
          noseTip: [0.5, 0.56],
          mouthCenter: [0.5, 0.7],
          jawWidth: 0.98,
          noseDepth: 1.0,
          cheekProminence: 1.0,
          browThickness: 1.0,
        },
        bodyScan: {
          shoulderWidthRatio: 1.02,
          chestDepthRatio: 1.0,
          waistRatio: 0.98,
          torsoLengthRatio: 1.0,
          armLengthRatio: 1.0,
          neckThicknessRatio: 1.0,
          recommendedSize: prev.size === 'OS' ? 'M' : prev.size,
          buildSummary: 'Balanced tailored proportions',
          scannedAt: Date.now(),
        },
      },
    }));
    setScanError(null);
    setPendingRawScanUrl(null);
    viewportRef.current?.focusSide('front');
  };

  const handleCheckoutSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setCheckoutError(null);
    setPhoneError(null);
    if (
      !customerName.trim() ||
      !customerEmail.trim() ||
      !phone.trim() ||
      !shippingAddress.trim() ||
      !city.trim()
    ) {
      setCheckoutError('Please fill in your name, email, phone, address, and city.');
      return;
    }
    const phoneCheck = validatePhoneNumber(phone);
    if (!phoneCheck.valid) {
      const msg = phoneCheck.error || 'The phone number does not exist.';
      setPhoneVerified(false);
      setPhoneError(msg);
      setCheckoutError(msg);
      return;
    }
    setPhoneVerified(true);

    let sanitizedCardBrand: string | undefined;
    let sanitizedCardLast4: string | undefined;

    if (paymentMethod === 'credit_card') {
      const cardRes = validateCreditCard({
        holderName: cardHolderName || customerName,
        cardNumber,
        expiry: cardExpiry,
        cvc: cardCvc,
      });
      if (!cardRes.valid) {
        setCheckoutError(cardRes.error || 'Please check your credit card details.');
        return;
      }
      sanitizedCardBrand = cardRes.brand;
      sanitizedCardLast4 = cardRes.last4;
    }

    setPlacingOrder(true);
    try {
      const ord = await onPlaceOrder({
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        phone: phoneCheck.normalized,
        phoneVerified: true,
        shippingAddress: shippingAddress.trim(),
        city: city.trim(),
        paymentMethod,
        cardBrand: sanitizedCardBrand,
        cardLast4: sanitizedCardLast4,
        whatsappNotified: paymentMethod === 'cash_whatsapp',
      });
      setCardNumber('');
      setCardExpiry('');
      setCardCvc('');

      if (ord.paymentMethod === 'cash_whatsapp') {
        openWhatsAppOrderSummary(ord);
      }

      setWhatsappOrderNote('');
      setConfirmedOrder(ord);
      setCheckoutMode(false);
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : 'Could not complete order.');
    } finally {
      setPlacingOrder(false);
    }
  };

  const toggleSheet = (sheet: Exclude<ActiveSheet, null>) => {
    setStripHidden(false);
    setActiveSheet((prev) => (prev === sheet ? null : sheet));
  };

  const stageSurfaceClass =
    lightingMood === 'gallery_daylight'
      ? 'bg-[#E9E6DD]'
      : lightingMood === 'warm_editorial'
        ? 'bg-[#14100D]'
        : 'bg-[#0C0E14]';

  const cycleLightingMood = () => {
    setLightingMood((prev) =>
      prev === 'gallery_daylight'
        ? 'obsidian_rim'
        : prev === 'obsidian_rim'
          ? 'warm_editorial'
          : 'gallery_daylight',
    );
  };

  const cycleWindMode = () => {
    setWindMode((prev) => {
      const next: WindMode =
        prev === 'breeze' ? 'runway' : prev === 'runway' ? 'still' : 'breeze';
      if (next !== 'still' && !clothPhysicsEnabled) {
        setClothPhysicsEnabled(true);
      }
      return next;
    });
  };

  const lightingLabel =
    lightingMood === 'gallery_daylight'
      ? 'Studio Softbox'
      : lightingMood === 'warm_editorial'
        ? 'Warm Editorial'
        : 'Obsidian Studio';

  const windLabel =
    windMode === 'runway' ? 'Runway' : windMode === 'breeze' ? 'Breeze' : 'Still';

  const wearableActive = isWearableGarment(config.garment);
  const hasBodyScan = Boolean(config.bodyProfile.bodyScan);
  const currentPose: BodyPoseMode = config.poseMode ?? 'stand';
  const currentPoseMeta =
    BODY_POSE_OPTIONS.find((p) => p.id === currentPose) ?? BODY_POSE_OPTIONS[0];

  const handleSelectPoseMode = (nextPose: BodyPoseMode) => {
    onChangeConfig((prev) => ({
      ...prev,
      poseMode: nextPose,
      showHumanBody: Boolean(prev.bodyProfile.bodyScan && prev.showHumanBody),
    }));
    if (nextPose === 'runway') {
      if (!clothPhysicsEnabled) setClothPhysicsEnabled(true);
      clothPhysics.triggerShake(0.65);
    }
  };

  const cyclePoseMode = () => {
    const idx = BODY_POSE_OPTIONS.findIndex((p) => p.id === currentPose);
    const nextPose =
      BODY_POSE_OPTIONS[(idx + 1) % BODY_POSE_OPTIONS.length]?.id ?? 'stand';
    handleSelectPoseMode(nextPose);
  };

  return (
    <div
      className={`h-[100dvh] w-screen overflow-hidden flex flex-col text-[#F5F5F0] transition-colors duration-200 ${stageSurfaceClass}`}
    >
      {/* Clean Top Studio Header */}
      <header className="relative z-30 bg-[#0A0B0F] border-b border-[#222532] px-3 sm:px-6 py-2.5 flex items-center justify-between gap-2 sm:gap-6 shrink-0">
        <button
          type="button"
          onClick={onBackToWelcome}
          className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#F5F4EE] whitespace-nowrap shrink-0 cursor-pointer hover:opacity-80 transition-opacity min-h-[40px] flex items-center"
        >
          Ascent Shop
        </button>

        <nav className="hidden md:flex items-center gap-5 text-sm font-medium text-[#A3A7B5]">
          <button
            type="button"
            onClick={onOpenCatalog}
            className="hover:text-[#D4AF37] transition-colors whitespace-nowrap shrink-0 cursor-pointer text-[#F5F5F0]"
          >
            01–173 Catalog
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setGarmentMenuOpen((v) => !v)}
              className="hover:text-[#F5F5F0] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {activeGarmentMeta.label} (${activeGarmentMeta.price})
            </button>
            {garmentMenuOpen && (
              <div className="absolute left-0 top-full mt-2 w-64 max-h-[65vh] overflow-y-auto bg-[#12141B] border border-[#272B38] rounded-xl shadow-2xl p-1.5 z-50">
                {GARMENT_CATALOG.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      handleSelectProduct(item.id);
                      setGarmentMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 text-sm rounded-lg cursor-pointer ${
                      config.garment === item.id
                        ? 'bg-[#2563EB] text-white font-medium'
                        : 'text-[#F5F5F0] hover:bg-[#1E222D]'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <ClothProductThumbnail
                        garment={item.id}
                        color={config.color}
                        className="w-5 h-5 rounded object-cover shrink-0"
                        iconClassName="w-4 h-4 shrink-0"
                      />
                      {item.label}
                    </span>
                    <span className="text-xs font-mono-tabular text-[#D4AF37]">
                      ${item.price}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onOpenAccountModal(isAppOwner ? 'owner' : 'orders')}
            className="hover:text-[#F5F5F0] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {account
              ? isAppOwner
                ? 'Owner Orders'
                : account.displayName
              : 'Account'}
          </button>

          <button
            type="button"
            onClick={() => {
              setConfirmedOrder(null);
              setCartDrawerOpen(true);
            }}
            className="hover:text-[#F5F5F0] transition-colors whitespace-nowrap shrink-0 cursor-pointer font-mono-tabular"
          >
            Cart ({cartCount})
          </button>
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Live Customization Pricing Pill + Breakdown Popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setPricePopoverOpen((v) => !v)}
              aria-expanded={pricePopoverOpen}
              aria-label="Toggle live customization price breakdown"
              className={`px-2.5 sm:px-3 min-h-[40px] text-xs font-semibold rounded-lg border inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                pricePopoverOpen
                  ? 'bg-[#1D212D] border-[#D4AF37] text-[#F5F5F0]'
                  : 'bg-[#14161D] border-[#272B38] hover:border-[#D4AF37] text-[#F5F5F0]'
              }`}
            >
              <span className="text-[11px] text-[#A3A7B5] hidden sm:inline">Total</span>
              <span className="font-mono-tabular font-bold text-[#D4AF37]">
                ${pricingBreakdown.unitPrice.toFixed(2)}
              </span>
              {(pricingBreakdown.designCount > 0 || pricingBreakdown.nameCount > 0) && (
                <span className="hidden xs:inline text-[10px] font-mono-tabular text-[#8F93A2]">
                  ({pricingBreakdown.designCount + pricingBreakdown.nameCount})
                </span>
              )}
              <ChevronDown
                className={`w-3.5 h-3.5 text-[#8F93A2] transition-transform ${
                  pricePopoverOpen ? 'rotate-180 text-[#D4AF37]' : ''
                }`}
              />
            </button>

            {pricePopoverOpen && (
              <div
                role="dialog"
                aria-label="Live price breakdown"
                className="fixed sm:absolute right-2 sm:right-0 top-14 sm:top-full sm:mt-2 w-[min(340px,92vw)] bg-[#12141B] border border-[#2C3142] rounded-2xl shadow-2xl p-3.5 z-50 space-y-2.5 text-xs text-[#F5F5F0]"
              >
                <div className="flex items-center justify-between border-b border-[#222532] pb-2">
                  <div>
                    <p className="font-display font-bold text-sm text-[#F5F5F0]">
                      Live Price Breakdown
                    </p>
                    <p className="text-[10px] text-[#8F93A2]">
                      {pricingBreakdown.garmentLabel} · Size {config.size}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPricePopoverOpen(false)}
                    aria-label="Close breakdown"
                    className="p-1 text-[#8F93A2] hover:text-[#F5F5F0] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="space-y-1.5 font-mono-tabular text-[11px]">
                  <div className="flex items-center justify-between">
                    <span className="text-[#C9CDD8] font-sans">
                      Base {pricingBreakdown.garmentLabel}
                    </span>
                    <span className="font-semibold text-[#F5F5F0]">
                      ${pricingBreakdown.basePrice.toFixed(2)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[#A3A7B5]">
                    <span className="font-sans">
                      Added Designs ({pricingBreakdown.designCount})
                    </span>
                    <span className="text-[#F5F5F0]">
                      +${pricingBreakdown.designsTotal.toFixed(2)}
                    </span>
                  </div>

                  <div className="pl-2.5 space-y-1 border-l border-[#252A38] text-[10px] text-[#9AA0B0]">
                    <div className="flex items-center justify-between">
                      <span>Small Designs ($2) × {pricingBreakdown.smallDesignCount}</span>
                      <span>+${pricingBreakdown.smallDesignTotal.toFixed(2)}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Medium Designs ($4) × {pricingBreakdown.mediumDesignCount}</span>
                      <span>+${pricingBreakdown.mediumDesignTotal.toFixed(2)}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Large Designs ($6) × {pricingBreakdown.largeDesignCount}</span>
                      <span>+${pricingBreakdown.largeDesignTotal.toFixed(2)}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Extra-Large Designs ($10) × {pricingBreakdown.xlargeDesignCount}</span>
                      <span>+${pricingBreakdown.xlargeDesignTotal.toFixed(2)}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[#A3A7B5]">
                    <span className="font-sans">
                      Custom Names ({pricingBreakdown.nameCount})
                    </span>
                    <span className="text-[#F5F5F0]">
                      +${pricingBreakdown.namesTotal.toFixed(2)}
                    </span>
                  </div>

                  {pricingBreakdown.nameCount > 0 && (
                    <div className="pl-2.5 space-y-1 border-l border-[#252A38] text-[10px] text-[#9AA0B0]">
                      <div className="flex items-center justify-between">
                        <span>Small Names ($2) × {pricingBreakdown.smallNameCount}</span>
                        <span>+${pricingBreakdown.smallNameTotal.toFixed(2)}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Medium Names ($4) × {pricingBreakdown.mediumNameCount}</span>
                        <span>+${pricingBreakdown.mediumNameTotal.toFixed(2)}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Large Names ($8) × {pricingBreakdown.largeNameCount}</span>
                        <span>+${pricingBreakdown.largeNameTotal.toFixed(2)}</span>
                      </div>
                    </div>
                  )}

                  {pricingBreakdown.lineItems.length > 0 && (
                    <div className="pt-1.5 border-t border-[#222532] space-y-1 max-h-28 overflow-y-auto">
                      {pricingBreakdown.lineItems.map((line) => (
                        <div
                          key={line.id}
                          className="flex items-center justify-between gap-2 text-[10px] text-[#C9CDD8]"
                        >
                          <span className="truncate font-sans">
                            {line.kind === 'custom_name' ? `Name "${line.label}"` : line.label}{' '}
                            <span className="text-[#8F93A2]">
                              ({line.sizeTier} · {formatSideLabel(line.side, config.garment)})
                            </span>
                          </span>
                          <span className="text-[#D4AF37] shrink-0">
                            +${line.price.toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-between text-[10px] text-emerald-400/90 pt-0.5">
                    <span className="font-sans">Move / Reposition / Rotate</span>
                    <span>$0.00</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#262B38] flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#F5F5F0]">Final Total</span>
                  <span className="font-mono-tabular text-base font-bold text-[#D4AF37]">
                    ${pricingBreakdown.unitPrice.toFixed(2)}
                  </span>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onOpenAccountModal(isAppOwner ? 'owner' : 'orders')}
            aria-label="Account and orders"
            className="md:hidden px-2.5 min-h-[40px] text-xs font-medium text-[#C9CDD8] hover:text-[#F5F5F0] bg-[#14161D] border border-[#252834] rounded-lg inline-flex items-center gap-1 cursor-pointer"
          >
            <User className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span className="hidden xs:inline">
              {account ? (isAppOwner ? 'Owner' : 'Account') : 'Login'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setConfirmedOrder(null);
              setCartDrawerOpen(true);
            }}
            className="md:hidden px-2.5 min-h-[40px] text-xs font-mono-tabular font-semibold text-[#F5F5F0] bg-[#14161D] border border-[#252834] rounded-lg inline-flex items-center gap-1 cursor-pointer"
          >
            <span>Cart</span>
            <span className="text-[#D4AF37]">({cartCount})</span>
          </button>

          <button
            type="button"
            onClick={handleAddToCartClick}
            className="px-3 sm:px-4 min-h-[40px] text-xs font-semibold bg-[#2563EB] text-white rounded-lg hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span className="sm:hidden">
              {addFeedback ? 'Added ✓' : `Add · $${pricingBreakdown.unitPrice.toFixed(2)}`}
            </span>
            <span className="hidden sm:inline">
              {addFeedback
                ? 'Added to Cart'
                : `Add to Cart · $${pricingBreakdown.unitPrice.toFixed(2)}`}
            </span>
          </button>
        </div>
      </header>

      {/* Main 3D Stage */}
      <div
        className="relative flex-1 min-h-0"
        onClick={() => {
          if (garmentMenuOpen) setGarmentMenuOpen(false);
          if (pricePopoverOpen) setPricePopoverOpen(false);
        }}
      >
        <GarmentViewport3D
          ref={viewportRef}
          garment={config.garment}
          color={config.color}
          fabricToneHex={config.fabricToneHex}
          size={config.size}
          activeSide={config.activeSide}
          layers={config.layers}
          selectedLayerId={selectedLayer?.id ?? null}
          showHumanBody={Boolean(config.showHumanBody && hasBodyScan && !arMirrorActive)}
          poseMode={currentPose}
          bodyProfile={config.bodyProfile}
          lighterOpen={config.lighterOpen}
          lighterFlame={config.lighterFlame}
          lighterColorHex={config.lighterColorHex}
          phoneModelId={config.phoneModelId}
          interactionMode={interactionMode}
          autoSpin={autoSpin}
          showHandles={showHandles}
          lightingMood={lightingMood}
          windMode={windMode}
          clothPhysics={clothPhysics}
          arMirrorActive={arMirrorActive}
          arCameraStream={cameraStreamState}
          arFacingMode={arFacingMode}
          arScale={arScale}
          arOffsetY={arOffsetY}
          realGarment={config.realGarment}
          onArTrackingStateChange={setArTrackingState}
          onSelectLayer={(id) =>
            onChangeConfig((prev) => ({ ...prev, selectedLayerId: id }))
          }
          onDesignMove={handleMoveLayer}
          onDesignTransform={handleTransformLayer}
          onDeleteLayer={handleDeleteLayer}
          onToggleLighterOpen={() =>
            onChangeConfig((prev) => ({
              ...prev,
              lighterOpen: !prev.lighterOpen,
              lighterFlame: !prev.lighterOpen ? prev.lighterFlame : false,
            }))
          }
          onActiveSideAutoSelect={(side) =>
            onChangeConfig((prev) => ({ ...prev, activeSide: side }))
          }
          onStageTap={() => {
            setGarmentMenuOpen(false);
            setPricePopoverOpen(false);
            setActiveSheet(null);
          }}
        />

        {/* Top-Left Metadata Context Strip */}
        <div
          className={`pointer-events-none absolute top-3 left-3 sm:top-4 sm:left-6 right-56 sm:right-[32rem] z-10 flex flex-wrap items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs ${
            lightingMood === 'gallery_daylight' ? 'text-[#4B4E56]' : 'text-[#9CA3AF]'
          }`}
        >
          {config.realGarment?.previewIn3D ? (
            <>
              <span
                className={`font-semibold ${
                  lightingMood === 'gallery_daylight' ? 'text-[#121317]' : 'text-[#F5F5F0]'
                }`}
              >
                {config.realGarment.spec.title}
              </span>
              <span aria-hidden="true">·</span>
              <span>{config.realGarment.spec.colorNotes}</span>
              <span aria-hidden="true">·</span>
              <span
                className={`font-semibold ${
                  lightingMood === 'gallery_daylight' ? 'text-[#2563EB]' : 'text-[#D4AF37]'
                }`}
              >
                True-Image 3D Source
              </span>
            </>
          ) : (
            <>
              <span
                className={`font-semibold ${
                  lightingMood === 'gallery_daylight' ? 'text-[#121317]' : 'text-[#F5F5F0]'
                }`}
              >
                {activeGarmentMeta.label}
                {config.garment === 'phone'
                  ? ` · ${getPhoneCaseModel(config.phoneModelId).name}`
                  : ''}
              </span>
              <span aria-hidden="true">·</span>
              <span className="capitalize">
                {config.color} ({colorEditionDesigns.length} Prints)
              </span>
              <span aria-hidden="true" className="hidden md:inline">·</span>
              <span className="hidden md:inline">
                {SIZE_SPECS[config.size].label}
              </span>
              <span aria-hidden="true">·</span>
              <span
                className={`font-semibold ${
                  lightingMood === 'gallery_daylight' ? 'text-[#2563EB]' : 'text-[#D4AF37]'
                }`}
              >
                {formatSideLabel(config.activeSide, config.garment)} ({config.layers.length} layers)
              </span>
            </>
          )}
        </div>

        {/* Side-by-Side Original Source Reference Card in 3D Stage */}
        {config.realGarment?.previewIn3D && compareRealOriginalOpen && (
          <div className="absolute top-12 left-3 sm:left-6 z-20 w-[196px] sm:w-[232px] rounded-xl bg-[#111319] border border-[#2C3142] p-2.5 shadow-2xl space-y-2">
            <div className="flex items-center justify-between gap-1 text-[11px]">
              <span className="font-semibold text-emerald-400 inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>Original Source</span>
              </span>
              <button
                type="button"
                onClick={() => setCompareRealOriginalOpen(false)}
                aria-label="Close source comparison"
                className="p-1 text-[#8F93A2] hover:text-[#F5F5F0] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {config.realGarment.backImageDataUrl && (
              <div className="grid grid-cols-2 gap-1 p-0.5 bg-[#0B0C10] border border-[#272B38] rounded-lg">
                {(['front', 'back'] as const).map((side) => (
                  <button
                    key={side}
                    type="button"
                    onClick={() => setCompareRealSide(side)}
                    className={`py-1 text-[10px] font-semibold rounded capitalize cursor-pointer ${
                      compareRealSide === side
                        ? 'bg-[#D4AF37] text-[#090A0E]'
                        : 'text-[#8F93A2] hover:text-[#F5F5F0]'
                    }`}
                  >
                    {side}
                  </button>
                ))}
              </div>
            )}

            <div className="aspect-[4/5] max-h-[180px] w-full rounded-lg overflow-hidden border border-[#272B38] bg-[#161922] flex items-center justify-center">
              <img
                src={
                  compareRealSide === 'back' && config.realGarment.backImageDataUrl
                    ? config.realGarment.backImageDataUrl
                    : config.realGarment.frontImageDataUrl
                }
                alt="Original untouched garment source"
                className="w-full h-full object-contain"
              />
            </div>

            {config.realGarment.lastResult && (
              <p className="text-[10px] font-mono-tabular text-[#C9CDD8]">
                {config.realGarment.lastResult.fallbackToOriginal
                  ? 'Auto-Fallback (< 90%) · Original Restored'
                  : `90%+ Audit Verified · ${config.realGarment.lastResult.audit.overallScore}%`}
              </p>
            )}

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setActiveSheet('ai')}
                className="flex-1 py-1.5 text-[10px] font-semibold bg-[#D4AF37] text-[#090A0E] rounded-lg cursor-pointer"
              >
                Real Studio
              </button>
              <button
                type="button"
                onClick={() => {
                  setCompareRealOriginalOpen(false);
                  onChangeConfig((prev) => ({
                    ...prev,
                    realGarment: prev.realGarment
                      ? { ...prev.realGarment, previewIn3D: false }
                      : null,
                  }));
                }}
                className="px-2 py-1.5 text-[10px] font-medium bg-[#181B25] text-[#C9CDD8] border border-[#272B38] rounded-lg cursor-pointer"
              >
                Catalog 3D
              </button>
            </div>
          </div>
        )}

        {/* Top-Right Studio Utilities (+ Interactive Lighter Lid/Spark when inspecting Lighter) */}
        <div className="absolute top-3 right-3 sm:top-4 sm:right-5 z-10 flex items-center gap-1.5 sm:gap-2">
          {config.realGarment?.previewIn3D && (
            <button
              type="button"
              onClick={() => setCompareRealOriginalOpen((v) => !v)}
              title="Compare live 3D showcase side-by-side with untouched original photo"
              className={`px-2.5 min-h-[34px] text-[11px] font-semibold border rounded-lg inline-flex items-center gap-1.5 cursor-pointer shadow-md whitespace-nowrap ${
                compareRealOriginalOpen
                  ? 'bg-[#D4AF37] text-[#090A0E] border-[#D4AF37]'
                  : 'bg-[#111319] text-[#F5F5F0] border-[#2A2E3D] hover:border-[#D4AF37]'
              }`}
            >
              <Columns2 className="w-3 h-3" />
              <span>{compareRealOriginalOpen ? 'Hide Original' : 'Compare Original'}</span>
            </button>
          )}

          {config.garment === 'lighter' && (
            <>
              <button
                type="button"
                onClick={() =>
                  onChangeConfig((prev) => ({
                    ...prev,
                    lighterOpen: !prev.lighterOpen,
                    lighterFlame: !prev.lighterOpen ? prev.lighterFlame : false,
                  }))
                }
                className={`px-2.5 min-h-[34px] text-[11px] font-semibold border rounded-lg cursor-pointer shadow-md ${
                  config.lighterOpen
                    ? 'bg-[#2563EB] text-white border-[#2563EB]'
                    : 'bg-[#111319] text-[#F5F5F0] border-[#2A2E3D] hover:border-[#D4AF37]'
                }`}
              >
                {config.lighterOpen ? 'Close Lid' : 'Flip Lid Open'}
              </button>
              <button
                type="button"
                onClick={() =>
                  onChangeConfig((prev) => ({
                    ...prev,
                    lighterOpen: true,
                    lighterFlame: !prev.lighterFlame,
                  }))
                }
                className={`px-2.5 min-h-[34px] text-[11px] font-semibold border rounded-lg inline-flex items-center gap-1 cursor-pointer shadow-md ${
                  config.lighterOpen && config.lighterFlame
                    ? 'bg-amber-600 text-white border-amber-500'
                    : 'bg-[#111319] text-[#D4AF37] border-[#2A2E3D] hover:border-[#D4AF37]'
                }`}
              >
                <Flame className="w-3 h-3" />
                <span>{config.lighterOpen && config.lighterFlame ? 'Extinguish' : 'Ignite'}</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => {
              setActiveSheet(null);
              setGarmentMenuOpen(false);
              setQuickLookOpen(true);
            }}
            title="Open 360-degree Quick Look preview"
            className="px-2.5 min-h-[34px] text-[11px] font-semibold bg-[#111319] text-[#F5F5F0] border border-[#2A2E3D] hover:border-[#D4AF37] rounded-lg inline-flex items-center gap-1.5 cursor-pointer shadow-md whitespace-nowrap"
          >
            <Eye className="w-3 h-3 text-[#D4AF37]" />
            <span>Quick Look</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setAutoSpin(false);
              viewportRef.current?.focusPreset('collar');
            }}
            title="Inspect fine stitch & hardware detail"
            className="px-2.5 min-h-[34px] text-[11px] font-semibold bg-[#111319] text-[#F5F5F0] border border-[#2A2E3D] hover:border-[#D4AF37] rounded-lg inline-flex items-center gap-1.5 cursor-pointer shadow-md"
          >
            <ZoomIn className="w-3 h-3 text-[#D4AF37]" />
            <span className="hidden sm:inline">Detail</span>
          </button>

          {(wearableActive || hasBodyScan || arMirrorActive) && (
            <button
              type="button"
              onClick={() => {
                if (arMirrorActive) {
                  handleSwitchToScannedAvatar();
                } else {
                  void handleEnableArMirror();
                }
              }}
              title="Toggle skeleton-fitted Live AR clothing try-on"
              className={`px-2.5 min-h-[34px] text-[11px] font-semibold border rounded-lg inline-flex items-center gap-1.5 cursor-pointer shadow-md whitespace-nowrap ${
                arMirrorActive
                  ? 'bg-[#2563EB] text-white border-[#2563EB]'
                  : 'bg-[#111319] text-[#F5F5F0] border-[#2A2E3D] hover:border-[#D4AF37]'
              }`}
            >
              <Camera
                className={`w-3 h-3 ${arMirrorActive ? 'text-white' : 'text-[#D4AF37]'}`}
              />
              <span>AR Live</span>
            </button>
          )}

          {wearableActive && hasBodyScan && !arMirrorActive && (
            <button
              type="button"
              onClick={cyclePoseMode}
              title={`Body pose: ${currentPoseMeta.label}`}
              className={`px-2.5 min-h-[34px] text-[11px] font-semibold border rounded-lg inline-flex items-center gap-1.5 cursor-pointer shadow-md whitespace-nowrap ${
                currentPose !== 'stand'
                  ? 'bg-[#2563EB] text-white border-[#2563EB]'
                  : 'bg-[#111319] text-[#F5F5F0] border-[#2A2E3D] hover:border-[#D4AF37]'
              }`}
            >
              <User
                className={`w-3 h-3 ${
                  currentPose !== 'stand' ? 'text-white' : 'text-[#D4AF37]'
                }`}
              />
              <span className="hidden xs:inline">{currentPoseMeta.shortLabel}</span>
            </button>
          )}

          <button
            type="button"
            onClick={cycleWindMode}
            title="Cycle live cloth wind speed"
            className="px-2.5 min-h-[34px] text-[11px] font-semibold bg-[#111319] text-[#F5F5F0] border border-[#2A2E3D] hover:border-[#D4AF37] rounded-lg inline-flex items-center gap-1.5 cursor-pointer shadow-md"
          >
            <Wind className={`w-3 h-3 ${windMode === 'still' ? 'text-[#8F93A2]' : 'text-emerald-400'}`} />
            <span className="hidden xs:inline">{windLabel}</span>
          </button>

          <button
            type="button"
            onClick={cycleLightingMood}
            title="Switch stage lighting mood"
            className="px-2.5 min-h-[34px] text-[11px] font-semibold bg-[#111319] text-[#F5F5F0] border border-[#2A2E3D] hover:border-[#D4AF37] rounded-lg inline-flex items-center gap-1.5 cursor-pointer shadow-md"
          >
            {lightingMood === 'gallery_daylight' ? (
              <Sun className="w-3 h-3 text-[#D4AF37]" />
            ) : (
              <Moon className="w-3 h-3 text-[#D4AF37]" />
            )}
            <span className="hidden md:inline">{lightingLabel}</span>
          </button>
        </div>

        {/* COMPACT TAP-TO-EXPAND DRAWER SHEET */}
        {!stripHidden && activeSheet !== null && (
          <div
            role="dialog"
            aria-label={`${activeSheet} studio controls`}
            className="ascent-sheet-in fixed md:absolute left-2 right-2 md:left-1/2 md:-translate-x-1/2 md:w-[min(800px,94vw)] bottom-[66px] sm:bottom-[70px] z-20 bg-[#12141B] border border-[#272B38] rounded-2xl shadow-2xl overflow-hidden text-[#F5F5F0]"
          >
            <div className="px-3.5 py-2 border-b border-[#222532] flex items-center justify-between gap-2 bg-[#0E1016]">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs font-semibold tracking-wide text-[#D4AF37] uppercase">
                  {activeSheet === 'designs'
                    ? `${config.color === 'black' ? 'Black' : 'White'} Edition Designs (01–173)`
                    : activeSheet === 'cloth'
                      ? 'Product Catalog · Finish · Size'
                      : activeSheet === 'scan'
                        ? '3D Body Scan · Avatar & Live AR Mirror'
                        : activeSheet === 'ai'
                          ? 'Real Garment Studio · Exact Preservation Mode'
                          : 'Placement · Zones · Export'}
                </span>
                {activeSheet === 'designs' && activeDesignMeta && (
                  <span className="hidden sm:inline text-[11px] text-[#8F93A2] truncate">
                    · {formatDesignLabel(activeDesignMeta)}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setActiveSheet(null)}
                aria-label="Collapse controls"
                className="p-1.5 min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg text-[#9AA0B0] hover:text-[#F5F5F0] hover:bg-[#1C202B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 max-h-[38dvh] overflow-y-auto space-y-2.5">
              {/* SHEET 1: DESIGNS (150 PRINTS, MULTI-LAYER STACK, UPLOAD & ZERO-BG CUTOUT) */}
              {activeSheet === 'designs' && (
                <StudioDesignPicker
                  garment={config.garment}
                  color={config.color}
                  activeSide={config.activeSide}
                  sideLayers={sideLayers}
                  selectedLayer={selectedLayer}
                  stackMode={stackMode}
                  searchQuery={designSearchQuery}
                  colorEditionCount={colorEditionDesigns.length}
                  filteredDesigns={filteredDesigns}
                  collectionFilter={collectionFilter}
                  category={category}
                  expandDesigns={expandDesigns}
                  uploadPanelOpen={uploadPanelOpen}
                  uploadBusy={uploadBusy}
                  uploadError={uploadError}
                  pendingUploadPreview={pendingUploadPreview}
                  customDesignName={customDesignName}
                  nameSizeTier={nameSizeTier}
                  removeUploadBg={removeUploadBg}
                  uploadBgMode={uploadBgMode}
                  uploadBgTolerance={uploadBgTolerance}
                  uploadInputRef={uploadInputRef}
                  onSelectColor={handleSelectColor}
                  onSetCollectionFilter={setCollectionFilter}
                  onSetCategory={setCategory}
                  onSetSearchQuery={setDesignSearchQuery}
                  onSetStackMode={setStackMode}
                  onSelectLayer={(id) =>
                    onChangeConfig((prev) => ({ ...prev, selectedLayerId: id }))
                  }
                  onDeleteLayer={handleDeleteLayer}
                  onToggleUploadPanel={() => setUploadPanelOpen((v) => !v)}
                  onOpenCatalog={onOpenCatalog}
                  onToggleExpand={() => setExpandDesigns((v) => !v)}
                  onSelectDesign={handleSelectDesign}
                  onPickGalleryFile={handlePickGalleryFile}
                  onChangeCustomName={setCustomDesignName}
                  onChangeNameSizeTier={setNameSizeTier}
                  onToggleRemoveUploadBg={handleToggleRemoveUploadBg}
                  onChangeUploadBgMode={handleChangeUploadBgMode}
                  onChangeUploadBgTolerance={handleChangeUploadBgTolerance}
                  onApplyNamePrintOnly={handleApplyNamePrintOnly}
                  onApplyGalleryUpload={handleApplyGalleryUpload}
                  onLockPendingUploadAsRealGarment={() =>
                    void handleLockPendingUploadAsRealGarment()
                  }
                  lockingRealGarment={lockingRealGarment}
                  onToggleActiveRemoveBg={() =>
                    selectedLayer &&
                    updateSelectedLayer({
                      removeBg: selectedLayer.removeBg === false,
                    })
                  }
                />
              )}

              {/* SHEET 2: 26 PRODUCTS · 16 LIGHTER COLORS · FINISH · SIZE */}
              {activeSheet === 'cloth' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                      {PRODUCT_FILTER_TABS.map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setGarmentCategoryFilter(tab.id)}
                          className={`px-2.5 min-h-[34px] text-xs font-semibold rounded-lg border shrink-0 cursor-pointer ${
                            garmentCategoryFilter === tab.id
                              ? 'bg-[#2563EB] text-white border-[#2563EB]'
                              : 'bg-[#0B0C10] text-[#9AA0B0] border-[#272B38] hover:text-[#F5F5F0]'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-[#8F93A2] mr-1">Edition</span>
                      {(['black', 'white'] as GarmentColor[]).map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => handleSelectColor(c)}
                          className={`px-3 min-h-[34px] text-xs font-semibold rounded-lg border inline-flex items-center gap-1.5 capitalize cursor-pointer ${
                            config.color === c
                              ? 'border-[#D4AF37] bg-[#0B0C10] text-[#F5F5F0]'
                              : 'border-[#272B38] bg-[#0B0C10] text-[#9AA0B0]'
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
                    </div>
                  </div>

                  {/* Photo Cloth Pack: Same Design Across Hoodie, T-Shirt & Shirt */}
                  {garmentCategoryFilter !== 'lighters' && (
                    <div className="p-2.5 rounded-xl bg-[#0B0C10] border border-[#262A38] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2 overflow-x-auto">
                        {(['tshirt', 'shirt', 'hoodie'] as const).map((gId) => {
                          const isSelected = config.garment === gId;
                          const label =
                            gId === 'tshirt' ? 'T-Shirt' : gId === 'shirt' ? 'Shirt' : 'Hoodie';
                          return (
                            <button
                              key={gId}
                              type="button"
                              onClick={() => handleSelectProduct(gId)}
                              className={`shrink-0 flex items-center gap-2 pr-2.5 pl-1 py-1 rounded-xl border cursor-pointer transition-colors ${
                                isSelected
                                  ? 'bg-[#2563EB]/25 border-[#D4AF37] text-[#F5F5F0]'
                                  : 'bg-[#12141B] border-[#272B38] text-[#C9CDD8] hover:border-[#D4AF37]'
                              }`}
                            >
                              <div
                                className={`w-9 h-9 rounded-lg overflow-hidden shrink-0 flex items-center justify-center ${
                                  hasPhotoClothMockup(gId)
                                    ? 'bg-[#5F6166]'
                                    : 'bg-[#1A1D28] border border-[#2C3142]'
                                }`}
                              >
                                <ClothProductThumbnail
                                  garment={gId}
                                  color={config.color}
                                  side={config.activeSide === 'back' ? 'back' : 'front'}
                                  className="w-full h-full object-cover"
                                  iconClassName="w-5 h-5 text-[#F5F5F0]"
                                />
                              </div>
                              <div className="text-left leading-tight">
                                <span className="block text-[11px] font-semibold">{label}</span>
                                <span className="block text-[9px] text-[#9AA0B0]">Same Print</span>
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleApplyPhotoPackDesigns()}
                        className="px-3 min-h-[36px] text-[11px] font-semibold bg-[#D4AF37] text-[#090A0E] hover:bg-[#E2BF4E] rounded-lg inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Apply Lab 99 + Sleeve Design</span>
                      </button>
                    </div>
                  )}

                  {/* LIGHTERS TAB SHOWS ONLY THE 16 LIGHTER COLOR FINISHES IN A 4x4 GRID */}
                  {garmentCategoryFilter === 'lighters' ? (
                    <div className="grid grid-cols-4 gap-2">
                      {LIGHTER_VARIANTS.map((variant) => {
                        const active =
                          config.garment === 'lighter' &&
                          (config.lighterColorHex ?? LIGHTER_VARIANTS[0].hex).toLowerCase() ===
                            variant.hex.toLowerCase();
                        return (
                          <button
                            key={variant.id}
                            type="button"
                            onClick={() =>
                              onChangeConfig((prev) => ({
                                ...prev,
                                garment: 'lighter',
                                color: variant.edition,
                                size: 'OS',
                                activeSide:
                                  prev.activeSide === 'back' ? 'back' : 'front',
                                lighterColorHex: variant.hex,
                                layers: prev.layers.map((layer) => ({
                                  ...layer,
                                  designId: resolveDesignForColor(
                                    layer.designId,
                                    variant.edition,
                                  ),
                                })),
                              }))
                            }
                            className={`p-2 rounded-xl border flex flex-col items-center justify-between gap-1 text-center cursor-pointer transition-colors min-h-[68px] ${
                              active
                                ? 'bg-[#2563EB]/25 border-[#D4AF37] ring-1 ring-[#D4AF37]'
                                : 'bg-[#0B0C10] text-[#D8DCE6] border-[#272B38] hover:border-[#D4AF37]'
                            }`}
                          >
                            <div
                              className="w-6 h-7 rounded-sm border shadow-inner flex flex-col justify-between p-0.5"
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
                            <span className="text-[10px] font-semibold leading-tight truncate w-full">
                              {variant.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-4 gap-2">
                        {visibleProductCatalog.map((item) => {
                          const active = config.garment === item.id;
                          const hasPhoto = hasPhotoClothMockup(item.id);
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => handleSelectProduct(item.id)}
                              className={`p-2 min-h-[72px] rounded-xl border flex flex-col items-center justify-between gap-1 text-center cursor-pointer transition-colors ${
                                active
                                  ? 'bg-[#2563EB] text-white border-[#2563EB]'
                                  : 'bg-[#0B0C10] text-[#D8DCE6] border-[#272B38] hover:border-[#6C7388]'
                              }`}
                            >
                              {hasPhoto ? (
                                <div className="w-10 h-10 rounded-lg overflow-hidden bg-[#5F6166] border border-white/10 shrink-0">
                                  <ClothProductThumbnail
                                    garment={item.id}
                                    color={config.color}
                                    side={config.activeSide === 'back' ? 'back' : 'front'}
                                    className="w-full h-full object-cover"
                                  />
                                </div>
                              ) : (
                                <GarmentSilhouetteIcon
                                  garment={item.id}
                                  className="w-5 h-5 shrink-0"
                                />
                              )}
                              <div className="w-full leading-tight">
                                <span className="block text-[10px] font-semibold truncate">
                                  {item.label}
                                </span>
                                <span
                                  className={`block text-[10px] font-mono-tabular font-bold ${
                                    active ? 'text-white' : 'text-[#D4AF37]'
                                  }`}
                                >
                                  ${item.price}
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {config.garment === 'phone' && (
                        <PhoneModelPicker
                          selectedModelId={config.phoneModelId}
                          onSelectModel={(modelId) =>
                            onChangeConfig((prev) => ({
                              ...prev,
                              garment: 'phone',
                              size: 'OS',
                              phoneModelId: modelId,
                            }))
                          }
                        />
                      )}

                      {config.garment === 'lighter' && (
                        <div className="flex items-center gap-1.5 overflow-x-auto pt-0.5">
                          <span className="text-[11px] text-[#8F93A2] shrink-0 mr-1">
                            Finish
                          </span>
                          {LIGHTER_VARIANTS.map((variant) => {
                            const active =
                              (config.lighterColorHex ?? LIGHTER_VARIANTS[0].hex).toLowerCase() ===
                              variant.hex.toLowerCase();
                            return (
                              <button
                                key={variant.id}
                                type="button"
                                title={variant.label}
                                onClick={() =>
                                  onChangeConfig((prev) => ({
                                    ...prev,
                                    color: variant.edition,
                                    lighterColorHex: variant.hex,
                                  }))
                                }
                                className={`w-7 h-7 rounded-lg border shrink-0 cursor-pointer ${
                                  active
                                    ? 'border-[#D4AF37] ring-2 ring-[#D4AF37]/50 scale-105'
                                    : 'border-[#2D3345]'
                                }`}
                                style={{ backgroundColor: variant.hex }}
                                aria-label={`Select ${variant.label} lighter`}
                              />
                            );
                          })}
                        </div>
                      )}
                    </>
                  )}

                  {garmentCategoryFilter !== 'lighters' && config.garment !== 'lighter' && (
                    <div className="flex items-center gap-1.5 overflow-x-auto pt-0.5">
                      <span className="text-xs text-[#8F93A2] shrink-0 mr-1">Fabric Dye</span>
                      {GARMENT_COLOR_PRESETS.map((preset) => {
                        const active =
                          (config.fabricToneHex ?? '').toLowerCase() ===
                          preset.hex.toLowerCase();
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            title={preset.label}
                            onClick={() =>
                              onChangeConfig((prev) => ({
                                ...prev,
                                color: preset.edition,
                                fabricToneHex: preset.hex,
                                layers: prev.layers.map((layer) => ({
                                  ...layer,
                                  designId: resolveDesignForColor(
                                    layer.designId,
                                    preset.edition,
                                  ),
                                })),
                              }))
                            }
                            className={`w-7 h-7 rounded-full border-2 shrink-0 cursor-pointer transition-transform ${
                              active
                                ? 'border-[#D4AF37] scale-110 ring-2 ring-[#D4AF37]/40'
                                : 'border-[#2D3345] hover:scale-105'
                            }`}
                            style={{ backgroundColor: preset.hex }}
                            aria-label={`Dye garment ${preset.label}`}
                          />
                        );
                      })}
                      {config.fabricToneHex && (
                        <button
                          type="button"
                          onClick={() =>
                            onChangeConfig((prev) => ({
                              ...prev,
                              fabricToneHex: undefined,
                            }))
                          }
                          className="px-2 min-h-[28px] text-[10px] font-medium bg-[#0B0C10] text-[#9AA0B0] border border-[#272B38] rounded-lg shrink-0 cursor-pointer hover:text-[#F5F5F0]"
                        >
                          Reset
                        </button>
                      )}
                    </div>
                  )}

                  <div className="flex items-center gap-1.5 overflow-x-auto pt-0.5">
                    <span className="text-xs text-[#8F93A2] shrink-0 mr-1">Size</span>
                    {activeGarmentMeta.availableSizes.map((sz: GarmentSize) => (
                      <button
                        key={sz}
                        type="button"
                        title={SIZE_SPECS[sz].fitNote}
                        onClick={() => onChangeConfig((prev) => ({ ...prev, size: sz }))}
                        className={`px-3.5 min-h-[36px] text-xs font-semibold rounded-lg border shrink-0 cursor-pointer ${
                          config.size === sz
                            ? 'bg-[#F5F5F0] text-[#0B0C10] border-[#F5F5F0]'
                            : 'bg-[#0B0C10] text-[#9AA0B0] border-[#272B38] hover:text-[#F5F5F0]'
                        }`}
                      >
                        {sz === 'OS' ? 'One Size' : sz}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* SHEET 3: CAMERA 3D BODY SCAN + SCANNED 3D AVATAR + LIVE AR MIRROR TRY-ON */}
              {activeSheet === 'scan' && (
                <div className="space-y-3">
                  <input
                    ref={bodyScanUploadInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePickBodyScanFile}
                    className="hidden"
                  />

                  {/* Camera Body Scan Launch & Mode Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={scanBusy}
                        onClick={() => void handleStartLiveCamera()}
                        className="px-3.5 min-h-[38px] text-xs font-semibold rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        <span>
                          {hasBodyScan ? 'Rescan Body' : 'Open Camera Scan'}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={scanBusy}
                        onClick={() => bodyScanUploadInputRef.current?.click()}
                        className="px-3 min-h-[38px] text-xs font-semibold bg-[#0B0C10] hover:border-[#D4AF37] text-[#F5F5F0] border border-[#2C3142] rounded-lg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                      >
                        <Upload className="w-3.5 h-3.5 text-[#D4AF37]" />
                        <span>Upload Photo</span>
                      </button>

                      <button
                        type="button"
                        disabled={scanBusy}
                        onClick={() => {
                          if (arMirrorActive) {
                            handleSwitchToScannedAvatar();
                          } else {
                            void handleEnableArMirror();
                          }
                        }}
                        className={`px-3 min-h-[38px] text-xs font-semibold rounded-lg border inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                          arMirrorActive
                            ? 'bg-[#D4AF37] text-[#090A0E] border-[#D4AF37]'
                            : 'bg-[#0B0C10] text-[#D4AF37] border-[#D4AF37]/60 hover:border-[#D4AF37]'
                        }`}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>{arMirrorActive ? '3D Scanned Avatar' : 'Live AR Camera Mirror'}</span>
                      </button>
                    </div>

                    {(hasBodyScan || arMirrorActive) && (
                      <button
                        type="button"
                        onClick={handleClearBodyScan}
                        className="px-2.5 min-h-[36px] text-xs font-medium text-red-400 bg-[#0B0C10] border border-[#272B38] hover:border-red-500 rounded-lg inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Clear Scan</span>
                      </button>
                    )}
                  </div>

                  {/* Live Camera Body Viewfinder */}
                  {cameraOpen && (
                    <div className="p-3 rounded-xl bg-[#0B0C10] border border-[#2D3345] flex flex-col sm:flex-row items-center gap-3.5">
                      <div className="relative w-48 h-52 sm:w-52 sm:h-56 rounded-xl overflow-hidden border border-[#2C3142] bg-black shrink-0">
                        <video
                          ref={videoRef}
                          autoPlay
                          playsInline
                          muted
                          className={`w-full h-full object-cover ${
                            arFacingMode === 'user' ? 'scale-x-[-1]' : ''
                          }`}
                        />
                        {/* Clean Upper-Body Silhouette Framing Guide */}
                        <svg
                          viewBox="0 0 180 200"
                          className="pointer-events-none absolute inset-0 w-full h-full"
                          aria-hidden="true"
                        >
                          <circle
                            cx="90"
                            cy="44"
                            r="20"
                            fill="none"
                            stroke="#D4AF37"
                            strokeWidth="1.5"
                            strokeDasharray="4 4"
                          />
                          <path
                            d="M 32 192 L 38 112 Q 42 82 68 76 L 112 76 Q 138 82 142 112 L 148 192"
                            fill="none"
                            stroke="#D4AF37"
                            strokeWidth="1.5"
                            strokeDasharray="5 4"
                          />
                        </svg>
                      </div>

                      <div className="space-y-2.5 text-center sm:text-left">
                        <p className="text-xs font-semibold text-[#F5F5F0]">
                          {scanGuidePhase === 'align'
                            ? 'Step 1 · Align Inside the Body Guide'
                            : 'Step 2 · Shape Ready — Turn Slightly for 3D'}
                        </p>
                        <p className="text-[11px] text-[#9AA0B0] leading-relaxed">
                          {scanGuidePhase === 'align'
                            ? 'Center your head and shoulders inside the dashed frame. Once detected, turn slightly to capture 3D depth.'
                            : 'Body silhouette detected! Hold or turn slightly left/right, then tap Scan Body in 3D to tailor your fit.'}
                        </p>
                        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                          <button
                            type="button"
                            disabled={scanBusy}
                            onClick={handleCaptureScanFrame}
                            className={`px-3.5 min-h-[38px] text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                              scanGuidePhase === 'turn'
                                ? 'bg-emerald-500 text-[#090A0E] hover:bg-emerald-400'
                                : 'bg-[#D4AF37] text-[#090A0E] hover:bg-[#E2BF4E]'
                            }`}
                          >
                            <Camera className="w-3.5 h-3.5" />
                            <span>
                              {scanGuidePhase === 'turn'
                                ? 'Capture 3D Turn Scan'
                                : 'Scan Body in 3D'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={stopCameraStream}
                            className="px-3 min-h-[38px] text-xs font-medium text-[#A3A7B5] bg-[#141720] border border-[#272B38] rounded-lg cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {scanBusy && (
                    <div className="flex items-center gap-2 text-xs text-[#D4AF37] p-2.5 rounded-lg bg-[#0B0C10] border border-[#272B38]">
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                      <span>
                        Scanning shoulder width, torso proportions, skin tone &amp; fitting your 3D garment...
                      </span>
                    </div>
                  )}

                  {cameraError && (
                    <p className="text-xs text-red-400">{cameraError}</p>
                  )}

                  {scanError && (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-red-400 bg-red-950/35 border border-red-800/50 rounded-lg px-3 py-2">
                      <span>{scanError}</span>
                      {pendingRawScanUrl && (
                        <button
                          type="button"
                          onClick={handleApplyFallbackCenteredScan}
                          className="px-2.5 py-1 text-[11px] font-semibold bg-[#2563EB] text-white rounded cursor-pointer whitespace-nowrap"
                        >
                          Apply Centered Estimate
                        </button>
                      )}
                    </div>
                  )}

                  {/* Scanned Fit Readout + Recommended Size */}
                  {config.bodyProfile.bodyScan && (
                    <div className="p-2.5 rounded-xl bg-[#0B0C10] border border-[#272B38] flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="space-y-0.5 min-w-0">
                        <p className="font-semibold text-[#F5F5F0] truncate">
                          {config.bodyProfile.bodyScan.buildSummary}
                        </p>
                        <p className="text-[11px] text-[#9AA0B0] font-mono-tabular">
                          Shoulders {Math.round(config.bodyProfile.bodyScan.shoulderWidthRatio * 100)}%
                          {' · '}
                          Chest {Math.round(config.bodyProfile.bodyScan.chestDepthRatio * 100)}%
                          {' · '}
                          Waist {Math.round(config.bodyProfile.bodyScan.waistRatio * 100)}%
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {wearableActive &&
                          config.size !== config.bodyProfile.bodyScan.recommendedSize && (
                            <button
                              type="button"
                              onClick={() =>
                                onChangeConfig((prev) => ({
                                  ...prev,
                                  size: getValidSizeForGarment(
                                    prev.garment,
                                    prev.bodyProfile.bodyScan?.recommendedSize ?? prev.size,
                                  ),
                                }))
                              }
                              className="px-2.5 min-h-[32px] text-[11px] font-semibold bg-[#2563EB] text-white rounded-lg cursor-pointer whitespace-nowrap"
                            >
                              Apply Fit Size {config.bodyProfile.bodyScan.recommendedSize}
                            </button>
                          )}
                        <span className="px-2.5 py-1 rounded-lg bg-[#161A25] border border-[#2B3040] text-[11px] font-mono-tabular text-[#D4AF37] font-semibold">
                          Fit {config.bodyProfile.bodyScan.recommendedSize}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Live AR Mirror Fit Controls */}
                  {arMirrorActive && (
                    <div className="p-3 rounded-xl bg-[#0B0C10] border border-[#2563EB]/60 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0 space-y-0.5">
                          <span className="text-xs font-semibold text-[#F5F5F0] block">
                            Skeleton-Fitted Live AR Try-On
                          </span>
                          <span className="text-[11px] font-mono-tabular text-[#9AA0B0] block truncate">
                            {arTrackingState.status === 'locked'
                              ? `Shoulder Lock Active${arTrackingState.armsOccluding ? ' · Arms Occluded' : ''}`
                              : arTrackingState.status === 'error'
                                ? arTrackingState.errorMessage || 'Pose tracking error'
                                : arTrackingState.status === 'loading'
                                  ? 'Loading body pose & segmentation'
                                  : 'Align shoulders in camera'}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {(['front', 'back'] as const).map((side) => (
                            <button
                              key={side}
                              type="button"
                              onClick={() => handleSelectSide(side)}
                              className={`px-2.5 min-h-[32px] text-[11px] font-semibold rounded-lg border capitalize cursor-pointer whitespace-nowrap ${
                                config.activeSide === side
                                  ? 'bg-[#2563EB] text-white border-[#2563EB]'
                                  : 'bg-[#12141B] text-[#C9CDD8] border-[#272B38] hover:text-[#F5F5F0]'
                              }`}
                            >
                              {side}
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() => void handleToggleArCameraFacing()}
                            className="px-2.5 min-h-[32px] text-[11px] font-semibold bg-[#12141B] text-[#F5F5F0] border border-[#272B38] hover:border-[#D4AF37] rounded-lg inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <SwitchCamera className="w-3.5 h-3.5 text-[#D4AF37]" />
                            <span>{arFacingMode === 'user' ? 'Front Cam' : 'Rear Cam'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleExportPng}
                            className="px-3 min-h-[32px] text-[11px] font-semibold bg-[#D4AF37] text-[#090A0E] rounded-lg inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Photo</span>
                          </button>
                          <button
                            type="button"
                            onClick={stopCameraStream}
                            className="px-2.5 min-h-[32px] text-[11px] font-semibold bg-[#1B1F2B] text-[#F5F5F0] border border-[#2E3446] rounded-lg cursor-pointer whitespace-nowrap"
                          >
                            Exit AR
                          </button>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <label className="flex items-center gap-2 text-xs text-[#A3A7B5]">
                          <span className="w-16 shrink-0">Scale</span>
                          <input
                            type="range"
                            min={0.65}
                            max={1.55}
                            step={0.02}
                            value={arScale}
                            onChange={(e) => setArScale(parseFloat(e.target.value))}
                            className="ascent-slider flex-1"
                          />
                          <span className="w-10 text-right font-mono-tabular text-[#F5F5F0]">
                            {Math.round(arScale * 100)}%
                          </span>
                        </label>
                        <label className="flex items-center gap-2 text-xs text-[#A3A7B5]">
                          <span className="w-16 shrink-0">Height</span>
                          <input
                            type="range"
                            min={-0.65}
                            max={0.65}
                            step={0.02}
                            value={arOffsetY}
                            onChange={(e) => setArOffsetY(parseFloat(e.target.value))}
                            className="ascent-slider flex-1"
                          />
                          <span className="w-10 text-right font-mono-tabular text-[#F5F5F0]">
                            {arOffsetY >= 0 ? `+${arOffsetY.toFixed(2)}` : arOffsetY.toFixed(2)}
                          </span>
                        </label>
                      </div>
                    </div>
                  )}

                  {/* Scanned 3D Avatar Controls (only when user has scanned body and not in AR overlay mode) */}
                  {hasBodyScan && !arMirrorActive && (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#222532]">
                        <button
                          type="button"
                          onClick={() =>
                            onChangeConfig((prev) => ({
                              ...prev,
                              showHumanBody: !prev.showHumanBody,
                            }))
                          }
                          className={`px-3 min-h-[34px] text-xs font-semibold rounded-lg border inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                            config.showHumanBody
                              ? 'bg-[#2563EB] text-white border-[#2563EB]'
                              : 'bg-[#0B0C10] text-[#C9CDD8] border-[#272B38] hover:border-[#D4AF37]'
                          }`}
                        >
                          <User className="w-3.5 h-3.5" />
                          <span>
                            {config.showHumanBody
                              ? 'Scanned 3D Avatar On'
                              : 'Show Scanned 3D Avatar'}
                          </span>
                        </button>

                        {wearableActive && (
                          <div className="grid grid-cols-4 gap-1.5 flex-1 sm:flex-initial">
                            {BODY_POSE_OPTIONS.map((pose) => {
                              const active = currentPose === pose.id;
                              return (
                                <button
                                  key={pose.id}
                                  type="button"
                                  onClick={() => handleSelectPoseMode(pose.id)}
                                  className={`px-2.5 min-h-[34px] text-[11px] font-semibold rounded-lg border cursor-pointer transition-colors whitespace-nowrap ${
                                    active
                                      ? 'bg-[#D4AF37] text-[#090A0E] border-[#D4AF37]'
                                      : 'bg-[#0B0C10] text-[#C9CDD8] border-[#272B38] hover:border-[#D4AF37]'
                                  }`}
                                >
                                  {pose.shortLabel}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#222532]">
                        <span className="text-xs font-semibold text-[#A3A7B5] mr-1">
                          Skin Tone:
                        </span>
                        {SKIN_TONE_PRESETS.map((tone) => {
                          const active =
                            config.bodyProfile.skinToneHex.toLowerCase() ===
                            tone.hex.toLowerCase();
                          return (
                            <button
                              key={tone.id}
                              type="button"
                              title={tone.label}
                              onClick={() =>
                                onChangeConfig((prev) => ({
                                  ...prev,
                                  showHumanBody: true,
                                  bodyProfile: {
                                    ...prev.bodyProfile,
                                    skinToneHex: tone.hex,
                                  },
                                }))
                              }
                              className={`w-7 h-7 rounded-full border-2 cursor-pointer transition-transform ${
                                active
                                  ? 'border-[#D4AF37] scale-110 ring-2 ring-[#D4AF37]/40'
                                  : 'border-[#2E3342] hover:scale-105'
                              }`}
                              style={{ backgroundColor: tone.hex }}
                              aria-label={`Select ${tone.label} skin color`}
                            />
                          );
                        })}

                        <label className="ml-1 inline-flex items-center gap-1.5 text-[11px] text-[#A3A7B5] bg-[#0B0C10] border border-[#272B38] rounded-lg px-2 py-1 cursor-pointer">
                          <span>Custom</span>
                          <input
                            type="color"
                            value={config.bodyProfile.skinToneHex}
                            onChange={(e) =>
                              onChangeConfig((prev) => ({
                                ...prev,
                                showHumanBody: true,
                                bodyProfile: {
                                  ...prev.bodyProfile,
                                  skinToneHex: e.target.value,
                                },
                              }))
                            }
                            className="w-6 h-5 bg-transparent border-0 cursor-pointer"
                          />
                        </label>

                        <div className="flex flex-wrap items-center gap-1.5 ml-auto">
                          {(
                            [
                              { id: 'pencil', label: 'Pencil' },
                              { id: 'charcoal', label: 'Charcoal' },
                              { id: 'ink', label: 'Ink' },
                            ] as { id: FaceSketchStyle; label: string }[]
                          ).map((st) => {
                            const activeStyle =
                              (config.bodyProfile.sketchStyle ?? 'pencil') === st.id;
                            return (
                              <button
                                key={st.id}
                                type="button"
                                onClick={() =>
                                  onChangeConfig((prev) => ({
                                    ...prev,
                                    showHumanBody: true,
                                    bodyProfile: {
                                      ...prev.bodyProfile,
                                      sketchStyle: st.id,
                                    },
                                  }))
                                }
                                className={`px-2.5 min-h-[28px] text-[11px] font-semibold rounded-md border cursor-pointer ${
                                  activeStyle
                                    ? 'bg-[#D4AF37] text-[#090A0E] border-[#D4AF37]'
                                    : 'bg-[#141720] text-[#9AA0B0] border-[#272B38] hover:text-[#F5F5F0]'
                                }`}
                              >
                                {st.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* SHEET 4: PLACEMENT, PRINT ZONES & EXPORT */}
              {activeSheet === 'adjust' && (
                <div className="space-y-3">
                  {/* Printable Zones Bar (supports Sleeves on T-Shirt, Shirt, Hoodie, Long-Sleeve, Jacket) */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 overflow-x-auto">
                      <span className="text-xs text-[#8F93A2] mr-1">Zone:</span>
                      {printableSides.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => handleSelectSide(s)}
                          className={`px-2.5 min-h-[34px] text-xs font-semibold rounded-lg border shrink-0 cursor-pointer ${
                            config.activeSide === s
                              ? 'bg-[#D4AF37] text-[#090A0E] border-[#D4AF37]'
                              : 'bg-[#0B0C10] text-[#C9CDD8] border-[#272B38] hover:border-[#D4AF37]'
                          }`}
                        >
                          {formatSideLabel(s, config.garment)}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center p-0.5 bg-[#0B0C10] border border-[#272B38] rounded-lg">
                      <button
                        type="button"
                        onClick={() => setInteractionMode('rotate')}
                        className={`px-3 min-h-[36px] text-xs font-medium rounded-md inline-flex items-center gap-1.5 cursor-pointer ${
                          interactionMode === 'rotate'
                            ? 'bg-[#222633] text-white'
                            : 'text-[#8F93A2] hover:text-[#F5F5F0]'
                        }`}
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                        Rotate 3D
                      </button>
                      <button
                        type="button"
                        onClick={() => setInteractionMode('move')}
                        className={`px-3 min-h-[36px] text-xs font-medium rounded-md inline-flex items-center gap-1.5 cursor-pointer ${
                          interactionMode === 'move'
                            ? 'bg-[#2563EB] text-white'
                            : 'text-[#8F93A2] hover:text-[#F5F5F0]'
                        }`}
                      >
                        <Move className="w-3.5 h-3.5" />
                        Drag Art
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setShowHandles((v) => !v)}
                        className={`px-2.5 min-h-[36px] text-xs font-medium rounded-lg border inline-flex items-center gap-1.5 cursor-pointer ${
                          showHandles
                            ? 'bg-[#1D2433] text-[#F5F5F0] border-[#D4AF37]/60'
                            : 'bg-[#0B0C10] text-[#9AA0B0] border-[#272B38]'
                        }`}
                      >
                        {showHandles ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        {showHandles ? 'Box On' : 'Box Off'}
                      </button>

                      <button
                        type="button"
                        onClick={() => setAutoSpin((v) => !v)}
                        className={`px-2.5 min-h-[36px] text-xs font-medium rounded-lg border cursor-pointer ${
                          autoSpin
                            ? 'bg-[#2563EB] text-white border-[#2563EB]'
                            : 'bg-[#0B0C10] text-[#C9CDD8] border-[#272B38]'
                        }`}
                      >
                        {autoSpin ? 'Spinning' : 'Spin'}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (!clothPhysicsEnabled) setClothPhysicsEnabled(true);
                          clothPhysics.triggerShake(1.3);
                        }}
                        className="px-2.5 min-h-[36px] text-xs font-medium text-[#D4AF37] bg-[#0B0C10] border border-[#272B38] hover:border-[#D4AF37] rounded-lg inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Waves className="w-3.5 h-3.5" />
                        Shake
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setAutoSpin(false);
                          viewportRef.current?.resetCamera();
                        }}
                        aria-label="Reset 3D view"
                        className="p-2 min-h-[36px] min-w-[36px] flex items-center justify-center text-[#C9CDD8] bg-[#0B0C10] border border-[#272B38] rounded-lg cursor-pointer hover:border-[#6C7388]"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={handleExportPng}
                        aria-label="Download PNG"
                        className="p-2 min-h-[36px] min-w-[36px] flex items-center justify-center text-[#C9CDD8] bg-[#0B0C10] border border-[#272B38] rounded-lg cursor-pointer hover:border-[#6C7388]"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {selectedLayer ? (
                    <div className="space-y-2.5 pt-1 border-t border-[#222532]">
                      {(() => {
                        const layerKind = inferLayerKind(selectedLayer);
                        const activeTier = resolveEffectiveLayerTier(selectedLayer);
                        const tiers: LayerSizeTier[] =
                          layerKind === 'custom_name'
                            ? ['small', 'medium', 'large']
                            : ['small', 'medium', 'large', 'xlarge'];
                        return (
                          <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-[11px] font-semibold text-[#A3A7B5]">
                                {layerKind === 'custom_name' ? 'Name Size:' : 'Design Size:'}
                              </span>
                              {tiers.map((tier) => {
                                const isActive = activeTier === tier;
                                const tierLabel =
                                  layerKind === 'custom_name'
                                    ? NAME_TIER_LABELS[tier as NameSizeTier]
                                    : DESIGN_TIER_LABELS[tier as DesignSizeTier];
                                const tierPrice =
                                  layerKind === 'custom_name'
                                    ? NAME_TIER_PRICES[tier as NameSizeTier]
                                    : DESIGN_TIER_PRICES[tier as DesignSizeTier];
                                return (
                                  <button
                                    key={tier}
                                    type="button"
                                    onClick={() =>
                                      updateSelectedLayer({
                                        sizeTier: tier,
                                        scale: getPresetScaleForTier(tier, layerKind),
                                      })
                                    }
                                    className={`px-2.5 min-h-[30px] text-[11px] font-semibold rounded-lg border cursor-pointer transition-colors ${
                                      isActive
                                        ? 'bg-[#D4AF37] text-[#090A0E] border-[#D4AF37]'
                                        : 'bg-[#0B0C10] text-[#C9CDD8] border-[#272B38] hover:border-[#D4AF37]'
                                    }`}
                                  >
                                    {tierLabel} (+${tierPrice})
                                  </button>
                                );
                              })}
                            </div>
                            <span className="text-[10px] font-mono-tabular text-emerald-400">
                              Move / Rotate: $0
                            </span>
                          </div>
                        );
                      })()}

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-3 gap-y-2">
                        <label className="flex items-center gap-2 text-xs text-[#A3A7B5]">
                          <span className="w-7">X</span>
                          <input
                            type="range"
                            min={-1.05}
                            max={1.05}
                            step={0.01}
                            value={selectedLayer.x}
                            onChange={(e) =>
                              updateSelectedLayer({ x: parseFloat(e.target.value) })
                            }
                            className="ascent-slider flex-1"
                          />
                        </label>
                        <label className="flex items-center gap-2 text-xs text-[#A3A7B5]">
                          <span className="w-7">Y</span>
                          <input
                            type="range"
                            min={-1.05}
                            max={1.05}
                            step={0.01}
                            value={selectedLayer.y}
                            onChange={(e) =>
                              updateSelectedLayer({ y: parseFloat(e.target.value) })
                            }
                            className="ascent-slider flex-1"
                          />
                        </label>
                        <label className="flex items-center gap-2 text-xs text-[#A3A7B5]">
                          <span className="w-7">Size</span>
                          <input
                            type="range"
                            min={0.25}
                            max={1.65}
                            step={0.02}
                            value={selectedLayer.scale}
                            onChange={(e) =>
                              updateSelectedLayer({ scale: parseFloat(e.target.value) })
                            }
                            className="ascent-slider flex-1"
                          />
                        </label>
                        <label className="flex items-center gap-2 text-xs text-[#A3A7B5]">
                          <span className="w-7">Rot</span>
                          <input
                            type="range"
                            min={-180}
                            max={180}
                            step={1}
                            value={selectedLayer.rotation}
                            onChange={(e) =>
                              updateSelectedLayer({
                                rotation: parseInt(e.target.value, 10),
                              })
                            }
                            className="ascent-slider flex-1"
                          />
                        </label>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] text-[#8F93A2] truncate">
                          {selectedLayer.kind === 'custom_name'
                            ? `Name "${selectedLayer.customText || selectedLayer.label || 'Text'}"`
                            : selectedLayer.label || formatDesignLabel(activeDesignMeta)}{' '}
                          ({Math.round(selectedLayer.scale * 100)}% ·{' '}
                          {Math.round(selectedLayer.rotation)}° · +$
                          {getLayerPrice(
                            inferLayerKind(selectedLayer),
                            resolveEffectiveLayerTier(selectedLayer),
                          )}
                          )
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              updateSelectedLayer({
                                removeBg: selectedLayer.removeBg === false,
                                bgMode: selectedLayer.bgMode ?? 'edge',
                                bgTolerance: selectedLayer.bgTolerance ?? 42,
                              })
                            }
                            className={`px-2.5 min-h-[34px] text-xs font-semibold rounded-lg border inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                              selectedLayer.removeBg !== false
                                ? 'bg-emerald-600 text-white border-emerald-500'
                                : 'bg-[#0B0C10] text-[#D4AF37] border-[#D4AF37]/50 hover:border-[#D4AF37]'
                            }`}
                          >
                            <Eraser className="w-3.5 h-3.5" />
                            {selectedLayer.removeBg !== false ? 'BG Cutout ✓' : 'Remove BG'}
                          </button>
                          <button
                            type="button"
                            onClick={() => updateSelectedLayer({ x: 0, y: 0.1, rotation: 0 })}
                            className="px-2.5 min-h-[34px] text-xs bg-[#0B0C10] border border-[#272B38] rounded-lg cursor-pointer hover:border-[#6C7388]"
                          >
                            Center
                          </button>
                          <button
                            type="button"
                            onClick={handleMirrorToOppositeSide}
                            className="px-2.5 min-h-[34px] text-xs bg-[#0B0C10] border border-[#272B38] rounded-lg inline-flex items-center gap-1 cursor-pointer hover:border-[#6C7388]"
                          >
                            <Copy className="w-3 h-3" />
                            Duplicate Opposite
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteLayer(selectedLayer.id)}
                            aria-label="Delete selected design"
                            className="px-2.5 min-h-[34px] text-xs font-semibold text-red-400 bg-[#0B0C10] border border-[#272B38] rounded-lg cursor-pointer hover:border-red-500 inline-flex items-center gap-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Delete
                          </button>
                        </div>
                      </div>

                      {selectedLayer.removeBg !== false && (
                        <div className="p-2.5 rounded-xl bg-[#0B0C10] border border-[#242836] flex flex-wrap items-center justify-between gap-2.5">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] font-semibold text-emerald-400">
                              BG Cut Mode:
                            </span>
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
                                onClick={() => updateSelectedLayer({ bgMode: m.id })}
                                className={`px-2 min-h-[28px] text-[11px] font-semibold rounded-md cursor-pointer ${
                                  (selectedLayer.bgMode ?? 'edge') === m.id
                                    ? 'bg-[#2563EB] text-white'
                                    : 'text-[#8F93A2] hover:text-[#F5F5F0] bg-[#14161D]'
                                }`}
                              >
                                {m.label}
                              </button>
                            ))}
                          </div>

                          <label className="flex items-center gap-2 text-[11px] text-[#A3A7B5]">
                            <span>Edge Trim</span>
                            <input
                              type="range"
                              min={15}
                              max={85}
                              step={1}
                              value={selectedLayer.bgTolerance ?? 42}
                              onChange={(e) =>
                                updateSelectedLayer({
                                  bgTolerance: parseInt(e.target.value, 10),
                                })
                              }
                              className="ascent-slider w-24"
                            />
                            <span className="font-mono-tabular w-6 text-right text-[#F5F5F0]">
                              {selectedLayer.bgTolerance ?? 42}
                            </span>
                          </label>
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-[#A3A7B5]">
                      Tap any design on the 3D surface or open Designs to add graphics or photos on {formatSideLabel(config.activeSide, config.garment)}.
                    </p>
                  )}
                </div>
              )}

              {/* SHEET 5: REAL GARMENT STUDIO (EXACT SOURCE-OF-TRUTH PRESERVATION MODE) */}
              {activeSheet === 'ai' && (
                <RealGarmentStudioPanel
                  realGarment={config.realGarment}
                  scannedBodyPhotoUrl={config.bodyProfile.facePhotoDataUrl}
                  onChangeRealGarment={(next) =>
                    onChangeConfig((prev) => ({
                      ...prev,
                      realGarment: next,
                    }))
                  }
                  onCloseTo3D={() => {
                    setAutoSpin(false);
                    viewportRef.current?.focusSide('front');
                  }}
                />
              )}
            </div>
          </div>
        )}

        {/* COMPACT AR MIRROR FIT BAR (when AR Mirror active & Scan sheet closed) */}
        {!stripHidden && arMirrorActive && activeSheet !== 'scan' && (
          <div className="fixed md:absolute left-2 right-2 md:left-1/2 md:-translate-x-1/2 md:w-[min(720px,94vw)] bottom-[68px] sm:bottom-[72px] z-20 bg-[#12141B] border border-[#2563EB] rounded-xl px-3 py-2 shadow-2xl space-y-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-mono-tabular text-[#C9CDD8] truncate">
                {arTrackingState.status === 'locked'
                  ? `Shoulder Lock Active${arTrackingState.armsOccluding ? ' · Arms Occluded' : ''}`
                  : arTrackingState.status === 'error'
                    ? arTrackingState.errorMessage || 'Tracking unavailable'
                    : arTrackingState.status === 'loading'
                      ? 'Initializing pose tracking'
                      : 'Searching for shoulders'}
              </span>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                {(['front', 'back'] as const).map((side) => (
                  <button
                    key={side}
                    type="button"
                    onClick={() => handleSelectSide(side)}
                    className={`px-2 min-h-[32px] text-[11px] font-semibold rounded-lg border capitalize cursor-pointer whitespace-nowrap ${
                      config.activeSide === side
                        ? 'bg-[#2563EB] text-white border-[#2563EB]'
                        : 'bg-[#181B25] text-[#C9CDD8] border-[#2C3142] hover:text-[#F5F5F0]'
                    }`}
                  >
                    {side}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => void handleToggleArCameraFacing()}
                  title="Switch between Front and Rear camera"
                  className="px-2.5 min-h-[32px] text-[11px] font-semibold bg-[#181B25] text-[#F5F5F0] border border-[#2C3142] hover:border-[#D4AF37] rounded-lg inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <SwitchCamera className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span>{arFacingMode === 'user' ? 'Front Cam' : 'Rear Cam'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportPng}
                  className="px-2.5 min-h-[32px] text-[11px] font-semibold bg-[#D4AF37] text-[#090A0E] rounded-lg inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3 h-3" />
                  <span>Photo</span>
                </button>
                <button
                  type="button"
                  onClick={stopCameraStream}
                  className="px-2.5 min-h-[32px] text-[11px] font-semibold bg-[#1B1F2B] text-[#F5F5F0] border border-[#2E3446] rounded-lg cursor-pointer whitespace-nowrap"
                >
                  Exit AR
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-1.5 text-[#C9CDD8] flex-1 min-w-[130px]">
                <span className="shrink-0">Scale</span>
                <input
                  type="range"
                  min={0.65}
                  max={1.55}
                  step={0.02}
                  value={arScale}
                  onChange={(e) => setArScale(parseFloat(e.target.value))}
                  className="ascent-slider flex-1"
                />
                <span className="w-9 text-right font-mono-tabular text-[#F5F5F0]">
                  {Math.round(arScale * 100)}%
                </span>
              </label>
              <label className="flex items-center gap-1.5 text-[#C9CDD8] flex-1 min-w-[130px]">
                <span className="shrink-0">Height</span>
                <input
                  type="range"
                  min={-0.65}
                  max={0.65}
                  step={0.02}
                  value={arOffsetY}
                  onChange={(e) => setArOffsetY(parseFloat(e.target.value))}
                  className="ascent-slider flex-1"
                />
                <span className="w-10 text-right font-mono-tabular text-[#F5F5F0]">
                  {arOffsetY >= 0 ? `+${arOffsetY.toFixed(2)}` : arOffsetY.toFixed(2)}
                </span>
              </label>
            </div>
          </div>
        )}

        {/* SLEEK MINI BOTTOM STRIP */}
        {!stripHidden ? (
          <div className="fixed md:absolute left-2 right-2 md:left-1/2 md:-translate-x-1/2 md:w-auto bottom-2.5 z-20 flex justify-center pointer-events-none">
            <div className="pointer-events-auto w-full md:w-auto bg-[#12141B] border border-[#272B38] rounded-2xl shadow-2xl p-1 flex items-center justify-between md:justify-center gap-0.5 sm:gap-1">
              <button
                type="button"
                onClick={() => toggleSheet('designs')}
                className={`flex-1 md:flex-initial px-1.5 sm:px-3 min-h-[44px] md:min-h-[38px] text-[11px] sm:text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
                  activeSheet === 'designs'
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#E8E9EE] hover:bg-[#1B1E28]'
                }`}
              >
                <Palette className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
                <span>Designs</span>
              </button>

              <button
                type="button"
                onClick={() => toggleSheet('cloth')}
                className={`flex-1 md:flex-initial px-1.5 sm:px-3 min-h-[44px] md:min-h-[38px] text-[11px] sm:text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
                  activeSheet === 'cloth'
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#E8E9EE] hover:bg-[#1B1E28]'
                }`}
              >
                <GarmentSilhouetteIcon
                  garment={config.garment}
                  className="w-3.5 h-3.5 shrink-0"
                />
                <span className="truncate max-w-[52px] sm:max-w-none">
                  {activeGarmentMeta.label}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setStripHidden(false);
                  if (activeSheet === 'scan') {
                    setActiveSheet(null);
                  } else {
                    setActiveSheet('scan');
                    if (!hasBodyScan && !arMirrorActive) {
                      void handleStartLiveCamera();
                    }
                  }
                }}
                className={`flex-1 md:flex-initial px-1.5 sm:px-3 min-h-[44px] md:min-h-[38px] text-[11px] sm:text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
                  activeSheet === 'scan' || arMirrorActive
                    ? 'bg-[#2563EB] text-white'
                    : hasBodyScan
                      ? 'text-[#F5F5F0] hover:bg-[#1B1E28]'
                      : 'text-[#D4AF37] hover:bg-[#1B1E28]'
                }`}
              >
                <Camera className="w-3.5 h-3.5 shrink-0" />
                <span>Scan Body</span>
              </button>

              <button
                type="button"
                onClick={handleCycleSide}
                title="Cycle printable zone"
                className="flex-1 md:flex-initial px-1.5 sm:px-3 min-h-[44px] md:min-h-[38px] text-[11px] sm:text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer text-[#E8E9EE] hover:bg-[#1B1E28] transition-colors"
              >
                <FlipHorizontal2 className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
                <span className="truncate max-w-[50px] sm:max-w-none">
                  {formatSideLabel(config.activeSide, config.garment)}
                </span>
              </button>

              <button
                type="button"
                onClick={() => toggleSheet('adjust')}
                className={`flex-1 md:flex-initial px-1.5 sm:px-3 min-h-[44px] md:min-h-[38px] text-[11px] sm:text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
                  activeSheet === 'adjust'
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#E8E9EE] hover:bg-[#1B1E28]'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                <span>Adjust</span>
              </button>

              <button
                type="button"
                onClick={() => toggleSheet('ai')}
                className={`flex-1 md:flex-initial px-1.5 sm:px-3 min-h-[44px] md:min-h-[38px] text-[11px] sm:text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
                  activeSheet === 'ai'
                    ? 'bg-[#D4AF37] text-[#0B0C10]'
                    : config.realGarment
                      ? 'text-emerald-300 hover:bg-[#1B1E28]'
                      : 'text-[#D4AF37] hover:bg-[#1B1E28]'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>Real Studio</span>
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setStripHidden(false)}
            className="fixed md:absolute left-1/2 -translate-x-1/2 bottom-2.5 z-20 px-4 min-h-[40px] bg-[#12141B] border border-[#272B38] rounded-xl text-xs font-semibold text-[#F5F5F0] shadow-xl cursor-pointer"
          >
            Show Controls
          </button>
        )}
      </div>

      {/* 360-Degree Quick Look Modal (No Cart Action Required) */}
      <QuickLookModal
        open={quickLookOpen}
        config={config}
        initialLightingMood={lightingMood}
        windMode={windMode}
        onClose={() => setQuickLookOpen(false)}
      />

      {/* Shopping Cart & Dual Checkout */}
      {cartDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/55">
          <div className="ascent-drawer-in w-full max-w-md bg-[#16181F] text-[#F5F5F0] h-full border-l border-[#2C303D] flex flex-col">
            <div className="px-4 sm:px-6 py-4 border-b border-[#262934] flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-bold">
                  {confirmedOrder
                    ? 'Order Confirmed'
                    : checkoutMode
                      ? 'Checkout · Card or Cash'
                      : 'Your Shopping Cart'}
                </h2>
                <p className="text-xs text-[#8F93A2]">
                  {confirmedOrder
                    ? `${confirmedOrder.orderNumber} · Receipt & confirmation saved`
                    : `${cartCount} ${cartCount === 1 ? 'item' : 'items'} · Total $${cartSubtotal.toFixed(2)}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCartDrawerOpen(false);
                  setCheckoutMode(false);
                  if (confirmedOrder) {
                    setConfirmedOrder(null);
                    setWhatsappOrderNote('');
                  }
                }}
                className="p-2.5 min-w-[40px] min-h-[40px] flex items-center justify-center text-[#8F93A2] hover:text-[#F5F5F0] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
              {confirmedOrder ? (
                <div className="space-y-4 py-4">
                  <div className="p-4 bg-emerald-950/60 border border-emerald-700/70 rounded-xl text-emerald-100 space-y-1.5">
                    <div className="flex items-center gap-2 font-display font-bold text-base">
                      <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                      {confirmedOrder.paymentMethod === 'credit_card'
                        ? `Paid via ${confirmedOrder.cardBrand || 'Card'} •••• ${confirmedOrder.cardLast4 || '0000'}`
                        : 'Cash Order Verified — WhatsApp Summary Ready'}
                    </div>
                    <p className="text-xs">
                      Order Number:{' '}
                      <strong className="font-mono-tabular">{confirmedOrder.orderNumber}</strong>
                    </p>
                    <p className="text-xs text-emerald-200/90">
                      Confirmation saved for <strong>{confirmedOrder.customerEmail}</strong> &amp; Owner Dashboard.
                    </p>
                  </div>

                  <div className="p-4 bg-[#0B1E14] border border-emerald-600/60 rounded-xl space-y-3">
                    <p className="text-xs text-emerald-100 leading-relaxed">
                      {confirmedOrder.paymentMethod === 'cash_whatsapp'
                        ? 'Your numbered order summary has been prepared for '
                        : 'Send your numbered order summary & custom requests to '}
                      <strong className="font-mono-tabular text-[#D4AF37]">
                        {OWNER_WHATSAPP_DISPLAY}
                      </strong>
                      .
                    </p>

                    <div>
                      <label
                        htmlFor="whatsapp-order-note"
                        className="block text-[11px] font-semibold text-emerald-200 mb-1.5"
                      >
                        Custom Notes or Special Requests (included in WhatsApp summary)
                      </label>
                      <textarea
                        id="whatsapp-order-note"
                        rows={2}
                        maxLength={280}
                        value={whatsappOrderNote}
                        onChange={(e) => setWhatsappOrderNote(e.target.value)}
                        placeholder="Add sizing preference, gift note, or delivery instructions..."
                        className="w-full px-3 py-2 text-base sm:text-xs bg-[#0D0E12] text-[#F5F5F0] placeholder:text-[#6E7385] border border-emerald-800/70 rounded-lg focus:outline-none focus:border-emerald-400 resize-none"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <a
                        href={buildWhatsAppOrderUrl(confirmedOrder, whatsappOrderNote)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[42px] px-3 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg inline-flex items-center justify-center gap-1.5"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span className="truncate">
                          {confirmedOrder.paymentMethod === 'cash_whatsapp'
                            ? 'Open WhatsApp'
                            : 'Send via WhatsApp'}
                        </span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>

                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(
                            buildWhatsAppOrderText(confirmedOrder, whatsappOrderNote),
                          );
                          setCopiedWhatsappMsg(true);
                          window.setTimeout(() => setCopiedWhatsappMsg(false), 1800);
                        }}
                        className="min-h-[42px] px-3 py-2 text-xs font-medium text-emerald-200 bg-[#0D0E12] border border-emerald-800/60 hover:border-emerald-500 rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        {copiedWhatsappMsg ? 'Order Text Copied ✓' : 'Copy Order Text'}
                      </button>
                    </div>
                  </div>

                  <div className="bg-[#0D0E12] border border-[#262934] rounded-xl p-4 space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-[#8F93A2]">Recipient</span>
                      <span className="font-semibold">{confirmedOrder.customerName}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#8F93A2]">Phone</span>
                      <span className="font-semibold font-mono-tabular">
                        {confirmedOrder.phone}
                        {confirmedOrder.phoneVerified ? ' (Verified ✓)' : ''}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#8F93A2]">Delivery Address</span>
                      <span className="font-semibold text-right">
                        {confirmedOrder.shippingAddress}, {confirmedOrder.city}
                      </span>
                    </div>
                    {confirmedOrder.basePriceTotal !== undefined && (
                      <div className="pt-2 border-t border-[#222530] space-y-1 font-mono-tabular text-[11px]">
                        <div className="flex justify-between text-[#A3A7B5]">
                          <span className="font-sans">Base Clothing Total</span>
                          <span>${confirmedOrder.basePriceTotal.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between text-[#A3A7B5]">
                          <span className="font-sans">Design Charges</span>
                          <span>+${(confirmedOrder.designsTotal ?? 0).toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between text-[#A3A7B5]">
                          <span className="font-sans">Custom Name Charges</span>
                          <span>+${(confirmedOrder.namesTotal ?? 0).toFixed(2)}</span>
                        </div>
                      </div>
                    )}
                    <div className="flex justify-between pt-2 border-t border-[#222530] text-sm font-bold">
                      <span>
                        {confirmedOrder.paymentMethod === 'credit_card'
                          ? 'Total Paid'
                          : 'Total Due on Delivery'}
                      </span>
                      <span className="font-mono-tabular text-[#F59E0B]">
                        ${confirmedOrder.totalAmount.toFixed(2)}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setConfirmedOrder(null);
                      setWhatsappOrderNote('');
                      setCartDrawerOpen(false);
                    }}
                    className="w-full py-3 text-sm font-semibold bg-[#2563EB] text-white rounded-lg hover:bg-[#1D4ED8] cursor-pointer"
                  >
                    Continue Designing
                  </button>
                </div>
              ) : checkoutMode ? (
                <form onSubmit={handleCheckoutSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <span className="block text-xs font-semibold text-[#C9CDD8]">
                      Choose Payment Method
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setPaymentMethod('credit_card');
                          setCheckoutError(null);
                        }}
                        className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                          paymentMethod === 'credit_card'
                            ? 'bg-[#2563EB] border-[#2563EB] text-white'
                            : 'bg-[#0D0E12] border-[#262934] text-[#C9CDD8] hover:border-[#6C7388]'
                        }`}
                      >
                        <CreditCard className="w-4 h-4 mb-1.5" />
                        <span className="block text-xs font-bold">Credit Card</span>
                        <span
                          className={`block text-[10px] ${
                            paymentMethod === 'credit_card' ? 'text-blue-100' : 'text-[#8F93A2]'
                          }`}
                        >
                          Instant paid receipt
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setPaymentMethod('cash_whatsapp');
                          setCheckoutError(null);
                        }}
                        className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                          paymentMethod === 'cash_whatsapp'
                            ? 'bg-emerald-700 border-emerald-600 text-white'
                            : 'bg-[#0D0E12] border-[#262934] text-[#C9CDD8] hover:border-[#6C7388]'
                        }`}
                      >
                        <MessageCircle className="w-4 h-4 mb-1.5" />
                        <span className="block text-xs font-bold">Pay by Cash</span>
                        <span
                          className={`block text-[10px] ${
                            paymentMethod === 'cash_whatsapp' ? 'text-emerald-100' : 'text-[#8F93A2]'
                          }`}
                        >
                          WhatsApp +964 750 829 2450
                        </span>
                      </button>
                    </div>
                  </div>

                  {checkoutError && (
                    <div className="p-3 bg-red-950/60 border border-red-800/70 text-red-300 text-xs rounded-lg">
                      {checkoutError}
                    </div>
                  )}

                  {paymentMethod === 'credit_card' ? (
                    <div className="p-3.5 bg-[#0D0E12] border border-[#262934] rounded-xl space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#F5F5F0] inline-flex items-center gap-1.5">
                          <CreditCard className="w-3.5 h-3.5 text-[#D4AF37]" />
                          Card Details
                        </span>
                        <span className="text-[11px] font-mono-tabular font-semibold text-[#D4AF37]">
                          {detectedCardBrand}
                        </span>
                      </div>

                      <div>
                        <label className="block text-[11px] text-[#A3A7B5] mb-1">
                          Cardholder Name
                        </label>
                        <input
                          type="text"
                          required
                          value={cardHolderName}
                          onChange={(e) => setCardHolderName(e.target.value)}
                          placeholder="Name on card"
                          className="w-full px-3 py-2 text-base sm:text-sm bg-[#16181F] text-[#F5F5F0] border border-[#2C303D] rounded-lg focus:outline-none focus:border-[#2563EB]"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] text-[#A3A7B5] mb-1">
                          Card Number
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          autoComplete="cc-number"
                          required
                          value={cardNumber}
                          onChange={(e) =>
                            setCardNumber(formatCardNumberDisplay(e.target.value))
                          }
                          placeholder="1234 5678 9012 3456"
                          className="w-full px-3 py-2 text-base sm:text-sm font-mono-tabular bg-[#16181F] text-[#F5F5F0] border border-[#2C303D] rounded-lg focus:outline-none focus:border-[#2563EB]"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] text-[#A3A7B5] mb-1">
                            Expiry (MM/YY)
                          </label>
                          <input
                            type="text"
                            inputMode="numeric"
                            autoComplete="cc-exp"
                            maxLength={5}
                            required
                            value={cardExpiry}
                            onChange={(e) => setCardExpiry(formatExpiryInput(e.target.value))}
                            placeholder="MM/YY"
                            className="w-full px-3 py-2 text-base sm:text-sm font-mono-tabular bg-[#16181F] text-[#F5F5F0] border border-[#2C303D] rounded-lg focus:outline-none focus:border-[#2563EB]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-[#A3A7B5] mb-1">
                            CVC
                          </label>
                          <input
                            type="password"
                            inputMode="numeric"
                            autoComplete="cc-csc"
                            maxLength={4}
                            required
                            value={cardCvc}
                            onChange={(e) =>
                              setCardCvc(e.target.value.replace(/\D/g, '').slice(0, 4))
                            }
                            placeholder={detectedCardBrand === 'Amex' ? '4 digits' : '3 digits'}
                            className="w-full px-3 py-2 text-base sm:text-sm font-mono-tabular bg-[#16181F] text-[#F5F5F0] border border-[#2C303D] rounded-lg focus:outline-none focus:border-[#2563EB]"
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="p-3 bg-[#0B1E14] border border-emerald-700/60 rounded-xl text-xs text-emerald-100 leading-relaxed">
                      Enter your real phone number below. Once confirmed, you will enter our
                      WhatsApp (<strong className="font-mono-tabular text-[#D4AF37]">{OWNER_WHATSAPP_DISPLAY}</strong>)
                      with your order details ready to send.
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-[#C9CDD8] mb-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Alex Mercer"
                      className="w-full px-3.5 py-2.5 text-base sm:text-sm bg-[#0D0E12] text-[#F5F5F0] border border-[#2C303D] rounded-lg focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#C9CDD8] mb-1">
                      Email (for order receipt)
                    </label>
                    <input
                      type="email"
                      required
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full px-3.5 py-2.5 text-base sm:text-sm bg-[#0D0E12] text-[#F5F5F0] border border-[#2C303D] rounded-lg focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>

                  <div className="p-3.5 bg-[#0D0E12] border border-[#262934] rounded-lg space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-[#C9CDD8]">
                        Real Phone Number (Required)
                      </label>
                      {phoneVerified && !phoneError && (
                        <span className="text-[11px] font-semibold text-emerald-400 inline-flex items-center gap-1">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Valid Number
                        </span>
                      )}
                    </div>

                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value);
                        setPhoneVerified(false);
                        setPhoneError(null);
                        setPhoneFeedback(null);
                        setCheckoutError(null);
                      }}
                      onBlur={() => {
                        if (!phone.trim()) return;
                        const check = validatePhoneNumber(phone);
                        if (!check.valid) {
                          setPhoneVerified(false);
                          setPhoneFeedback(null);
                          setPhoneError(check.error || 'The phone number does not exist.');
                        } else {
                          setPhoneVerified(true);
                          setPhoneError(null);
                          setPhone(check.formatted || check.normalized);
                          setPhoneFeedback(`Real phone confirmed: ${check.formatted || check.normalized}`);
                        }
                      }}
                      placeholder="+964 750 829 2450"
                      className="w-full px-3 py-2 text-base sm:text-sm bg-[#16181F] text-[#F5F5F0] border border-[#2C303D] rounded-lg focus:outline-none focus:border-[#2563EB]"
                    />

                    {phoneError && (
                      <p className="text-xs text-red-400 font-medium">{phoneError}</p>
                    )}

                    {phoneFeedback && !phoneError && (
                      <p className="text-xs text-emerald-400">{phoneFeedback}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#C9CDD8] mb-1">
                      Street Address
                    </label>
                    <input
                      type="text"
                      required
                      value={shippingAddress}
                      onChange={(e) => setShippingAddress(e.target.value)}
                      placeholder="420 Atelier Blvd, Apt 4B"
                      className="w-full px-3.5 py-2.5 text-base sm:text-sm bg-[#0D0E12] text-[#F5F5F0] border border-[#2C303D] rounded-lg focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#C9CDD8] mb-1">
                      City
                    </label>
                    <input
                      type="text"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Erbil / Baghdad / Miami"
                      className="w-full px-3.5 py-2.5 text-base sm:text-sm bg-[#0D0E12] text-[#F5F5F0] border border-[#2C303D] rounded-lg focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>

                  {/* Pre-Payment Itemized Order Price Breakdown */}
                  <div className="p-3.5 bg-[#0D0E12] border border-[#262934] rounded-xl space-y-2 text-xs">
                    <div className="flex items-center justify-between border-b border-[#222530] pb-1.5">
                      <span className="font-semibold text-[#F5F5F0]">
                        Complete Order Price Breakdown
                      </span>
                      <span className="text-[10px] font-mono-tabular text-emerald-400">
                        Server Verified
                      </span>
                    </div>
                    <div className="space-y-1 font-mono-tabular text-[11px]">
                      <div className="flex justify-between text-[#C9CDD8]">
                        <span className="font-sans">
                          Base Clothing ({cartOrderSummary.itemsCount} item
                          {cartOrderSummary.itemsCount === 1 ? '' : 's'})
                        </span>
                        <span>${cartOrderSummary.basePriceTotal.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-[#C9CDD8]">
                        <span className="font-sans">Additional Designs</span>
                        <span>+${cartOrderSummary.designsTotal.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-[#C9CDD8]">
                        <span className="font-sans">Custom Names</span>
                        <span>+${cartOrderSummary.namesTotal.toFixed(2)}</span>
                      </div>
                    </div>
                    {cartOrderSummary.customizations.length > 0 && (
                      <div className="pt-1.5 border-t border-[#222530] space-y-1 max-h-32 overflow-y-auto">
                        {cartOrderSummary.customizations.map((cust, i) => (
                          <div
                            key={`${cust.label}_${i}`}
                            className="flex items-center justify-between gap-2 text-[10px] text-[#9AA0B0]"
                          >
                            <span className="truncate">
                              {cust.kind === 'custom_name'
                                ? `Name "${cust.label}"`
                                : cust.label}{' '}
                              [{cust.sizeTier} · {cust.side}]
                            </span>
                            <span className="font-mono-tabular text-[#D4AF37] shrink-0">
                              +${cust.price.toFixed(2)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="pt-2 border-t border-[#222530] flex items-center justify-between font-bold text-sm">
                      <span>Final Order Total</span>
                      <span className="font-mono-tabular text-[#D4AF37]">
                        ${cartOrderSummary.totalAmount.toFixed(2)}
                      </span>
                    </div>
                  </div>

                  <div className="pt-2 flex gap-2">
                    <button
                      type="button"
                      onClick={() => setCheckoutMode(false)}
                      className="px-4 py-2.5 text-sm font-medium bg-[#0D0E12] text-[#F5F5F0] border border-[#2C303D] rounded-lg cursor-pointer"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={placingOrder}
                      className={`flex-1 py-2.5 text-sm font-semibold text-white rounded-lg disabled:opacity-60 cursor-pointer ${
                        paymentMethod === 'credit_card'
                          ? 'bg-[#2563EB] hover:bg-[#1D4ED8]'
                          : 'bg-emerald-600 hover:bg-emerald-500'
                      }`}
                    >
                      {placingOrder
                        ? 'Verifying & Processing...'
                        : paymentMethod === 'credit_card'
                          ? `Pay by Card · $${cartSubtotal.toFixed(2)}`
                          : `Confirm Cash & Open WhatsApp · $${cartSubtotal.toFixed(2)}`}
                    </button>
                  </div>
                </form>
              ) : cart.length === 0 ? (
                <div className="py-14 text-center space-y-2">
                  <p className="font-display text-base font-semibold">Your cart is empty</p>
                  <p className="text-sm text-[#8F93A2]">
                    Design your T-Shirt, Shirt, Hoodie, Phone Case, Lighter, Tote, or Ceramic Mug in 3D and click Add to Cart.
                  </p>
                </div>
              ) : (
                <div className="space-y-3.5">
                  {cart.map((item) => {
                    const gMeta = GARMENT_CATALOG.find((g) => g.id === item.config.garment);
                    const itemBreakdown =
                      item.pricingBreakdown ??
                      calculateGarmentCustomizationPrice({
                        garment: item.config.garment,
                        color: item.config.color,
                        size: item.config.size,
                        layers: item.config.layers,
                        lighterColorHex: item.config.lighterColorHex,
                      });
                    return (
                      <div
                        key={item.id}
                        className="bg-[#0D0E12] border border-[#262934] rounded-xl p-3.5 flex gap-3.5 items-start"
                      >
                        <div className="w-20 h-20 rounded-lg bg-[#EFEFE9] overflow-hidden shrink-0">
                          {item.thumbnailDataUrl ? (
                            <img
                              src={item.thumbnailDataUrl}
                              alt={gMeta?.label || 'Custom Item'}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <GarmentSilhouetteIcon
                                garment={item.config.garment}
                                className="w-8 h-8 text-[#52545C]"
                              />
                            </div>
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="font-display text-sm font-bold truncate">
                              {gMeta?.label || 'Custom Item'}
                              {item.config.garment === 'phone'
                                ? ` · ${getPhoneCaseModel(item.config.phoneModelId).name}`
                                : ''}
                            </h3>
                            <span className="font-mono-tabular text-sm font-bold text-[#F59E0B]">
                              ${(itemBreakdown.unitPrice * item.quantity).toFixed(2)}
                            </span>
                          </div>
                          <p className="text-xs text-[#A3A7B5] capitalize mt-0.5">
                            {item.config.color} · {SIZE_SPECS[item.config.size]?.label || item.config.size}
                          </p>
                          <p className="text-[11px] font-mono-tabular text-[#9AA0B0] mt-0.5">
                            Base ${itemBreakdown.basePrice.toFixed(2)}
                            {itemBreakdown.designsTotal > 0
                              ? ` · Designs +$${itemBreakdown.designsTotal.toFixed(2)}`
                              : ''}
                            {itemBreakdown.namesTotal > 0
                              ? ` · Names +$${itemBreakdown.namesTotal.toFixed(2)}`
                              : ''}
                          </p>
                          <p className="text-[11px] text-[#8F93A2] mt-0.5 line-clamp-2">
                            Front: {item.frontDesignName} · Back/Sleeves: {item.backDesignName}
                          </p>

                          {itemBreakdown.lineItems.length > 0 && (
                            <div className="mt-1.5 flex flex-wrap gap-1">
                              {itemBreakdown.lineItems.map((line) => (
                                <span
                                  key={line.id}
                                  className="px-1.5 py-0.5 rounded bg-[#161820] border border-[#262A38] text-[10px] font-mono-tabular text-[#C9CDD8]"
                                >
                                  {line.kind === 'custom_name' ? `"${line.label}"` : line.label} [
                                  {line.sizeTier}] +${line.price}
                                </span>
                              ))}
                            </div>
                          )}

                          <div className="flex items-center justify-between mt-2.5">
                            <div className="inline-flex items-center border border-[#2C303D] rounded-md bg-[#16181F]">
                              <button
                                type="button"
                                onClick={() => onUpdateCartQuantity(item.id, -1)}
                                className="p-2 text-[#C9CDD8] hover:text-[#F5F5F0] cursor-pointer"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="px-2.5 text-xs font-mono-tabular font-semibold">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => onUpdateCartQuantity(item.id, 1)}
                                className="p-2 text-[#C9CDD8] hover:text-[#F5F5F0] cursor-pointer"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => onRemoveCartItem(item.id)}
                              className="text-xs text-red-400 hover:underline cursor-pointer"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {!confirmedOrder && !checkoutMode && cart.length > 0 && (
              <div className="p-4 sm:p-5 border-t border-[#262934] bg-[#0D0E12] space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-[#A3A7B5]">Subtotal ({cartCount} items)</span>
                  <span className="font-mono-tabular text-lg font-bold text-[#F59E0B]">
                    ${cartSubtotal.toFixed(2)}
                  </span>
                </div>
                <p className="text-[11px] text-[#8F93A2]">
                  Pay by Credit Card or Cash via WhatsApp ({OWNER_WHATSAPP_DISPLAY})
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setCheckoutError(null);
                    setCheckoutMode(true);
                  }}
                  className="w-full py-3 text-sm font-semibold bg-[#2563EB] text-white rounded-lg hover:bg-[#1D4ED8] cursor-pointer"
                >
                  Proceed to Checkout
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
