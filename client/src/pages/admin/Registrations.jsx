import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { admin } from '../../lib/api';
import { fmtDate, statusLabel } from '../../lib/format';
import { useToast } from '../../Toast';
import PaymentInspectModal from './PaymentInspectModal';
import { EMAIL_BADGE, PAY_BADGE, PAY_LABEL } from './adminTheme';

const PARTICIPATION = ['registered', 'attended', 'completed', 'not_completed'];
const certLabel = { sent: 'Emailed', failed: 'Email failed', sending: 'Sending', pending: 'Not emailed' };

export default function Registrations() {
  const toast = useToast();
  const [sp, setSp] = useSearchParams();
  const [filters, setFilters] = useState({ search: '', college: '', level: '', event: sp.get('event') || '', status: '', payment: '', certificate: '' });
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [colleges, setColleges] = useState([]);
  const [events, setEvents] = useState([]);
  const [busy, setBusy] = useState({});
  const [selected, setSelected] = useState(new Set());
  const [bulkStatus, setBulkStatus] = useState('attended');
  const [bulkBusy, setBulkBusy] = useState(false);
  const [inspectRow, setInspectRow] = useState(null);
  const [debounced, setDebounced] = useState(filters.search);
  const reqId = useRef(0);

  useEffect(() => {
    admin.colleges().then((r) => setColleges(r.colleges)).catch(() => {});
    admin.events().then((r) => setEvents(r.events)).catch(() => {});
  }, []);
  useEffect(() => { const t = setTimeout(() => setDebounced(filters.search), 350); return () => clearTimeout(t); }, [filters.search]);

  const params = { ...filters, search: debounced };
  const key = JSON.stringify(params);

  const load = useCallback(async () => {
    const id = ++reqId.current;
    setLoading(true);
    setError('');
    try {
      const r = await admin.registrations({ ...JSON.parse(key), page, limit: 25 });
      if (id === reqId.current) { setData(r); setSelected(new Set()); }
    } catch (e) {
      if (id === reqId.current) setError(e.message);
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, [key, page]);
  useEffect(() => { load(); }, [load]);

  const setFilter = (k) => (e) => { setPage(1); setFilters((f) => ({ ...f, [k]: e.target.value })); if (k === 'event') setSp(e.target.value ? { event: e.target.value } : {}); };
  const clear = () => { setPage(1); setFilters({ search: '', college: '', level: '', event: '', status: '', payment: '', certificate: '' }); setSp({}); };
  const hasFilters = Object.values(filters).some(Boolean);

  const replaceRow = (reg) => setData((d) => ({ ...d, items: d.items.map((r) => (r.id === reg.id ? reg : r)) }));
  const withBusy = async (id, fn) => {
    setBusy((b) => ({ ...b, [id]: true }));
    try { await fn(); } catch (e) { toast(e.message, 'error'); } finally { setBusy((b) => ({ ...b, [id]: false })); }
  };

  const changeStatus = (row, status) => {
    if (status === row.participation) return;
    if (status === 'completed' && !window.confirm(`Mark ${row.student.name} as Completed for ${row.event.name}?\n\nA certificate will be generated and emailed to ${row.student.email}.`)) return;
    return withBusy(row.id, async () => {
      const r = await admin.setStatus(row.id, status);
      replaceRow(r.registration);
      if (r.certificate) {
        if (r.certificate.sent) toast(`Marked Completed. Certificate emailed to ${row.student.email}.`);
        else if (r.certificate.error) toast(`Marked Completed, but the email failed: ${r.certificate.error}. Use Retry.`, 'warn');
        else toast('Marked Completed. Certificate was already emailed earlier.');
      } else toast(`Marked ${statusLabel(status)}.`);
    });
  };

  const onPaymentUpdated = (updatedPayment) => {
    setData((d) => ({
      ...d,
      items: d.items.map((r) =>
        r.student.id === updatedPayment.student?.id
          ? {
              ...r,
              student: {
                ...r.student,
                payment: { ...r.student.payment, status: updatedPayment.status, rejectionReason: updatedPayment.rejectionReason, verifiedAt: updatedPayment.verifiedAt },
              },
              paymentRecord: updatedPayment,
            }
          : r
      ),
    }));
    setInspectRow((prev) => (prev ? { ...prev, paymentRecord: updatedPayment } : null));
  };

  const issue = (row) =>
    withBusy(row.id, async () => {
      const r = await admin.issueCertificate(row.id);
      replaceRow(r.registration);
      if (r.sent) toast(`Certificate emailed to ${row.student.email}.`);
      else if (r.alreadySent) toast('This certificate was already emailed. Use Resend to send it again.', 'warn');
      else toast(`Certificate saved but the email failed: ${r.error}`, 'error');
    });

  const resend = (row) => {
    if (row.certificate.emailStatus === 'sent' && !window.confirm(`Send this certificate to ${row.student.email} again?`)) return;
    return withBusy(row.id, async () => {
      const r = await admin.resendCertificate(row.certificate.id);
      replaceRow(r.registration);
      if (r.sent) toast('Certificate emailed.');
      else toast(`Email failed: ${r.error}`, 'error');
    });
  };

  const download = (row) => withBusy(row.id, () => admin.download(`/admin/certificates/${row.certificate.id}/download`));

  const toggleAll = (on) => setSelected(on ? new Set(data.items.map((r) => r.id)) : new Set());
  const applyBulk = async () => {
    const ids = [...selected];
    if (!ids.length) return;
    if (bulkStatus === 'completed' && !window.confirm(`Mark ${ids.length} registration(s) as Completed?\n\nCertificates will be generated and emailed to each student.`)) return;
    setBulkBusy(true);
    try {
      const r = await admin.bulkStatus(ids, bulkStatus);
      toast(`${r.updated} updated${bulkStatus === 'completed' ? `, ${r.emailed} certificate(s) emailed${r.emailFailures ? `, ${r.emailFailures} email(s) failed` : ''}` : ''}${r.failed ? `, ${r.failed} failed` : ''}.`, r.failed || r.emailFailures ? 'warn' : 'success');
      await load();
    } catch (e) { toast(e.message, 'error'); } finally { setBulkBusy(false); }
  };

  const exportFile = async (format, layout) => {
    try { await admin.download('/admin/export', { ...params, format, layout }); } catch (e) { toast(e.message, 'error'); }
  };

  return (
    <div className="space-y-5">
      <div className="admin-panel flex flex-wrap items-end justify-between gap-4 p-5">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-cyan">
            Participant Roster
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-white">Registrations</h1>
          <p className="mt-0.5 text-sm text-softwhite/70" aria-live="polite">
            {loading ? 'Loading…' : `${data.total} registration${data.total === 1 ? '' : 's'}`}
            {hasFilters ? ' match your filters' : ''}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-primary !px-4 !py-2 text-xs" onClick={() => exportFile('xlsx')}>
            Export Excel
          </button>
          <button type="button" className="btn-admin-ghost" onClick={() => exportFile('csv')}>
            Export CSV
          </button>
          <button type="button" className="btn-admin-ghost" onClick={() => exportFile('xlsx', 'by-event')}>
            Event-wise lists
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="admin-panel grid gap-2.5 p-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <label className="sm:col-span-2"><span className="sr-only">Search by name, roll number, email or mobile</span>
          <input type="search" className="admin-field" placeholder="Search name, roll, email, mobile" value={filters.search} onChange={setFilter('search')} />
        </label>
        <label><span className="sr-only">UG / PG category</span>
          <select className="admin-field" value={filters.level} onChange={setFilter('level')}>
            <option value="">All categories (UG/PG)</option>
            <option value="UG">UG only</option>
            <option value="PG">PG only</option>
          </select>
        </label>
        <label><span className="sr-only">College</span>
          <select className="admin-field" value={filters.college} onChange={setFilter('college')}><option value="">All colleges</option>{colleges.map((c) => <option key={c}>{c}</option>)}</select>
        </label>
        <label><span className="sr-only">Event</span>
          <select className="admin-field" value={filters.event} onChange={setFilter('event')}><option value="">All events</option>{events.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select>
        </label>
        <label><span className="sr-only">Participation</span>
          <select className="admin-field" value={filters.status} onChange={setFilter('status')}><option value="">Any participation</option>{PARTICIPATION.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}</select>
        </label>
        <label><span className="sr-only">Payment</span>
          <select className="admin-field" value={filters.payment} onChange={setFilter('payment')}><option value="">Any payment</option><option value="APPROVED">APPROVED</option><option value="REJECTED">REJECTED</option><option value="MANUAL REVIEW">MANUAL REVIEW</option></select>
        </label>
        <label><span className="sr-only">Certificate</span>
          <select className="admin-field" value={filters.certificate} onChange={setFilter('certificate')}><option value="">Any certificate</option><option value="none">No certificate yet</option><option value="sent">Emailed</option><option value="failed">Email failed</option><option value="pending">Generated, not emailed</option></select>
        </label>
        {hasFilters && (
          <button type="button" onClick={clear} className="text-left text-xs font-semibold text-cyan hover:underline">
            Clear filters
          </button>
        )}
      </div>

      {selected.size > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-cyan/35 bg-gradient-to-r from-electric/25 via-neon/20 to-cyan/15 p-3.5 text-white backdrop-blur-xl">
          <span className="font-display font-bold text-cyan">{selected.size} selected</span>
          <label className="flex items-center gap-2 text-sm text-softwhite">
            Mark as
            <select className="admin-field !w-auto !py-1.5 text-xs" value={bulkStatus} onChange={(e) => setBulkStatus(e.target.value)}>
              {PARTICIPATION.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
            </select>
          </label>
          <button type="button" disabled={bulkBusy} onClick={applyBulk} className="btn-primary !px-4 !py-1.5 text-xs">
            {bulkBusy ? 'Applying…' : 'Apply'}
          </button>
          <button type="button" onClick={() => setSelected(new Set())} className="text-xs font-medium text-softwhite underline hover:text-white">
            Clear selection
          </button>
        </div>
      )}

      {error && (
        <div role="alert" className="admin-panel border-rose-500/40 bg-rose-950/40 p-4 text-sm text-rose-200">
          {error} <button type="button" className="ml-2 font-semibold text-cyan underline" onClick={load}>Try again</button>
        </div>
      )}

      <div className="admin-table-wrap">
        <table className="w-full min-w-[1180px] text-left text-sm">
          <caption className="sr-only">Student registrations</caption>
          <thead className="border-b border-white/10 bg-[#080B1C]/70 text-xs uppercase tracking-wider text-mutedgrey">
            <tr>
              <th className="w-10 p-3.5">
                <input
                  type="checkbox"
                  aria-label="Select all on this page"
                  className="h-4 w-4 rounded border-white/25 bg-midnight accent-cyan"
                  checked={data.items.length > 0 && selected.size === data.items.length}
                  onChange={(e) => toggleAll(e.target.checked)}
                />
              </th>
              <th scope="col" className="p-3.5">Student</th>
              <th scope="col" className="p-3.5">College &amp; Dept</th>
              <th scope="col" className="p-3.5">Event</th>
              <th scope="col" className="p-3.5">Registered</th>
              <th scope="col" className="p-3.5">Payment &amp; Verification</th>
              <th scope="col" className="p-3.5">Participation</th>
              <th scope="col" className="p-3.5">Certificate</th>
            </tr>
          </thead>
          <tbody className={`divide-y divide-white/[0.06] ${loading ? 'opacity-50' : ''}`}>
            {!loading && data.items.length === 0 && (
              <tr>
                <td colSpan={8} className="p-12 text-center text-mutedgrey">
                  {hasFilters ? 'No registrations match these filters.' : 'No registrations yet. They will appear here as students sign up.'}
                </td>
              </tr>
            )}
            {data.items.map((r) => {
              const c = r.certificate;
              const b = busy[r.id];
              const pRec = r.paymentRecord;
              return (
                <tr key={r.id} className="align-top transition hover:bg-white/[0.03]">
                  <td className="p-3.5">
                    <input
                      type="checkbox"
                      aria-label={`Select ${r.student.name}`}
                      className="h-4 w-4 rounded border-white/25 bg-midnight accent-cyan"
                      checked={selected.has(r.id)}
                      onChange={(e) => setSelected((s) => { const n = new Set(s); e.target.checked ? n.add(r.id) : n.delete(r.id); return n; })}
                    />
                  </td>
                  <td className="p-3.5">
                    <p className="font-semibold text-white">
                      {r.student.name}{' '}
                      <span className="ml-1 rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-cyan">
                        {r.student.level}
                      </span>
                    </p>
                    <p className="mt-0.5 font-mono text-xs text-mutedgrey">{r.student.rollNumber}</p>
                    {r.student.mobileNumber && <p className="text-xs text-softwhite/75">{r.student.mobileNumber}</p>}
                    <a href={`mailto:${r.student.email}`} className="text-xs text-cyan hover:underline">{r.student.email}</a>
                  </td>
                  <td className="max-w-[14rem] p-3.5 text-softwhite/90">
                    <p>{r.student.college}</p>
                    {(r.student.department || r.student.yearOfStudy) && (
                      <p className="mt-0.5 text-xs text-mutedgrey">
                        {r.student.department}{r.student.yearOfStudy ? ` · ${r.student.yearOfStudy}` : ''}
                      </p>
                    )}
                  </td>
                  <td className="p-3.5">
                    <p className="font-medium text-white">{r.event.name}</p>
                    <p className="mt-0.5 font-mono text-xs text-cyan/85">{r.registrationId}</p>
                  </td>
                  <td className="p-3.5 font-mono text-xs text-mutedgrey">{fmtDate(r.registeredAt)}</td>
                  <td className="p-3.5">
                    <span className={`badge ${PAY_BADGE[r.student.payment.status] || PAY_BADGE.pending}`}>
                      {PAY_LABEL[r.student.payment.status] || 'MANUAL REVIEW'}
                    </span>
                    {pRec?.transactionStatus && (
                      <p className="mt-1.5 text-[11px] font-medium text-mutedgrey">Payment: {pRec.transactionStatus}</p>
                    )}
                    <p className="mt-0.5 font-mono text-xs text-softwhite/85">
                      ₹{r.student.payment.amount}{r.student.payment.transactionRef ? ` · ${r.student.payment.transactionRef}` : ''}
                    </p>
                    {pRec?.verifiedAt && (
                      <p className="text-[11px] text-mutedgrey">Reviewed {fmtDate(pRec.verifiedAt)}</p>
                    )}
                    <button
                      type="button"
                      onClick={() => setInspectRow(r)}
                      className="btn-admin-ghost mt-2 !px-2.5 !py-1 text-[11px]"
                    >
                      View details &amp; screenshot
                    </button>
                  </td>
                  <td className="p-3.5">
                    <select
                      aria-label={`Participation status for ${r.student.name}, ${r.event.name}`}
                      disabled={b}
                      className="admin-field !w-auto !py-1.5 text-xs"
                      value={r.participation}
                      onChange={(e) => changeStatus(r, e.target.value)}
                    >
                      {PARTICIPATION.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
                    </select>
                    {b && <span role="status" className="ml-2 text-xs text-cyan">Saving…</span>}
                  </td>
                  <td className="p-3.5">
                    {!c && r.participation !== 'completed' && (
                      <span className="text-xs text-mutedgrey">Available after Completed</span>
                    )}
                    {!c && r.participation === 'completed' && (
                      <button type="button" disabled={b} onClick={() => issue(r)} className="btn-primary !px-3 !py-1.5 text-xs">
                        Generate and send
                      </button>
                    )}
                    {c && (
                      <div className="space-y-1.5">
                        <span className={`badge ${EMAIL_BADGE[c.emailStatus]}`}>{certLabel[c.emailStatus]}</span>
                        <p className="font-mono text-xs text-softwhite/80">{c.certificateId}</p>
                        {c.emailedAt && (
                          <p className="text-[11px] text-mutedgrey">
                            Sent {fmtDate(c.emailedAt)}{c.resendCount ? ` (resent ${c.resendCount}×)` : ''}
                          </p>
                        )}
                        {c.emailStatus === 'failed' && c.lastError && (
                          <p className="max-w-[16rem] text-xs text-rose-300">{c.lastError}</p>
                        )}
                        {r.participation !== 'completed' ? (
                          <p className="text-xs text-amber-300">Status changed from Completed. Set it back to Completed to download or resend.</p>
                        ) : (
                          <div className="flex flex-wrap gap-1.5 pt-0.5">
                            <button type="button" disabled={b} onClick={() => download(r)} className="btn-admin-ghost !px-2.5 !py-1 text-[11px]">
                              Download PDF
                            </button>
                            <button type="button" disabled={b || c.emailStatus === 'sending'} onClick={() => resend(r)} className="btn-admin-ghost !px-2.5 !py-1 text-[11px]">
                              {c.emailStatus === 'failed' ? 'Retry email' : c.emailStatus === 'pending' ? 'Send email' : 'Resend'}
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between">
        <button type="button" className="btn-admin-ghost" disabled={page <= 1 || loading} onClick={() => setPage((p) => p - 1)}>
          Previous
        </button>
        <span className="font-mono text-xs text-mutedgrey">Page {data.page || page} of {data.pages || 1}</span>
        <button type="button" className="btn-admin-ghost" disabled={page >= (data.pages || 1) || loading} onClick={() => setPage((p) => p + 1)}>
          Next
        </button>
      </div>

      {inspectRow && (
        <PaymentInspectModal
          payment={inspectRow.paymentRecord}
          student={inspectRow.student}
          registrations={inspectRow.paymentRecord?.registrationIds?.length ? inspectRow.paymentRecord.registrationIds : [inspectRow.registrationId]}
          onClose={() => setInspectRow(null)}
          onUpdated={onPaymentUpdated}
        />
      )}
    </div>
  );
}
