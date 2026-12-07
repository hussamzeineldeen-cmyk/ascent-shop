import type { MedusaRequest } from '@medusajs/framework/http';
import { getPgPool } from './db.ts';

export interface VerifiedOwnerProfile {
  id: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
}

export function getConfiguredOwnerEmail(): string {
  return (process.env.ASCENT_OWNER_EMAIL || 'zeineldeenfouad@gmail.com').trim().toLowerCase();
}

/**
 * Verifies that the authenticated Medusa admin actor has a real, non-deleted
 * user profile in PostgreSQL and matches the designated store owner email.
 */
export async function requireVerifiedOwner(req: MedusaRequest): Promise<VerifiedOwnerProfile | null> {
  const authContext = (req as MedusaRequest & { auth_context?: { actor_id?: string; actor_type?: string } })
    .auth_context;
  const actorId = authContext?.actor_id;
  if (!actorId) return null;

  const db = getPgPool();
  const res = await db.query<VerifiedOwnerProfile>(
    `SELECT id, email, first_name, last_name
     FROM "user"
     WHERE id = $1 AND deleted_at IS NULL
     LIMIT 1`,
    [actorId],
  );
  const user = res.rows[0];
  if (!user || !user.email) return null;
  if (user.email.trim().toLowerCase() !== getConfiguredOwnerEmail()) {
    return null;
  }
  return user;
}
