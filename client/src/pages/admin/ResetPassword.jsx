import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { admin } from '../../lib/api';
import { LogoMark } from '../../components/Logo';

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
      return setError('Use at least 10 characters with an uppercase letter, a lowercase letter, and a number.');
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
    <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-auto bg-gradient-to-br from-royal to-grape p-4">
      <form onSubmit={submit} noValidate className="w-full max-w-md rounded-2xl bg-white p-7 text-slate-900 shadow-2xl">
        <div className="flex items-center gap-2 font-extrabold text-royal">
          <LogoMark size={30} /> Mind Merge 2K27
        </div>
        <h1 className="mt-4 text-2xl font-bold">Reset admin password</h1>
        <p className="mt-1 text-sm text-slate-500">Set a strong new password for your administrator account.</p>

        {!params.get('token') && (
          <>
            <label htmlFor="reset-token" className="mt-4 block text-sm font-semibold">Reset Token</label>
            <input
              id="reset-token"
              className="light-field mt-1 font-mono text-xs"
              placeholder="Paste token from reset link"
              value={token}
              onChange={(e) => setToken(e.target.value)}
            />
          </>
        )}

        <label htmlFor="new-pw" className="mt-4 block text-sm font-semibold">New Password</label>
        <div className="relative mt-1">
          <input
            id="new-pw"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            className="light-field pr-16"
            placeholder="At least 10 chars (A-Z, a-z, 0-9)"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
          <button
            type="button"
            onClick={() => setShowPassword((s) => !s)}
            className="absolute inset-y-0 right-0 px-3 text-xs font-semibold text-royal hover:underline"
          >
            {showPassword ? 'Hide' : 'Show'}
          </button>
        </div>

        <label htmlFor="confirm-pw" className="mt-4 block text-sm font-semibold">Confirm New Password</label>
        <input
          id="confirm-pw"
          type={showPassword ? 'text' : 'password'}
          autoComplete="new-password"
          className="light-field mt-1"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
        />

        {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm font-medium text-red-700">{error}</p>}
        {done && <p role="status" className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm font-medium text-emerald-800">{done}</p>}

        <button type="submit" disabled={busy || Boolean(done)} className="btn btn-dark mt-6 w-full">
          {busy ? 'Resetting password…' : 'Reset password'}
        </button>
        <Link to="/admin/login" className="mt-4 block text-center text-sm font-semibold text-royal hover:underline">
          ← Back to sign in
        </Link>
      </form>
    </div>
  );
}
