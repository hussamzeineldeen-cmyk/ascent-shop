export type Gender = 'male' | 'female';

export type GarmentType =
  | 'tshirt'
  | 'polo'
  | 'longsleeve'
  | 'shirt'
  | 'jeans'
  | 'cargo_pants'
  | 'pant'
  | 'joggers'
  | 'sweatpants'
  | 'shorts'
  | 'dress'
  | 'skirt'
  | 'cap'
  | 'hoodie'
  | 'zip_hoodie'
  | 'sweatshirt'
  | 'jacket'
  | 'varsity_jacket'
  | 'puffer_jacket'
  | 'sweater'
  | 'fleece'
  | 'overcoat'
  | 'beanie'
  | 'scarf'
  | 'lighter'
  | 'mug'
  | 'coffee_cup'
  | 'glass_tumbler'
  | 'iced_glass'
  | 'thermo_cup'
  | 'wine_glass'
  | 'phone'
  | 'purse'
  | 'tote';

export type GarmentCategory =
  | 'all'
  | 'lighters'
  | 'clothes'
  | 'winter'
  | 'glass'
  | 'tech_bags';

export type GarmentColor = 'black' | 'white';

export type GarmentSize = 'XS' | 'S' | 'M' | 'L' | 'XL' | 'XXL' | 'OS';

export type DesignSide = 'front' | 'back' | 'left_sleeve' | 'right_sleeve';

export type InteractionMode = 'rotate' | 'move';

export const APP_OWNER_EMAIL = 'hussamzeineldeen@gmail.com';
export const APP_OWNER_NAME = 'Hussam Zein El Deen';
export const OWNER_WHATSAPP_DISPLAY = '+964 750 829 2450';
export const OWNER_WHATSAPP_DIGITS = '9647508292450';

export type PaymentMethod = 'credit_card' | 'cash_whatsapp';

export type BgRemovalMode = 'edge' | 'white' | 'dark';

export type WindMode = 'still' | 'breeze' | 'runway';

export type BodyPoseMode = 'stand' | 'runway' | 'editorial' | 'stance';

export const BODY_POSE_OPTIONS: Array<{ id: BodyPoseMode; label: string; shortLabel: string }> = [
  { id: 'stand', label: 'Atelier Stand', shortLabel: 'Stand' },
  { id: 'runway', label: 'Runway Walk', shortLabel: 'Runway' },
  { id: 'editorial', label: 'Editorial Turn', shortLabel: 'Editorial' },
  { id: 'stance', label: 'Power Stance', shortLabel: 'Stance' },
];

export type StageLightingMood = 'obsidian_rim' | 'gallery_daylight' | 'warm_editorial';

export type FaceSketchStyle = 'pencil' | 'charcoal' | 'ink';

export type LayerKind = 'design' | 'custom_name';

export type DesignSizeTier = 'small' | 'medium' | 'large' | 'xlarge';

export type NameSizeTier = 'small' | 'medium' | 'large';

export type LayerSizeTier = DesignSizeTier | NameSizeTier;

export interface CustomizationChargeItem {
  id: string;
  kind: LayerKind;
  label: string;
  sizeTier: LayerSizeTier;
  side: DesignSide;
  x: number;
  y: number;
  scale: number;
  price: number;
}

export interface GarmentPricingBreakdown {
  garment: GarmentType;
  garmentLabel: string;
  basePrice: number;
  designCount: number;
  nameCount: number;
  smallDesignCount: number;
  smallDesignTotal: number;
  mediumDesignCount: number;
  mediumDesignTotal: number;
  largeDesignCount: number;
  largeDesignTotal: number;
  xlargeDesignCount: number;
  xlargeDesignTotal: number;
  smallNameCount: number;
  smallNameTotal: number;
  mediumNameCount: number;
  mediumNameTotal: number;
  largeNameCount: number;
  largeNameTotal: number;
  designsTotal: number;
  namesTotal: number;
  customizationTotal: number;
  unitPrice: number;
  lineItems: CustomizationChargeItem[];
}

export interface OrderCustomizationRecord {
  itemLabel?: string;
  kind: LayerKind;
  label: string;
  sizeTier: LayerSizeTier;
  side: DesignSide;
  x: number;
  y: number;
  price: number;
}

