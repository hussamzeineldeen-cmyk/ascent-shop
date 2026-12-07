import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { getPgPool } from '../../../../../../lib/db.ts';
import { requireVerifiedOwner } from '../../../../../../lib/owner-guard.ts';

const ALLOWED_STATUSES = new Set(['pending_render', 'ready', 'approved', 'rejected']);

export async function PATCH(req: MedusaRequest, res: MedusaResponse) {
  try {
    const owner = await requireVerifiedOwner(req);
    if (!owner) {
      return res.status(403).json({ ok: false, error: 'Owner profile not found or unauthorized.' });
    }

    const snapshotId = req.params?.id;
    const body = (req.body ?? {}) as { productionStatus?: string };
    const nextStatus = typeof body.productionStatus === 'string' ? body.productionStatus : '';

    if (!snapshotId || !ALLOWED_STATUSES.has(nextStatus)) {
      return res.status(400).json({ ok: false, error: 'Invalid snapshot ID or productionStatus.' });
    }

    const db = getPgPool();
    const updated = await db.query(
      `UPDATE ascent_order_design_snapshots
       SET production_status = $1
       WHERE id = $2
       RETURNING id, medusa_order_id, production_status`,
      [nextStatus, snapshotId],
    );

    if (!updated.rows[0]) {
      return res.status(404).json({ ok: false, error: 'Order snapshot not found.' });
    }

    return res.status(200).json({ ok: true, snapshot: updated.rows[0] });
  } catch (error) {
    console.error('[admin/ascent/orders/status] Failed:', error);
    return res.status(500).json({ ok: false, error: 'Unable to update production status.' });
  }
}
