export type CurrencyCode = 'USD' | 'IQD';
export type PrintSide = 'front' | 'back' | 'left_sleeve' | 'right_sleeve';
export type LayerKind = 'design' | 'custom_name' | 'text';
export type DesignSizeTier = 'small' | 'medium' | 'large' | 'xlarge';
export type NameSizeTier = 'small' | 'medium' | 'large';
export type LayerSizeTier = DesignSizeTier | NameSizeTier;

export interface ExchangeRateConfig {
  /** Integer IQD per 1.00 USD (e.g., 1310 or 1500) */
  iqdPerUsd: number;
  /** Rounding increment in IQD dinars (e.g., 250 or 500; 1 = exact dinar) */
  iqdRoundingStep: number;
}

export interface PricingRulesConfig {
  designTierUsdCents: Record<DesignSizeTier, number>;
  nameTierUsdCents: Record<NameSizeTier, number>;
  maxQuantityPerLine: number;
}

export const DEFAULT_PRICING_RULES: PricingRulesConfig = {
  designTierUsdCents: {
    small: 200,
    medium: 400,
    large: 600,
    xlarge: 1000,
  },
  nameTierUsdCents: {
    small: 200,
    medium: 400,
    large: 800,
  },
  maxQuantityPerLine: 500,
};

export interface PricedLayerInput {
  id: string;
  kind: LayerKind;
  side: PrintSide;
  sizeTier: LayerSizeTier;
  label?: string;
}

export interface PricedLineInput {
  lineId: string;
  productId: string;
  variantId: string;
  basePriceUsdCents: number;
  quantity: number;
  layers: PricedLayerInput[];
}

export interface LayerChargeSnapshot {
  layerId: string;
  kind: LayerKind;
  side: PrintSide;
  sizeTier: LayerSizeTier;
  label: string;
  chargeUsdCents: number;
  chargeMinor: number;
}

export interface PricedLineResult {
  lineId: string;
  productId: string;
  variantId: string;
  quantity: number;
  currency: CurrencyCode;
  baseUnitUsdCents: number;
  customizationUnitUsdCents: number;
  unitUsdCents: number;
  unitMinor: number;
  lineSubtotalMinor: number;
  layerCharges: LayerChargeSnapshot[];
}

export interface PricedOrderResult {
  currency: CurrencyCode;
  exchangeRate: ExchangeRateConfig;
  itemsCount: number;
  baseTotalMinor: number;
  customizationTotalMinor: number;
  deliveryFeeMinor: number;
  totalMinor: number;
  items: PricedLineResult[];
}

function assertNonNegativeSafeInt(value: number, fieldName: string): number {
  if (!Number.isInteger(value) || !Number.isSafeInteger(value) || value < 0) {
    throw new Error(`${fieldName} must be a non-negative safe integer.`);
  }
  return value;
}

/**
 * Converts USD integer cents into target currency minor units without floating-point money drift.
 */
export function convertUsdCentsToCurrencyMinor(
  usdCents: number,
  currency: CurrencyCode,
  rate: ExchangeRateConfig,
): number {
  const safeCents = assertNonNegativeSafeInt(usdCents, 'usdCents');
  if (currency === 'USD') {
    return safeCents;
  }

  const iqdPerUsd = assertNonNegativeSafeInt(rate.iqdPerUsd, 'iqdPerUsd');
  const step = Math.max(1, assertNonNegativeSafeInt(rate.iqdRoundingStep, 'iqdRoundingStep'));
  if (iqdPerUsd === 0) {
    throw new Error('iqdPerUsd must be greater than 0.');
  }

  // Exact integer half-up division: round((safeCents * iqdPerUsd) / 100)
  const rawDinars = Math.floor((safeCents * iqdPerUsd + 50) / 100);
  if (step === 1) {
    return rawDinars;
  }

  // Round to nearest IQD step (e.g., 250 IQD) using integer arithmetic
  const halfStep = Math.floor(step / 2);
  return Math.floor((rawDinars + halfStep) / step) * step;
}

