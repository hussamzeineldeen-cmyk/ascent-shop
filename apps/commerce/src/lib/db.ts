import { Pool } from 'pg';

let pool: Pool | null = null;

export function getPgPool(): Pool {
  if (!pool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString || connectionString.includes('<project-ref>')) {
      throw new Error(
        'DATABASE_URL is not configured in apps/commerce/.env. Paste your Supabase PostgreSQL URL first.',
      );
    }
    const isLocal = connectionString.includes('localhost') || connectionString.includes('127.0.0.1');
    const urlObj = new URL(connectionString);
    if (!isLocal) {
      urlObj.searchParams.delete('sslmode');
    }
    pool = new Pool({
      connectionString: urlObj.toString(),
      ssl: isLocal ? undefined : { rejectUnauthorized: false },
    });
  }
  return pool;
}

export interface ActiveExchangeRateRow {
  id: number;
  iqd_per_usd: number;
  iqd_rounding_step: number;
}

export async function getActiveExchangeRate(): Promise<ActiveExchangeRateRow> {
  const db = getPgPool();
  const res = await db.query<ActiveExchangeRateRow>(
    `SELECT id, iqd_per_usd, iqd_rounding_step
     FROM ascent_exchange_rates
     WHERE is_active = TRUE
     ORDER BY created_at DESC, id DESC
     LIMIT 1`,
  );
  if (res.rows[0]) {
    return res.rows[0];
  }
  return { id: 0, iqd_per_usd: 1310, iqd_rounding_step: 250 };
}
