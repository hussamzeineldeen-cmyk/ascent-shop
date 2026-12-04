import {
  GARMENT_CATALOG,
  LIGHTER_VARIANTS,
  type CustomizationChargeItem,
  type DesignSide,
  type DesignSizeTier,
  type GarmentColor,
  type GarmentPricingBreakdown,
  type GarmentSize,
  type GarmentType,
  type LayerKind,
  type LayerSizeTier,
  type NameSizeTier,
  type OrderCustomizationRecord,
  type PlacedDesign,
  type StudioConfig,
} from '../types/studio';

export const DESIGN_TIER_PRICES: Record<DesignSizeTier, number> = {
  small: 2,
  medium: 4,
  large: 6,
  xlarge: 10,
};

export const NAME_TIER_PRICES: Record<NameSizeTier, number> = {
  small: 2,
  medium: 4,
  large: 8,
};

export const DESIGN_TIER_SCALES: Record<DesignSizeTier, number> = {
  small: 0.50,
  medium: 0.85,
  large: 1.15,
  xlarge: 1.48,
};

export const NAME_TIER_SCALES: Record<NameSizeTier, number> = {
  small: 0.52,
  medium: 0.86,
  large: 1.24,
};

export const DESIGN_TIER_LABELS: Record<DesignSizeTier, string> = {
  small: 'Small',
  medium: 'Medium',
  large: 'Large',
  xlarge: 'Extra-Large',
};

export const NAME_TIER_LABELS: Record<NameSizeTier, string> = {
  small: 'Small',
  medium: 'Medium',
  large: 'Large',
};

export const GARMENT_BASE_PRICE_MAP: Record<GarmentType, number> = GARMENT_CATALOG.reduce(
  (acc, item) => {
    acc[item.id] = item.price;
    return acc;
  },
  {} as Record<GarmentType, number>,
);

const GARMENT_LABEL_MAP: Record<GarmentType, string> = GARMENT_CATALOG.reduce(
  (acc, item) => {
    acc[item.id] = item.label;
    return acc;
  },
  {} as Record<GarmentType, string>,
);

export function getGarmentBasePrice(
  garment: GarmentType,
  lighterColorHex?: string,
): number {
  if (garment === 'lighter' && lighterColorHex) {
    const match = LIGHTER_VARIANTS.find(
      (v) => v.hex.toLowerCase() === lighterColorHex.toLowerCase(),
    );
    if (match) return match.price;
  }
  return GARMENT_BASE_PRICE_MAP[garment] ?? 10;
}

export function inferLayerKind(layer: Partial<PlacedDesign>): LayerKind {
  if (layer.kind === 'custom_name') return 'custom_name';
  if (layer.kind === 'design') return 'design';
  if (typeof layer.customText === 'string' && layer.customText.trim().length > 0) {
    return 'custom_name';
  }
  return 'design';
}

export function scaleToSizeTier(scale: number, kind: LayerKind): LayerSizeTier {
  const s = Number.isFinite(scale) ? scale : 0.85;
  if (kind === 'custom_name') {
    if (s < 0.65) return 'small';
    if (s < 1.05) return 'medium';
    return 'large';
  }
  if (s < 0.65) return 'small';
  if (s < 1.00) return 'medium';
  if (s < 1.32) return 'large';
  return 'xlarge';
}

export function getPresetScaleForTier(tier: LayerSizeTier, kind: LayerKind): number {
  if (kind === 'custom_name') {
    const nameTier: NameSizeTier = tier === 'xlarge' ? 'large' : tier;
    return NAME_TIER_SCALES[nameTier];
  }
  return DESIGN_TIER_SCALES[tier as DesignSizeTier] ?? DESIGN_TIER_SCALES.medium;
}

export function resolveEffectiveLayerTier(layer: Partial<PlacedDesign>): LayerSizeTier {
  const kind = inferLayerKind(layer);
  const rawTier = layer.sizeTier;
  if (kind === 'custom_name') {
    if (rawTier === 'small' || rawTier === 'medium' || rawTier === 'large') {
      return rawTier;
    }
    if (rawTier === 'xlarge') return 'large';
    return scaleToSizeTier(Number(layer.scale ?? 0.86), 'custom_name');
  }
  if (
    rawTier === 'small' ||
    rawTier === 'medium' ||
    rawTier === 'large' ||
    rawTier === 'xlarge'
  ) {
    return rawTier;
  }
  return scaleToSizeTier(Number(layer.scale ?? 0.85), 'design');
}

export function getLayerPrice(kind: LayerKind, tier: LayerSizeTier): number {
  if (kind === 'custom_name') {
    const clampedTier: NameSizeTier = tier === 'xlarge' ? 'large' : tier;
    return NAME_TIER_PRICES[clampedTier];
  }
  return DESIGN_TIER_PRICES[tier as DesignSizeTier] ?? DESIGN_TIER_PRICES.medium;
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

function clampCoord(val: unknown): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return 0;
  return Math.round(Math.min(1.5, Math.max(-1.5, n)) * 100) / 100;
}