export interface PlacedDesign {
  id: string;
  designId: string;
  side: DesignSide;
  /** Whether this placed layer is a graphic/artwork design or a custom name print */
  kind?: LayerKind;
  /** Pricing size tier synced bidirectionally with 3D canvas scale */
  sizeTier?: LayerSizeTier;
  /** Human-readable artwork title or custom name string */
  label?: string;
  /** Exact custom name string when kind === 'custom_name' */
  customText?: string;
  /** Normalized horizontal offset on printable canvas: -1 (left) to 1 (right), 0 = center */
  x: number;
  /** Normalized vertical offset on printable canvas: -1 (bottom) to 1 (top), 0 = center */
  y: number;
  /** Scale multiplier: 0.25 to 1.65 */
  scale: number;
  /** Rotation in degrees: -180 to 180 */
  rotation: number;
  /** Always strips backgrounds cleanly when true (default true) */
  removeBg?: boolean;
  /** Background color match threshold (15 to 90, default 42) */
  bgTolerance?: number;
  /** Background removal strategy: smart border flood-fill, white paper, or dark box */
  bgMode?: BgRemovalMode;
}

export interface FaceLandmarks {
  skinToneHex: string;
  hairToneHex: string;
  leftEye: [number, number];
  rightEye: [number, number];
  noseTip: [number, number];
  mouthCenter: [number, number];
  jawWidth: number;
  noseDepth: number;
  cheekProminence: number;
  browThickness?: number;
  expression?: string;
}

export interface SkinTonePreset {
  id: string;
  label: string;
  hex: string;
}

export const SKIN_TONE_PRESETS: SkinTonePreset[] = [
  { id: 'porcelain', label: 'Porcelain', hex: '#F3D2C1' },
  { id: 'ivory', label: 'Warm Ivory', hex: '#E6BC98' },
  { id: 'olive', label: 'Olive Sand', hex: '#C9966B' },
  { id: 'tan', label: 'Golden Tan', hex: '#AE7649' },
  { id: 'bronze', label: 'Caramel Bronze', hex: '#7D4E2D' },
  { id: 'espresso', label: 'Deep Espresso', hex: '#4B2D1B' },
];

export interface BodyScanProportions {
  shoulderWidthRatio: number;
  chestDepthRatio: number;
  waistRatio: number;
  torsoLengthRatio: number;
  armLengthRatio: number;
  neckThicknessRatio: number;
  recommendedSize: GarmentSize;
  buildSummary: string;
  scannedAt: number;
}

export interface BodyProfile {
  skinToneHex: string;
  hairToneHex?: string;
  facePhotoDataUrl: string | null;
  faceLandmarks: FaceLandmarks | null;
  sketchStyle?: FaceSketchStyle;
  bodyScan?: BodyScanProportions | null;
}

export interface LighterFinishVariant {
  id: string;
  label: string;
  hex: string;
  trimHex: string;
  edition: GarmentColor;
  finishType: 'matte' | 'brushed' | 'chrome' | 'lacquer';
  price: number;
}