export function getLayerUsdCents(
  kind: LayerKind,
  sizeTier: LayerSizeTier,
  rules: PricingRulesConfig = DEFAULT_PRICING_RULES,
): number {
  if (kind === 'custom_name' || kind === 'text') {
    const clamped: NameSizeTier = sizeTier === 'xlarge' ? 'large' : sizeTier;
    return assertNonNegativeSafeInt(rules.nameTierUsdCents[clamped], `nameTier(${clamped})`);
  }
  return assertNonNegativeSafeInt(
    rules.designTierUsdCents[sizeTier as DesignSizeTier],
    `designTier(${sizeTier})`,
  );
}

export function calculateCustomizedOrderMinor(params: {
  currency: CurrencyCode;
  exchangeRate: ExchangeRateConfig;
  deliveryFeeMinor?: number;
  rules?: PricingRulesConfig;
  lines: PricedLineInput[];
}): PricedOrderResult {
  const rules = params.rules ?? DEFAULT_PRICING_RULES;
  const deliveryFeeMinor = assertNonNegativeSafeInt(
    params.deliveryFeeMinor ?? 0,
    'deliveryFeeMinor',
  );

  let itemsCount = 0;
  let baseTotalMinor = 0;
  let customizationTotalMinor = 0;
  const items: PricedLineResult[] = [];

  for (const line of params.lines) {
    const baseUnitUsdCents = assertNonNegativeSafeInt(
      line.basePriceUsdCents,
      'basePriceUsdCents',
    );
    const qty = assertNonNegativeSafeInt(line.quantity, 'quantity');
    if (qty < 1 || qty > rules.maxQuantityPerLine) {
      throw new Error(`quantity must be between 1 and ${rules.maxQuantityPerLine}.`);
    }

    const seenLayerIds = new Set<string>();
    let customizationUnitUsdCents = 0;
    const layerCharges: LayerChargeSnapshot[] = [];

    for (const layer of line.layers) {
      if (!layer.id || seenLayerIds.has(layer.id)) continue;
      seenLayerIds.add(layer.id);

      const chargeUsdCents = getLayerUsdCents(layer.kind, layer.sizeTier, rules);
      customizationUnitUsdCents += chargeUsdCents;
      layerCharges.push({
        layerId: layer.id,
        kind: layer.kind,
        side: layer.side,
        sizeTier: layer.sizeTier,
        label: (layer.label ?? layer.kind).slice(0, 64),
        chargeUsdCents,
        chargeMinor: convertUsdCentsToCurrencyMinor(
          chargeUsdCents,
          params.currency,
          params.exchangeRate,
        ),
      });
    }

    const unitUsdCents = baseUnitUsdCents + customizationUnitUsdCents;
    const baseUnitMinor = convertUsdCentsToCurrencyMinor(
      baseUnitUsdCents,
      params.currency,
      params.exchangeRate,
    );
    const unitMinor = convertUsdCentsToCurrencyMinor(
      unitUsdCents,
      params.currency,
      params.exchangeRate,
    );
    const customUnitMinor = Math.max(0, unitMinor - baseUnitMinor);
    const lineSubtotalMinor = unitMinor * qty;

    itemsCount += qty;
    baseTotalMinor += baseUnitMinor * qty;
    customizationTotalMinor += customUnitMinor * qty;

    items.push({
      lineId: line.lineId,
      productId: line.productId,
      variantId: line.variantId,
      quantity: qty,
      currency: params.currency,
      baseUnitUsdCents,
      customizationUnitUsdCents,
      unitUsdCents,
      unitMinor,
      lineSubtotalMinor,
      layerCharges,
    });
  }

  return {
    currency: params.currency,
    exchangeRate: params.exchangeRate,
    itemsCount,
    baseTotalMinor,
    customizationTotalMinor,
    deliveryFeeMinor,
    totalMinor: baseTotalMinor + customizationTotalMinor + deliveryFeeMinor,
    items,
  };
}

export function formatMinorMoney(minor: number, currency: CurrencyCode): string {
  if (currency === 'IQD') {
    return `${minor.toLocaleString('en-US')} IQD`;
  }
  const whole = Math.floor(minor / 100);
  const cents = String(minor % 100).padStart(2, '0');
  return `$${whole}.${cents}`;
}
