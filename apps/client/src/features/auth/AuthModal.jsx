import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api, setAccessToken } from '../../api/client';

export function evaluatePasswordStrength(password) {
  return [
    { label: 'At least 12 characters', ok: password.length >= 12 },
    { label: 'Contains uppercase letter (A-Z)', ok: /[A-Z]/.test(password) },
    { label: 'Contains lowercase letter (a-z)', ok: /[a-z]/.test(password) },
    { label: 'Contains a number (0-9)', ok: /\d/.test(password) },
    { label: 'Contains special symbol (!@#$%^&*)', ok: /[^A-Za-z0-9]/.test(password) },
  ];
}

export default function AuthModal({ initialMode = 'login', onClose, onSuccess }) {
  const { login, register } = useAuth();
  const [mode, setMode] = useState(initialMode); // 'login' | 'register'
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phoneWhatsapp: '+15550199000',
    password: '',
  });

  const checks = evaluatePasswordStrength(form.password);
  const score = checks.filter((c) => c.ok).length;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      let user;
      if (mode === 'login') {
        user = await login(form.email, form.password);
      } else {
        user = await register(form);
      }
      onSuccess?.(user);
      onClose?.();
    } catch (err) {
      setError(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-3xl bg-white p-6 sm:p-8 shadow-2xl border border-slate-100">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          aria-label="Close modal"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-6">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-700">
            <ShieldCheck className="h-3.5 w-3.5" />
            Protected by scrypt + HttpOnly Session Rotation
          </div>
          <h2 className="font-display text-2xl font-bold text-slate-900">
            {mode === 'login' ? 'Sign In to AuraCare' : 'Create Patient Account'}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {mode === 'login'
              ? 'Patients & hospital administrators sign in securely here.'
              : 'Book doctors instantly and receive WhatsApp appointment alerts.'}
          </p>
        </div>

        {/* Mode toggle */}
        <div className="mb-5 grid grid-cols-2 rounded-2xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`rounded-xl py-2 text-sm font-semibold transition cursor-pointer ${
              mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`rounded-xl py-2 text-sm font-semibold transition cursor-pointer ${
              mode === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
            }`}
          >
            Patient Sign Up
          </button>
        </div>

        {error && (
          <div className="mb-4 flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">Full Name</label>
                <div className="relative">
                  <User className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    placeholder="e.g. Sarah Fernando"
                    className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  WhatsApp Number (E.164 format)
                </label>
                <div className="relative">
                  <Phone className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="tel"
                    required
                    value={form.phoneWhatsapp}
                    onChange={(e) => setForm({ ...form, phoneWhatsapp: e.target.value })}
                    placeholder="+94771234567"
                    className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">Email Address</label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="name@hospital.com"
                className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">Password</label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                type={showPass ? 'text' : 'password'}
                required
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Enter strong password"
                className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-11 text-sm outline-none transition focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                aria-label="Toggle password visibility"
              >
                {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            {mode === 'register' && form.password.length > 0 && (
              <div className="mt-2.5 rounded-xl bg-slate-50 p-3 space-y-1.5 border border-slate-100">
                <div className="flex gap-1 mb-2">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <div
                      key={n}
                      className={`h-1.5 flex-1 rounded-full transition-colors ${
                        score >= n
                          ? score >= 4
                            ? 'bg-emerald-500'
                            : 'bg-amber-400'
                          : 'bg-slate-200'
                      }`}
                    />
                  ))}
                </div>
                {checks.map((c) => (
                  <div key={c.label} className="flex items-center gap-1.5 text-[11px]">
                    <CheckCircle2
                      className={`h-3.5 w-3.5 ${c.ok ? 'text-emerald-600' : 'text-slate-300'}`}
                    />
                    <span className={c.ok ? 'text-slate-700' : 'text-slate-400'}>{c.label}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-gradient-to-r from-teal-600 to-sky-600 py-3 text-sm font-semibold text-white shadow-md shadow-teal-600/20 transition hover:brightness-105 disabled:opacity-60 cursor-pointer"
          >
            {loading ? 'Authenticating...' : mode === 'login' ? 'Sign In Securely' : 'Create Account'}
          </button>
        </form>

        {mode === 'login' && (
          <div className="mt-5 rounded-2xl bg-slate-50 p-3.5 border border-slate-200/80 text-xs text-slate-600 space-y-1.5">
            <div className="font-semibold text-slate-800">Local Development Seed Accounts:</div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>
                <strong>Admin:</strong> admin@auracare.hospital
              </span>
              <button
                type="button"
                onClick={() =>
                  setForm({ ...form, email: 'admin@auracare.hospital', password: 'ChangeMe@Admin2026!' })
                }
                className="text-teal-700 font-semibold hover:underline cursor-pointer"
              >
                Fill Admin
              </button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>
                <strong>Patient:</strong> patient@auracare.hospital
              </span>
              <button
                type="button"
                onClick={() =>
                  setForm({ ...form, email: 'patient@auracare.hospital', password: 'Patient@Aura2026!' })
                }
                className="text-teal-700 font-semibold hover:underline cursor-pointer"
              >
                Fill Patient
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Mandatory security gate shown when a bootstrap admin has mustChangePassword === true.
 */
export function ForcedPasswordChangeModal() {
  const { user, setUser, logout } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const checks = evaluatePasswordStrength(newPassword);
  const allStrong = checks.every((c) => c.ok);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }
    if (!allStrong) {
      setError('Please meet all 5 password security requirements.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.changePassword({ currentPassword, newPassword });
      if (res.accessToken) setAccessToken(res.accessToken);
      setUser(res.user);
    } catch (err) {
      setError(err.message || 'Password update failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-md">
      <div className="w-full max-w-md rounded-3xl bg-white p-6 sm:p-8 shadow-2xl border border-amber-200">
        <div className="mb-5">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800 border border-amber-200">
            <KeyRound className="h-3.5 w-3.5" />
            Mandatory Admin Security Gate
          </div>
          <h2 className="font-display text-2xl font-bold text-slate-900">
            Update Default Admin Password
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Welcome, <strong>{user?.fullName}</strong>. For anti-hacking protection, you must replace
            the default bootstrap password before accessing the Admin Console.
          </p>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Current Password
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Enter current bootstrap password"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              New Strong Password
            </label>
            <input
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Min 12 chars with uppercase, number & symbol"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
            />
            <div className="mt-2 rounded-xl bg-slate-50 p-3 space-y-1 border border-slate-100">
              {checks.map((c) => (
                <div key={c.label} className="flex items-center gap-1.5 text-[11px]">
                  <CheckCircle2
                    className={`h-3.5 w-3.5 ${c.ok ? 'text-emerald-600' : 'text-slate-300'}`}
                  />
                  <span className={c.ok ? 'text-slate-700' : 'text-slate-400'}>{c.label}</span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Confirm New Password
            </label>
            <input
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
            />
          </div>

          <div className="flex items-center gap-3 pt-1">
            <button
              type="button"
              onClick={logout}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Sign Out
            </button>
            <button
              type="submit"
              disabled={loading || !allStrong}
              className="flex-1 rounded-xl bg-teal-600 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-700 disabled:opacity-50 cursor-pointer"
            >
              {loading ? 'Securing Account...' : 'Update Password & Unlock Admin'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
