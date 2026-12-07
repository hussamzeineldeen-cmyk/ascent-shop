'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Lock, LogOut, RefreshCw, ShieldCheck } from 'lucide-react';
import { formatMinorMoney } from '../lib/pricing/index';
import type { VerifiedAdminOverview } from '../lib/admin-auth';

type ProductionStatus = 'pending_render' | 'ready' | 'approved' | 'rejected';

export function AdminPanel() {
  const [checking, setChecking] = useState(true);
  const [overview, setOverview] = useState<VerifiedAdminOverview | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [iqdPerUsd, setIqdPerUsd] = useState('1310');
  const [iqdRoundingStep, setIqdRoundingStep] = useState('250');
  const [savingRate, setSavingRate] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);

  const loadSession = async () => {
    setChecking(true);
    try {
      const res = await fetch('/api/ascent/admin/session', { cache: 'no-store' });
      if (!res.ok) {
        setOverview(null);
        return;
      }
      const data = (await res.json()) as { authenticated?: boolean } & VerifiedAdminOverview;
      if (data.authenticated && data.owner) {
        setOverview({
          owner: data.owner,
          exchangeRate: data.exchangeRate,
          orders: data.orders,
        });
        setIqdPerUsd(String(data.exchangeRate.iqd_per_usd));
        setIqdRoundingStep(String(data.exchangeRate.iqd_rounding_step));
      } else {
        setOverview(null);
      }
    } catch {
      setOverview(null);
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    void loadSession();
  }, []);

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAuthError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/ascent/admin/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      } & Partial<VerifiedAdminOverview>;
      if (!res.ok || !data.ok || !data.owner) {
        setAuthError(data.error || 'Access denied.');
        return;
      }
      setOverview({
        owner: data.owner,
        exchangeRate: data.exchangeRate!,
        orders: data.orders ?? [],
      });
      setIqdPerUsd(String(data.exchangeRate?.iqd_per_usd ?? 1310));
      setIqdRoundingStep(String(data.exchangeRate?.iqd_rounding_step ?? 250));
      setPassword('');
    } catch {
      setAuthError('Unable to reach authentication service.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/ascent/admin/session', { method: 'DELETE' });
    setOverview(null);
    setPassword('');
    setActionNotice(null);
  };

  const handleSaveRate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSavingRate(true);
    setActionNotice(null);
    try {
      const res = await fetch('/api/ascent/admin/exchange-rate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          iqdPerUsd: Number(iqdPerUsd),
          iqdRoundingStep: Number(iqdRoundingStep),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setActionNotice(data.error || 'Could not update exchange rate.');
        return;
      }
      setActionNotice('Exchange rate updated.');
      await loadSession();
    } finally {
      setSavingRate(false);
    }
  };

  const handleStatusChange = async (snapshotId: string, productionStatus: ProductionStatus) => {
    setUpdatingOrderId(snapshotId);
    setActionNotice(null);
    try {
      const res = await fetch(`/api/ascent/admin/orders/${encodeURIComponent(snapshotId)}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productionStatus }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setActionNotice(data.error || 'Could not update status.');
        return;
      }
      setOverview((prev) =>
        prev
          ? {
              ...prev,
              orders: prev.orders.map((o) =>
                o.id === snapshotId ? { ...o, production_status: productionStatus } : o,
              ),
            }
          : prev,
      );
      setActionNotice('Order production status updated.');
    } finally {
      setUpdatingOrderId(null);
    }
  };

  if (checking) {
    return (
      <div className="mx-auto mt-10 max-w-md rounded-2xl border border-purple-500/25 bg-[#0E1122] p-8 text-center text-slate-300">
        Verifying owner profileâ€¦
      </div>
    );
  }

  if (!overview) {
    return (
      <div className="mx-auto mt-10 max-w-md rounded-2xl border border-purple-500/30 bg-[#0E1122] p-6 sm:p-8 shadow-[0_0_32px_rgba(139,92,246,0.18)] text-start">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-sky-400/40 bg-violet-500/20 text-sky-300">
            <Lock className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sky-400">
              Owner Access Only
            </p>
            <h2 className="font-display text-2xl font-semibold text-white">Ascent Admin Sign In</h2>
          </div>
        </div>

        <p className="mt-4 text-sm text-slate-300">
          Restricted to the verified store owner profile in Medusa / PostgreSQL.
        </p>

        <form onSubmit={handleLogin} className="mt-6 space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-slate-300">Owner Email</span>
            <input
              type="email"
              required
              autoComplete="email"
              placeholder="zeineldeenfouad@gmail.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-purple-500/30 bg-[#070812] px-3.5 py-2.5 text-sm text-white"
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-slate-300">Password</span>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-purple-500/30 bg-[#070812] px-3.5 py-2.5 text-sm text-white"
            />
          </label>

          {authError && (
            <p
              role="alert"
              className="rounded-xl border border-rose-500/40 bg-rose-950/50 p-3 text-sm text-rose-200"
            >
              {authError}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-full bg-gradient-to-r from-violet-600 via-purple-600 to-sky-500 px-5 py-3 text-sm font-semibold text-white shadow-[0_0_24px_rgba(139,92,246,0.45)] hover:brightness-110 disabled:opacity-50 cursor-pointer"
          >
            {submitting ? 'Verifying profileâ€¦' : 'Sign In as Owner'}
          </button>
        </form>
      </div>
    );
  }

  const pendingCount = overview.orders.filter((o) => o.production_status === 'pending_render').length;

  return (
    <div className="mt-8 space-y-6 text-start">
      {/* Owner Verified Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-purple-500/30 bg-[#0E1122] p-5">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-400/40 bg-sky-500/15 text-sky-300">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-sky-400">
              Verified Owner Profile
            </p>
            <p className="text-sm font-semibold text-white">
              {overview.owner.email}{' '}
              <span className="ms-2 font-mono text-xs text-slate-400">({overview.owner.id})</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadSession()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-purple-500/30 bg-[#070812] px-3 py-2 text-xs font-medium text-slate-200 hover:border-sky-400 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
          <a
            href="http://localhost:9000/app"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center rounded-lg border border-sky-400/40 bg-sky-500/15 px-3 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-500/25"
          >
            Open Medusa Admin
          </a>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-950/40 px-3 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-950/70 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {/* KPI Cards + Exchange Rate */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-purple-500/25 bg-[#0E1122] p-5">
          <p className="text-xs uppercase tracking-[0.16em] text-violet-400">Total Custom Orders</p>
          <p className="mt-2 font-display text-4xl font-semibold text-white">
            {overview.orders.length}
          </p>
          <p className="mt-1 text-xs text-slate-400">{pendingCount} pending render</p>
        </div>

        <div className="rounded-2xl border border-purple-500/25 bg-[#0E1122] p-5">
          <p className="text-xs uppercase tracking-[0.16em] text-sky-400">Active USD / IQD Rate</p>
          <p className="mt-2 font-mono-tabular text-3xl font-bold text-white">
            1 USD = {overview.exchangeRate.iqd_per_usd.toLocaleString()} IQD
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Rounding step: {overview.exchangeRate.iqd_rounding_step} IQD
          </p>
        </div>

        <form
          onSubmit={handleSaveRate}
          className="rounded-2xl border border-purple-500/25 bg-[#0E1122] p-5 space-y-3"
        >
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-sky-400">
            Update Exchange Rate
          </p>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min={100}
              max={100000}
              value={iqdPerUsd}
              onChange={(e) => setIqdPerUsd(e.target.value)}
              aria-label="IQD per USD"
              className="rounded-lg border border-purple-500/30 bg-[#070812] px-3 py-2 text-sm text-white"
            />
            <input
              type="number"
              min={1}
              max={5000}
              value={iqdRoundingStep}
              onChange={(e) => setIqdRoundingStep(e.target.value)}
              aria-label="IQD rounding step"
              className="rounded-lg border border-purple-500/30 bg-[#070812] px-3 py-2 text-sm text-white"
            />
          </div>
          <button
            type="submit"
            disabled={savingRate}
            className="w-full rounded-full bg-gradient-to-r from-violet-600 to-sky-500 px-4 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-50 cursor-pointer"
          >
            {savingRate ? 'Savingâ€¦' : 'Save Active Rate'}
          </button>
        </form>
      </div>

      {actionNotice && (
        <p className="rounded-xl border border-sky-400/35 bg-sky-500/10 px-4 py-2.5 text-sm text-sky-200">
          {actionNotice}
        </p>
      )}

      {/* Orders & Design Snapshots */}
      <div className="overflow-hidden rounded-2xl border border-purple-500/25 bg-[#0E1122]">
        <div className="border-b border-purple-500/20 px-5 py-4">
          <h2 className="font-display text-2xl font-semibold text-white">
            Customized Orders & Immutable Snapshots
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-start text-sm">
            <thead className="border-b border-purple-500/20 bg-[#070812] text-xs uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-3">Order</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Piece & Layers</th>
                <th className="px-4 py-3">Total</th>
                <th className="px-4 py-3">Production Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-purple-500/15">
              {overview.orders.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                    No customized orders recorded yet.
                  </td>
                </tr>
              ) : (
                overview.orders.map((order) => {
                  const v = order.variant_snapshot ?? {};
                  const c = v.customer ?? {};
                  const totalMinor =
                    order.pricing_snapshot?.totalMinor ??
                    order.pricing_snapshot?.lineSubtotalMinor ??
                    0;
                  return (
                    <tr key={order.id} className="hover:bg-purple-500/5">
                      <td className="px-4 py-3 align-top">
                        <p className="font-mono text-xs font-semibold text-sky-300">
                          {order.medusa_order_id}
                        </p>
                        <p className="mt-1 text-xs text-slate-400">
                          {new Date(order.created_at).toLocaleString()}
                        </p>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <p className="font-medium text-white">{c.name || 'â€”'}</p>
                        <p className="text-xs text-slate-400">{c.phone || c.email || 'â€”'}</p>
                        <p className="text-xs text-slate-400">
                          {[c.governorate, c.city].filter(Boolean).join(', ')}
                        </p>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <p className="font-medium text-white">
                          {v.garment || order.garment_template_id} Â· {v.color || 'black'} Â·{' '}
                          {v.size || 'M'} Ã— {v.quantity ?? 1}
                        </p>
                        <p className="mt-1 text-xs text-slate-300">
                          {(order.layers_snapshot ?? [])
                            .map((l) => `${l.side ?? 'front'}: ${l.label || l.kind || 'layer'}`)
                            .join(' | ') || 'No layers'}
                        </p>
                      </td>
                      <td className="px-4 py-3 align-top font-mono-tabular font-semibold text-sky-300">
                        {formatMinorMoney(totalMinor, order.currency_code)}
                      </td>
                      <td className="px-4 py-3 align-top">
                        <select
                          aria-label={`Status for ${order.medusa_order_id}`}
                          disabled={updatingOrderId === order.id}
                          value={order.production_status}
                          onChange={(e) =>
                            void handleStatusChange(order.id, e.target.value as ProductionStatus)
                          }
                          className="rounded-lg border border-purple-500/35 bg-[#070812] px-2.5 py-1.5 text-xs font-medium text-white"
                        >
                          <option value="pending_render">pending_render</option>
                          <option value="ready">ready</option>
                          <option value="approved">approved</option>
                          <option value="rejected">rejected</option>
                        </select>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
