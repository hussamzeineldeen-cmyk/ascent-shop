import { NextResponse } from 'next/server';
import {
  CUSTOMER_SESSION_COOKIE,
  getVerifiedCustomerSession,
} from '../../../../../lib/email-otp';

export async function GET() {
  const session = await getVerifiedCustomerSession();
  if (!session) {
    return NextResponse.json({ ok: false, authenticated: false }, { status: 401 });
  }
  return NextResponse.json({ ok: true, authenticated: true, email: session.email });
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true, authenticated: false });
  res.cookies.delete(CUSTOMER_SESSION_COOKIE);
  return res;
}