function sanitizeSide(side: unknown): DesignSide {
  if (
    side === 'back' ||
    side === 'left_sleeve' ||
    side === 'right_sleeve'
  ) {
    return side;
  }
  return 'front';
}

export function calculateGarmentCustomizationPrice(params: {
  garment: GarmentType;
  color?: GarmentColor;
  size?: GarmentSize;
  layers?: PlacedDesign[];
  lighterColorHex?: string;
}): GarmentPricingBreakdown {
  const garment: GarmentType =
    params.garment && GARMENT_BASE_PRICE_MAP[params.garment] !== undefined
      ? params.garment
      : 'tshirt';
  const garmentLabel = GARMENT_LABEL_MAP[garment] ?? 'T-Shirt';
  const basePrice = getGarmentBasePrice(garment, params.lighterColorHex);

  const rawLayers = Array.isArray(params.layers) ? params.layers : [];
  // Strictly deduplicate by layer ID so a single layer is never charged twice
  const seenIds = new Set<string>();
  const lineItems: CustomizationChargeItem[] = [];

  let smallDesignCount = 0;
  let mediumDesignCount = 0;
  let largeDesignCount = 0;
  let xlargeDesignCount = 0;
  let smallNameCount = 0;
  let mediumNameCount = 0;
  let largeNameCount = 0;

  for (let i = 0; i < rawLayers.length; i++) {
    const layer = rawLayers[i];
    if (!layer || typeof layer !== 'object') continue;
    const id =
      typeof layer.id === 'string' && layer.id.trim()
        ? layer.id.trim()
        : `layer_${i}`;
    if (seenIds.has(id)) continue;
    seenIds.add(id);

    const kind = inferLayerKind(layer);
    const sizeTier = resolveEffectiveLayerTier(layer);
    const price = getLayerPrice(kind, sizeTier);
    const scaleNum = Number(layer.scale);
    const scale = Number.isFinite(scaleNum)
      ? Math.round(Math.min(2.0, Math.max(0.2, scaleNum)) * 100) / 100
      : getPresetScaleForTier(sizeTier, kind);

    if (kind === 'custom_name') {
      if (sizeTier === 'small') smallNameCount += 1;
      else if (sizeTier === 'medium') mediumNameCount += 1;
      else largeNameCount += 1;
    } else {
      if (sizeTier === 'small') smallDesignCount += 1;
      else if (sizeTier === 'medium') mediumDesignCount += 1;
      else if (sizeTier === 'large') largeDesignCount += 1;
      else xlargeDesignCount += 1;
    }

    const fallbackLabel =
      kind === 'custom_name'
        ? (layer.customText || layer.label || 'Custom Name').trim()
        : (layer.label || layer.designId || 'Graphic Design').trim();

    lineItems.push({
      id,
      kind,
      label: fallbackLabel.slice(0, 64),
      sizeTier,
      side: sanitizeSide(layer.side),
      x: clampCoord(layer.x),
      y: clampCoord(layer.y),
      scale,
      price,
    });
  }

  const smallDesignTotal = smallDesignCount * DESIGN_TIER_PRICES.small;
  const mediumDesignTotal = mediumDesignCount * DESIGN_TIER_PRICES.medium;
  const largeDesignTotal = largeDesignCount * DESIGN_TIER_PRICES.large;
  const xlargeDesignTotal = xlargeDesignCount * DESIGN_TIER_PRICES.xlarge;

  const smallNameTotal = smallNameCount * NAME_TIER_PRICES.small;
  const mediumNameTotal = mediumNameCount * NAME_TIER_PRICES.medium;
  const largeNameTotal = largeNameCount * NAME_TIER_PRICES.large;

  const designCount =
    smallDesignCount + mediumDesignCount + largeDesignCount + xlargeDesignCount;
  const nameCount = smallNameCount + mediumNameCount + largeNameCount;

  const designsTotal = roundMoney(
    smallDesignTotal + mediumDesignTotal + largeDesignTotal + xlargeDesignTotal,
  );
  const namesTotal = roundMoney(smallNameTotal + mediumNameTotal + largeNameTotal);
  const customizationTotal = roundMoney(designsTotal + namesTotal);
  const unitPrice = roundMoney(basePrice + customizationTotal);

  return {
    garment,
    garmentLabel,
    basePrice,
    designCount,
    nameCount,
    smallDesignCount,
    smallDesignTotal,
    mediumDesignCount,
    mediumDesignTotal,
    largeDesignCount,
    largeDesignTotal,
    xlargeDesignCount,
    xlargeDesignTotal,
    smallNameCount,
    smallNameTotal,
    mediumNameCount,
    mediumNameTotal,
    largeNameCount,
    largeNameTotal,
    designsTotal,
    namesTotal,
    customizationTotal,
    unitPrice,
    lineItems,
  };
}

