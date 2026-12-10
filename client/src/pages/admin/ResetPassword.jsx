import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { admin } from '../../lib/api';
import { LogoMark } from '../../components/Logo';
import { AdminBackdrop } from './adminTheme';

export default function ResetPassword() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [token, setToken] = useState(() => params.get('token') || '');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (!token.trim()) return setError('Enter the password reset token from your email.');
    if (
      newPassword.length < 10 ||
      !/[a-z]/.test(newPassword) ||
      !/[A-Z]/.test(newPassword) ||
      !/\d/.test(newPassword)
    ) {
      return setError('Use at least 10 characters with an uppercase letter, a lowercase letter and a number.');
    }
    if (newPassword !== confirm) return setError('Passwords do not match.');

    setBusy(true);
    try {
      const r = await admin.resetPassword(token.trim(), newPassword);
      setDone(r.message || 'Password reset successfully.');
      setTimeout(() => navigate('/admin/login', { replace: true }), 1800);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-auto bg-midnight p-4 text-white">
      <AdminBackdrop />
      <form onSubmit={submit} noValidate className="relative z-10 w-full max-w-md rounded-3xl bg-gradient-to-br from-cyan/35 via-electric/25 to-neon/35 p-[1px] shadow-2xl">
        <div className="rounded-[23px] bg-[#0B1024]/92 p-7 backdrop-blur-2xl sm:p-8">
          <div className="flex items-center gap-2.5 font-display text-sm font-extrabold text-white">
            <LogoMark size={28} /> MIND MERGE <span className="text-vibrant">2K27</span>
          </div>
          <h1 className="mt-5 font-display text-2xl font-bold text-white">Reset admin password</h1>
          <p className="mt-1 text-sm text-softwhite/75">Set a strong new password for your administrator account.</p>

          {!params.get('token') && (
            <>
              <label htmlFor="reset-token" className="mt-5 block text-xs font-semibold uppercase tracking-wider text-softwhite/90">Reset Token</label>
              <input
                id="reset-token"
                className="admin-field mt-1.5 font-mono text-xs"
                placeholder="Paste token from reset link"
                value={token}
                onChange={(e) => setToken(e.target.value)}
              />
            </>
          )}

          <label htmlFor="new-pw" className="mt-4 block text-xs font-semibold uppercase tracking-wider text-softwhite/90">New Password</label>
          <div className="relative mt-1.5">
            <input
              id="new-pw"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              className="admin-field !py-2.5 pr-16"
              placeholder="At least 10 chars (A-Z, a-z, 0-9)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              className="absolute inset-y-0 right-0 px-3 text-xs font-semibold text-cyan hover:underline"
            >
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </div>

          <label htmlFor="confirm-pw" className="mt-4 block text-xs font-semibold uppercase tracking-wider text-softwhite/90">Confirm New Password</label>
          <input
            id="confirm-pw"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            className="admin-field mt-1.5 !py-2.5"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />

          {error && <p role="alert" className="mt-4 rounded-xl border border-rose-500/40 bg-rose-950/60 p-3 text-sm font-medium text-rose-200">{error}</p>}
          {done && <p role="status" className="mt-4 rounded-xl border border-emerald-400/40 bg-emerald-950/60 p-3 text-sm font-medium text-emerald-200">{done}</p>}

          <button type="submit" disabled={busy || Boolean(done)} className="btn-primary mt-6 w-full py-3 text-sm uppercase tracking-wider">
            {busy ? 'Resetting password…' : 'Reset password'}
          </button>
          <Link to="/admin/login" className="mt-5 block text-center text-sm font-semibold text-cyan hover:underline">
            ← Back to sign in
          </Link>
        </div>
      </form>
    </div>
  );
}
