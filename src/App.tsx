import { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { AccountModal, type AccountTab } from './components/AccountModal';
import { Catalog40Modal } from './components/Catalog40Modal';
import { OnboardingFlow, type OnboardingStep } from './components/OnboardingFlow';
import { StudioView } from './components/StudioView';
import {
  GRAPHIC_DESIGNS,
  formatDesignLabel,
  padDesignNumber,
  resolveDesignForColor,
  type UnifiedCatalogSpec,
} from './data/designs';
import {
  DEFAULT_PHONE_MODEL_ID,
  getPhoneCaseModel,
} from './data/phoneCatalog';
import { inspectRealGarment } from './lib/aiClient';
import { validateCheckoutWithServer } from './lib/checkoutPayment';
import { calculateGarmentCustomizationPrice, scaleToSizeTier } from './lib/pricing';
import { readGarmentFileAsDataUrl } from './lib/realGarmentComposer';
import {
  auth,
  createOrderInFirestore,
  deleteCartItemFromFirestore,
  fetchAllOrdersForOwner,
  fetchInboxEmails,
  fetchOrdersFromFirestore,
  fetchUserProfile,
  isValidEmailFormat,
  loginWithEmailPassword,
  loginWithGoogle,
  logoutUser,
  readLocalAllOrders,
  recordInboxEmail,
  recordOrderInOwnerDirectory,
  registerLocalCredential,
  registerWithEmailPassword,
  saveUserProfile,
  syncCartItemToFirestore,
  updateCartItemQtyInFirestore,
  updateOrderStatusInOwnerDirectory,
  verifyLocalCredential,
} from './lib/firebase';
import {
  APP_OWNER_EMAIL,
  formatSideLabel,
  GARMENT_CATALOG,
  getPrintableSidesForGarment,
  getValidSizeForGarment,
  LIGHTER_VARIANTS,
  OWNER_WHATSAPP_DISPLAY,
  VALID_GARMENT_TYPES,
  type CartItem,
  type EmailMessage,
  type GarmentColor,
  type GarmentType,
  type Gender,
  type OrderRecord,
  type OrderStatus,
  type PaymentMethod,
  type PlacedDesign,
  type StudioConfig,
  type UserAccount,
} from './types/studio';

const CART_STORAGE_KEY = 'ascent_shop_cart_v1';
const LOCAL_ACCOUNT_KEY = 'ascent_shop_local_account_v1';
const LOCAL_INBOX_KEY = 'ascent_shop_local_inbox_v1';
const LOCAL_ORDERS_KEY = 'ascent_shop_local_orders_v1';

function readJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function mapLegacyGarment(rawGarment: unknown): GarmentType {
  if (rawGarment === 'street_tee') return 'shirt';
  if (
    typeof rawGarment === 'string' &&
    VALID_GARMENT_TYPES.includes(rawGarment as GarmentType)
  ) {
    return rawGarment as GarmentType;
  }
  return 'tshirt';
}

function migrateLegacyCartItem(item: CartItem): CartItem {
  const cfg = item.config as StudioConfig & {
    garment: string;
    frontDesign?: PlacedDesign | null;
    backDesign?: PlacedDesign | null;
  };
  const normalizedGarment = mapLegacyGarment(cfg.garment);
  let nextConfig: StudioConfig;

  if (Array.isArray(cfg.layers)) {
    nextConfig = {
      ...cfg,
      garment: normalizedGarment,
      showHumanBody: Boolean(cfg.showHumanBody && cfg.bodyProfile?.bodyScan),
      poseMode: cfg.poseMode ?? 'stand',
      phoneModelId:
        cfg.phoneModelId ??
        (normalizedGarment === 'phone' ? DEFAULT_PHONE_MODEL_ID : undefined),
    };
  } else {
    const migratedLayers: PlacedDesign[] = [];
    if (cfg.frontDesign) {
      migratedLayers.push({
        ...cfg.frontDesign,
        id: cfg.frontDesign.id || 'migrated_front',
        side: 'front',
        removeBg: cfg.frontDesign.removeBg !== false,
      });
    }
    if (cfg.backDesign) {
      migratedLayers.push({
        ...cfg.backDesign,
        id: cfg.backDesign.id || 'migrated_back',
        side: 'back',
        removeBg: cfg.backDesign.removeBg !== false,
      });
    }
    nextConfig = {
      garment: normalizedGarment,
      color: cfg.color || 'black',
      fabricToneHex: cfg.fabricToneHex,
      size: cfg.size || 'M',
      activeSide: cfg.activeSide || 'front',
      layers: migratedLayers,
      selectedLayerId: migratedLayers[0]?.id ?? null,
      showHumanBody: Boolean(cfg.showHumanBody && cfg.bodyProfile?.bodyScan),
      poseMode: cfg.poseMode ?? 'stand',
      bodyProfile: cfg.bodyProfile
        ? {
            ...cfg.bodyProfile,
            sketchStyle: cfg.bodyProfile.sketchStyle ?? 'pencil',
            bodyScan: cfg.bodyProfile.bodyScan ?? null,
          }
        : {
            skinToneHex: '#C9966B',
            hairToneHex: '#1C1A19',
            facePhotoDataUrl: null,
            faceLandmarks: null,
            sketchStyle: 'pencil',
            bodyScan: null,
          },
      lighterColorHex: cfg.lighterColorHex ?? LIGHTER_VARIANTS[0].hex,
      phoneModelId:
        cfg.phoneModelId ??
        (normalizedGarment === 'phone' ? DEFAULT_PHONE_MODEL_ID : undefined),
    };
  }

  const breakdown = calculateGarmentCustomizationPrice({
    garment: nextConfig.garment,
    color: nextConfig.color,
    size: nextConfig.size,
    layers: nextConfig.layers,
    lighterColorHex: nextConfig.lighterColorHex,
  });

  return {
    ...item,
    config: nextConfig,
    unitPrice: breakdown.unitPrice,
    basePrice: breakdown.basePrice,
    designsTotal: breakdown.designsTotal,
    namesTotal: breakdown.namesTotal,
    customizationTotal: breakdown.customizationTotal,
    pricingBreakdown: breakdown,
  };
}

function formatAuthError(err: unknown): { code: string; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const codeMatch = raw.match(/\((auth\/[^)]+)\)/);
  const code = codeMatch ? codeMatch[1] : '';
  switch (code) {
    case 'auth/email-already-in-use':
      return { code, message: 'An account with this email already exists. Log in instead.' };
    case 'auth/invalid-email':
      return { code, message: 'Please enter a valid email address.' };
    case 'auth/weak-password':
      return { code, message: 'Password must be at least 6 characters long.' };
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
      return { code, message: 'Incorrect password for this email address.' };
    case 'auth/user-not-found':
      return { code, message: 'No account found for this email. Create an account first.' };
    case 'auth/popup-closed-by-user':
      return { code, message: 'Google sign-in popup was closed before finishing.' };
    case 'auth/operation-not-allowed':
      return { code, message: raw };
    default:
      return { code, message: raw || 'Authentication failed. Please try again.' };
  }
}

