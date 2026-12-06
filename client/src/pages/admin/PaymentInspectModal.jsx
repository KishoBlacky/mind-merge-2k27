import { useEffect, useState } from 'react';
import { admin } from '../../lib/api';
import { fmtDate, inr } from '../../lib/format';
import { useToast } from '../../Toast';

const statusBadge = {
  APPROVED: 'bg-emerald-100 text-emerald-800',
  REJECTED: 'bg-red-100 text-red-700',
  'MANUAL REVIEW': 'bg-amber-100 text-amber-800',
};

/**
 * Shared modal for inspecting student details, securely loading the payment screenshot via JWT,
 * viewing expected vs verified transaction amounts, email delivery logs + retry, verification history,
 * and approving, rejecting (with mandatory reason), or marking for Manual Review.
 */
export default function PaymentInspectModal({ payment, student, registrations = [], onClose, onUpdated }) {
  const toast = useToast();
  const [imgUrl, setImgUrl] = useState('');
  const [imgLoading, setImgLoading] = useState(Boolean(payment?.id && payment?.hasScreenshot));
  const [imgError, setImgError] = useState('');
  const [rejectMode, setRejectMode] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl = '';
    if (!payment?.id || !payment?.hasScreenshot) {
      setImgLoading(false);
      return undefined;
    }
    setImgLoading(true);
    setImgError('');
    admin
      .fetchScreenshotUrl(payment.id)
      .then((url) => {
        if (!active) {
          URL.revokeObjectURL(url);
          return;
        }
        objectUrl = url;
        setImgUrl(url);
      })
      .catch((err) => {
        if (active) setImgError(err.message || 'Could not load screenshot.');
      })
      .finally(() => {
        if (active) setImgLoading(false);
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [payment?.id, payment?.hasScreenshot]);

  if (!payment) return null;

  const isManualReview = payment.status === 'MANUAL REVIEW';
  const emailInfo = payment.emailNotification;

  const handleApprove = async () => {
    if (!payment.id && !student?.id) return toast('No payment record ID found to approve.', 'error');
    if (!window.confirm(`Approve registration & payment ${payment.paymentId || ''} (${inr(payment.expectedAmount ?? payment.amount)}) for ${student?.name || 'this student'}?`)) return;
    setBusy(true);
    try {
      const res = payment.id
        ? await admin.approvePayment(payment.id)
        : await admin.setPayment(student.id, 'APPROVED');
      toast(`Registration APPROVED.${res.email?.sent ? ' Approval email sent.' : res.email?.error ? ` Email failed: ${res.email.error}` : ''}`, res.email?.error ? 'warn' : 'success');
      onUpdated(res.paymentRecord || res.payment);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async (e) => {
    e.preventDefault();
    if (!payment.id && !student?.id) return toast('No payment record ID found to reject.', 'error');
    const trimmed = reason.trim();
    if (trimmed.length < 3) {
      toast('Enter a clear rejection reason (at least 3 characters).', 'error');
      return;
    }
    setBusy(true);
    try {
      const res = payment.id
        ? await admin.rejectPayment(payment.id, trimmed)
        : await admin.setPayment(student.id, 'REJECTED', trimmed);
      toast(`Registration REJECTED.${res.email?.sent ? ' Rejection email sent.' : res.email?.error ? ` Email failed: ${res.email.error}` : ''}`, 'warn');
      setRejectMode(false);
      setReason('');
      onUpdated(res.paymentRecord || res.payment);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleMarkManualReview = async () => {
    const note = window.prompt('Enter note for Manual Review:', 'Flagged for administrator review.');
    if (note === null) return;
    setBusy(true);
    try {
      const res = payment.id
        ? await admin.markManualReview(payment.id, note)
        : await admin.setPayment(student.id, 'MANUAL REVIEW', note);
      toast('Marked for MANUAL REVIEW.');
      onUpdated(res.paymentRecord || res.payment);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleRetryEmail = async () => {
    if (!payment.id) return;
    setBusy(true);
    try {
      const res = await admin.retryPaymentEmail(payment.id);
      onUpdated(res.payment);
      if (res.email?.sent) toast('Email notification delivered.');
      else toast(`Email delivery failed: ${res.email?.error || 'Unknown error'}`, 'error');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Participant & Payment Verification Details"
      className="fixed inset-0 z-[75] flex items-start justify-center overflow-auto bg-slate-900/70 p-4"
    >
      <div className="my-6 w-full max-w-4xl rounded-2xl bg-white p-6 text-slate-900 shadow-2xl">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold">{student?.name || 'Participant'}</h2>
              <span className="badge bg-slate-100 text-slate-700">{student?.level || payment.category}</span>
              <span className={`badge ${statusBadge[payment.status] || 'bg-slate-100 text-slate-700'}`}>{payment.status}</span>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              {payment.paymentId ? `Payment ID: ${payment.paymentId} · ` : ''}Submitted {fmtDate(payment.submittedAt)}
            </p>
          </div>
          <button type="button" onClick={onClose} className="btn btn-outline-dark btn-sm">Close</button>
        </div>

        <div className="mt-5 grid gap-6 lg:grid-cols-[1.15fr_1fr]">
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
              <h3 className="font-bold text-slate-800">Participant details</h3>
              <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
                <dt className="text-slate-500">Roll number</dt><dd className="font-mono font-semibold">{student?.rollNumber || '—'}</dd>
                <dt className="text-slate-500">Email</dt><dd>{student?.email || '—'}</dd>
                <dt className="text-slate-500">Mobile</dt><dd>{student?.mobileNumber || '—'}</dd>
                <dt className="text-slate-500">College</dt><dd>{student?.college || '—'}</dd>
                <dt className="text-slate-500">Department</dt><dd>{student?.department || '—'}</dd>
                <dt className="text-slate-500">Year of study</dt><dd>{student?.yearOfStudy || '—'}</dd>
              </dl>
              {registrations.length > 0 && (
                <div className="mt-3 border-t border-slate-200 pt-2">
                  <p className="text-xs font-semibold text-slate-500">Registration IDs</p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {registrations.map((rid) => (
                      <span key={rid} className="rounded bg-white px-2 py-0.5 font-mono text-xs font-semibold border border-slate-200">{rid}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
              <h3 className="font-bold text-slate-800">Payment &amp; verification details</h3>
              <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
                <dt className="text-slate-500">Category &amp; Expected Fee</dt><dd className="font-bold">{payment.category || student?.level} · {inr(payment.expectedAmount ?? payment.amount)}</dd>
                {payment.merchantUpiId && (
                  <>
                    <dt className="text-slate-500">Merchant UPI ID</dt>
                    <dd className="font-mono text-xs font-semibold text-slate-800">{payment.merchantUpiId}</dd>
                  </>
                )}
                <dt className="text-slate-500">Submitted UTR</dt><dd className="font-mono font-bold text-royal">{payment.submittedUtr || payment.transactionId || '—'}</dd>
                <dt className="text-slate-500">Transaction Status</dt><dd className="font-semibold">{payment.transactionStatus || 'UNVERIFIED'}</dd>
                <dt className="text-slate-500">Verification Source</dt><dd className="font-mono text-xs">{payment.verificationSource || 'MANUAL_REVIEW_REQUIRED'}</dd>
                {payment.verifiedTransactionAmount !== null && payment.verifiedTransactionAmount !== undefined && (
                  <>
                    <dt className="text-slate-500">Verified Amount</dt>
                    <dd className="font-bold">{inr(payment.verifiedTransactionAmount)}</dd>
                  </>
                )}
                <dt className="text-slate-500">Submitted at</dt><dd>{fmtDate(payment.submittedAt)}</dd>
                {payment.verifiedAt && (
                  <>
                    <dt className="text-slate-500">{payment.status === 'REJECTED' ? 'Rejected at' : 'Approved at'}</dt>
                    <dd>{fmtDate(payment.verifiedAt)}</dd>
                  </>
                )}
                {payment.verifiedBy && (
                  <>
                    <dt className="text-slate-500">Reviewed by</dt>
                    <dd>{payment.verifiedBy.name} ({payment.verifiedBy.email})</dd>
                  </>
                )}
              </dl>
              {payment.verificationDetails && (
                <p className="mt-2 rounded-lg bg-white p-2.5 text-xs text-slate-700 border border-slate-200">
                  <strong>Verification note:</strong> {payment.verificationDetails}
                </p>
              )}
              {payment.status === 'REJECTED' && payment.rejectionReason && (
                <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                  <strong>Rejection reason:</strong> {payment.rejectionReason}
                </div>
              )}
            </div>

            {payment.status === 'APPROVED' && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-bold text-emerald-950">Official payment receipt</h3>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => admin.downloadReceipt(payment.id).catch((e) => toast(e.message, 'error'))}
                    className="btn btn-sm bg-emerald-600 text-white hover:bg-emerald-700"
                  >
                    Download PDF Receipt
                  </button>
                </div>
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs">
                  <dt className="text-slate-600">Receipt Number</dt>
                  <dd className="font-mono font-bold text-slate-900">{payment.receipt?.receiptNumber || 'Generated on download'}</dd>
                  <dt className="text-slate-600">Amount Paid</dt>
                  <dd className="font-bold text-slate-900">{inr(payment.receipt?.amount ?? payment.verifiedTransactionAmount ?? payment.amount)}</dd>
                  <dt className="text-slate-600">Transaction ID / UTR</dt>
                  <dd className="font-mono font-semibold text-royal">{payment.receipt?.transactionId || payment.submittedUtr || payment.transactionId || '—'}</dd>
                  {payment.receipt?.generatedAt && (
                    <>
                      <dt className="text-slate-600">Generated at</dt>
                      <dd>{fmtDate(payment.receipt.generatedAt)}</dd>
                    </>
                  )}
                </dl>
              </div>
            )}

            {emailInfo && (
              <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-bold text-slate-800">Email notification status</h3>
                  {emailInfo.status === 'failed' && (
                    <button type="button" disabled={busy} onClick={handleRetryEmail} className="btn btn-sm bg-amber-500 text-night hover:bg-amber-600">
                      {busy ? 'Sending…' : payment.status === 'APPROVED' ? 'Resend Receipt Email' : 'Retry Email'}
                    </button>
                  )}
                </div>
                <p className="text-xs text-slate-600">
                  Recipient: <strong>{emailInfo.recipient || student?.email}</strong> · Status: <strong className="uppercase">{emailInfo.status}</strong>
                  {emailInfo.lastType ? ` (${emailInfo.lastType})` : ''}
                  {emailInfo.retryCount ? ` · Retries: ${emailInfo.retryCount}` : ''}
                </p>
                {emailInfo.error && (
                  <p className="rounded-lg bg-red-50 p-2 text-xs text-red-700">{emailInfo.error}</p>
                )}
              </div>
            )}

            <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm">
              <h3 className="font-bold text-slate-800">Verification history</h3>
              {(!payment.verificationHistory || payment.verificationHistory.length === 0) ? (
                <p className="mt-2 text-xs text-slate-500">Submitted on {fmtDate(payment.submittedAt)}.</p>
              ) : (
                <ul className="mt-2 space-y-2 text-xs">
                  {payment.verificationHistory.map((h, i) => (
                    <li key={i} className="flex flex-wrap items-baseline justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2">
                      <span>
                        <strong className="uppercase">{h.action}</strong>
                        {h.byName ? ` by ${h.byName}` : h.source ? ` (${h.source})` : ''}
                        {h.reason ? ` — "${h.reason}"` : ''}
                      </span>
                      <span className="text-slate-500">{fmtDate(h.at)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <h3 className="text-sm font-bold text-slate-800">Uploaded payment screenshot</h3>
              <div className="mt-3 flex min-h-[260px] items-center justify-center rounded-xl border border-slate-200 bg-white p-2">
                {imgLoading && <p className="text-sm text-slate-500">Loading screenshot…</p>}
                {!imgLoading && imgError && <p className="text-sm text-red-600">{imgError}</p>}
                {!imgLoading && !imgError && !payment.hasScreenshot && (
                  <p className="text-sm text-slate-500">No screenshot uploaded for this record.</p>
                )}
                {!imgLoading && imgUrl && (
                  <a href={imgUrl} target="_blank" rel="noreferrer" title="Open full size">
                    <img src={imgUrl} alt="Payment proof screenshot" className="max-h-[380px] w-auto rounded-lg object-contain" />
                  </a>
                )}
              </div>
              {imgUrl && (
                <p className="mt-2 text-right text-xs text-slate-500">Click the image to open full resolution in a new tab.</p>
              )}
            </div>

            {isManualReview ? (
              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                <h3 className="text-sm font-bold text-slate-800">Admin review action</h3>
                {!rejectMode ? (
                  <div className="flex flex-wrap gap-2">
                    <button type="button" disabled={busy} onClick={handleApprove} className="btn btn-sm bg-emerald-600 text-white hover:bg-emerald-700">
                      {busy ? 'Processing…' : 'Approve Registration'}
                    </button>
                    <button type="button" disabled={busy} onClick={() => setRejectMode(true)} className="btn btn-sm bg-red-600 text-white hover:bg-red-700">
                      Reject Registration
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleReject} className="space-y-3">
                    <label className="block text-xs font-semibold text-slate-700">
                      Rejection reason (mandatory — emailed to participant)
                      <textarea
                        rows={3}
                        className="light-field mt-1 text-sm"
                        placeholder="e.g. UTR not found in bank statement, or screenshot amount does not match fee."
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                      />
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <button type="submit" disabled={busy} className="btn btn-sm bg-red-600 text-white hover:bg-red-700">
                        {busy ? 'Rejecting…' : 'Confirm Reject'}
                      </button>
                      <button type="button" disabled={busy} onClick={() => { setRejectMode(false); setReason(''); }} className="btn btn-outline-dark btn-sm">
                        Cancel
                      </button>
                    </div>
                  </form>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 space-y-2">
                <p>
                  {payment.status === 'APPROVED' && 'This registration has been APPROVED. Repeated approval is locked.'}
                  {payment.status === 'REJECTED' && 'This registration was REJECTED.'}
                </p>
                {payment.status === 'REJECTED' && (
                  <button type="button" disabled={busy} onClick={handleMarkManualReview} className="btn btn-outline-dark btn-sm">
                    Reopen for Manual Review
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
