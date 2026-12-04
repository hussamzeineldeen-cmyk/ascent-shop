import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { getPgPool } from '../../../../../lib/db.js';

export async function PATCH(req: MedusaRequest, res: MedusaResponse) {
  const id = req.params.id;
  const body = (req.body ?? {}) as { layers?: unknown[] };
  if (!id || !Array.isArray(body.layers)) {
    res.status(400).json({ error: 'Design project id and layers array are required.' });
    return;
  }

  try {
    const db = getPgPool();
    const updated = await db.query(
      `UPDATE ascent_design_projects
       SET layers = $2::jsonb, updated_at = NOW()
       WHERE id = $1
       RETURNING id, layers, updated_at`,
      [id, JSON.stringify(body.layers)],
    );
    if (updated.rowCount === 0) {
      res.status(404).json({ error: 'Design project not found.' });
      return;
    }
    res.json({ ok: true, project: updated.rows[0] });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Failed to update design project.',
    });
  }
}