export const LIGHTER_VARIANTS: LighterFinishVariant[] = [
  { id: 'matte_obsidian', label: 'Matte Black', hex: '#16181F', trimHex: '#D4AF37', edition: 'black', finishType: 'matte', price: 28 },
  { id: 'brushed_chrome', label: 'Brushed Steel', hex: '#D4D8E0', trimHex: '#8E94A2', edition: 'white', finishType: 'brushed', price: 28 },
  { id: 'champagne_gold', label: 'Champagne Gold', hex: '#C8A349', trimHex: '#F3D47B', edition: 'black', finishType: 'brushed', price: 34 },
  { id: 'crimson_lacquer', label: 'Crimson Red', hex: '#991B24', trimHex: '#E0C070', edition: 'black', finishType: 'lacquer', price: 30 },
  { id: 'cobalt_blue', label: 'Cobalt Blue', hex: '#1D4ED8', trimHex: '#E5E7EB', edition: 'black', finishType: 'lacquer', price: 30 },
  { id: 'emerald_green', label: 'Emerald Torch', hex: '#0F6B4E', trimHex: '#D4AF37', edition: 'black', finishType: 'lacquer', price: 30 },
  { id: 'rose_copper', label: 'Rose Copper', hex: '#B87356', trimHex: '#E7B096', edition: 'black', finishType: 'brushed', price: 32 },
  { id: 'pearl_white', label: 'Pearl White', hex: '#F3F2EC', trimHex: '#20222A', edition: 'white', finishType: 'lacquer', price: 29 },
  { id: 'titanium_slate', label: 'Titanium Slate', hex: '#4B5263', trimHex: '#C8CDD8', edition: 'black', finishType: 'brushed', price: 30 },
  { id: 'deep_violet', label: 'Midnight Violet', hex: '#5B21B6', trimHex: '#E5E7EB', edition: 'black', finishType: 'lacquer', price: 30 },
  { id: 'amber_bronze', label: 'Amber Bronze', hex: '#B45309', trimHex: '#F5C469', edition: 'black', finishType: 'lacquer', price: 31 },
  { id: 'olive_field', label: 'Olive Tactical', hex: '#3F4E36', trimHex: '#D4AF37', edition: 'black', finishType: 'matte', price: 29 },
  { id: 'glacier_cyan', label: 'Glacier Cyan', hex: '#0284C7', trimHex: '#F0F4F8', edition: 'white', finishType: 'lacquer', price: 30 },
  { id: 'coral_ember', label: 'Coral Ember', hex: '#DC4C3E', trimHex: '#F5F5F0', edition: 'black', finishType: 'lacquer', price: 30 },
  { id: 'espresso_smoke', label: 'Smoke Bronze', hex: '#5A4336', trimHex: '#D4AF37', edition: 'black', finishType: 'brushed', price: 31 },
  { id: 'mirror_onyx', label: 'Mirror Onyx', hex: '#0B0C10', trimHex: '#C5C9D4', edition: 'black', finishType: 'chrome', price: 33 },
];

export type RealGarmentCategory =
  | 'tshirt'
  | 'hoodie'
  | 'shirt'
  | 'jacket'
  | 'sweater'
  | 'pants'
  | 'dress'
  | 'other';

export type RealGarmentBackdropId =
  | 'white_cyc'
  | 'travertine'
  | 'obsidian_rim'
  | 'warm_slate';

export interface RealGarmentSpec {
  title: string;
  category: RealGarmentCategory;
  colorNotes: string;
  fabricDetails: string;
  structuralDetails: string;
  graphicsSummary: string;
  backgroundStyle: 'solid_light' | 'solid_dark' | 'complex';
  /** Normalized bounding box [ymin, xmin, ymax, xmax] in 0..1 */
  foregroundBox: [number, number, number, number];
}

export interface RealGarmentAuditResult {
  preserved: boolean;
  overallScore: number;
  shapeFit: number;
  fabricTexture: number;
  structuralDetails: number;
  colorMatch: number;
  graphicsAndLogos: number;
  summary: string;
  driftReasons: string[];
}

export interface RealGarmentFitPlacement {
  compatible: boolean;
  reason: string;
  /** Normalized [x, y] 0..1 on the model photo */
  chestCenter: [number, number];
  /** Garment target width / model image width */
  shoulderWidthNorm: number;
  /** Garment target height / model image height */
  torsoHeightNorm: number;
  tiltDeg: number;
  /** Normalized neck occlusion top line 0..1 */
  neckY: number;
}

export interface RealGarmentResult {
  mode: 'product' | 'model';
  renderedDataUrl: string;
  sourceSide: 'front' | 'back';
  backdropId?: RealGarmentBackdropId;
  modelPhotoDataUrl?: string;
  fallbackToOriginal: boolean;
  audit: RealGarmentAuditResult;
  createdAt: number;
}

export interface RealGarmentState {
  frontImageDataUrl: string;
  backImageDataUrl: string | null;
  previewIn3D: boolean;
  keepBackground: boolean;
  edgeTolerance: number;
  spec: RealGarmentSpec;
  lastResult: RealGarmentResult | null;
}

export interface GarmentDyePreset {
  id: string;
  label: string;
  hex: string;
  edition: GarmentColor;
}

