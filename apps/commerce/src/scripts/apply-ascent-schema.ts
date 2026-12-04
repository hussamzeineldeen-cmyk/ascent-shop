import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { getPgPool } from '../lib/db.js';

async function main() {
  const schemaPath = path.resolve(
    process.cwd(),
    '../../infrastructure/database/001_ascent_phase1_schema.sql',
  );
  const sql = fs.readFileSync(schemaPath, 'utf8');
  const pool = getPgPool();

  try {
    await pool.query(sql);

    await pool.query(
      `INSERT INTO ascent_garment_templates (id, medusa_product_id, version, garment_type, printable_zones, is_active)
       VALUES (
         'tpl_tshirt_v1',
         'prod_ascent_tshirt_poc',
         1,
         'tshirt',
         '{"front":{"xMin":-1,"xMax":1,"yMin":-1,"yMax":1,"widthCm":28,"heightCm":36}}'::jsonb,
         TRUE
       )
       ON CONFLICT (id) DO NOTHING`,
    );

    const existingRate = await pool.query(
      `SELECT id FROM ascent_exchange_rates WHERE is_active = TRUE LIMIT 1`,
    );
    if (existingRate.rowCount === 0) {
      await pool.query(
        `INSERT INTO ascent_exchange_rates (base_currency, quote_currency, iqd_per_usd, iqd_rounding_step, updated_by_admin_id, notes, is_active)
         VALUES ('USD', 'IQD', 1310, 250, 'system_seed', 'Phase 1 PoC initial manual rate', TRUE)`,
      );
    }

    console.log('Ascent Phase 1 schema & PoC seed applied cleanly.');
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Failed to apply Ascent Phase 1 schema:', err);
  process.exit(1);
});
