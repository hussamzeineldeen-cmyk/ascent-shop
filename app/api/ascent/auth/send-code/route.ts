import { NextResponse } from 'next/server';
import {
  issueAndSendVerificationCode,
  normalizeAndValidateEmail,
} from '../../../../../lib/email-otp';

export async function POST(request: Request) {
  let body: { email?: string };
  try {
    body = (await request.json()) as { email?: string };
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid request body.' }, { status: 400 });
  }

  const email = normalizeAndValidateEmail(body.email ?? '');
  if (!email) {
    return NextResponse.json(
      { ok: false, error: 'Please enter a valid email address.' },
      { status: 400 },
    );
  }

  try {
    const result = await issueAndSendVerificationCode(email);
    return NextResponse.json({
      ok: true,
      email,
      deliveryMode: result.deliveryMode,
      ...(result.devCode ? { devCode: result.devCode } : {}),
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : '';
    if (msg === 'COOLDOWN') {
      return NextResponse.json(
        { ok: false, error: 'Please wait 30 seconds before requesting a new code.' },
        { status: 429 },
      );
    }
    if (msg === 'EMAIL_NOT_CONFIGURED') {
      return NextResponse.json(
        { ok: false, error: 'Email delivery is not configured on the server.' },
        { status: 503 },
      );
    }
    return NextResponse.json(
      { ok: false, error: 'Could not send verification email. Check SMTP settings.' },
      { status: 502 },
    );
  }
}