export const GARMENT_COLOR_PRESETS: GarmentDyePreset[] = [
  { id: 'obsidian', label: 'Obsidian Black', hex: '#15161A', edition: 'black' },
  { id: 'optical_white', label: 'Optical White', hex: '#F3F2EC', edition: 'white' },
  { id: 'heather_ash', label: 'Heather Grey', hex: '#9EA2AA', edition: 'white' },
  { id: 'raw_indigo', label: 'Raw Indigo', hex: '#23334B', edition: 'black' },
  { id: 'washed_denim', label: 'Washed Denim', hex: '#5C7799', edition: 'black' },
  { id: 'olive_field', label: 'Forest Olive', hex: '#3B4735', edition: 'black' },
  { id: 'burgundy', label: 'Deep Burgundy', hex: '#5C1F28', edition: 'black' },
  { id: 'warm_sand', label: 'Warm Sand', hex: '#C9BCA6', edition: 'white' },
  { id: 'espresso', label: 'Espresso', hex: '#332A24', edition: 'black' },
  { id: 'navy_atelier', label: 'Atelier Navy', hex: '#1A2438', edition: 'black' },
];

export interface StudioConfig {
  gender?: Gender;
  garment: GarmentType;
  color: GarmentColor;
  /** Optional dyed garment hex tint (cotton, denim, fleece, wool, leather, polyester) */
  fabricToneHex?: string;
  size: GarmentSize;
  activeSide: DesignSide;
  layers: PlacedDesign[];
  selectedLayerId: string | null;
  showHumanBody: boolean;
  poseMode?: BodyPoseMode;
  bodyProfile: BodyProfile;
  lighterOpen?: boolean;
  lighterFlame?: boolean;
  lighterColorHex?: string;
  phoneModelId?: string;
  realGarment?: RealGarmentState | null;
}

export interface CartItem {
  id: string;
  config: StudioConfig;
  unitPrice: number;
  basePrice?: number;
  designsTotal?: number;
  namesTotal?: number;
  customizationTotal?: number;
  pricingBreakdown?: GarmentPricingBreakdown;
  quantity: number;
  frontDesignName: string;
  backDesignName: string;
  thumbnailDataUrl: string;
  createdAt: number;
}

export interface UserAccount {
  uid: string;
  email: string;
  displayName: string;
  gender: Gender;
  emailVerified: boolean;
  phone?: string;
  phoneVerified?: boolean;
  isLocalFallback?: boolean;
}

export interface EmailMessage {
  id: string;
  toEmail: string;
  subject: string;
  body: string;
  type: 'welcome' | 'order';
  createdAt: number;
}

export interface OwnerMessage {
  id: string;
  senderEmail: string;
  senderName: string;
  senderUid?: string;
  message: string;
  status: 'sent' | 'read';
  createdAt: number;
}

export interface EmailLookupResult {
  status: 'exists' | 'available';
  email: string;
  firstName?: string;
  isOwnerEmail?: boolean;
}

export type OrderStatus = 'confirmed' | 'in_production' | 'shipped';

export interface OrderRecord {
  id: string;
  orderNumber: string;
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
  itemsSummary: string;
  itemsCount: number;
  basePriceTotal?: number;
  designsTotal?: number;
  namesTotal?: number;
  customizationTotal?: number;
  customizations?: OrderCustomizationRecord[];
  pricingBreakdownText?: string;
  serverVerified?: boolean;
  verificationSignature?: string;
  totalAmount: number;
  status: OrderStatus;
  createdAt: number;
}

export interface GarmentMeta {
  id: GarmentType;
  label: string;
  subtitle: string;
  fabricSpec: string;
  price: number;
  category: Exclude<GarmentCategory, 'all'>;
  availableSizes: GarmentSize[];
  supportsHumanBody: boolean;
  printableSides: DesignSide[];
  badge?: string;
}

export const APPAREL_SIZES: GarmentSize[] = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
export const ONE_SIZE_LIST: GarmentSize[] = ['OS'];

export const SIZE_SPECS: Record<GarmentSize, { label: string; fitNote: string; scale: number }> = {
  XS: { label: 'XS', fitNote: 'Chest 34–36" · Tailored', scale: 0.94 },
  S: { label: 'S', fitNote: 'Chest 36–38" · Slim', scale: 0.97 },
  M: { label: 'M', fitNote: 'Chest 39–41" · Standard', scale: 1.0 },
  L: { label: 'L', fitNote: 'Chest 42–44" · Relaxed', scale: 1.04 },
  XL: { label: 'XL', fitNote: 'Chest 45–47" · Boxy', scale: 1.08 },
  XXL: { label: 'XXL', fitNote: 'Chest 48–50" · Oversized', scale: 1.12 },
  OS: { label: 'One Size', fitNote: 'Structured Atelier Fit', scale: 1.0 },
};

