import crypto from 'node:crypto';
import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { parsePhoneNumberFromString } from 'libphonenumber-js/max';
import {
  calculateCustomizedOrderMinor,
  type CurrencyCode,
  type PricedLayerInput,
} from '@ascent/pricing';
import { getActiveExchangeRate, getPgPool } from '../../../../lib/db.js';

interface PocOrderBody {
  currency?: CurrencyCode;
  color?: 'black' | 'white';
  size?: 'S' | 'M' | 'L' | 'XL';
  quantity?: number;
  layers?: PricedLayerInput[];
  customerName?: string;
  customerEmail?: string;
  phone?: string;
  governorate?: string;
  city?: string;
  streetAddress?: string;
}

const POC_TSHIRT_BASE_USD_CENTS = 1000;
const POC_DELIVERY_USD_CENTS = 300;

export async function GET(_req: MedusaRequest, res: MedusaResponse) {
  try {
    const db = getPgPool();
    const result = await db.query(
      `SELECT
         s.id,
         s.medusa_order_id,
         s.medusa_line_item_id,
         s.source_design_project_id,
         s.garment_template_id,
         s.variant_snapshot,
         s.layers_snapshot,
         s.pricing_snapshot,
         s.currency_code,
         s.exchange_rate_iqd_per_usd,
         s.production_status,
         s.created_at
       FROM ascent_order_design_snapshots s
       ORDER BY s.created_at DESC
       LIMIT 20`,
    );
    res.json({ ok: true, orders: result.rows });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Could not fetch PoC orders.',
    });
  }
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body ?? {}) as PocOrderBody;
  const customerName = (body.customerName ?? '').trim();
  const customerEmail = (body.customerEmail ?? '').trim().toLowerCase();
  const governorate = (body.governorate ?? '').trim();
  const city = (body.city ?? '').trim();
  const streetAddress = (body.streetAddress ?? '').trim();

  if (!customerName || !customerEmail || !governorate || !city || !streetAddress) {
    res.status(400).json({
      error: 'Customer name, email, governorate, city, and street address are required.',
    });
    return;
  }

  const parsedPhone = parsePhoneNumberFromString(
    (body.phone ?? '').trim(),
    'IQ',
  );
  if (!parsedPhone || !parsedPhone.isValid()) {
    res.status(400).json({ error: 'Enter a valid Iraqi or international phone number.' });
    return;
  }

  const color = body.color === 'white' ? 'white' : 'black';
  const size =
    body.size === 'S' || body.size === 'L' || body.size === 'XL' ? body.size : 'M';
  const currency: CurrencyCode = body.currency === 'IQD' ? 'IQD' : 'USD';
  const quantity = typeof body.quantity === 'number' ? body.quantity : 1;
  const layers = Array.isArray(body.layers) ? body.layers : [];

  const db = getPgPool();
  const client = await db.connect();
  try {
    await client.query('BEGIN');

    const rateRow = await getActiveExchangeRate();
    const exchangeRate = {
      iqdPerUsd: rateRow.iqd_per_usd,
      iqdRoundingStep: rateRow.iqd_rounding_step,
    };

    const deliveryFeeMinor =
      currency === 'IQD'
        ? Math.floor((POC_DELIVERY_USD_CENTS * exchangeRate.iqdPerUsd + 50) / 100)
        : POC_DELIVERY_USD_CENTS;

    const priced = calculateCustomizedOrderMinor({
      currency,
      exchangeRate,
      deliveryFeeMinor,
      lines: [
        {
          lineId: 'line_1',
          productId: 'prod_ascent_tshirt_poc',
          variantId: `var_tshirt_${color}_${size.toLowerCase()}`,
          basePriceUsdCents: POC_TSHIRT_BASE_USD_CENTS,
          quantity,
          layers,
        },
      ],
    });

    const projectId = crypto.randomUUID();
    const snapshotId = crypto.randomUUID();
    const medusaOrderId = `ord_poc_${Date.now()}`;
    const medusaLineItemId = `item_poc_${Date.now()}`;

    await client.query(
      `INSERT INTO ascent_design_projects (
         id, customer_id, guest_token, medusa_product_id, medusa_variant_id,
         garment_template_id, template_version, layers, preview_image_key
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9)`,
      [
        projectId,
        customerEmail,
        null,
        'prod_ascent_tshirt_poc',
        `var_tshirt_${color}_${size.toLowerCase()}`,
        'tpl_tshirt_v1',
        1,
        JSON.stringify(layers),
        `poc/previews/${projectId}.png`,
      ],
    );

    const variantSnapshot = {
      product_id: 'prod_ascent_tshirt_poc',
      variant_id: `var_tshirt_${color}_${size.toLowerCase()}`,
      sku: `ASC-TEE-${color.toUpperCase()}-${size}`,
      color,
      size,
      customer: {
        name: customerName,
        email: customerEmail,
        phone: parsedPhone.number,
        governorate,
        city,
        streetAddress,
      },
      payment: {
        method: 'cod',
        status: 'cod_pending_collection',
      },
    };

    await client.query(
      `INSERT INTO ascent_order_design_snapshots (
         id, medusa_order_id, medusa_line_item_id, source_design_project_id,
         garment_template_id, template_version, variant_snapshot, layers_snapshot,
         pricing_snapshot, currency_code, exchange_rate_id, exchange_rate_iqd_per_usd,
         preview_image_key, production_status
       ) VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, $9::jsonb, $10, $11, $12, $13, $14)`,
      [
        snapshotId,
        medusaOrderId,
        medusaLineItemId,
        projectId,
        'tpl_tshirt_v1',
        1,
        JSON.stringify(variantSnapshot),
        JSON.stringify(layers),
        JSON.stringify(priced),
        currency,
        rateRow.id > 0 ? rateRow.id : null,
        exchangeRate.iqdPerUsd,
        `poc/previews/${snapshotId}.png`,
        'pending_render',
      ],
    );

    await client.query('COMMIT');

    res.status(201).json({
      ok: true,
      order: {
        medusaOrderId,
        snapshotId,
        designProjectId: projectId,
        paymentMethod: 'cod',
        paymentStatus: 'cod_pending_collection',
        pricing: priced,
      },
    });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Could not create PoC COD order.',
    });
  } finally {
    client.release();
  }
}
