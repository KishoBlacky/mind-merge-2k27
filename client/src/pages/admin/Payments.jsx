import { useCallback, useEffect, useRef, useState } from 'react';
import { admin } from '../../lib/api';
import { fmtDate, inr } from '../../lib/format';
import { useToast } from '../../Toast';
import PaymentInspectModal from './PaymentInspectModal';

const badgeTone = {
  APPROVED: 'bg-emerald-100 text-emerald-800',
  REJECTED: 'bg-red-100 text-red-700',
  'MANUAL REVIEW': 'bg-amber-100 text-amber-800',
};

const txTone = {
  SUCCESS: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  FAILED: 'bg-red-50 text-red-700 border-red-200',
  INVALID: 'bg-red-50 text-red-700 border-red-200',
  AMOUNT_MISMATCH: 'bg-red-50 text-red-700 border-red-200',
  UNVERIFIED: 'bg-slate-100 text-slate-700 border-slate-200',
};

const emailTone = {
  sent: 'text-emerald-700',
  failed: 'text-red-600',
  pending: 'text-slate-500',
};

export default function Payments() {
  const toast = useToast();
  const [filters, setFilters] = useState({ search: '', category: '', status: '' });
  const [debounced, setDebounced] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');
  const [inspecting, setInspecting] = useState(null);
  const reqId = useRef(0);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(filters.search), 300);
    return () => clearTimeout(t);
  }, [filters.search]);

  const queryKey = JSON.stringify({ ...filters, search: debounced });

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

  const sel = 'light-field !py-1.5 text-sm';
  const pageSize = 25;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Payment Verification &amp; Review</h1>
          <p className="text-sm text-slate-500">
            {loading ? 'Loading…' : `${data.total} payment submission${data.total === 1 ? '' : 's'}`}
          </p>
        </div>
        <button type="button" className="btn btn-outline-dark btn-sm" onClick={load}>Refresh</button>
      </div>

      <div className="grid gap-2 rounded-xl border border-slate-200 bg-white p-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="lg:col-span-2"><span className="sr-only">Search by name, registration ID or UTR</span>
          <input
            type="search"
            className={sel}
            placeholder="Search participant name, email, Registration ID, Payment ID, or UTR"
            value={filters.search}
            onChange={setFilter('search')}
          />
        </label>
        <label><span className="sr-only">Category</span>
          <select className={sel} value={filters.category} onChange={setFilter('category')}>
            <option value="">All categories (UG &amp; PG)</option>
            <option value="UG">UG only (₹100)</option>
            <option value="PG">PG only (₹150)</option>
          </select>
        </label>
        <label><span className="sr-only">Registration status</span>
          <select className={sel} value={filters.status} onChange={setFilter('status')}>
            <option value="">All statuses</option>
            <option value="APPROVED">APPROVED</option>
            <option value="REJECTED">REJECTED</option>
            <option value="MANUAL REVIEW">MANUAL REVIEW</option>
          </select>
        </label>
      </div>

      {error && (
        <div role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">
          {error} <button type="button" className="underline" onClick={load}>Try again</button>
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full min-w-[1400px] text-left text-sm">
          <caption className="sr-only">Student payment verification records</caption>
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
            <tr>
              <th scope="col" className="p-3">S.No</th>
              <th scope="col" className="p-3">Registration ID</th>
              <th scope="col" className="p-3">Participant Name</th>
              <th scope="col" className="p-3">Email Address</th>
              <th scope="col" className="p-3">Mobile Number</th>
              <th scope="col" className="p-3">Category</th>
              <th scope="col" className="p-3">Expected Amount</th>
              <th scope="col" className="p-3">Submitted UTR</th>
              <th scope="col" className="p-3">Payment Screenshot</th>
              <th scope="col" className="p-3">Verification Status</th>
              <th scope="col" className="p-3">Registration Status</th>
              <th scope="col" className="p-3">Submission Date</th>
              <th scope="col" className="p-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className={loading ? 'opacity-50' : ''}>
            {!loading && data.items.length === 0 && (
              <tr><td colSpan={13} className="p-10 text-center text-slate-500">No payment submissions match these filters.</td></tr>
            )}
            {data.items.map((p, idx) => {
              const sno = (page - 1) * pageSize + idx + 1;
              const isBusy = busyId === p.id;
              const emailState = p.emailNotification?.status || 'pending';
              return (
                <tr key={p.id} className="border-t border-slate-100 align-top">
                  <td className="p-3 font-mono text-xs text-slate-500">{sno}</td>
                  <td className="p-3">
                    {p.registrationIds?.length > 0 ? (
                      <div className="space-y-0.5">
                        {p.registrationIds.map((rid) => (
                          <p key={rid} className="font-mono text-xs font-bold text-slate-800">{rid}</p>
                        ))}
                      </div>
                    ) : (
                      <span className="font-mono text-xs text-slate-500">{p.paymentId}</span>
                    )}
                  </td>
                  <td className="p-3">
                    <p className="font-semibold text-slate-900">{p.student?.name || '—'}</p>
                    <p className="font-mono text-[11px] text-slate-500">{p.student?.rollNumber}</p>
                  </td>
                  <td className="p-3 text-xs text-slate-700 break-all">{p.student?.email || '—'}</td>
                  <td className="p-3 font-mono text-xs text-slate-700">{p.student?.mobileNumber || '—'}</td>
                  <td className="p-3"><span className="badge bg-slate-100 text-slate-800">{p.category}</span></td>
                  <td className="p-3">
                    <p className="font-bold text-slate-900">{inr(p.expectedAmount ?? p.amount)}</p>
                    {p.verifiedTransactionAmount !== null && p.verifiedTransactionAmount !== undefined && (
                      <p className="text-[11px] text-slate-500">Verified: {inr(p.verifiedTransactionAmount)}</p>
                    )}
                  </td>
                  <td className="p-3 font-mono text-xs font-semibold text-royal">{p.submittedUtr || p.transactionId || '—'}
                    {p.receipt?.receiptNumber && (
                      <p className="mt-0.5 font-mono text-[11px] font-semibold text-emerald-700">
                        Receipt: {p.receipt.receiptNumber}
                      </p>
                    )}
                  </td>
                  <td className="p-3">
                    {p.hasScreenshot ? (
                      <button
                        type="button"
                        onClick={() => setInspecting(p)}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-royal hover:bg-slate-50"
                      >
                        View screenshot
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400">No file</span>
                    )}
                  </td>
                  <td className="p-3 space-y-1">
                    <span className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-semibold ${txTone[p.transactionStatus] || txTone.UNVERIFIED}`}>
                      {p.transactionStatus || 'UNVERIFIED'}
                    </span>
                    <p className="text-[11px] text-slate-500">{p.verificationSource}</p>
                    <p className={`text-[11px] font-medium ${emailTone[emailState] || 'text-slate-500'}`}>
                      Email: {emailState}{p.emailNotification?.retryCount ? ` (retries: ${p.emailNotification.retryCount})` : ''}
                    </p>
                  </td>
                  <td className="p-3">
                    <span className={`badge ${badgeTone[p.status] || 'bg-slate-100 text-slate-700'}`}>{p.status}</span>
                    {p.status === 'REJECTED' && p.rejectionReason && (
                      <p className="mt-1 max-w-[13rem] text-xs text-red-600">{p.rejectionReason}</p>
                    )}
                    {p.verifiedAt && (
                      <p className="mt-1 text-[11px] text-slate-500">{fmtDate(p.verifiedAt)}</p>
                    )}
                  </td>
                  <td className="p-3 text-xs text-slate-600">{fmtDate(p.submittedAt)}</td>
                  <td className="p-3 text-right">
                    <div className="flex flex-wrap justify-end gap-1.5">
                      <button type="button" onClick={() => setInspecting(p)} className="btn btn-outline-dark btn-sm !px-2.5 !py-1">
                        Inspect
                      </button>
                      {p.status === 'MANUAL REVIEW' && (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => quickApprove(p)}
                            className="btn btn-sm !px-2.5 !py-1 bg-emerald-600 text-white hover:bg-emerald-700"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setInspecting(p)}
                            className="btn btn-sm !px-2.5 !py-1 bg-red-600 text-white hover:bg-red-700"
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
                          className="btn btn-outline-dark btn-sm !px-2.5 !py-1"
                        >
                          Manual Review
                        </button>
                      )}
                      {p.status === 'APPROVED' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => admin.downloadReceipt(p.id).catch((e) => toast(e.message, 'error'))}
                          className="btn btn-outline-dark btn-sm !px-2.5 !py-1"
                        >
                          Receipt PDF
                        </button>
                      )}
                      {emailState === 'failed' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => retryEmail(p)}
                          className="btn btn-sm !px-2.5 !py-1 bg-amber-500 text-night hover:bg-amber-600"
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
        <button type="button" className="btn btn-outline-dark btn-sm" disabled={page <= 1 || loading} onClick={() => setPage((p) => p - 1)}>Previous</button>
        <span className="text-sm text-slate-500">Page {data.page || page} of {data.pages || 1}</span>
        <button type="button" className="btn btn-outline-dark btn-sm" disabled={page >= (data.pages || 1) || loading} onClick={() => setPage((p) => p + 1)}>Next</button>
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