export const VALID_GARMENT_TYPES: GarmentType[] = [
  'tshirt',
  'polo',
  'longsleeve',
  'shirt',
  'jeans',
  'cargo_pants',
  'pant',
  'joggers',
  'sweatpants',
  'shorts',
  'dress',
  'skirt',
  'cap',
  'hoodie',
  'zip_hoodie',
  'sweatshirt',
  'jacket',
  'varsity_jacket',
  'puffer_jacket',
  'sweater',
  'fleece',
  'overcoat',
  'beanie',
  'scarf',
  'lighter',
  'mug',
  'coffee_cup',
  'glass_tumbler',
  'iced_glass',
  'thermo_cup',
  'wine_glass',
  'phone',
  'purse',
  'tote',
];

export const GARMENT_CATALOG: GarmentMeta[] = [
  // --- LIGHTERS (16-Color Flip Lighters Folder) ---
  {
    id: 'lighter',
    label: 'Lighter',
    subtitle: '16-Color Windproof Flip-Top',
    fabricSpec: 'Brushed & Lacquered Metal · Ignition Lid',
    price: 28,
    category: 'lighters',
    availableSizes: ONE_SIZE_LIST,
    supportsHumanBody: false,
    printableSides: ['front', 'back'],
    badge: '16 Colors',
  },

  // --- CLOTHES (Tops, Denim, Utility Pants, Joggers, Dresses & Skirts) ---
  {
    id: 'tshirt',
    label: 'T-Shirt',
    subtitle: 'Heavyweight Boxy Crew Tee',
    fabricSpec: '280 GSM Combed Cotton Jersey · Sleeve Prints',
    price: 10,
    category: 'clothes',
    availableSizes: APPAREL_SIZES,
    supportsHumanBody: true,
    printableSides: ['front', 'back', 'left_sleeve', 'right_sleeve'],
    badge: 'Sleeve Prints',
  },
  {
    id: 'polo',
    label: 'Polo Shirt',
    subtitle: 'Structured Knit Piqué Polo',
    fabricSpec: '260 GSM Honeycomb Cotton Piqué · 2-Button Placket',
    price: 18,
    category: 'clothes',
    availableSizes: APPAREL_SIZES,
    supportsHumanBody: true,
    printableSides: ['front', 'back', 'left_sleeve', 'right_sleeve'],
    badge: 'Piqué Collar',
  },
  {
    id: 'longsleeve',
    label: 'Long-Sleeve',
    subtitle: 'Optical Heavyweight Long Tee',
    fabricSpec: '300 GSM Ring-Spun Jersey · Rib Cuffs',
    price: 22,
    category: 'clothes',
    availableSizes: APPAREL_SIZES,
    supportsHumanBody: true,
    printableSides: ['front', 'back', 'left_sleeve', 'right_sleeve'],
    badge: 'Sleeve Prints',
  },
  {
    id: 'shirt',
    label: 'Shirt',
    subtitle: 'Tailored Collared Button-Down',
    fabricSpec: '240 GSM Crisp Poplin Twill · Chest Pocket',
    price: 26,
    category: 'clothes',
    availableSizes: APPAREL_SIZES,
    supportsHumanBody: true,
    printableSides: ['front', 'back', 'left_sleeve', 'right_sleeve'],
    badge: 'Tailored Collar',
  },
  {
    id: 'jeans',
    label: 'Denim Jeans',
    subtitle: 'Selvedge Straight 5-Pocket Denim',
    fabricSpec: '14 oz 3×1 Twill Cotton Denim · Copper Rivets',
    price: 34,
    category: 'clothes',
    availableSizes: APPAREL_SIZES,
    supportsHumanBody: true,
    printableSides: ['front', 'back'],
    badge: '14oz Denim',
  },
  {
    id: 'cargo_pants',
    label: 'Cargo Pants',
    subtitle: 'Multi-Pocket Utility Cargo',
    fabricSpec: '360 GSM Ripstop Twill · 3D Bellows Pockets',
    price: 36,
    category: 'clothes',
    availableSizes: APPAREL_SIZES,
    supportsHumanBody: true,
    printableSides: ['front', 'back'],
    badge: 'Cargo Pockets',
  },
  {
    id: 'pant',
    label: 'Trousers',
    subtitle: 'Tailored Relaxed Trouser',
    fabricSpec: '340 GSM Combed Cotton Twill · Pressed Crease',
    price: 22,
    category: 'clothes',
    availableSizes: APPAREL_SIZES,
    supportsHumanBody: true,
    printableSides: ['front', 'back'],
  },
  {
    id: 'joggers',
    label: 'Cuffed Joggers',
    subtitle: 'Tapered Rib-Cuff Lounge Track',
    fabricSpec: '400 GSM Brushed Cotton Fleece · Ankle Rib',
    price: 26,
    category: 'clothes',
    availableSizes: APPAREL_SIZES,
    supportsHumanBody: true,
    printableSides: ['front', 'back'],
    badge: 'Rib Cuffs',
  },
  {
    id: 'sweatpants',
    label: 'Sweatpants',
    subtitle: 'Heavyweight Stacked Open-Hem',
    fabricSpec: '440 GSM Heavy Loopback Fleece · Drawstring',
    price: 28,
    category: 'clothes',
    availableSizes: APPAREL_SIZES,
    supportsHumanBody: true,
    printableSides: ['front', 'back'],
    badge: 'Heavy Fleece',
  },
  {
    id: 'shorts',
    label: 'Street Shorts',
    subtitle: 'Above-Knee Relaxed Short',
    fabricSpec: '380 GSM French Terry · Braided Drawcord',
    price: 18,
    category: 'clothes',
    availableSizes: APPAREL_SIZES,
    supportsHumanBody: true,
    printableSides: ['front', 'back'],
  },
  {
    id: 'dress',
    label: 'Tailored Dress',
    subtitle: 'Sculpted Bodice & Pleated A-Line',
    fabricSpec: 'Matte Crepe Polyester Blend · Fluid Drape',
    price: 42,
    category: 'clothes',
    availableSizes: APPAREL_SIZES,
    supportsHumanBody: true,
    printableSides: ['front', 'back'],
    badge: 'A-Line Drape',
  },
  {
    id: 'skirt',
    label: 'Pleated Skirt',
    subtitle: 'Structured High-Waist Pleat Skirt',
    fabricSpec: 'Tailored Twill Polyester-Wool · Knife Pleats',
    price: 26,
    category: 'clothes',
    availableSizes: APPAREL_SIZES,
    supportsHumanBody: true,
    printableSides: ['front', 'back'],
    badge: 'Pleated Cut',
  },
  {
    id: 'cap',
    label: 'Cap',
    subtitle: '6-Panel Curved Visor',
    fabricSpec: '310 GSM Brushed Cotton Canvas',
    price: 22,
    category: 'clothes',
    availableSizes: ONE_SIZE_LIST,
    supportsHumanBody: true,
    printableSides: ['front', 'back'],
  },

  // --- WINTER STUFF (Hoodies, Sweats, Coats, Jackets & Cold Weather) ---
  {
    id: 'hoodie',
    label: 'Hoodie',
    subtitle: 'Heavyweight Kangaroo Pullover',
    fabricSpec: '460 GSM Brushed Cotton Fleece · Double Hood',
    price: 25,
    category: 'winter',
    availableSizes: APPAREL_SIZES,
    supportsHumanBody: true,
    printableSides: ['front', 'back', 'left_sleeve', 'right_sleeve'],
    badge: 'Winter · Sleeves',
  },
  {
    id: 'zip_hoodie',
    label: 'Zip Hoodie',
    subtitle: 'Heavyweight Full-Zip Hooded Jacket',
    fabricSpec: '480 GSM Fleece · Metal Tooth Zipper & Split Pockets',
    price: 29,
    category: 'winter',
    availableSizes: APPAREL_SIZES,
    supportsHumanBody: true,
    printableSides: ['front', 'back', 'left_sleeve', 'right_sleeve'],
    badge: 'Full Metal Zip',
  },
  {
    id: 'sweatshirt',
    label: 'Sweatshirt',
    subtitle: 'Boxy Crewneck Drop-Shoulder Sweat',
    fabricSpec: '450 GSM French Terry · V-Gusset & 2×2 Rib',
    price: 24,
    category: 'winter',
    availableSizes: APPAREL_SIZES,
    supportsHumanBody: true,
    printableSides: ['front', 'back', 'left_sleeve', 'right_sleeve'],
    badge: 'Crew Fleece',
  },
  {
    id: 'sweater',
    label: 'Knit Sweater',
    subtitle: 'Heavy Rib Crewneck Knit',
    fabricSpec: '520 GSM Merino-Wool Rib Knit · Sleeve Zones',
    price: 36,
    category: 'winter',
    availableSizes: APPAREL_SIZES,
    supportsHumanBody: true,
    printableSides: ['front', 'back', 'left_sleeve', 'right_sleeve'],
    badge: 'Merino Wool',
  },
  {
    id: 'jacket',
    label: 'Bomber Jacket',
    subtitle: 'Atelier Flight Bomber',
    fabricSpec: 'Matte Nylon Twill & Quilted Lining · Brass Zip',
    price: 48,
    category: 'winter',
    availableSizes: APPAREL_SIZES,
    supportsHumanBody: true,
    printableSides: ['front', 'back', 'left_sleeve', 'right_sleeve'],
    badge: 'Flight Nylon',
  },
  {
    id: 'varsity_jacket',
    label: 'Varsity Jacket',
    subtitle: 'Wool Body & Pebbled Leather Sleeves',
    fabricSpec: 'Melton Wool + Full-Grain Leather Sleeves · Striped Rib',
    price: 54,
    category: 'winter',
    availableSizes: APPAREL_SIZES,
    supportsHumanBody: true,
    printableSides: ['front', 'back', 'left_sleeve', 'right_sleeve'],
    badge: 'Wool & Leather',
  },
  {
    id: 'puffer_jacket',
    label: 'Puffer Jacket',
    subtitle: 'Down-Fill Quilted Baffle',
    fabricSpec: 'Thermal Ripstop Polyester Shell · High Stand Collar',
    price: 62,
    category: 'winter',
    availableSizes: APPAREL_SIZES,
    supportsHumanBody: true,
    printableSides: ['front', 'back', 'left_sleeve', 'right_sleeve'],
    badge: 'Down Baffle',
  },
  {
    id: 'fleece',
    label: 'Zip Fleece',
    subtitle: 'Sherpa Quarter-Zip Pullover',
    fabricSpec: '440 GSM Thermal Sherpa · High Collar',
    price: 38,
    category: 'winter',
    availableSizes: APPAREL_SIZES,
    supportsHumanBody: true,
    printableSides: ['front', 'back', 'left_sleeve', 'right_sleeve'],
    badge: 'Sherpa Fleece',
  },
  {
    id: 'overcoat',
    label: 'Wool Overcoat',
    subtitle: 'Long-Line Lapel Trench Coat',
    fabricSpec: '600 GSM Tailored Melton Wool · Notched Lapel',
    price: 74,
    category: 'winter',
    availableSizes: APPAREL_SIZES,
    supportsHumanBody: true,
    printableSides: ['front', 'back'],
    badge: 'Melton Wool',
  },
  {
    id: 'beanie',
    label: 'Winter Beanie',
    subtitle: 'Cuffed Fisherman Rib Knit',
    fabricSpec: '380 GSM Thermal Wool Blend',
    price: 20,
    category: 'winter',
    availableSizes: ONE_SIZE_LIST,
    supportsHumanBody: true,
    printableSides: ['front', 'back'],
    badge: 'Winter Knit',
  },
  {
    id: 'scarf',
    label: 'Wool Scarf',
    subtitle: 'Draped Fringed Neck Wrap',
    fabricSpec: 'Brushed Cashmere-Wool Blend · Dual Print Ends',
    price: 24,
    category: 'winter',
    availableSizes: ONE_SIZE_LIST,
    supportsHumanBody: true,
    printableSides: ['front', 'back'],
    badge: 'Cashmere Wool',
  },

  // --- GLASS & CUPS (Mugs, Coffee Cups, Glassware) ---
  {
    id: 'mug',
    label: 'Ceramic Mug',
    subtitle: 'Architectural Stoneware Vessel',
    fabricSpec: '12 oz Glazed Ceramic · Wrap Print',
    price: 18,
    category: 'glass',
    availableSizes: ONE_SIZE_LIST,
    supportsHumanBody: false,
    printableSides: ['front', 'back'],
  },
  {
    id: 'coffee_cup',
    label: 'Coffee Cup',
    subtitle: 'Café Espresso Cup & Saucer',
    fabricSpec: 'Fine Glazed Porcelain · Matching Saucer',
    price: 22,
    category: 'glass',
    availableSizes: ONE_SIZE_LIST,
    supportsHumanBody: false,
    printableSides: ['front', 'back'],
    badge: 'Glass & Cups',
  },
  {
    id: 'glass_tumbler',
    label: 'Crystal Glass',
    subtitle: 'Heavy-Base Optical Tumbler',
    fabricSpec: 'Clear Lead-Free Crystal · Etched Wrap Zone',
    price: 20,
    category: 'glass',
    availableSizes: ONE_SIZE_LIST,
    supportsHumanBody: false,
    printableSides: ['front', 'back'],
    badge: 'Clear Glass',
  },
  {
    id: 'iced_glass',
    label: 'Iced Coffee Glass',
    subtitle: 'Tall Borosilicate & Straw',
    fabricSpec: 'Clear Borosilicate · Steel Drinking Straw',
    price: 22,
    category: 'glass',
    availableSizes: ONE_SIZE_LIST,
    supportsHumanBody: false,
    printableSides: ['front', 'back'],
    badge: 'Clear Glass',
  },
  {
    id: 'thermo_cup',
    label: 'Thermo Cup',
    subtitle: 'Insulated Travel Coffee Tumbler',
    fabricSpec: 'Double-Wall Steel · Sipper Lid',
    price: 28,
    category: 'glass',
    availableSizes: ONE_SIZE_LIST,
    supportsHumanBody: false,
    printableSides: ['front', 'back'],
    badge: 'Drinkware',
  },
  {
    id: 'wine_glass',
    label: 'Stemmed Glass',
    subtitle: 'Atelier Goblet Crystal Glass',
    fabricSpec: 'Blown Crystal Bowl · Slender Stem',
    price: 26,
    category: 'glass',
    availableSizes: ONE_SIZE_LIST,
    supportsHumanBody: false,
    printableSides: ['front', 'back'],
    badge: 'Clear Glass',
  },

  // --- PHONE & BAGS ---
  {
    id: 'phone',
    label: 'Phone Case',
    subtitle: '128 Models · Bar, Flip & Fold',
    fabricSpec: 'Precision Molded Shell · Camera Cutout',
    price: 26,
    category: 'tech_bags',
    availableSizes: ONE_SIZE_LIST,
    supportsHumanBody: false,
    printableSides: ['front', 'back'],
    badge: '128 Models',
  },
  {
    id: 'purse',
    label: 'Purse',
    subtitle: 'Structured Leather Crossbody',
    fabricSpec: 'Full-Grain Pebbled Leather · Brass Clasp',
    price: 35,
    category: 'tech_bags',
    availableSizes: ONE_SIZE_LIST,
    supportsHumanBody: false,
    printableSides: ['front', 'back'],
  },
  {
    id: 'tote',
    label: 'Tote Bag',
    subtitle: 'Heavyweight Atelier Carryall',
    fabricSpec: '16 oz Organic Duck Canvas · Reinforced Straps',
    price: 24,
    category: 'tech_bags',
    availableSizes: ONE_SIZE_LIST,
    supportsHumanBody: false,
    printableSides: ['front', 'back'],
  },
];

