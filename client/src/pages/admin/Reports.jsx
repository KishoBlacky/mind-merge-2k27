import { useCallback, useEffect, useState } from 'react';
import { admin } from '../../lib/api';
import { fmtDate, inr } from '../../lib/format';
import { useToast } from '../../Toast';

export default function Reports() {
  const toast = useToast();
  const [stats, setStats] = useState(null);
  const [events, setEvents] = useState([]);
  const [colleges, setColleges] = useState([]);
  const [receipts, setReceipts] = useState([]);
  const [filters, setFilters] = useState({ event: '', college: '', level: '', payment: '', status: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [s, ev, col, pay] = await Promise.all([
        admin.stats(),
        admin.events(),
        admin.colleges(),
        admin.payments({ status: 'APPROVED', page: 1, limit: 100 }),
      ]);
      setStats(s);
      setEvents(ev.events || []);
      setColleges(col.colleges || []);
      setReceipts(pay.items || []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const exportReport = async (format, layout) => {
    try {
      await admin.download('/admin/export', { ...filters, format, layout });
      toast('Report downloaded.');
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  if (error) {
    return (
      <div role="alert" className="admin-panel border-rose-500/40 bg-rose-950/40 p-4 text-rose-200">
        {error} <button type="button" className="ml-2 text-cyan underline" onClick={load}>Try again</button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="admin-panel flex flex-wrap items-end justify-between gap-4 p-5">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-cyan">
            Exports &amp; Financial Statements
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-white">Reports &amp; Downloads</h1>
          <p className="mt-0.5 text-sm text-softwhite/70">
            Generate filtered Excel, CSV, event-wise participant workbooks, and official payment receipts.
          </p>
        </div>
        <button type="button" className="btn-admin-ghost" onClick={load}>
          Refresh Data
        </button>
      </div>

      {stats && (
        <div className="grid grid-cols-2 gap-3.5 md:grid-cols-4">
          <div className="admin-panel p-4">
            <p className="font-mono text-[11px] uppercase tracking-wider text-mutedgrey">Total Verified Revenue</p>
            <p className="mt-1 font-display text-2xl font-extrabold text-vibrant">{inr(stats.payments.verifiedAmount ?? 0)}</p>
          </div>
          <div className="admin-panel p-4">
            <p className="font-mono text-[11px] uppercase tracking-wider text-mutedgrey">UG Verified Revenue</p>
            <p className="mt-1 font-display text-2xl font-extrabold text-electric">{inr(stats.payments.ugAmount ?? 0)}</p>
          </div>
          <div className="admin-panel p-4">
            <p className="font-mono text-[11px] uppercase tracking-wider text-mutedgrey">PG Verified Revenue</p>
            <p className="mt-1 font-display text-2xl font-extrabold text-cyan">{inr(stats.payments.pgAmount ?? 0)}</p>
          </div>
          <div className="admin-panel p-4">
            <p className="font-mono text-[11px] uppercase tracking-wider text-mutedgrey">Completed Events</p>
            <p className="mt-1 font-display text-2xl font-extrabold text-emerald-300">{stats.participation.completed ?? 0}</p>
          </div>
        </div>
      )}

      {/* Custom Report Builder */}
      <section className="admin-panel p-5 space-y-4">
        <div>
          <h2 className="font-display text-base font-bold text-white">Custom Participant &amp; Attendance Export</h2>
          <p className="text-xs text-mutedgrey">Narrow the dataset before downloading Excel or CSV reports</p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <label className="text-xs font-semibold text-softwhite">
            Category
            <select className="admin-field mt-1" value={filters.level} onChange={(e) => setFilters((f) => ({ ...f, level: e.target.value }))}>
              <option value="">All (UG &amp; PG)</option>
              <option value="UG">UG only</option>
              <option value="PG">PG only</option>
            </select>
          </label>
          <label className="text-xs font-semibold text-softwhite">
            Event
            <select className="admin-field mt-1" value={filters.event} onChange={(e) => setFilters((f) => ({ ...f, event: e.target.value }))}>
              <option value="">All events</option>
              {events.map((ev) => <option key={ev.id} value={ev.id}>{ev.name}</option>)}
            </select>
          </label>
          <label className="text-xs font-semibold text-softwhite">
            College
            <select className="admin-field mt-1" value={filters.college} onChange={(e) => setFilters((f) => ({ ...f, college: e.target.value }))}>
              <option value="">All colleges</option>
              {colleges.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <label className="text-xs font-semibold text-softwhite">
            Payment Status
            <select className="admin-field mt-1" value={filters.payment} onChange={(e) => setFilters((f) => ({ ...f, payment: e.target.value }))}>
              <option value="">Any payment</option>
              <option value="APPROVED">APPROVED</option>
              <option value="MANUAL REVIEW">MANUAL REVIEW</option>
              <option value="REJECTED">REJECTED</option>
            </select>
          </label>
          <label className="text-xs font-semibold text-softwhite">
            Participation
            <select className="admin-field mt-1" value={filters.status} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}>
              <option value="">Any status</option>
              <option value="registered">Registered</option>
              <option value="attended">Attended</option>
              <option value="completed">Completed</option>
              <option value="not_completed">Not completed</option>
            </select>
          </label>
        </div>

        <div className="flex flex-wrap gap-2.5 pt-1">
          <button type="button" className="btn-primary !px-5 !py-2 text-xs" onClick={() => exportReport('xlsx', 'flat')}>
            Download Filtered Excel (.xlsx)
          </button>
          <button type="button" className="btn-admin-ghost" onClick={() => exportReport('csv', 'flat')}>
            Download Filtered CSV (.csv)
          </button>
          <button type="button" className="btn-admin-ghost" onClick={() => exportReport('xlsx', 'by-event')}>
            Download Event-Wise Multi-Sheet (.xlsx)
          </button>
        </div>
      </section>

      {/* Official Approved Payment Receipts Archive */}
      <section className="admin-table-wrap">
        <div className="border-b border-white/10 px-5 py-4">
          <h2 className="font-display text-base font-bold text-white">Approved Official Payment Receipts</h2>
          <p className="text-xs text-mutedgrey">Download official PDF payment receipts for approved submissions</p>
        </div>
        <table className="w-full min-w-[780px] text-left text-sm">
          <thead className="border-b border-white/10 bg-[#080B1C]/70 text-xs uppercase tracking-wider text-mutedgrey">
            <tr>
              <th className="p-3.5">Receipt Number</th>
              <th className="p-3.5">Participant</th>
              <th className="p-3.5">Category &amp; Amount</th>
              <th className="p-3.5">UTR / Transaction ID</th>
              <th className="p-3.5">Approved At</th>
              <th className="p-3.5 text-right">PDF</th>
            </tr>
          </thead>
          <tbody className={`divide-y divide-white/[0.06] ${loading ? 'opacity-50' : ''}`}>
            {!loading && receipts.length === 0 && (
              <tr>
                <td colSpan={6} className="p-10 text-center text-mutedgrey">No approved receipts available yet.</td>
              </tr>
            )}
            {receipts.map((p) => (
              <tr key={p.id} className="transition hover:bg-white/[0.03]">
                <td className="p-3.5 font-mono text-xs font-bold text-emerald-300">
                  {p.receipt?.receiptNumber || p.paymentId}
                </td>
                <td className="p-3.5">
                  <p className="font-semibold text-white">{p.student?.name}</p>
                  <p className="text-xs text-mutedgrey">{p.student?.email}</p>
                </td>
                <td className="p-3.5 font-mono text-xs text-white">
                  {p.category} · {inr(p.receipt?.amount ?? p.verifiedTransactionAmount ?? p.amount)}
                </td>
                <td className="p-3.5 font-mono text-xs text-cyan">{p.submittedUtr || p.transactionId || '—'}</td>
                <td className="p-3.5 font-mono text-xs text-mutedgrey">{fmtDate(p.approvedAt || p.verifiedAt)}</td>
                <td className="p-3.5 text-right">
                  <button
                    type="button"
                    onClick={() => admin.downloadReceipt(p.id).catch((e) => toast(e.message, 'error'))}
                    className="btn-admin-ghost !border-emerald-400/35 !text-emerald-300 hover:!bg-emerald-500/15"
                  >
                    Download PDF
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
