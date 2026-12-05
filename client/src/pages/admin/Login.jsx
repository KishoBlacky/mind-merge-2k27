import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { admin, auth } from '../../lib/api';
import { LogoMark } from '../../components/Logo';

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
    <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-auto bg-gradient-to-br from-royal to-grape p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-7 text-slate-900 shadow-2xl">
        <div className="flex items-center gap-2 font-extrabold text-royal">
          <LogoMark size={30} /> Mind Merge 2K27
        </div>

        {mode === 'login' ? (
          <form onSubmit={submitLogin} noValidate>
            <h1 className="mt-4 text-2xl font-bold">Admin sign in</h1>
            <p className="mt-1 text-sm text-slate-500">Secure portal for authorized symposium administrators.</p>

            <label htmlFor="email" className="mt-5 block text-sm font-semibold">Email Address</label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="username"
              className="light-field mt-1"
              placeholder="admin@college.edu"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />

            <label htmlFor="password" className="mt-4 block text-sm font-semibold">Password</label>
            <div className="relative mt-1">
              <input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                className="light-field pr-11"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-slate-800"
              >
                <EyeIcon open={showPassword} />
              </button>
            </div>

            <div className="mt-4 flex items-center justify-between gap-2 text-sm">
              <label className="flex cursor-pointer items-center gap-2 text-slate-700 select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 accent-royal"
                />
                <span>Remember me (7 days)</span>
              </label>
              <button
                type="button"
                onClick={() => { setMode('forgot'); setError(''); setInfo(''); }}
                className="font-semibold text-royal hover:underline"
              >
                Forgot password?
              </button>
            </div>

            {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm font-medium text-red-700">{error}</p>}
            {info && <p role="status" className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm font-medium text-emerald-800">{info}</p>}

            <button type="submit" disabled={busy} className="btn btn-dark mt-6 w-full">
              {busy ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
        ) : (
          <form onSubmit={submitForgot} noValidate>
            <h1 className="mt-4 text-2xl font-bold">Forgot password</h1>
            <p className="mt-1 text-sm text-slate-500">
              Enter your registered administrator email to receive a 15-minute password reset link.
            </p>

            <label htmlFor="forgot-email" className="mt-5 block text-sm font-semibold">Admin Email Address</label>
            <input
              id="forgot-email"
              name="email"
              type="email"
              autoComplete="username"
              className="light-field mt-1"
              placeholder="admin@college.edu"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />

            {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm font-medium text-red-700">{error}</p>}
            {info && <p role="status" className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm font-medium text-emerald-800">{info}</p>}

            <button type="submit" disabled={busy} className="btn btn-dark mt-6 w-full">
              {busy ? 'Sending reset link…' : 'Send reset link'}
            </button>
            <div className="mt-4 flex items-center justify-between text-sm">
              <button
                type="button"
                onClick={() => { setMode('login'); setError(''); setInfo(''); }}
                className="font-semibold text-royal hover:underline"
              >
                ← Back to sign in
              </button>
              <Link to="/admin/reset-password" className="text-slate-500 hover:text-slate-900 hover:underline">
                Have a reset token?
              </Link>
            </div>
          </form>
        )}

        <a href="/" className="mt-5 block text-center text-sm text-slate-500 hover:text-slate-900">
          Back to the website
        </a>
      </div>
    </div>
  );
}
