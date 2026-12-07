import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { Redis } from '@upstash/redis';
import nodemailer from 'nodemailer';

export const CUSTOMER_SESSION_COOKIE = 'ascent_customer_session';
const OTP_TTL_SECONDS = 600;
const RESEND_COOLDOWN_MS = 30_000;
const MAX_ATTEMPTS = 5;

interface StoredOtpRecord {
  codeHash: string;
  attempts: number;
  createdAt: number;
}

const memoryOtpStore = new Map<string, { record: StoredOtpRecord; expiresAt: number }>();

let redisClient: Redis | null = null;
function getRedis(): Redis | null {
  if (redisClient) return redisClient;
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!url || !token) return null;
  redisClient = new Redis({ url, token });
  return redisClient;
}

function getSessionSecret(): string {
  return (
    process.env.CUSTOMER_SESSION_SECRET ||
    process.env.JWT_SECRET ||
    'ascent-local-customer-session-secret-change-in-prod'
  );
}

export function normalizeAndValidateEmail(raw: string): string | null {
  const email = raw.trim().toLowerCase();
  if (!email || email.length > 254) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return null;
  return email;
}

function hashOtp(email: string, code: string): string {
  return crypto
    .createHmac('sha256', getSessionSecret())
    .update(`${email}:${code}`)
    .digest('hex');
}

function otpKey(email: string): string {
  return `ascent:email_otp:${email}`;
}

async function readOtpRecord(email: string): Promise<StoredOtpRecord | null> {
  const redis = getRedis();
  if (redis) {
    try {
      const data = await redis.get<StoredOtpRecord>(otpKey(email));
      if (data && typeof data.codeHash === 'string') return data;
    } catch {
      // Fallback to in-memory store if Upstash is temporarily unreachable
    }
  }
  const entry = memoryOtpStore.get(email);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    memoryOtpStore.delete(email);
    return null;
  }
  return entry.record;
}

async function writeOtpRecord(email: string, record: StoredOtpRecord): Promise<void> {
  const redis = getRedis();
  if (redis) {
    try {
      await redis.set(otpKey(email), record, { ex: OTP_TTL_SECONDS });
      return;
    } catch {
      // Fallback to in-memory store
    }
  }
  memoryOtpStore.set(email, {
    record,
    expiresAt: Date.now() + OTP_TTL_SECONDS * 1000,
  });
}

async function deleteOtpRecord(email: string): Promise<void> {
  const redis = getRedis();
  if (redis) {
    try {
      await redis.del(otpKey(email));
    } catch {
      // Ignore cleanup error
    }
  }
  memoryOtpStore.delete(email);
}

export async function issueAndSendVerificationCode(email: string): Promise<{
  ok: true;
  deliveryMode: 'smtp' | 'resend' | 'dev_preview';
  devCode?: string;
}> {
  const existing = await readOtpRecord(email);
  if (existing && Date.now() - existing.createdAt < RESEND_COOLDOWN_MS) {
    throw new Error('COOLDOWN');
  }

  const code = String(crypto.randomInt(100000, 999999));
  const record: StoredOtpRecord = {
    codeHash: hashOtp(email, code),
    attempts: 0,
    createdAt: Date.now(),
  };

  const resendKey = process.env.RESEND_API_KEY?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();
  const smtpHost = process.env.SMTP_HOST?.trim() || 'smtp.gmail.com';
  const smtpPort = Number(process.env.SMTP_PORT || 465);
  const fromAddress = process.env.SMTP_FROM?.trim() || smtpUser || 'Ascent Shop <no-reply@ascent.shop>';

  const subject = 'Your Ascent Shop verification code';
  const text = `Your Ascent Shop verification code is: ${code}\n\nThis code expires in 10 minutes.`;
  const html = `<div style="font-family:sans-serif;background:#070812;color:#F8FAFC;padding:28px;border-radius:12px;">
    <h2 style="margin:0 0 12px;color:#A78BFA;">Ascent Shop Verification</h2>
    <p style="margin:0 0 16px;color:#CBD5E1;">Enter this 6-digit code to verify your email and enter the studio:</p>
    <div style="font-size:32px;font-weight:700;letter-spacing:8px;color:#38BDF8;padding:12px 18px;background:#0E1122;border:1px solid #7C3AED;border-radius:10px;display:inline-block;">${code}</div>
    <p style="margin:16px 0 0;font-size:12px;color:#94A3B8;">This code expires in 10 minutes.</p>
  </div>`;

  if (resendKey) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from: fromAddress, to: [email], subject, text, html }),
    });
    if (!res.ok) {
      throw new Error('EMAIL_SEND_FAILED');
    }
    await writeOtpRecord(email, record);
    return { ok: true, deliveryMode: 'resend' };
  }

  if (smtpUser && smtpPass) {
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpPort === 465,
      auth: { user: smtpUser, pass: smtpPass },
    });
    await transporter.sendMail({
      from: fromAddress,
      to: email,
      subject,
      text,
      html,
    });
    await writeOtpRecord(email, record);
    return { ok: true, deliveryMode: 'smtp' };
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error('EMAIL_NOT_CONFIGURED');
  }

  await writeOtpRecord(email, record);
  console.info(`[ascent/email-otp] Dev verification code for ${email}: ${code}`);
  return { ok: true, deliveryMode: 'dev_preview', devCode: code };
}

export async function verifySubmittedCode(
  email: string,
  submittedCode: string,
): Promise<{ ok: true } | { ok: false; reason: 'expired' | 'locked' | 'invalid' }> {
  const cleanCode = submittedCode.replace(/\s+/g, '');
  if (!/^\d{6}$/.test(cleanCode)) {
    return { ok: false, reason: 'invalid' };
  }

  const record = await readOtpRecord(email);
  if (!record) {
    return { ok: false, reason: 'expired' };
  }
  if (record.attempts >= MAX_ATTEMPTS) {
    await deleteOtpRecord(email);
    return { ok: false, reason: 'locked' };
  }

  const expectedBuf = Buffer.from(record.codeHash, 'hex');
  const actualBuf = Buffer.from(hashOtp(email, cleanCode), 'hex');
  const match =
    expectedBuf.length === actualBuf.length && crypto.timingSafeEqual(expectedBuf, actualBuf);

  if (!match) {
    await writeOtpRecord(email, { ...record, attempts: record.attempts + 1 });
    return { ok: false, reason: 'invalid' };
  }

  await deleteOtpRecord(email);
  return { ok: true };
}

export function createCustomerSessionToken(email: string): string {
  const payload = Buffer.from(
    JSON.stringify({ email, verifiedAt: Date.now() }),
    'utf8',
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyCustomerSessionToken(token: string): { email: string } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      email?: string;
    };
    const email = parsed.email ? normalizeAndValidateEmail(parsed.email) : null;
    return email ? { email } : null;
  } catch {
    return null;
  }
}

export async function getVerifiedCustomerSession(): Promise<{ email: string } | null> {
  const store = await cookies();
  const token = store.get(CUSTOMER_SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifyCustomerSessionToken(token);
}