export const GARMENT_SIZES: GarmentSize[] = APPAREL_SIZES;

export function getGarmentMeta(garment: GarmentType): GarmentMeta {
  return GARMENT_CATALOG.find((g) => g.id === garment) ?? GARMENT_CATALOG[0];
}

export function isWearableGarment(garment: GarmentType): boolean {
  return getGarmentMeta(garment).supportsHumanBody;
}

export function getPrintableSidesForGarment(garment: GarmentType): DesignSide[] {
  return getGarmentMeta(garment).printableSides;
}

export function getValidSizeForGarment(garment: GarmentType, currentSize: GarmentSize): GarmentSize {
  const meta = GARMENT_CATALOG.find((g) => g.id === garment);
  if (!meta) return 'M';
  if (meta.availableSizes.includes(currentSize)) return currentSize;
  return meta.availableSizes.includes('M') ? 'M' : meta.availableSizes[0];
}

export function formatSideLabel(side: DesignSide, garment?: GarmentType): string {
  if (garment === 'phone' && side === 'front') return 'Backplate';
  if (garment === 'phone' && side === 'back') return 'Lower Tag';
  if (side === 'left_sleeve') return 'Left Sleeve';
  if (side === 'right_sleeve') return 'Right Sleeve';
  return side === 'front' ? 'Front' : 'Back';
}

export function getCatalogForGender(_gender?: Gender): GarmentMeta[] {
  return [...GARMENT_CATALOG];
}
