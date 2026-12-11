'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, KeyRound, Mail, RotateCw, ShieldCheck, Sparkles } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRouter } from '../i18n/navigation';

export function EmailVerificationGate() {
  const t = useTranslations('auth');
  const router = useRouter();

  const [authMode, setAuthMode] = useState<'create' | 'login'>('create');
  const [fullName, setFullName] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [deliveryMode, setDeliveryMode] = useState<'smtp' | 'resend' | 'dev_preview' | null>(null);
  const [devCode, setDevCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const requestCode = async (targetEmail: string) => {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/ascent/auth/send-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: targetEmail }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        email?: string;
        deliveryMode?: 'smtp' | 'resend' | 'dev_preview';
        devCode?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error || t('sendError'));
        return;
      }
      if (data.email) setEmail(data.email);
      setDeliveryMode(data.deliveryMode ?? null);
      setDevCode(data.devCode ?? null);
      setCooldown(30);
      setStep('code');
    } catch {
      setError(t('sendError'));
    } finally {
      setLoading(false);
    }
  };

  const handleSendCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await requestCode(email);
  };

  const handleVerifyCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/ascent/auth/verify-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error || t('verifyError'));
        return;
      }
      router.refresh();
    } catch {
      setError(t('verifyError'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="relative mx-auto my-12 max-w-md overflow-hidden rounded-3xl border border-purple-500/30 bg-[#0E1122]/95 p-6 sm:p-8 text-start shadow-[0_0_40px_rgba(139,92,246,0.22)]">
      <div className="absolute -end-16 -top-16 h-44 w-44 rounded-full bg-purple-600/20 blur-3xl" />
      <div className="absolute -start-16 -bottom-16 h-44 w-44 rounded-full bg-sky-500/20 blur-3xl" />

      <div className="relative">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-sky-400/40 bg-violet-500/20 text-sky-300">
            {step === 'email' ? <Mail className="h-5 w-5" /> : <KeyRound className="h-5 w-5" />}
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-400">
              {t('eyebrow')}
            </p>
            <h1 className="font-display text-3xl font-semibold text-white">{t('title')}</h1>
          </div>
        </div>

        <p className="mt-4 text-sm leading-6 text-slate-300">
          {step === 'email' ? t('emailSubtitle') : t('codeSubtitle', { email })}
        </p>

        {step === 'email' && (
          <div className="mt-5 grid grid-cols-2 gap-1.5 rounded-2xl border border-purple-500/25 bg-[#070812] p-1">
            {(['create', 'login'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                aria-pressed={authMode === mode}
                onClick={() => setAuthMode(mode)}
                className={`rounded-xl py-2 text-xs font-semibold uppercase tracking-[0.12em] transition cursor-pointer ${
                  authMode === mode
                    ? 'bg-gradient-to-r from-violet-600 to-sky-500 text-white shadow-[0_0_16px_rgba(56,189,248,0.35)]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {mode === 'create' ? t('createTab') : t('loginTab')}
              </button>
            ))}
          </div>
        )}

        {step === 'email' ? (
          <form onSubmit={handleSendCode} className="mt-5 space-y-4">
            {authMode === 'create' && (
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-slate-300">
                  {t('fullNameLabel')}
                </span>
                <input
                  type="text"
                  required
                  autoComplete="name"
                  placeholder={t('fullNamePlaceholder')}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-xl border border-purple-500/30 bg-[#070812] px-3.5 py-3 text-sm text-white placeholder:text-slate-500"
                />
              </label>
            )}
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-slate-300">
                {t('emailLabel')}
              </span>
              <input
                type="email"
                required
                autoComplete="email"
                placeholder="you@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-purple-500/30 bg-[#070812] px-3.5 py-3 text-sm text-white placeholder:text-slate-500"
              />
            </label>

            {error && (
              <p
                role="alert"
                className="rounded-xl border border-rose-500/40 bg-rose-950/50 p-3 text-sm text-rose-200"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-violet-600 via-purple-600 to-sky-500 px-5 py-3 text-sm font-semibold text-white shadow-[0_0_24px_rgba(139,92,246,0.45)] hover:brightness-110 disabled:opacity-50 cursor-pointer"
            >
              <span>{loading ? t('sendingCode') : t('sendCode')}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyCode} className="mt-6 space-y-4">
            {deliveryMode === 'dev_preview' && devCode ? (
              <div className="rounded-xl border border-sky-400/40 bg-sky-500/10 p-3 text-xs text-sky-200">
                <p className="font-semibold">{t('devPreviewTitle')}</p>
                <p className="mt-1 font-mono text-base font-bold tracking-widest text-white">
                  {devCode}
                </p>
              </div>
            ) : (
              <div className="flex items-center gap-2 rounded-xl border border-purple-500/30 bg-violet-500/10 p-3 text-xs text-violet-200">
                <ShieldCheck className="h-4 w-4 shrink-0 text-sky-300" />
                <span>{t('codeSentNotice')}</span>
              </div>
            )}

            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-slate-300">
                {t('codeLabel')}
              </span>
              <input
                type="text"
                inputMode="numeric"
                pattern="\d{6}"
                maxLength={6}
                required
                placeholder="123456"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="w-full rounded-xl border border-purple-500/30 bg-[#070812] px-3.5 py-3 text-center font-mono text-xl font-bold tracking-[0.4em] text-sky-300"
              />
            </label>

            {error && (
              <p
                role="alert"
                className="rounded-xl border border-rose-500/40 bg-rose-950/50 p-3 text-sm text-rose-200"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading || code.length !== 6}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-violet-600 via-purple-600 to-sky-500 px-5 py-3 text-sm font-semibold text-white shadow-[0_0_24px_rgba(139,92,246,0.45)] hover:brightness-110 disabled:opacity-50 cursor-pointer"
            >
              <span>{loading ? t('verifying') : t('verifyAndEnter')}</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                disabled={loading || cooldown > 0}
                onClick={() => void requestCode(email)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-300 hover:text-white disabled:opacity-50 cursor-pointer"
              >
                <RotateCw className="h-3.5 w-3.5" />
                <span>{cooldown > 0 ? `${cooldown}s` : t('sendCode')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setStep('email');
                  setCode('');
                  setError(null);
                  setDevCode(null);
                }}
                className="text-xs font-medium text-slate-400 hover:text-sky-300 cursor-pointer"
              >
                {t('changeEmail')}
              </button>
            </div>
            <p className="flex items-center justify-center gap-1.5 pt-2 text-[11px] text-slate-500">
              <Sparkles className="h-3 w-3 text-violet-400" />
              <span>103+ Designs · Interactive 3D · Iraq COD</span>
            </p>
          </form>
        )}
      </div>
    </section>
  );
}
