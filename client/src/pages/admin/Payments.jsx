import { useCallback, useEffect, useRef, useState } from 'react';
import { admin } from '../../lib/api';
import { fmtDate, inr } from '../../lib/format';
import { useToast } from '../../Toast';
import PaymentInspectModal from './PaymentInspectModal';
import { EMAIL_TEXT_TONE, PAY_BADGE, TX_BADGE } from './adminTheme';

export default function Payments({
  fixedStatus = '',
  title = 'Payment Verification & Review',
  eyebrow = 'Verification Queue',
}) {
  const toast = useToast();
  const [filters, setFilters] = useState({ search: '', category: '', status: fixedStatus });
  const [debounced, setDebounced] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');
  const [inspecting, setInspecting] = useState(null);
  const reqId = useRef(0);

  useEffect(() => {
    setPage(1);
    setFilters((f) => ({ ...f, status: fixedStatus }));
  }, [fixedStatus]);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(filters.search), 300);
    return () => clearTimeout(t);
  }, [filters.search]);

  const effectiveStatus = fixedStatus || filters.status;
  const queryKey = JSON.stringify({ search: debounced, category: filters.category, status: effectiveStatus });

  const load = useCallback(async () => {
    const id = ++reqId.current;
    setLoading(true);
    setError('');
    try {
      const r = await admin.payments({ ...JSON.parse(queryKey), page, limit: 25 });
      if (id === reqId.current) setData(r);
    } catch (e) {
      if (id === reqId.current) setError(e.message);
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, [queryKey, page]);

  useEffect(() => { load(); }, [load]);

  const setFilter = (k) => (e) => {
    setPage(1);
    setFilters((f) => ({ ...f, [k]: e.target.value }));
  };

  const replaceRow = (updated) => {
    setData((d) => ({ ...d, items: d.items.map((x) => (x.id === updated.id ? updated : x)) }));
  };

  const quickApprove = async (p) => {
    if (!window.confirm(`Approve registration & payment ${p.paymentId} (${inr(p.expectedAmount ?? p.amount)}) for ${p.student?.name}?`)) return;
    setBusyId(p.id);
    try {
      const res = await admin.approvePayment(p.id);
      replaceRow(res.payment);
      toast(`Registration ${p.registrationIds?.[0] || p.paymentId} APPROVED.${res.email?.sent ? ' Confirmation email sent.' : res.email?.error ? ` Email failed: ${res.email.error}` : ''}`, res.email?.error ? 'warn' : 'success');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusyId('');
    }
  };

  const quickManualReview = async (p) => {
    const note = window.prompt('Optional note for marking Manual Review:', 'Flagged for manual verification by administrator.');
    if (note === null) return;
    setBusyId(p.id);
    try {
      const res = await admin.markManualReview(p.id, note);
      replaceRow(res.payment);
      toast(`Payment ${p.paymentId} marked for MANUAL REVIEW.`);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusyId('');
    }
  };

  const retryEmail = async (p) => {
    setBusyId(p.id);
    try {
      const res = await admin.retryPaymentEmail(p.id);
      replaceRow(res.payment);
      if (res.email?.sent) toast(`Email delivered to ${p.student?.email}.`);
      else toast(`Email retry failed: ${res.email?.error || 'Unknown error'}`, 'error');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusyId('');
    }
  };

  const onModalUpdated = (updated) => {
    replaceRow(updated);
    setInspecting(updated);
  };

  const pageSize = 25;

  return (
    <div className="space-y-5">
      <div className="admin-panel flex flex-wrap items-end justify-between gap-4 p-5">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-cyan">{eyebrow}</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-white">{title}</h1>
          <p className="mt-0.5 text-sm text-softwhite/70">
            {loading ? 'Loading…' : `${data.total} payment submission${data.total === 1 ? '' : 's'}`}
          </p>
        </div>
        <button type="button" className="btn-admin-ghost" onClick={load}>Refresh</button>
      </div>

      <div className={`admin-panel grid gap-2.5 p-3.5 sm:grid-cols-2 ${fixedStatus ? 'lg:grid-cols-3' : 'lg:grid-cols-4'}`}>
        <label className="lg:col-span-2"><span className="sr-only">Search by name, registration ID or UTR</span>
          <input
            type="search"
            className="admin-field"
            placeholder="Search participant name, email, Registration ID, Payment ID, or UTR"
            value={filters.search}
            onChange={setFilter('search')}
          />
        </label>
        <label><span className="sr-only">Category</span>
          <select className="admin-field" value={filters.category} onChange={setFilter('category')}>
            <option value="">All categories (UG &amp; PG)</option>
            <option value="UG">UG only (₹100)</option>
            <option value="PG">PG only (₹150)</option>
          </select>
        </label>
        {!fixedStatus && (
          <label><span className="sr-only">Registration status</span>
            <select className="admin-field" value={filters.status} onChange={setFilter('status')}>
              <option value="">All statuses</option>
              <option value="APPROVED">APPROVED</option>
              <option value="REJECTED">REJECTED</option>
              <option value="MANUAL REVIEW">MANUAL REVIEW</option>
            </select>
          </label>
        )}
      </div>

      {error && (
        <div role="alert" className="admin-panel border-rose-500/40 bg-rose-950/40 p-4 text-sm text-rose-200">
          {error} <button type="button" className="ml-2 font-semibold text-cyan underline" onClick={load}>Try again</button>
        </div>
      )}

      <div className="admin-table-wrap">
        <table className="w-full min-w-[1400px] text-left text-sm">
          <caption className="sr-only">Student payment verification records</caption>
          <thead className="border-b border-white/10 bg-[#080B1C]/70 text-xs uppercase tracking-wider text-mutedgrey">
            <tr>
              <th scope="col" className="p-3.5">S.No</th>
              <th scope="col" className="p-3.5">Registration ID</th>
              <th scope="col" className="p-3.5">Participant Name</th>
              <th scope="col" className="p-3.5">Email Address</th>
              <th scope="col" className="p-3.5">Mobile Number</th>
              <th scope="col" className="p-3.5">Category</th>
              <th scope="col" className="p-3.5">Expected Amount</th>
              <th scope="col" className="p-3.5">Submitted UTR</th>
              <th scope="col" className="p-3.5">Payment Screenshot</th>
              <th scope="col" className="p-3.5">Verification Status</th>
              <th scope="col" className="p-3.5">Registration Status</th>
              <th scope="col" className="p-3.5">Submission Date</th>
              <th scope="col" className="p-3.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className={`divide-y divide-white/[0.06] ${loading ? 'opacity-50' : ''}`}>
            {!loading && data.items.length === 0 && (
              <tr><td colSpan={13} className="p-12 text-center text-mutedgrey">No payment submissions match these filters.</td></tr>
            )}
            {data.items.map((p, idx) => {
              const sno = (page - 1) * pageSize + idx + 1;
              const isBusy = busyId === p.id;
              const emailState = p.emailNotification?.status || 'pending';
              return (
                <tr key={p.id} className="align-top transition hover:bg-white/[0.03]">
                  <td className="p-3.5 font-mono text-xs text-mutedgrey">{sno}</td>
                  <td className="p-3.5">
                    {p.registrationIds?.length > 0 ? (
                      <div className="space-y-0.5">
                        {p.registrationIds.map((rid) => (
                          <p key={rid} className="font-mono text-xs font-bold text-cyan">{rid}</p>
                        ))}
                      </div>
                    ) : (
                      <span className="font-mono text-xs text-mutedgrey">{p.paymentId}</span>
                    )}
                  </td>
                  <td className="p-3.5">
                    <p className="font-semibold text-white">{p.student?.name || '—'}</p>
                    <p className="font-mono text-[11px] text-mutedgrey">{p.student?.rollNumber}</p>
                  </td>
                  <td className="p-3.5 text-xs text-softwhite/85 break-all">{p.student?.email || '—'}</td>
                  <td className="p-3.5 font-mono text-xs text-softwhite/85">{p.student?.mobileNumber || '—'}</td>
                  <td className="p-3.5">
                    <span className="badge border border-white/15 bg-white/10 text-white">{p.category}</span>
                  </td>
                  <td className="p-3.5">
                    <p className="font-mono font-bold text-white">{inr(p.expectedAmount ?? p.amount)}</p>
                    {p.verifiedTransactionAmount !== null && p.verifiedTransactionAmount !== undefined && (
                      <p className="text-[11px] text-emerald-300">Verified: {inr(p.verifiedTransactionAmount)}</p>
                    )}
                  </td>
                  <td className="p-3.5 font-mono text-xs font-semibold text-cyan">
                    {p.submittedUtr || p.transactionId || '—'}
                    {p.receipt?.receiptNumber && (
                      <p className="mt-1 font-mono text-[11px] font-semibold text-emerald-300">
                        Receipt: {p.receipt.receiptNumber}
                      </p>
                    )}
                  </td>
                  <td className="p-3.5">
                    {p.hasScreenshot ? (
                      <button
                        type="button"
                        onClick={() => setInspecting(p)}
                        className="btn-admin-ghost !px-2.5 !py-1 text-[11px]"
                      >
                        View screenshot
                      </button>
                    ) : (
                      <span className="text-xs text-mutedgrey">No file</span>
                    )}
                  </td>
                  <td className="p-3.5 space-y-1">
                    <span className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-semibold ${TX_BADGE[p.transactionStatus] || TX_BADGE.UNVERIFIED}`}>
                      {p.transactionStatus || 'UNVERIFIED'}
                    </span>
                    <p className="text-[11px] text-mutedgrey">{p.verificationSource}</p>
                    <p className={`text-[11px] font-medium ${EMAIL_TEXT_TONE[emailState] || 'text-mutedgrey'}`}>
                      Email: {emailState}{p.emailNotification?.retryCount ? ` (retries: ${p.emailNotification.retryCount})` : ''}
                    </p>
                  </td>
                  <td className="p-3.5">
                    <span className={`badge ${PAY_BADGE[p.status] || PAY_BADGE.pending}`}>{p.status}</span>
                    {p.status === 'REJECTED' && p.rejectionReason && (
                      <p className="mt-1 max-w-[13rem] text-xs text-rose-300">{p.rejectionReason}</p>
                    )}
                    {p.verifiedAt && (
                      <p className="mt-1 text-[11px] text-mutedgrey">{fmtDate(p.verifiedAt)}</p>
                    )}
                  </td>
                  <td className="p-3.5 font-mono text-xs text-mutedgrey">{fmtDate(p.submittedAt)}</td>
                  <td className="p-3.5 text-right">
                    <div className="flex flex-wrap justify-end gap-1.5">
                      <button type="button" onClick={() => setInspecting(p)} className="btn-admin-ghost !px-2.5 !py-1 text-[11px]">
                        Inspect
                      </button>
                      {p.status === 'MANUAL REVIEW' && (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => quickApprove(p)}
                            className="inline-flex items-center rounded-xl bg-emerald-500/85 px-2.5 py-1 text-[11px] font-bold text-night transition hover:bg-emerald-400 disabled:opacity-50"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setInspecting(p)}
                            className="inline-flex items-center rounded-xl bg-rose-500/85 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-rose-500 disabled:opacity-50"
                          >
                            Reject
                          </button>
                        </>
                      )}
                      {p.status === 'REJECTED' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => quickManualReview(p)}
                          className="btn-admin-ghost !px-2.5 !py-1 text-[11px]"
                        >
                          Manual Review
                        </button>
                      )}
                      {p.status === 'APPROVED' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => admin.downloadReceipt(p.id).catch((e) => toast(e.message, 'error'))}
                          className="btn-admin-ghost !border-emerald-400/35 !px-2.5 !py-1 text-[11px] !text-emerald-300 hover:!bg-emerald-500/15"
                        >
                          Receipt PDF
                        </button>
                      )}
                      {emailState === 'failed' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => retryEmail(p)}
                          className="inline-flex items-center rounded-xl bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-night transition hover:bg-amber-300 disabled:opacity-50"
                        >
                          {p.status === 'APPROVED' ? 'Resend Receipt' : 'Retry Email'}
                        </button>
                      )}
                    </div>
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

      {inspecting && (
        <PaymentInspectModal
          payment={inspecting}
          student={inspecting.student}
          registrations={inspecting.registrationIds || []}
          onClose={() => setInspecting(null)}
          onUpdated={onModalUpdated}
        />
      )}
    </div>
  );
}
