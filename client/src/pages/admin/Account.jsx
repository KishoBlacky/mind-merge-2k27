import { useState } from 'react';
import { admin, ApiError, auth } from '../../lib/api';
import { fmtDate } from '../../lib/format';
import { useAdmin } from './AdminLayout';
import { useToast } from '../../Toast';

export default function Account() {
  const { me } = useAdmin();
  const toast = useToast();
  const [f, setF] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [showPw, setShowPw] = useState(false);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    const v = {};
    if (!f.currentPassword) v.currentPassword = 'Enter your current password.';
    if (f.newPassword.length < 10 || !/[a-z]/.test(f.newPassword) || !/[A-Z]/.test(f.newPassword) || !/\d/.test(f.newPassword)) {
      v.newPassword = 'Use at least 10 characters with a lowercase letter, an uppercase letter and a number.';
    }
    if (f.confirm !== f.newPassword) v.confirm = 'The passwords do not match.';
    setErrors(v);
    if (Object.keys(v).length) return;
    setBusy(true);
    try {
      const r = await admin.changePassword({ currentPassword: f.currentPassword, newPassword: f.newPassword });
      if (r.token) auth.set(r.token, auth.isRemembered());
      toast('Password updated. Other sessions have been signed out.');
      setF({ currentPassword: '', newPassword: '', confirm: '' });
    } catch (err) {
      setErrors(err instanceof ApiError && err.errors ? err.errors : { currentPassword: err.message });
    } finally {
      setBusy(false);
    }
  }

  const row = (k, label, auto) => (
    <label className="block text-sm font-semibold">
      {label}
      <input
        type={showPw ? 'text' : 'password'}
        autoComplete={auto}
        className="light-field mt-1"
        value={f[k]}
        onChange={set(k)}
        aria-invalid={!!errors[k]}
      />
      {errors[k] && <span role="alert" className="mt-1 block text-sm font-medium text-red-600">{errors[k]}</span>}
    </label>
  );

  return (
    <div className="max-w-lg space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Account &amp; Security</h1>
        <p className="text-sm text-slate-600">Administrator profile and password management.</p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 text-sm">
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
          <dt className="text-slate-500">Admin ID</dt><dd className="font-mono font-semibold">{me.adminId || '—'}</dd>
          <dt className="text-slate-500">Name</dt><dd className="font-semibold">{me.name}</dd>
          <dt className="text-slate-500">Email</dt><dd>{me.email}</dd>
          <dt className="text-slate-500">Role</dt><dd className="uppercase text-xs font-bold text-royal">{me.role}</dd>
          <dt className="text-slate-500">Status</dt><dd className="uppercase text-xs font-bold text-emerald-700">{me.status || 'active'}</dd>
          <dt className="text-slate-500">Last Login</dt><dd>{me.lastLoginAt ? fmtDate(me.lastLoginAt) : 'Current session'}</dd>
        </dl>
      </div>

      <form onSubmit={submit} noValidate className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Change password</h2>
          <button
            type="button"
            onClick={() => setShowPw((s) => !s)}
            className="text-xs font-semibold text-royal hover:underline"
          >
            {showPw ? 'Hide passwords' : 'Show passwords'}
          </button>
        </div>
        {row('currentPassword', 'Current password', 'current-password')}
        {row('newPassword', 'New password', 'new-password')}
        {row('confirm', 'Confirm new password', 'new-password')}
        <button type="submit" disabled={busy} className="btn btn-dark">{busy ? 'Saving…' : 'Update password'}</button>
      </form>
    </div>
  );
}