export default function App() {
  const [inStudio, setInStudio] = useState(false);
  const [onboardingStep, setOnboardingStep] = useState<OnboardingStep>(1);

  const [selectedGarment, setSelectedGarment] = useState<GarmentType | null>(null);
  const [selectedColor, setSelectedColor] = useState<GarmentColor | null>(null);

  const [studioConfig, setStudioConfig] = useState<StudioConfig>({
    garment: 'tshirt',
    color: 'black',
    size: 'M',
    activeSide: 'front',
    layers: [],
    selectedLayerId: null,
    showHumanBody: false,
    poseMode: 'stand',
    bodyProfile: {
      skinToneHex: '#C9966B',
      hairToneHex: '#1C1A19',
      facePhotoDataUrl: null,
      faceLandmarks: null,
      sketchStyle: 'pencil',
      bodyScan: null,
    },
    lighterOpen: false,
    lighterFlame: false,
    lighterColorHex: LIGHTER_VARIANTS[0].hex,
    phoneModelId: DEFAULT_PHONE_MODEL_ID,
  });

  const [catalogOpen, setCatalogOpen] = useState(false);
  const [onboardingRealBusy, setOnboardingRealBusy] = useState(false);
  const [initialStudioSheet, setInitialStudioSheet] = useState<'ai' | null>(null);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [accountModalMode, setAccountModalMode] = useState<'register' | 'login'>('register');
  const [accountModalTab, setAccountModalTab] = useState<AccountTab>('orders');
  const [accountPrefillEmail, setAccountPrefillEmail] = useState('');

  const [account, setAccount] = useState<UserAccount | null>(() =>
    readJsonStorage<UserAccount | null>(LOCAL_ACCOUNT_KEY, null),
  );
  const [cart, setCart] = useState<CartItem[]>(() => {
    const raw = readJsonStorage<CartItem[]>(CART_STORAGE_KEY, []);
    return raw
      .map(migrateLegacyCartItem)
      .filter((item) => VALID_GARMENT_TYPES.includes(item.config?.garment));
  });
  const [inbox, setInbox] = useState<EmailMessage[]>(() =>
    readJsonStorage<EmailMessage[]>(LOCAL_INBOX_KEY, []),
  );
  const [orders, setOrders] = useState<OrderRecord[]>(() =>
    readJsonStorage<OrderRecord[]>(LOCAL_ORDERS_KEY, []),
  );
  const [allCustomerOrders, setAllCustomerOrders] = useState<OrderRecord[]>(() =>
    readLocalAllOrders(),
  );

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      if (account?.isLocalFallback) {
        localStorage.setItem(LOCAL_ACCOUNT_KEY, JSON.stringify(account));
      } else if (!account) {
        localStorage.removeItem(LOCAL_ACCOUNT_KEY);
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [account]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_INBOX_KEY, JSON.stringify(inbox));
    } catch {
      // Ignore storage quota errors
    }
  }, [inbox]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_ORDERS_KEY, JSON.stringify(orders));
    } catch {
      // Ignore storage quota errors
    }
  }, [orders]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) return;
      try {
        const profile = await fetchUserProfile(fbUser.uid);
        const userGender = profile?.gender ?? 'male';
        const emailLower = (profile?.email || fbUser.email || '').toLowerCase();
        const hydratedAccount: UserAccount = {
          uid: fbUser.uid,
          email: emailLower,
          displayName: profile?.displayName || fbUser.displayName || 'Ascent Member',
          gender: userGender,
          phone: profile?.phone,
          phoneVerified: profile?.phoneVerified,
          emailVerified: fbUser.emailVerified,
          isLocalFallback: false,
        };
        setAccount(hydratedAccount);

        const [fbInbox, fbOrders] = await Promise.all([
          fetchInboxEmails(fbUser.uid),
          fetchOrdersFromFirestore(fbUser.uid),
        ]);
        setInbox(fbInbox);
        setOrders(fbOrders);

        if (emailLower === APP_OWNER_EMAIL) {
          const masterOrders = await fetchAllOrdersForOwner();
          setAllCustomerOrders(masterOrders);
        }
      } catch (err) {
        console.error('Could not hydrate Firebase user data:', err);
      }
    });
    return () => unsubscribe();
  }, []);

  const handleOpenAccountModal = (options?: {
    mode?: 'register' | 'login';
    prefillEmail?: string;
    tab?: AccountTab;
  }) => {
    if (options?.mode) setAccountModalMode(options.mode);
    if (options?.prefillEmail !== undefined) setAccountPrefillEmail(options.prefillEmail);
    if (options?.tab) setAccountModalTab(options.tab);
    else if (account?.email.toLowerCase() === APP_OWNER_EMAIL) setAccountModalTab('owner');
    setAccountModalOpen(true);
  };

  const handleEnterStudio = (overrideColor?: GarmentColor) => {
    const finalGarment = selectedGarment ?? studioConfig.garment ?? 'tshirt';
    const finalColor = overrideColor ?? selectedColor ?? studioConfig.color ?? 'black';
    const validSides = getPrintableSidesForGarment(finalGarment);

    setStudioConfig((prev) => {
      const updatedLayers = prev.layers.map((layer) => ({
        ...layer,
        designId: resolveDesignForColor(layer.designId, finalColor),
        removeBg: layer.removeBg !== false,
      }));

      return {
        ...prev,
        garment: finalGarment,
        color: finalColor,
        size: getValidSizeForGarment(finalGarment, prev.size),
        activeSide: validSides.includes(prev.activeSide) ? prev.activeSide : 'front',
        layers: updatedLayers,
        selectedLayerId: prev.selectedLayerId ?? updatedLayers[0]?.id ?? null,
      };
    });
    setInitialStudioSheet(null);
    setInStudio(true);
  };

  const handleOnboardingRealGarmentUpload = async (file: File) => {
    setOnboardingRealBusy(true);
    try {
      const dataUrl = await readGarmentFileAsDataUrl(file, 1280);
      const baseTitle =
        file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 48) ||
        'Uploaded Real Garment';
      setStudioConfig((prev) => ({
        ...prev,
        realGarment: {
          frontImageDataUrl: dataUrl,
          backImageDataUrl: prev.realGarment?.backImageDataUrl ?? null,
          previewIn3D: true,
          keepBackground: false,
          edgeTolerance: 32,
          spec: {
            title: baseTitle,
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
      setInitialStudioSheet('ai');
      setInStudio(true);

      void inspectRealGarment(dataUrl)
        .then((inspected) => {
          setStudioConfig((prev) =>
            prev.realGarment && prev.realGarment.frontImageDataUrl === dataUrl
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
          // Keep source-of-truth photo locked even if spec endpoint is offline
        });
    } finally {
      setOnboardingRealBusy(false);
    }
  };

  const handleApplyCatalogDesign = (
    spec: UnifiedCatalogSpec,
    targetColor: GarmentColor,
  ) => {
    const numStr = padDesignNumber(spec.number);
    const nextId = `ascent-${numStr}-${targetColor}`;
    setSelectedColor(targetColor);

    setStudioConfig((prev) => {
      const activeSide = prev.activeSide;
      const targetLayer =
        (prev.selectedLayerId
          ? prev.layers.find((l) => l.id === prev.selectedLayerId && l.side === activeSide)
          : null) ?? prev.layers.find((l) => l.side === activeSide);

      const designObj = GRAPHIC_DESIGNS.find((d) => d.id === nextId);
      const specLabel = designObj ? formatDesignLabel(designObj) : `${numStr} · ${spec.name}`;

      if (targetLayer) {
        return {
          ...prev,
          color: targetColor,
          layers: prev.layers.map((l) =>
            l.id === targetLayer.id
              ? {
                  ...l,
                  designId: nextId,
                  kind: 'design' as const,
                  label: specLabel,
                  sizeTier: l.sizeTier ?? scaleToSizeTier(l.scale, 'design'),
                  removeBg: true,
                }
              : { ...l, designId: resolveDesignForColor(l.designId, targetColor) },
          ),
          selectedLayerId: targetLayer.id,
        };
      }

      const defaultY =
        prev.garment === 'pant' ||
        prev.garment === 'jeans' ||
        prev.garment === 'cargo_pants' ||
        prev.garment === 'joggers' ||
        prev.garment === 'sweatpants'
          ? 0.08
          : prev.garment === 'purse' || prev.garment === 'phone'
            ? 0
            : 0.14;
      const defaultScale =
        prev.garment === 'cap' ||
        prev.garment === 'purse' ||
        prev.garment === 'lighter' ||
        prev.garment === 'phone'
          ? 0.76
          : 0.85;
      const created: PlacedDesign = {
        id: `layer_${Date.now().toString(36)}`,
        designId: nextId,
        side: activeSide,
        kind: 'design',
        sizeTier: scaleToSizeTier(defaultScale, 'design'),
        label: specLabel,
        x: 0,
        y: defaultY,
        scale: defaultScale,
        rotation: 0,
        removeBg: true,
        bgMode: 'edge',
        bgTolerance: 42,
      };
      return {
        ...prev,
        color: targetColor,
        layers: [
          ...prev.layers.map((l) => ({
            ...l,
            designId: resolveDesignForColor(l.designId, targetColor),
          })),
          created,
        ],
        selectedLayerId: created.id,
      };
    });

    setCatalogOpen(false);
    setInStudio(true);
  };

  const handleCreateAccount = async (params: {
    displayName: string;
    email: string;
    password: string;
    gender: Gender;
    phone?: string;
    phoneVerified?: boolean;
  }): Promise<{ ok: boolean; notice?: string; error?: string }> => {
    const normalizedEmail = params.email.trim().toLowerCase();
    if (!isValidEmailFormat(normalizedEmail)) {
      return { ok: false, error: 'Please enter a valid email address.' };
    }
    if (params.password.length < 6) {
      return { ok: false, error: 'Password must be at least 6 characters.' };
    }

    try {
      const { account: newAcc, verificationSent } = await registerWithEmailPassword({
        ...params,
        email: normalizedEmail,
      });
      setAccount(newAcc);

      if (normalizedEmail === APP_OWNER_EMAIL) {
        setAllCustomerOrders(await fetchAllOrdersForOwner());
      }

      try {
        const fbInbox = await fetchInboxEmails(newAcc.uid);
        setInbox(fbInbox);
      } catch {
        setInbox((prev) => [
          {
            id: `welcome_${Date.now()}`,
            toEmail: normalizedEmail,
            subject: 'Welcome to Ascent Shop — Account Confirmed',
            body: `Hello ${params.displayName},\n\nWelcome to Ascent Shop Atelier! Your account is active.\n\n— Ascent Shop Atelier`,
            type: 'welcome',
            createdAt: Date.now(),
          },
          ...prev,
        ]);
      }

      return {
        ok: true,
        notice: verificationSent
          ? `Account created! Verification email sent to ${normalizedEmail} and saved in your Account Inbox.`
          : `Account created and welcome email delivered to your Account Inbox.`,
      };
    } catch (err) {
      const parsed = formatAuthError(err);
      if (parsed.code === 'auth/operation-not-allowed') {
        try {
          const localAcc = await registerLocalCredential({
            ...params,
            email: normalizedEmail,
          });
          const welcomeEmail: EmailMessage = {
            id: `welcome_${Date.now()}`,
            toEmail: normalizedEmail,
            subject: 'Welcome to Ascent Shop — Account Confirmed',
            body: `Hello ${params.displayName},\n\nWelcome to Ascent Shop! Customize any of our 24 3D products with 173 prints, custom photos, and your sketched 3D avatar.\n\n— Ascent Shop Atelier`,
            type: 'welcome',
            createdAt: Date.now(),
          };
          setAccount(localAcc);
          setInbox((prev) => [welcomeEmail, ...prev]);

          if (normalizedEmail === APP_OWNER_EMAIL) {
            setAllCustomerOrders(readLocalAllOrders());
          }

          return {
            ok: true,
            notice: 'Account created & welcome email delivered to your Account Inbox!',
          };
        } catch (localErr) {
          return { ok: false, error: formatAuthError(localErr).message };
        }
      }
      return { ok: false, error: parsed.message };
    }
  };

  const handleSignIn = async (
    email: string,
    password: string,
  ): Promise<{ ok: boolean; error?: string }> => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!isValidEmailFormat(normalizedEmail)) {
      return { ok: false, error: 'Please enter a valid email address.' };
    }
    if (password.length < 6) {
      return { ok: false, error: 'Password must be at least 6 characters.' };
    }

    try {
      const signedIn = await loginWithEmailPassword(normalizedEmail, password);
      setAccount(signedIn);
      const [fbInbox, fbOrders] = await Promise.all([
        fetchInboxEmails(signedIn.uid),
        fetchOrdersFromFirestore(signedIn.uid),
      ]);
      setInbox(fbInbox);
      setOrders(fbOrders);
      if (signedIn.email.toLowerCase() === APP_OWNER_EMAIL) {
        const masterOrders = await fetchAllOrdersForOwner();
        setAllCustomerOrders(masterOrders);
      }
      return { ok: true };
    } catch (err) {
      const parsed = formatAuthError(err);
      if (
        parsed.code === 'auth/operation-not-allowed' ||
        parsed.code === 'auth/invalid-credential' ||
        parsed.code === 'auth/user-not-found'
      ) {
        try {
          const verifiedLocal = await verifyLocalCredential(normalizedEmail, password);
          setAccount(verifiedLocal);
          if (verifiedLocal.email.toLowerCase() === APP_OWNER_EMAIL) {
            setAllCustomerOrders(readLocalAllOrders());
          }
          return { ok: true };
        } catch (localErr) {
          const localParsed = formatAuthError(localErr);
          if (
            parsed.code !== 'auth/operation-not-allowed' &&
            localParsed.code === 'auth/user-not-found'
          ) {
            return { ok: false, error: parsed.message };
          }
          return { ok: false, error: localParsed.message };
        }
      }
      return { ok: false, error: parsed.message };
    }
  };

  const handleGoogleSignIn = async (): Promise<{ ok: boolean; error?: string }> => {
    try {
      const signedIn = await loginWithGoogle('male');
      setAccount(signedIn);
      const [fbInbox, fbOrders] = await Promise.all([
        fetchInboxEmails(signedIn.uid),
        fetchOrdersFromFirestore(signedIn.uid),
      ]);
      setInbox(fbInbox);
      setOrders(fbOrders);
      if (signedIn.email.toLowerCase() === APP_OWNER_EMAIL) {
        const masterOrders = await fetchAllOrdersForOwner();
        setAllCustomerOrders(masterOrders);
      }
      return { ok: true };
    } catch (err) {
      return { ok: false, error: formatAuthError(err).message };
    }
  };

  const handleUpdateAccountGender = (gender: Gender) => {
    setAccount((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, gender };
      if (!prev.isLocalFallback) {
        void saveUserProfile({
          uid: prev.uid,
          email: prev.email,
          displayName: prev.displayName,
          gender,
          phone: prev.phone,
          phoneVerified: prev.phoneVerified,
        });
      }
      return updated;
    });
  };

  const handleUpdateAccountPhone = (phone: string, phoneVerified: boolean) => {
    setAccount((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, phone, phoneVerified };
      if (!prev.isLocalFallback) {
        void saveUserProfile({
          uid: prev.uid,
          email: prev.email,
          displayName: prev.displayName,
          gender: prev.gender,
          phone,
          phoneVerified,
        });
      }
      return updated;
    });
  };

  const handleRefreshOwnerOrders = async () => {
    const master = await fetchAllOrdersForOwner();
    setAllCustomerOrders(master);
  };

  const handleUpdateOrderStatus = async (orderId: string, status: OrderStatus) => {
    await updateOrderStatusInOwnerDirectory(orderId, status);
    setAllCustomerOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status } : o)),
    );
    setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status } : o)));
  };

  const handleSignOut = async () => {
    try {
      if (account && !account.isLocalFallback) {
        await logoutUser();
      }
    } catch {
      // Ignore sign-out errors
    }
    setAccount(null);
    setInbox([]);
    setOrders([]);
    localStorage.removeItem(LOCAL_ACCOUNT_KEY);
  };

  const summarizeLayersForZone = (
    layers: PlacedDesign[],
    zones: StudioConfig['activeSide'][],
  ): string => {
    const matching = layers.filter((l) => zones.includes(l.side));
    if (matching.length === 0) return 'None';
    return matching
      .map((l) => {
        const meta = GRAPHIC_DESIGNS.find((d) => d.id === l.designId);
        const label =
          l.kind === 'custom_name'
            ? `Name "${l.customText || l.label || 'Custom Text'}"`
            : l.label || formatDesignLabel(meta);
        return zones.length > 1
          ? `[${formatSideLabel(l.side, studioConfig.garment)}] ${label}`
          : label;
      })
      .join(' + ');
  };

  const handleAddToCart = (thumbnailDataUrl: string) => {
    const isRealGarment = Boolean(studioConfig.realGarment?.previewIn3D);
    const frontSummary = isRealGarment
      ? `${studioConfig.realGarment!.spec.title} (Real Front)`
      : summarizeLayersForZone(studioConfig.layers, ['front']);
    const backAndSleevesSummary = isRealGarment
      ? studioConfig.realGarment?.backImageDataUrl
        ? 'Real Back Photo Preserved'
        : 'Front Source Locked'
      : summarizeLayersForZone(studioConfig.layers, [
          'back',
          'left_sleeve',
          'right_sleeve',
        ]);

    const breakdown = calculateGarmentCustomizationPrice({
      garment: studioConfig.garment,
      color: studioConfig.color,
      size: studioConfig.size,
      layers: studioConfig.layers,
      lighterColorHex: studioConfig.lighterColorHex,
    });

    const newItem: CartItem = {
      id: `item_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      config: structuredClone(studioConfig),
      unitPrice: breakdown.unitPrice,
      basePrice: breakdown.basePrice,
      designsTotal: breakdown.designsTotal,
      namesTotal: breakdown.namesTotal,
      customizationTotal: breakdown.customizationTotal,
      pricingBreakdown: breakdown,
      quantity: 1,
      frontDesignName: frontSummary,
      backDesignName: backAndSleevesSummary,
      thumbnailDataUrl,
      createdAt: Date.now(),
    };

    setCart((prev) => [newItem, ...prev]);

    if (account && !account.isLocalFallback) {
      void syncCartItemToFirestore(account.uid, newItem).catch((err) => {
        console.error('Cart Firestore sync error:', err);
      });
    }
  };

  const handleUpdateCartQuantity = (id: string, delta: number) => {
    const target = cart.find((item) => item.id === id);
    if (!target) return;
    const nextQty = target.quantity + delta;

    if (nextQty <= 0) {
      handleRemoveCartItem(id);
      return;
    }

    setCart((prev) =>
      prev.map((item) => (item.id === id ? { ...item, quantity: nextQty } : item)),
    );

    if (account && !account.isLocalFallback) {
      void updateCartItemQtyInFirestore(
        account.uid,
        id,
        nextQty,
        target.config.size,
      ).catch((err) => {
        console.error('Cart quantity Firestore sync error:', err);
      });
    }
  };

  const handleRemoveCartItem = (id: string) => {
    setCart((prev) => prev.filter((item) => item.id !== id));
    if (account && !account.isLocalFallback) {
      void deleteCartItemFromFirestore(account.uid, id).catch((err) => {
        console.error('Cart delete Firestore sync error:', err);
      });
    }
  };

  const handlePlaceOrder = async (shipping: {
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
  }): Promise<OrderRecord> => {
    const validated = await validateCheckoutWithServer(cart);
    const itemsCount = validated.itemsCount;
    const totalAmount = validated.totalAmount;
    const itemsSummary = cart
      .map((item) => {
        if (item.config.realGarment?.previewIn3D) {
          return `${item.quantity}x Real Garment: ${item.config.realGarment.spec.title} (${item.config.realGarment.spec.colorNotes}, ${item.config.size})`;
        }
        const baseLabel =
          GARMENT_CATALOG.find((g) => g.id === item.config.garment)?.label ?? 'Product';
        const phoneSuffix =
          item.config.garment === 'phone'
            ? ` · ${getPhoneCaseModel(item.config.phoneModelId).name}`
            : '';
        return `${item.quantity}x ${baseLabel}${phoneSuffix} (${item.config.color}, ${item.config.size}, Front: ${item.frontDesignName}, Back/Sleeves: ${item.backDesignName})`;
      })
      .join(' | ');

    const orderNumber = `ASC-${Math.floor(100000 + Math.random() * 900000)}`;
    const now = Date.now();
    const order: OrderRecord = {
      id: `order_${now}_${Math.random().toString(36).slice(2, 6)}`,
      orderNumber,
      customerName: shipping.customerName,
      customerEmail: shipping.customerEmail,
      phone: shipping.phone,
      phoneVerified: shipping.phoneVerified,
      shippingAddress: shipping.shippingAddress,
      city: shipping.city,
      paymentMethod: shipping.paymentMethod,
      ...(shipping.cardBrand ? { cardBrand: shipping.cardBrand } : {}),
      ...(shipping.cardLast4 ? { cardLast4: shipping.cardLast4 } : {}),
      ...(shipping.whatsappNotified !== undefined
        ? { whatsappNotified: shipping.whatsappNotified }
        : {}),
      itemsSummary,
      itemsCount,
      basePriceTotal: validated.basePriceTotal,
      designsTotal: validated.designsTotal,
      namesTotal: validated.namesTotal,
      customizationTotal: validated.customizationTotal,
      customizations: validated.customizations,
      pricingBreakdownText: validated.pricingBreakdownText,
      serverVerified: true,
      verificationSignature: validated.verificationSignature,
      totalAmount,
      status: 'confirmed',
      createdAt: now,
    };

    const paymentLine =
      shipping.paymentMethod === 'credit_card'
        ? `Payment Method: ${shipping.cardBrand || 'Card'} ending in •••• ${shipping.cardLast4 || '0000'} (Paid)`
        : `Payment Method: Cash via WhatsApp (${OWNER_WHATSAPP_DISPLAY})`;

    const totalLabel =
      shipping.paymentMethod === 'credit_card'
        ? `Total Paid: $${totalAmount.toFixed(2)}`
        : `Total Due on Delivery: $${totalAmount.toFixed(2)}`;

    const emailBody = `Hello ${shipping.customerName},\n\nThank you for designing with Ascent Shop! Your order (${orderNumber}) is confirmed.\n\nItems:\n${itemsSummary}\n\nPrice Breakdown:\n${validated.pricingBreakdownText}\n\nDelivery Address: ${shipping.shippingAddress}, ${shipping.city}\nPhone: ${shipping.phone}${shipping.phoneVerified ? ' (Verified)' : ''}\n${paymentLine}\n${totalLabel}\n\n— Ascent Shop Atelier`.slice(0, 1950);

    const emailMsg: EmailMessage = {
      id: `order_email_${now}`,
      toEmail: shipping.customerEmail,
      subject: `Ascent Shop Order Confirmed · ${orderNumber}`,
      body: emailBody,
      type: 'order',
      createdAt: now,
    };

    await recordOrderInOwnerDirectory(order, account?.uid);

    if (account && !account.isLocalFallback) {
      await Promise.all([
        createOrderInFirestore(account.uid, order),
        recordInboxEmail(account.uid, emailMsg),
        ...cart.map((item) => deleteCartItemFromFirestore(account.uid, item.id)),
      ]);
    }

    setAllCustomerOrders((prev) => [order, ...prev]);
    setOrders((prev) => [order, ...prev]);
    setInbox((prev) => [emailMsg, ...prev]);
    setCart([]);

    return order;
  };

  const activeLayerForModal =
    (studioConfig.selectedLayerId
      ? studioConfig.layers.find((l) => l.id === studioConfig.selectedLayerId)
      : null) ??
    studioConfig.layers.find((l) => l.side === studioConfig.activeSide);

  return (
    <>
      {!inStudio ? (
        <OnboardingFlow
          step={onboardingStep}
          garment={selectedGarment}
          color={selectedColor}
          lighterColorHex={studioConfig.lighterColorHex}
          phoneModelId={studioConfig.phoneModelId}
          account={account}
          onSelectGarment={(g) => {
            setSelectedGarment(g);
            const validSides = getPrintableSidesForGarment(g);
            setStudioConfig((prev) => ({
              ...prev,
              garment: g,
              size: getValidSizeForGarment(g, prev.size),
              activeSide: validSides.includes(prev.activeSide) ? prev.activeSide : 'front',
              phoneModelId:
                g === 'phone'
                  ? prev.phoneModelId || DEFAULT_PHONE_MODEL_ID
                  : prev.phoneModelId,
            }));
          }}
          onSelectPhoneModel={(modelId) => {
            setSelectedGarment('phone');
            setStudioConfig((prev) => ({
              ...prev,
              garment: 'phone',
              size: 'OS',
              activeSide: 'front',
              phoneModelId: modelId,
            }));
          }}
          onSelectColor={(c) => {
            setSelectedColor(c);
            handleEnterStudio(c);
          }}
          onSelectLighterColor={(hex, _trimHex, edition) => {
            setSelectedGarment('lighter');
            setSelectedColor(edition);
            setStudioConfig((prev) => ({
              ...prev,
              garment: 'lighter',
              color: edition,
              size: 'OS',
              activeSide: 'front',
              lighterColorHex: hex,
              layers: prev.layers.map((layer) => ({
                ...layer,
                designId: resolveDesignForColor(layer.designId, edition),
                removeBg: layer.removeBg !== false,
              })),
            }));
            setInStudio(true);
          }}
          onSetStep={setOnboardingStep}
          onEnterStudio={() => handleEnterStudio()}
          onUploadRealGarment={(file) => void handleOnboardingRealGarmentUpload(file)}
          realGarmentBusy={onboardingRealBusy}
          onOpenCatalog={() => setCatalogOpen(true)}
          onOpenAccountModal={handleOpenAccountModal}
        />
      ) : (
        <StudioView
          config={studioConfig}
          account={account}
          cart={cart}
          initialSheet={initialStudioSheet}
          onConsumeInitialSheet={() => setInitialStudioSheet(null)}
          onChangeConfig={setStudioConfig}
          onAddToCart={handleAddToCart}
          onUpdateCartQuantity={handleUpdateCartQuantity}
          onRemoveCartItem={handleRemoveCartItem}
          onPlaceOrder={handlePlaceOrder}
          onOpenCatalog={() => setCatalogOpen(true)}
          onOpenAccountModal={(tab) => handleOpenAccountModal({ tab })}
          onBackToWelcome={() => {
            setInitialStudioSheet(null);
            setOnboardingStep(1);
            setInStudio(false);
          }}
        />
      )}

      <Catalog40Modal
        open={catalogOpen}
        currentColor={studioConfig.color}
        activeDesignId={activeLayerForModal?.designId}
        onClose={() => setCatalogOpen(false)}
        onApplyDesign={handleApplyCatalogDesign}
      />

      <AccountModal
        open={accountModalOpen}
        initialMode={accountModalMode}
        initialTab={accountModalTab}
        prefillEmail={accountPrefillEmail}
        account={account}
        preferredGender={account?.gender ?? 'male'}
        inbox={inbox}
        orders={orders}
        allCustomerOrders={allCustomerOrders}
        onClose={() => setAccountModalOpen(false)}
        onCreateAccount={handleCreateAccount}
        onSignIn={handleSignIn}
        onGoogleSignIn={handleGoogleSignIn}
        onUpdateGender={handleUpdateAccountGender}
        onUpdatePhone={handleUpdateAccountPhone}
        onUpdateOrderStatus={handleUpdateOrderStatus}
        onRefreshOwnerOrders={handleRefreshOwnerOrders}
        onSignOut={handleSignOut}
      />
    </>
  );
}
