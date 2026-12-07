import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { getActiveExchangeRate, getPgPool } from '../../../../lib/db.ts';
import { requireVerifiedOwner } from '../../../../lib/owner-guard.ts';

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  try {
    const owner = await requireVerifiedOwner(req);
    if (!owner) {
      return res.status(403).json({
        ok: false,
        error: 'Owner profile not found or unauthorized.',
      });
    }

    const db = getPgPool();
    const [exchangeRate, ordersRes] = await Promise.all([
      getActiveExchangeRate(),
      db.query(
        `SELECT id, medusa_order_id, medusa_line_item_id, garment_template_id,
                variant_snapshot, layers_snapshot, pricing_snapshot,
                currency_code, exchange_rate_iqd_per_usd, production_status, created_at
         FROM ascent_order_design_snapshots
         ORDER BY created_at DESC
         LIMIT 50`,
      ),
    ]);

    return res.status(200).json({
      ok: true,
      owner,
      exchangeRate,
      orders: ordersRes.rows,
    });
  } catch (error) {
    console.error('[admin/ascent/overview] Failed:', error);
    return res.status(500).json({ ok: false, error: 'Unable to load admin overview.' });
  }
}
