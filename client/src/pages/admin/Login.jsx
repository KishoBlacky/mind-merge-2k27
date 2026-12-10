import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { admin, auth } from '../../lib/api';
import { LogoMark } from '../../components/Logo';
import { AdminBackdrop } from './adminTheme';

function EyeIcon({ open }) {
  return open ? (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  ) : (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

export default function Login() {
  const navigate = useNavigate();
  const [mode, setMode] = useState('login'); // 'login' | 'forgot'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    if (!auth.get()) return undefined;
    admin
      .me()
      .then(() => {
        if (active) navigate('/admin', { replace: true });
      })
      .catch(() => {
        auth.clear();
      });
    return () => {
      active = false;
    };
  }, [navigate]);

  async function submitLogin(e) {
    e.preventDefault();
    setError('');
    setInfo('');
    if (!email.trim() || !password) return setError('Enter your email address and password.');
    setBusy(true);
    try {
      const r = await admin.login(email.trim(), password, rememberMe);
      auth.set(r.token, rememberMe);
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function submitForgot(e) {
    e.preventDefault();
    setError('');
    setInfo('');
    if (!email.trim()) return setError('Enter your administrator email address.');
    setBusy(true);
    try {
      const r = await admin.forgotPassword(email.trim());
      setInfo(r.message || 'If an active administrator account matches that email, a password reset link has been sent.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-auto bg-midnight p-4 text-white">
      <AdminBackdrop />
      <div className="relative z-10 w-full max-w-md rounded-3xl bg-gradient-to-br from-cyan/35 via-electric/25 to-neon/35 p-[1px] shadow-[0_24px_80px_-15px_rgba(32,217,255,0.22)]">
        <div className="rounded-[23px] bg-[#0B1024]/92 p-7 backdrop-blur-2xl sm:p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan/30 bg-midnight/90 shadow-[0_0_18px_rgba(57,123,255,0.3)]">
              <LogoMark size={26} />
            </div>
            <div>
              <p className="font-display text-sm font-extrabold tracking-wide text-white">
                MIND MERGE{' '}
                <span className="bg-gradient-to-r from-[#FF8A00] to-[#F2DCA8] bg-clip-text text-transparent">
                  2K27
                </span>
              </p>
              <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-cyan/80">
                Executive Admin Suite
              </p>
            </div>
          </div>

          {mode === 'login' ? (
            <form onSubmit={submitLogin} noValidate>
              <h1 className="mt-6 font-display text-2xl font-bold text-white sm:text-3xl">Admin sign in</h1>
              <p className="mt-1.5 text-sm text-softwhite/75">
                Secure portal for authorized symposium administrators.
              </p>

              <label htmlFor="email" className="mt-6 block text-xs font-semibold uppercase tracking-wider text-softwhite/90">
                Email Address
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="username"
                className="admin-field mt-1.5 !py-2.5"
                placeholder="admin@college.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />

              <label htmlFor="password" className="mt-4 block text-xs font-semibold uppercase tracking-wider text-softwhite/90">
                Password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  className="admin-field !py-2.5 pr-11"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  className="absolute inset-y-0 right-0 flex items-center px-3.5 text-mutedgrey transition hover:text-cyan"
                >
                  <EyeIcon open={showPassword} />
                </button>
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 text-sm">
                <label className="flex cursor-pointer items-center gap-2 text-softwhite/80 select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded border-white/25 bg-midnight accent-cyan"
                  />
                  <span>Remember me (7 days)</span>
                </label>
                <button
                  type="button"
                  onClick={() => { setMode('forgot'); setError(''); setInfo(''); }}
                  className="font-semibold text-cyan hover:underline"
                >
                  Forgot password?
                </button>
              </div>

              {error && (
                <p role="alert" className="mt-4 rounded-xl border border-rose-500/40 bg-rose-950/60 p-3 text-sm font-medium text-rose-200">
                  {error}
                </p>
              )}
              {info && (
                <p role="status" className="mt-4 rounded-xl border border-emerald-400/40 bg-emerald-950/60 p-3 text-sm font-medium text-emerald-200">
                  {info}
                </p>
              )}

              <button type="submit" disabled={busy} className="btn-primary mt-6 w-full py-3 text-sm uppercase tracking-wider">
                {busy ? 'Signing in…' : 'Sign in to Dashboard'}
              </button>
            </form>
          ) : (
            <form onSubmit={submitForgot} noValidate>
              <h1 className="mt-6 font-display text-2xl font-bold text-white">Forgot password</h1>
              <p className="mt-1.5 text-sm text-softwhite/75">
                Enter your registered administrator email to receive a 15-minute password reset link.
              </p>

              <label htmlFor="forgot-email" className="mt-6 block text-xs font-semibold uppercase tracking-wider text-softwhite/90">
                Admin Email Address
              </label>
              <input
                id="forgot-email"
                name="email"
                type="email"
                autoComplete="username"
                className="admin-field mt-1.5 !py-2.5"
                placeholder="admin@college.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />

              {error && (
                <p role="alert" className="mt-4 rounded-xl border border-rose-500/40 bg-rose-950/60 p-3 text-sm font-medium text-rose-200">
                  {error}
                </p>
              )}
              {info && (
                <p role="status" className="mt-4 rounded-xl border border-emerald-400/40 bg-emerald-950/60 p-3 text-sm font-medium text-emerald-200">
                  {info}
                </p>
              )}

              <button type="submit" disabled={busy} className="btn-primary mt-6 w-full py-3 text-sm uppercase tracking-wider">
                {busy ? 'Sending reset link…' : 'Send reset link'}
              </button>
              <div className="mt-4 flex items-center justify-between text-sm">
                <button
                  type="button"
                  onClick={() => { setMode('login'); setError(''); setInfo(''); }}
                  className="font-semibold text-cyan hover:underline"
                >
                  ← Back to sign in
                </button>
                <Link to="/admin/reset-password" className="text-mutedgrey hover:text-white hover:underline">
                  Have a reset token?
                </Link>
              </div>
            </form>
          )}

          <a href="/" className="mt-6 block text-center text-xs font-medium tracking-wider text-mutedgrey transition hover:text-cyan">
            ← Back to Mind Merge 2K27 Website
          </a>
        </div>
      </div>
    </div>
  );
}
