import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { admin } from '../../lib/api';
import { inr } from '../../lib/format';
import { useToast } from '../../Toast';

function Tile({ label, value, tone = 'slate', sub }) {
  const tones = { slate: 'text-slate-900', blue: 'text-royal', green: 'text-emerald-600', amber: 'text-amber-600', red: 'text-red-600' };
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <p className="text-sm text-slate-500">{label}</p>
      <p className={`mt-1 text-3xl font-extrabold tabular-nums ${tones[tone]}`}>{value}</p>
      {sub && <p className="mt-0.5 text-xs text-slate-500">{sub}</p>}
    </div>
  );
}

export default function Overview() {
  const toast = useToast();
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(() => { setError(''); admin.stats().then(setStats).catch((e) => setError(e.message)); }, []);
  useEffect(load, [load]);

  const dl = async (params) => {
    try { await admin.download('/admin/export', params); } catch (e) { toast(e.message, 'error'); }
  };

  if (error) return <div role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">{error} <button type="button" className="underline" onClick={load}>Try again</button></div>;
  if (!stats) return <p role="status" className="py-10 text-slate-500">Loading dashboard…</p>;
  const max = Math.max(1, ...stats.eventWise.map((e) => e.registrations));

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Dashboard</h1>
          <p className="text-sm text-slate-500">{stats.symposium.name}, {stats.symposium.date}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/admin/payments" className="btn btn-primary btn-sm">Manual review ({stats.payments.manualReview ?? 0})</Link>
          <button type="button" className="btn btn-dark btn-sm" onClick={() => dl({ format: 'xlsx' })}>Export Excel</button>
          <button type="button" className="btn btn-outline-dark btn-sm" onClick={() => dl({ format: 'csv' })}>Export CSV</button>
          <button type="button" className="btn btn-outline-dark btn-sm" onClick={() => dl({ format: 'xlsx', layout: 'by-event' })}>Event-wise lists (Excel)</button>
          <button type="button" className="btn btn-outline-dark btn-sm" onClick={load}>Refresh</button>
        </div>
      </div>

      <section aria-label="Registrations">
        <h2 className="mb-3 font-semibold text-slate-700">Registrations by category &amp; participation</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <Tile label="Total registrations" value={stats.totalRegistrations} tone="blue" sub={`${stats.totalStudents} students`} />
          <Tile label="UG registrations" value={stats.ugRegistrations ?? 0} tone="blue" sub={`${stats.ugStudents ?? 0} UG students`} />
          <Tile label="PG registrations" value={stats.pgRegistrations ?? 0} tone="blue" sub={`${stats.pgStudents ?? 0} PG students`} />
          <Tile label="Completed participants" value={stats.participation.completed} tone="green" />
          <Tile label="Pending participants" value={stats.participation.pending} tone="amber" sub={`${stats.participation.registered} registered, ${stats.participation.attended} attended`} />
          <Tile label="Not completed" value={stats.participation.notCompleted} />
        </div>
      </section>

      <section aria-label="Payments and certificates">
        <h2 className="mb-3 font-semibold text-slate-700">Registration review, collections &amp; certificates</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <Tile label="Manual review" value={stats.payments.manualReview ?? 0} tone={stats.payments.manualReview ? 'amber' : 'slate'} sub="Admin review queue" />
          <Tile label="Approved registrations" value={stats.payments.approved ?? 0} tone="green" sub={`${inr(stats.payments.verifiedAmount)} collected`} />
          <Tile label="Rejected registrations" value={stats.payments.rejected} tone={stats.payments.rejected ? 'red' : 'slate'} />
          <Tile label="Payment collection" value={inr(stats.payments.verifiedAmount ?? 0)} tone="blue" sub={`UG: ${inr(stats.payments.ugAmount ?? 0)} · PG: ${inr(stats.payments.pgAmount ?? 0)}`} />
          <Tile label="Certificates generated" value={stats.certificates.generated} tone="blue" />
          <Tile label="Certificates emailed" value={stats.certificates.emailed} tone="green" sub={stats.certificates.failed ? `${stats.certificates.failed} failed` : 'All delivered'} />
        </div>
      </section>

      <section aria-label="Event-wise registrations" className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="mb-4 font-semibold text-slate-700">Event-wise registrations</h2>
        <ul className="space-y-3">
          {stats.eventWise.map((e) => (
            <li key={e.id}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <Link to={`/admin/registrations?event=${e.id}`} className="font-semibold text-slate-800 hover:text-royal hover:underline">{e.name} <span className="font-normal text-slate-400">({e.category})</span></Link>
                <span className="tabular-nums text-slate-600"><strong>{e.registrations}</strong> registered, {e.completed} completed</span>
              </div>
              <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-royal" style={{ width: `${(e.registrations / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
