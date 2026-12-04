import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import {
  calculateCustomizedOrderMinor,
  type CurrencyCode,
  type PricedLayerInput,
} from '@ascent/pricing';
import { getActiveExchangeRate } from '../../../../../lib/db.js';

interface QuoteRequestBody {
  currency?: CurrencyCode;
  quantity?: number;
  deliveryFeeMinor?: number;
  layers?: PricedLayerInput[];
}

const POC_TSHIRT_BASE_USD_CENTS = 1000;

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  try {
    const body = (req.body ?? {}) as QuoteRequestBody;
    const currency: CurrencyCode = body.currency === 'IQD' ? 'IQD' : 'USD';
    const quantity = typeof body.quantity === 'number' ? body.quantity : 1;
    const layers = Array.isArray(body.layers) ? body.layers : [];

    let exchangeRate = { iqdPerUsd: 1310, iqdRoundingStep: 250 };
    if (process.env.DATABASE_URL && !process.env.DATABASE_URL.includes('<project-ref>')) {
      const rateRow = await getActiveExchangeRate();
      exchangeRate = {
        iqdPerUsd: rateRow.iqd_per_usd,
        iqdRoundingStep: rateRow.iqd_rounding_step,
      };
    }

    const quote = calculateCustomizedOrderMinor({
      currency,
      exchangeRate,
      deliveryFeeMinor: typeof body.deliveryFeeMinor === 'number' ? body.deliveryFeeMinor : 0,
      lines: [
        {
          lineId: 'poc_line_1',
          productId: 'prod_ascent_tshirt_poc',
          variantId: 'var_ascent_tshirt_poc',
          basePriceUsdCents: POC_TSHIRT_BASE_USD_CENTS,
          quantity,
          layers,
        },
      ],
    });

    res.json({ ok: true, quote });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Unable to compute pricing quote.',
    });
  }
}
