import { Link } from 'react-router-dom';
import { fmtDate } from '../../lib/format';
import { useAdmin } from './AdminLayout';

export default function Account() {
  const { me } = useAdmin();

  const capabilities =
    me.role === 'superadmin'
      ? [
          'Verify, approve, or reject registration payments and download official receipts',
          'Update participation statuses, issue and resend e-certificates',
          'Create, edit, and publish event schedules, rules, and coordinator details',
          'Export filtered Excel, CSV, and event-wise attendance workbooks',
        ]
      : [
          'Verify, approve, or reject registration payments and download official receipts',
          'Update participation statuses, issue and resend e-certificates',
          'Export filtered Excel, CSV, and event-wise attendance workbooks',
        ];

  return (
    <div className="max-w-3xl space-y-6">
      <div className="admin-panel p-5 sm:p-6">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-cyan">
          Profile &amp; Access Control
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold text-white">Account &amp; Security</h1>
        <p className="mt-0.5 text-sm text-softwhite/70">
          Administrator profile, role permissions, and active session status.
        </p>
      </div>

      <div className="admin-panel p-5 sm:p-6 text-sm">
        <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-cyan">
          Administrator Profile
        </h2>
        <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-8 gap-y-3">
          <dt className="text-mutedgrey">Admin ID</dt>
          <dd className="font-mono font-semibold text-white">{me.adminId || '—'}</dd>
          <dt className="text-mutedgrey">Name</dt>
          <dd className="font-semibold text-white">{me.name}</dd>
          <dt className="text-mutedgrey">Email</dt>
          <dd className="text-softwhite">{me.email}</dd>
          <dt className="text-mutedgrey">Role</dt>
          <dd>
            <span className="rounded-full border border-cyan/35 bg-cyan/10 px-2.5 py-0.5 font-mono text-xs font-bold uppercase text-cyan">
              {me.role}
            </span>
          </dd>
          <dt className="text-mutedgrey">Status</dt>
          <dd>
            <span className="rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 font-mono text-xs font-bold uppercase text-emerald-300">
              {me.status || 'active'}
            </span>
          </dd>
          <dt className="text-mutedgrey">Last Login</dt>
          <dd className="font-mono text-xs text-softwhite">
            {me.lastLoginAt ? fmtDate(me.lastLoginAt) : 'Current session'}
          </dd>
        </dl>
      </div>

      <div className="admin-panel p-5 sm:p-6 text-sm">
        <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-vibrant">
          Role Capabilities &amp; Workspace Shortcuts
        </h2>
        <ul className="mt-3 space-y-2 text-softwhite/85">
          {capabilities.map((cap) => (
            <li key={cap} className="flex items-start gap-2.5">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan" />
              <span>{cap}</span>
            </li>
          ))}
        </ul>
        <div className="mt-5 flex flex-wrap gap-2 border-t border-white/10 pt-4">
          <Link to="/admin/payments" className="btn-admin-ghost">Payment Verification</Link>
          <Link to="/admin/emails" className="btn-admin-ghost">Email Management</Link>
          <Link to="/admin/reports" className="btn-admin-ghost">Reports &amp; Exports</Link>
        </div>
      </div>
    </div>
  );
}
