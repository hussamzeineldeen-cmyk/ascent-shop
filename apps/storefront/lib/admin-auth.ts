import { cookies } from 'next/headers';

export const ADMIN_COOKIE_NAME = 'ascent_admin_token';

export function getOwnerEmail(): string {
  return (process.env.ASCENT_OWNER_EMAIL || 'zeineldeenfouad@gmail.com').trim().toLowerCase();
}

export function getCommerceBaseUrl(): string | null {
  const url = process.env.MEDUSA_BACKEND_URL?.trim();
  return url ? url.replace(/\/+$/, '') : null;
}

export interface VerifiedAdminOverview {
  owner: {
    id: string;
    email: string;
    first_name: string | null;
    last_name: string | null;
  };
  exchangeRate: {
    id: number;
    iqd_per_usd: number;
    iqd_rounding_step: number;
  };
  orders: Array<{
    id: string;
    medusa_order_id: string;
    medusa_line_item_id: string;
    garment_template_id: string;
    variant_snapshot: {
      garment?: string;
      color?: string;
      size?: string;
      quantity?: number;
      customer?: {
        name?: string;
        email?: string;
        phone?: string;
        governorate?: string;
        city?: string;
        streetAddress?: string;
      };
      payment?: { method?: string; status?: string };
    };
    layers_snapshot: Array<{ id?: string; kind?: string; side?: string; sizeTier?: string; label?: string }>;
    pricing_snapshot: { totalMinor?: number; lineSubtotalMinor?: number; currency?: string };
    currency_code: 'USD' | 'IQD';
    exchange_rate_iqd_per_usd: number;
    production_status: 'pending_render' | 'ready' | 'approved' | 'rejected';
    created_at: string;
  }>;
}

export async function verifyOwnerTokenAndLoadOverview(
  token: string,
): Promise<VerifiedAdminOverview | null> {
  const baseUrl = getCommerceBaseUrl();
  if (!baseUrl || !token) return null;

  try {
    // 1. Verify real Medusa user profile exists
    const meRes = await fetch(`${baseUrl}/admin/users/me`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });
    if (!meRes.ok) return null;
    const meData = (await meRes.json()) as { user?: { id?: string; email?: string } };
    const profileEmail = meData.user?.email?.trim().toLowerCase();
    if (!meData.user?.id || !profileEmail || profileEmail !== getOwnerEmail()) {
      return null;
    }

    // 2. Load owner overview (double-checked against PostgreSQL "user" table)
    const overviewRes = await fetch(`${baseUrl}/admin/ascent/overview`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });
    if (!overviewRes.ok) return null;
    const overviewData = (await overviewRes.json()) as { ok?: boolean } & VerifiedAdminOverview;
    if (!overviewData.ok || overviewData.owner?.email?.trim().toLowerCase() !== getOwnerEmail()) {
      return null;
    }
    return {
      owner: overviewData.owner,
      exchangeRate: overviewData.exchangeRate,
      orders: overviewData.orders,
    };
  } catch {
    return null;
  }
}

export async function getAdminSessionCookie(): Promise<string | null> {
  const store = await cookies();
  return store.get(ADMIN_COOKIE_NAME)?.value ?? null;
}
