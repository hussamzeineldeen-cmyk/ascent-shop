import { NextResponse } from 'next/server';
import {
  ADMIN_COOKIE_NAME,
  getAdminSessionCookie,
  getCommerceBaseUrl,
  getOwnerEmail,
  verifyOwnerTokenAndLoadOverview,
} from '../../../../../lib/admin-auth';

export async function GET() {
  const token = await getAdminSessionCookie();
  if (!token) {
    return NextResponse.json({ ok: false, authenticated: false }, { status: 401 });
  }

  const overview = await verifyOwnerTokenAndLoadOverview(token);
  if (!overview) {
    const res = NextResponse.json(
      { ok: false, authenticated: false, error: 'Owner profile not found or session expired.' },
      { status: 401 },
    );
    res.cookies.delete(ADMIN_COOKIE_NAME);
    return res;
  }

  return NextResponse.json({ ok: true, authenticated: true, ...overview });
}

export async function POST(request: Request) {
  const baseUrl = getCommerceBaseUrl();
  if (!baseUrl) {
    return NextResponse.json(
      { ok: false, error: 'Commerce backend is not configured.' },
      { status: 503 },
    );
  }

  let body: { email?: string; password?: string };
  try {
    body = (await request.json()) as { email?: string; password?: string };
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON request.' }, { status: 400 });
  }

  const email = (body.email ?? '').trim().toLowerCase();
  const password = body.password ?? '';

  if (!email || !password) {
    return NextResponse.json(
      { ok: false, error: 'Email and password are required.' },
      { status: 400 },
    );
  }

  if (email !== getOwnerEmail()) {
    return NextResponse.json(
      { ok: false, error: 'Access denied. Only the store owner can sign in.' },
      { status: 403 },
    );
  }

  try {
    const authRes = await fetch(`${baseUrl}/auth/user/emailpass`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
      cache: 'no-store',
    });

    if (!authRes.ok) {
      return NextResponse.json(
        { ok: false, error: 'Invalid credentials or owner profile does not exist.' },
        { status: 401 },
      );
    }

    const authJson = (await authRes.json()) as { token?: string };
    const token = authJson.token;
    if (!token) {
      return NextResponse.json(
        { ok: false, error: 'Authentication token was not returned.' },
        { status: 401 },
      );
    }

    const overview = await verifyOwnerTokenAndLoadOverview(token);
    if (!overview) {
      return NextResponse.json(
        { ok: false, error: 'Real owner profile was not found in the database.' },
        { status: 403 },
      );
    }

    const res = NextResponse.json({ ok: true, authenticated: true, ...overview });
    res.cookies.set(ADMIN_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 8,
    });
    return res;
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Could not reach the commerce backend.' },
      { status: 503 },
    );
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true, authenticated: false });
  res.cookies.delete(ADMIN_COOKIE_NAME);
  return res;
}
