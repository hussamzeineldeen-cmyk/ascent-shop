import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { getPgPool } from '../../../../lib/db.ts';
import { requireVerifiedOwner } from '../../../../lib/owner-guard.ts';

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  try {
    const owner = await requireVerifiedOwner(req);
    if (!owner) {
      return res.status(403).json({ ok: false, error: 'Owner profile not found or unauthorized.' });
    }

    const body = (req.body ?? {}) as { iqdPerUsd?: number; iqdRoundingStep?: number; notes?: string };
    const iqdPerUsd = Number(body.iqdPerUsd);
    const iqdRoundingStep = Number(body.iqdRoundingStep ?? 250);

    if (!Number.isInteger(iqdPerUsd) || iqdPerUsd < 100 || iqdPerUsd > 100000) {
      return res.status(400).json({ ok: false, error: 'iqdPerUsd must be an integer between 100 and 100000.' });
    }
    if (!Number.isInteger(iqdRoundingStep) || iqdRoundingStep < 1 || iqdRoundingStep > 5000) {
      return res.status(400).json({ ok: false, error: 'iqdRoundingStep must be an integer between 1 and 5000.' });
    }

    const db = getPgPool();
    const client = await db.connect();
    try {
      await client.query('BEGIN');
      await client.query(`UPDATE ascent_exchange_rates SET is_active = FALSE WHERE is_active = TRUE`);
      const inserted = await client.query(
        `INSERT INTO ascent_exchange_rates (iqd_per_usd, iqd_rounding_step, updated_by_admin_id, notes, is_active)
         VALUES ($1, $2, $3, $4, TRUE)
         RETURNING id, iqd_per_usd, iqd_rounding_step, created_at`,
        [iqdPerUsd, iqdRoundingStep, owner.id, typeof body.notes === 'string' ? body.notes.slice(0, 200) : 'Updated via Ascent Owner Panel'],
      );
      await client.query('COMMIT');
      return res.status(200).json({ ok: true, exchangeRate: inserted.rows[0] });
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('[admin/ascent/exchange-rate] Failed:', error);
    return res.status(500).json({ ok: false, error: 'Unable to update exchange rate.' });
  }
}
