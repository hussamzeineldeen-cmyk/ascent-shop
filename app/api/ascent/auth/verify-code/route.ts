import { NextResponse } from 'next/server';
import {
  createCustomerSessionToken,
  CUSTOMER_SESSION_COOKIE,
  normalizeAndValidateEmail,
  verifySubmittedCode,
} from '../../../../../lib/email-otp';

export async function POST(request: Request) {
  let body: { email?: string; code?: string };
  try {
    body = (await request.json()) as { email?: string; code?: string };
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid request body.' }, { status: 400 });
  }

  const email = normalizeAndValidateEmail(body.email ?? '');
  const code = (body.code ?? '').trim();

  if (!email || !code) {
    return NextResponse.json(
      { ok: false, error: 'Email and 6-digit verification code are required.' },
      { status: 400 },
    );
  }

  const result = await verifySubmittedCode(email, code);
  if (!result.ok) {
    const message =
      result.reason === 'expired'
        ? 'Verification code expired or not found. Request a new code.'
        : result.reason === 'locked'
          ? 'Too many incorrect attempts. Please request a new code.'
          : 'Invalid 6-digit verification code.';
    return NextResponse.json({ ok: false, error: message }, { status: 401 });
  }

  const token = createCustomerSessionToken(email);
  const res = NextResponse.json({ ok: true, authenticated: true, email });
  res.cookies.set(CUSTOMER_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
  return res;
}