export interface RecomputedOrderItem {
  id: string;
  garment: GarmentType;
  garmentLabel: string;
  color: GarmentColor;
  size: GarmentSize;
  quantity: number;
  basePrice: number;
  designsTotal: number;
  namesTotal: number;
  customizationTotal: number;
  unitPrice: number;
  lineSubtotal: number;
  breakdown: GarmentPricingBreakdown;
}

export interface RecomputedOrderValidation {
  items: RecomputedOrderItem[];
  itemsCount: number;
  basePriceTotal: number;
  designsTotal: number;
  namesTotal: number;
  customizationTotal: number;
  totalAmount: number;
  customizations: OrderCustomizationRecord[];
  pricingBreakdownText: string;
}

export function validateAndRecomputeCartOrder(
  rawItems: Array<{
    id?: string;
    quantity?: number;
    config?: Partial<StudioConfig>;
    garment?: GarmentType;
    color?: GarmentColor;
    size?: GarmentSize;
    layers?: PlacedDesign[];
    lighterColorHex?: string;
  }>,
): RecomputedOrderValidation {
  const items: RecomputedOrderItem[] = [];
  const customizations: OrderCustomizationRecord[] = [];
  let itemsCount = 0;
  let basePriceTotal = 0;
  let designsTotal = 0;
  let namesTotal = 0;
  const textLines: string[] = [];

  for (let idx = 0; idx < rawItems.length; idx++) {
    const raw = rawItems[idx];
    if (!raw || typeof raw !== 'object') continue;
    const cfg = raw.config ?? {};
    const garmentRaw = (cfg.garment ?? raw.garment ?? 'tshirt') as GarmentType;
    const garment: GarmentType =
      GARMENT_BASE_PRICE_MAP[garmentRaw] !== undefined ? garmentRaw : 'tshirt';
    const color: GarmentColor =
      (cfg.color ?? raw.color) === 'white' ? 'white' : 'black';
    const size = (cfg.size ?? raw.size ?? 'M') as GarmentSize;
    const layers = Array.isArray(cfg.layers)
      ? cfg.layers
      : Array.isArray(raw.layers)
        ? raw.layers
        : [];
    const lighterColorHex = cfg.lighterColorHex ?? raw.lighterColorHex;
    const qtyRaw = Number(raw.quantity ?? 1);
    const quantity = Number.isFinite(qtyRaw)
      ? Math.min(50, Math.max(1, Math.round(qtyRaw)))
      : 1;

    const breakdown = calculateGarmentCustomizationPrice({
      garment,
      color,
      size,
      layers,
      lighterColorHex,
    });

    const lineSubtotal = roundMoney(breakdown.unitPrice * quantity);
    itemsCount += quantity;
    basePriceTotal = roundMoney(basePriceTotal + breakdown.basePrice * quantity);
    designsTotal = roundMoney(designsTotal + breakdown.designsTotal * quantity);
    namesTotal = roundMoney(namesTotal + breakdown.namesTotal * quantity);

    const itemTitle = `${quantity}x ${breakdown.garmentLabel} (${color.toUpperCase()} · ${size})`;
    const itemCharges: string[] = [`Base $${breakdown.basePrice.toFixed(2)}`];

    for (const c of breakdown.lineItems) {
      customizations.push({
        itemLabel: itemTitle,
        kind: c.kind,
        label: c.label,
        sizeTier: c.sizeTier,
        side: c.side,
        x: c.x,
        y: c.y,
        price: c.price,
      });
      itemCharges.push(
        `${c.kind === 'custom_name' ? 'Name' : 'Design'} "${c.label}" [${c.sizeTier.toUpperCase()} · ${c.side}] +$${c.price.toFixed(2)}`,
      );
    }

    textLines.push(
      `${itemTitle}: ${itemCharges.join(', ')} = $${lineSubtotal.toFixed(2)}`,
    );

    items.push({
      id: typeof raw.id === 'string' && raw.id ? raw.id : `item_${idx + 1}`,
      garment,
      garmentLabel: breakdown.garmentLabel,
      color,
      size,
      quantity,
      basePrice: breakdown.basePrice,
      designsTotal: breakdown.designsTotal,
      namesTotal: breakdown.namesTotal,
      customizationTotal: breakdown.customizationTotal,
      unitPrice: breakdown.unitPrice,
      lineSubtotal,
      breakdown,
    });
  }

  const customizationTotal = roundMoney(designsTotal + namesTotal);
  const totalAmount = roundMoney(basePriceTotal + customizationTotal);
  textLines.push(
    `Base: $${basePriceTotal.toFixed(2)} | Designs: $${designsTotal.toFixed(2)} | Names: $${namesTotal.toFixed(2)} | Final Total: $${totalAmount.toFixed(2)}`,
  );

  return {
    items,
    itemsCount,
    basePriceTotal,
    designsTotal,
    namesTotal,
    customizationTotal,
    totalAmount,
    customizations: customizations.slice(0, 30),
    pricingBreakdownText: textLines.join('\n').slice(0, 1400),
  };
}
