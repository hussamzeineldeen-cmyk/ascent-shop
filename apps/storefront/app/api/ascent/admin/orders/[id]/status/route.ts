import { NextResponse } from 'next/server';
import {
  getAdminSessionCookie,
  getCommerceBaseUrl,
  verifyOwnerTokenAndLoadOverview,
} from '../../../../../../../lib/admin-auth';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const baseUrl = getCommerceBaseUrl();
  const token = await getAdminSessionCookie();
  if (!baseUrl || !token) {
    return NextResponse.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });
  }

  const ownerCheck = await verifyOwnerTokenAndLoadOverview(token);
  if (!ownerCheck) {
    return NextResponse.json({ ok: false, error: 'Owner verification failed.' }, { status: 403 });
  }

  const { id } = await context.params;
  const body = await request.json().catch(() => ({}));

  const upstream = await fetch(`${baseUrl}/admin/ascent/orders/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
    cache: 'no-store',
  });

  const data = await upstream.json().catch(() => ({ ok: false }));
  return NextResponse.json(data, { status: upstream.status });
}
