import { fmtDate } from '../../lib/format';
import { useAdmin } from './AdminLayout';

export default function Account() {
  const { me } = useAdmin();

  return (
    <div className="max-w-lg space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Account &amp; Security</h1>
        <p className="text-sm text-slate-600">Administrator profile and account security details.</p>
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
    </div>
  );
}
