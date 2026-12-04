import { useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  LogOut,
  Mail,
  Package,
  Phone,
  ShieldCheck,
  Store,
  User,
  X,
} from 'lucide-react';
import { validatePhoneNumber } from '../lib/firebase';
import {
  APP_OWNER_EMAIL,
  type EmailMessage,
  type Gender,
  type OrderRecord,
  type OrderStatus,
  type UserAccount,
} from '../types/studio';

export type AccountTab = 'inbox' | 'orders' | 'owner' | 'profile';

interface AccountModalProps {
  open: boolean;
  initialMode?: 'register' | 'login';
  initialTab?: AccountTab;
  prefillEmail?: string;
  account: UserAccount | null;
  preferredGender: Gender;
  inbox: EmailMessage[];
  orders: OrderRecord[];
  allCustomerOrders: OrderRecord[];
  onClose: () => void;
  onCreateAccount: (params: {
    displayName: string;
    email: string;
    password: string;
    gender: Gender;
    phone?: string;
    phoneVerified?: boolean;
  }) => Promise<{ ok: boolean; notice?: string; error?: string }>;
  onSignIn: (
    email: string,
    password: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  onGoogleSignIn: () => Promise<{ ok: boolean; error?: string }>;
  onUpdateGender: (gender: Gender) => void;
  onUpdatePhone: (phone: string, phoneVerified: boolean) => void;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  onRefreshOwnerOrders: () => Promise<void>;
  onSignOut: () => void;
}

export function AccountModal({
  open,
  initialMode = 'register',
  initialTab = 'orders',
  prefillEmail = '',
  account,
  preferredGender,
  inbox,
  orders,
  allCustomerOrders,
  onClose,
  onCreateAccount,
  onSignIn,
  onGoogleSignIn,
  onUpdateGender,
  onUpdatePhone,
  onUpdateOrderStatus,
  onRefreshOwnerOrders,
  onSignOut,
}: AccountModalProps) {
  const [authTab, setAuthTab] = useState<'register' | 'login'>(initialMode);
  const [accountTab, setAccountTab] = useState<AccountTab>(initialTab);

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState(prefillEmail);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const gender: Gender = preferredGender;
  void onUpdateGender;

  // Direct real phone number state (no SMS verification code required)
  const [phoneInput, setPhoneInput] = useState(account?.phone || '');
  const [phoneStatusMsg, setPhoneStatusMsg] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [phoneVerified, setPhoneVerified] = useState(Boolean(account?.phoneVerified));

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  const isAppOwner = account?.email.toLowerCase() === APP_OWNER_EMAIL;

  useEffect(() => {
    if (open) {
      setAuthTab(initialMode);
      if (prefillEmail) setEmail(prefillEmail);
      if (account?.email.toLowerCase() === APP_OWNER_EMAIL && initialTab === 'owner') {
        setAccountTab('owner');
        void onRefreshOwnerOrders();
      } else {
        setAccountTab(initialTab);
      }
      setErrorMsg(null);
      setPhoneInput(account?.phone || '');
      setPhoneVerified(Boolean(account?.phoneVerified));
      setPhoneStatusMsg(null);
      setPhoneError(null);
    }
  }, [open, initialMode, initialTab, prefillEmail, account?.email, account?.phone, account?.phoneVerified, onRefreshOwnerOrders]);

  if (!open) return null;

  const handleSaveProfilePhone = () => {
    setPhoneError(null);
    setPhoneStatusMsg(null);
    const check = validatePhoneNumber(phoneInput);
    if (!check.valid) {
      setPhoneVerified(false);
      setPhoneError(check.error || 'The phone number does not exist.');
      return;
    }
    setPhoneInput(check.formatted || check.normalized);
    setPhoneVerified(true);
    setPhoneStatusMsg(`Saved real phone: ${check.formatted || check.normalized}`);
    if (account) {
      onUpdatePhone(check.normalized, true);
    }
  };

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNoticeMsg(null);

    const cleanName = displayName.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (cleanName.length < 2) {
      setErrorMsg('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match. Re-enter both fields identically.');
      return;
    }
    let validatedPhone: string | undefined;
    let isRealPhone = false;
    if (phoneInput.trim()) {
      const check = validatePhoneNumber(phoneInput);
      if (!check.valid) {
        const msg = check.error || 'The phone number does not exist.';
        setPhoneError(msg);
        setErrorMsg(msg);
        return;
      }
      validatedPhone = check.normalized;
      isRealPhone = true;
    }

    setSubmitting(true);
    const res = await onCreateAccount({
      displayName: cleanName,
      email: cleanEmail,
      password,
      gender,
      phone: validatedPhone,
      phoneVerified: isRealPhone,
    });
    setSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'Could not create account.');
    } else {
      setNoticeMsg(res.notice || 'Account created and welcome email sent.');
      setAccountTab(cleanEmail === APP_OWNER_EMAIL ? 'owner' : 'inbox');
      setPassword('');
      setConfirmPassword('');
    }
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNoticeMsg(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    const res = await onSignIn(cleanEmail, password);
    setSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'Incorrect email or password.');
    } else {
      setPassword('');
      setNoticeMsg('Signed in successfully.');
      if (cleanEmail === APP_OWNER_EMAIL) {
        setAccountTab('owner');
        void onRefreshOwnerOrders();
      }
    }
  };

  const ownerRevenue = allCustomerOrders.reduce((sum, o) => sum + o.totalAmount, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 p-0 sm:p-4">
      <div className="w-full max-w-2xl bg-[#16181F] text-[#F5F5F0] border-t sm:border border-[#2C303D] rounded-t-2xl sm:rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] sm:max-h-[90vh]">
        <div className="px-4 sm:px-6 py-4 border-b border-[#262934] flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold">
              {account
                ? isAppOwner
                  ? 'Ascent Shop · Owner Portal'
                  : 'Ascent Shop Account'
                : 'Create Account or Log In'}
            </h2>
            <p className="text-xs text-[#8F93A2]">
              {account
                ? account.email
                : 'Create an account, sign in, or log in as store owner'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2.5 min-w-[40px] min-h-[40px] flex items-center justify-center text-[#8F93A2] hover:text-[#F5F5F0] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {!account ? (
            <div className="space-y-5 max-w-md mx-auto">
              <div className="flex p-1 bg-[#0D0E12] border border-[#262934] rounded-lg">
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('register');
                    setErrorMsg(null);
                  }}
                  className={`flex-1 py-2 text-xs font-semibold rounded-md cursor-pointer ${
                    authTab === 'register'
                      ? 'bg-[#2563EB] text-white'
                      : 'text-[#8F93A2] hover:text-[#F5F5F0]'
                  }`}
                >
                  Create Account
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('login');
                    setErrorMsg(null);
                  }}
                  className={`flex-1 py-2 text-xs font-semibold rounded-md cursor-pointer ${
                    authTab === 'login'
                      ? 'bg-[#2563EB] text-white'
                      : 'text-[#8F93A2] hover:text-[#F5F5F0]'
                  }`}
                >
                  Log In
                </button>
              </div>

              {errorMsg && (
                <div className="p-3 text-xs bg-red-950/60 border border-red-800/70 text-red-300 rounded-lg">
                  {errorMsg}
                </div>
              )}

              {authTab === 'register' ? (
                <form onSubmit={handleRegister} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#C9CDD8] mb-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Alex Mercer"
                      className="w-full px-3.5 py-2.5 text-base sm:text-sm bg-[#0D0E12] text-[#F5F5F0] border border-[#2C303D] rounded-lg focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#C9CDD8] mb-1">
                      Email Address
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full px-3.5 py-2.5 text-base sm:text-sm bg-[#0D0E12] text-[#F5F5F0] border border-[#2C303D] rounded-lg focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>

                  {/* Direct Real Phone Input (no SMS OTP code) */}
                  <div className="space-y-2 p-3.5 bg-[#0D0E12] border border-[#262934] rounded-lg">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-[#C9CDD8]">
                        Real Phone Number (Optional)
                      </label>
                      {phoneVerified && (
                        <span className="text-[11px] font-semibold text-emerald-400 inline-flex items-center gap-1">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Valid Number
                        </span>
                      )}
                    </div>

                    <input
                      type="tel"
                      value={phoneInput}
                      onChange={(e) => {
                        setPhoneInput(e.target.value);
                        setPhoneVerified(false);
                        setPhoneError(null);
                        setPhoneStatusMsg(null);
                      }}
                      onBlur={() => {
                        if (!phoneInput.trim()) return;
                        const check = validatePhoneNumber(phoneInput);
                        if (!check.valid) {
                          setPhoneVerified(false);
                          setPhoneError(check.error || 'The phone number does not exist.');
                        } else {
                          setPhoneVerified(true);
                          setPhoneError(null);
                          setPhoneInput(check.formatted || check.normalized);
                        }
                      }}
                      placeholder="+964 750 829 2450"
                      className="w-full px-3 py-2 text-sm bg-[#16181F] text-[#F5F5F0] border border-[#2C303D] rounded-lg focus:outline-none focus:border-[#2563EB]"
                    />

                    {phoneError && (
                      <p className="text-xs text-red-400 font-medium">{phoneError}</p>
                    )}

                    {phoneStatusMsg && !phoneError && (
                      <p className="text-xs text-emerald-400">{phoneStatusMsg}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#C9CDD8] mb-1">
                      Password
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimum 6 characters"
                        className="w-full px-3.5 py-2.5 pr-10 text-sm bg-[#0D0E12] text-[#F5F5F0] border border-[#2C303D] rounded-lg focus:outline-none focus:border-[#2563EB]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8F93A2] hover:text-[#F5F5F0] cursor-pointer"
                        aria-label="Toggle password visibility"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#C9CDD8] mb-1">
                      Confirm Password
                    </label>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full px-3.5 py-2.5 text-base sm:text-sm bg-[#0D0E12] text-[#F5F5F0] border border-[#2C303D] rounded-lg focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-2.5 text-sm font-semibold bg-[#2563EB] text-white rounded-lg hover:bg-[#1D4ED8] disabled:opacity-60 cursor-pointer"
                  >
                    {submitting ? 'Creating Account...' : 'Create Account & Get Welcome Email'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#C9CDD8] mb-1">
                      Email Address
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full px-3.5 py-2.5 text-base sm:text-sm bg-[#0D0E12] text-[#F5F5F0] border border-[#2C303D] rounded-lg focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#C9CDD8] mb-1">
                      Password
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Your exact password"
                        className="w-full px-3.5 py-2.5 pr-10 text-sm bg-[#0D0E12] text-[#F5F5F0] border border-[#2C303D] rounded-lg focus:outline-none focus:border-[#2563EB]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8F93A2] hover:text-[#F5F5F0] cursor-pointer"
                        aria-label="Toggle password visibility"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-2.5 text-sm font-semibold bg-[#2563EB] text-white rounded-lg hover:bg-[#1D4ED8] disabled:opacity-60 cursor-pointer"
                  >
                    {submitting ? 'Verifying...' : 'Log In'}
                  </button>
                </form>
              )}

              <div className="pt-3 border-t border-[#262934]">
                <button
                  type="button"
                  onClick={async () => {
                    setErrorMsg(null);
                    const res = await onGoogleSignIn();
                    if (!res.ok) setErrorMsg(res.error || 'Google sign-in failed.');
                  }}
                  className="w-full py-2.5 text-sm font-medium bg-[#0D0E12] text-[#F5F5F0] border border-[#2C303D] rounded-lg hover:border-[#F5F5F0] cursor-pointer"
                >
                  Continue with Google
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {noticeMsg && (
                <div className="p-3 text-xs bg-emerald-950/60 border border-emerald-700/70 text-emerald-200 rounded-lg flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
                  <span>{noticeMsg}</span>
                </div>
              )}

              <div className="flex p-1 bg-[#0D0E12] border border-[#262934] rounded-lg">
                {isAppOwner && (
                  <button
                    type="button"
                    onClick={() => {
                      setAccountTab('owner');
                      void onRefreshOwnerOrders();
                    }}
                    className={`flex-1 py-1.5 text-xs font-semibold rounded-md inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                      accountTab === 'owner'
                        ? 'bg-[#F59E0B] text-[#0D0E12]'
                        : 'text-[#F59E0B] hover:text-amber-300'
                    }`}
                  >
                    <Store className="w-3.5 h-3.5" />
                    Customer Orders ({allCustomerOrders.length})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setAccountTab('orders')}
                  className={`flex-1 py-1.5 text-xs font-semibold rounded-md inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                    accountTab === 'orders'
                      ? 'bg-[#2563EB] text-white'
                      : 'text-[#8F93A2] hover:text-[#F5F5F0]'
                  }`}
                >
                  <Package className="w-3.5 h-3.5" />
                  My Orders ({orders.length})
                </button>
                <button
                  type="button"
                  onClick={() => setAccountTab('inbox')}
                  className={`flex-1 py-1.5 text-xs font-semibold rounded-md inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                    accountTab === 'inbox'
                      ? 'bg-[#2563EB] text-white'
                      : 'text-[#8F93A2] hover:text-[#F5F5F0]'
                  }`}
                >
                  <Mail className="w-3.5 h-3.5" />
                  Inbox ({inbox.length})
                </button>
                <button
                  type="button"
                  onClick={() => setAccountTab('profile')}
                  className={`flex-1 py-1.5 text-xs font-semibold rounded-md inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                    accountTab === 'profile'
                      ? 'bg-[#2563EB] text-white'
                      : 'text-[#8F93A2] hover:text-[#F5F5F0]'
                  }`}
                >
                  <User className="w-3.5 h-3.5" />
                  Profile
                </button>
              </div>

              {/* OWNER CUSTOMER ORDERS DASHBOARD (hussamzeineldeen@gmail.com) */}
              {accountTab === 'owner' && isAppOwner && (
                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-3">
                    <div className="bg-[#0D0E12] border border-[#262934] rounded-lg p-3.5">
                      <span className="text-[11px] text-[#8F93A2]">Total Orders</span>
                      <p className="font-mono-tabular text-xl font-bold text-[#F5F5F0] mt-0.5">
                        {allCustomerOrders.length}
                      </p>
                    </div>
                    <div className="bg-[#0D0E12] border border-[#262934] rounded-lg p-3.5">
                      <span className="text-[11px] text-[#8F93A2]">Total Revenue</span>
                      <p className="font-mono-tabular text-xl font-bold text-[#F59E0B] mt-0.5">
                        ${ownerRevenue.toFixed(2)}
                      </p>
                    </div>
                    <div className="bg-[#0D0E12] border border-[#262934] rounded-lg p-3.5">
                      <span className="text-[11px] text-[#8F93A2]">Verified Phones</span>
                      <p className="font-mono-tabular text-xl font-bold text-emerald-400 mt-0.5">
                        {allCustomerOrders.filter((o) => o.phoneVerified).length}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <p className="text-xs text-[#A3A7B5]">
                      Live orders placed across Ascent Shop ({APP_OWNER_EMAIL})
                    </p>
                    <button
                      type="button"
                      onClick={() => void onRefreshOwnerOrders()}
                      className="text-xs font-semibold text-[#60A5FA] hover:underline cursor-pointer"
                    >
                      Refresh Orders
                    </button>
                  </div>

                  {allCustomerOrders.length === 0 ? (
                    <div className="bg-[#0D0E12] border border-[#262934] rounded-xl p-8 text-center text-sm text-[#8F93A2]">
                      No customer orders yet. Whenever a shopper checks out in 3D Studio, their order, phone verification status, and items appear here.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {allCustomerOrders.map((ord) => (
                        <div
                          key={ord.id}
                          className="bg-[#0D0E12] border border-[#2C303D] rounded-xl p-4 space-y-2.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <span className="font-mono-tabular text-xs font-bold text-[#F59E0B]">
                                {ord.orderNumber}
                              </span>
                              <span className="text-xs font-semibold text-[#F5F5F0]">
                                {ord.customerName}
                              </span>
                            </div>

                            <div className="flex items-center gap-2">
                              <select
                                value={ord.status}
                                onChange={(e) =>
                                  void onUpdateOrderStatus(
                                    ord.id,
                                    e.target.value as OrderStatus,
                                  )
                                }
                                className="px-2 py-1 text-xs font-semibold bg-[#16181F] text-[#F5F5F0] border border-[#2C303D] rounded cursor-pointer"
                              >
                                <option value="confirmed">Confirmed</option>
                                <option value="in_production">In Production</option>
                                <option value="shipped">Shipped</option>
                              </select>
                              <span className="font-mono-tabular text-sm font-bold text-[#F5F5F0]">
                                ${ord.totalAmount.toFixed(2)}
                              </span>
                            </div>
                          </div>

                          <p className="text-xs text-[#C9CDD8] leading-relaxed">
                            {ord.itemsSummary}
                          </p>
                          {(ord.basePriceTotal !== undefined || (ord.customizations && ord.customizations.length > 0)) && (
                            <div className="p-2.5 rounded-lg bg-[#141720] border border-[#242836] space-y-1 text-[11px]">
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono-tabular text-[#A3A7B5]">
                                {ord.basePriceTotal !== undefined && (
                                  <span>Base: ${ord.basePriceTotal.toFixed(2)}</span>
                                )}
                                {ord.designsTotal !== undefined && (
                                  <span>Designs: ${ord.designsTotal.toFixed(2)}</span>
                                )}
                                {ord.namesTotal !== undefined && (
                                  <span>Names: ${ord.namesTotal.toFixed(2)}</span>
                                )}
                              </div>
                              {ord.customizations && ord.customizations.length > 0 && (
                                <div className="space-y-0.5 text-[#C9CDD8]">
                                  {ord.customizations.map((c, idx) => (
                                    <div key={`${ord.id}_c_${idx}`} className="flex items-center justify-between gap-2">
                                      <span className="truncate">
                                        {c.kind === 'custom_name' ? 'Name' : 'Design'}: {c.label} ({c.sizeTier.toUpperCase()} · {c.side} · x:{c.x}, y:{c.y})
                                      </span>
                                      <span className="font-mono-tabular text-[#F59E0B] shrink-0">
                                        +${c.price.toFixed(2)}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                          <p className="text-[11px] font-medium text-[#D4AF37]">
                            {ord.paymentMethod === 'credit_card'
                              ? `Paid via ${ord.cardBrand || 'Credit Card'} •••• ${ord.cardLast4 || '0000'}`
                              : 'Cash via WhatsApp (+964 750 829 2450)'}
                          </p>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-[#222530] text-[11px] text-[#8F93A2]">
                            <div>
                              <span className="block text-[#F5F5F0]">{ord.customerEmail}</span>
                              <span>
                                {ord.shippingAddress}, {ord.city}
                              </span>
                            </div>
                            <div className="sm:text-right">
                              <span className="inline-flex items-center gap-1 text-[#F5F5F0] font-mono-tabular">
                                <Phone className="w-3 h-3 text-[#60A5FA]" />
                                {ord.phone}
                                {ord.phoneVerified && (
                                  <span className="text-emerald-400 font-sans font-semibold ml-1">
                                    · Verified ✓
                                  </span>
                                )}
                              </span>
                              <span className="block">
                                {new Date(ord.createdAt).toLocaleString()}
                              </span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {accountTab === 'inbox' && (
                <div className="space-y-3">
                  {inbox.length === 0 ? (
                    <p className="text-sm text-[#8F93A2] py-6 text-center">
                      No emails yet. Create an account or place an order to receive confirmation emails here.
                    </p>
                  ) : (
                    inbox.map((mail) => (
                      <div
                        key={mail.id}
                        className="bg-[#0D0E12] border border-[#262934] rounded-lg p-4 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-bold text-[#F5F5F0]">{mail.subject}</h3>
                          <span className="text-[11px] font-mono-tabular text-[#8F93A2] shrink-0">
                            {new Date(mail.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                        <p className="text-xs text-[#8F93A2]">To: {mail.toEmail}</p>
                        <pre className="text-xs text-[#C9CDD8] whitespace-pre-wrap font-sans leading-relaxed pt-1 border-t border-[#222530]">
                          {mail.body}
                        </pre>
                      </div>
                    ))
                  )}
                </div>
              )}

              {accountTab === 'orders' && (
                <div className="space-y-3">
                  {orders.length === 0 ? (
                    <p className="text-sm text-[#8F93A2] py-6 text-center">
                      No orders placed yet. Customize your cloth in 3D and checkout by Credit Card or Cash via WhatsApp.
                    </p>
                  ) : (
                    orders.map((ord) => (
                      <div
                        key={ord.id}
                        className="bg-[#0D0E12] border border-[#262934] rounded-lg p-4 space-y-1.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono-tabular text-xs font-bold text-[#F5F5F0]">
                            {ord.orderNumber}
                          </span>
                          <span className="text-xs font-semibold text-emerald-400 capitalize">
                            {ord.status.replace('_', ' ')} ·{' '}
                            {ord.paymentMethod === 'credit_card'
                              ? `${ord.cardBrand || 'Card'} •••• ${ord.cardLast4 || '0000'}`
                              : 'Cash · WhatsApp'}
                          </span>
                        </div>
                        <p className="text-xs text-[#C9CDD8]">{ord.itemsSummary}</p>
                        {(ord.basePriceTotal !== undefined || (ord.customizations && ord.customizations.length > 0)) && (
                          <div className="p-2 rounded-lg bg-[#141720] border border-[#242836] space-y-1 text-[11px]">
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono-tabular text-[#A3A7B5]">
                              {ord.basePriceTotal !== undefined && (
                                <span>Base: ${ord.basePriceTotal.toFixed(2)}</span>
                              )}
                              {ord.designsTotal !== undefined && (
                                <span>Designs: ${ord.designsTotal.toFixed(2)}</span>
                              )}
                              {ord.namesTotal !== undefined && (
                                <span>Names: ${ord.namesTotal.toFixed(2)}</span>
                              )}
                            </div>
                            {ord.customizations && ord.customizations.length > 0 && (
                              <div className="space-y-0.5 text-[#C9CDD8]">
                                {ord.customizations.map((c, idx) => (
                                  <div key={`${ord.id}_mc_${idx}`} className="flex items-center justify-between gap-2">
                                    <span className="truncate">
                                      {c.kind === 'custom_name' ? 'Name' : 'Design'}: {c.label} ({c.sizeTier.toUpperCase()} · {c.side})
                                    </span>
                                    <span className="font-mono-tabular text-[#D4AF37] shrink-0">
                                      +${c.price.toFixed(2)}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                        <div className="flex items-center justify-between pt-1 text-xs text-[#8F93A2]">
                          <span>
                            {ord.shippingAddress}, {ord.city} · {ord.phone}
                            {ord.phoneVerified ? ' (Verified)' : ''}
                          </span>
                          <span className="font-mono-tabular font-bold text-[#F5F5F0]">
                            ${ord.totalAmount.toFixed(2)}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {accountTab === 'profile' && (
                <div className="space-y-4">
                  <div className="bg-[#0D0E12] border border-[#262934] rounded-lg p-4 space-y-3 text-sm">
                    <div className="flex justify-between">
                      <span className="text-[#8F93A2]">Name</span>
                      <span className="font-semibold">{account.displayName}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#8F93A2]">Email</span>
                      <span className="font-semibold">{account.email}</span>
                    </div>

                    <div className="pt-2 border-t border-[#222530] space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#8F93A2]">Real Phone Number</span>
                        {phoneVerified ? (
                          <span className="text-emerald-400 font-semibold inline-flex items-center gap-1">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            Saved
                          </span>
                        ) : (
                          <span className="text-[#F59E0B]">Not Added</span>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="tel"
                          value={phoneInput}
                          onChange={(e) => {
                            setPhoneInput(e.target.value);
                            setPhoneVerified(false);
                            setPhoneError(null);
                            setPhoneStatusMsg(null);
                          }}
                          placeholder="+964 750 829 2450"
                          className="flex-1 px-3 py-1.5 text-sm bg-[#16181F] text-[#F5F5F0] border border-[#2C303D] rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={handleSaveProfilePhone}
                          className="px-3 py-1.5 text-xs font-semibold bg-[#2563EB] text-white rounded-lg cursor-pointer hover:bg-[#1D4ED8]"
                        >
                          Save Phone
                        </button>
                      </div>
                      {phoneError && (
                        <p className="text-xs text-red-400 font-medium">{phoneError}</p>
                      )}
                      {phoneStatusMsg && !phoneError && (
                        <p className="text-xs text-emerald-400">{phoneStatusMsg}</p>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={onSignOut}
                    className="w-full py-2.5 text-xs font-semibold text-red-400 bg-[#0D0E12] border border-[#2C303D] rounded-lg hover:border-red-500 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
