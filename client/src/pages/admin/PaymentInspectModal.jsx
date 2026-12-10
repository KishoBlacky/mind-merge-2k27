import { useEffect, useState } from 'react';
import { admin } from '../../lib/api';
import { fmtDate, inr } from '../../lib/format';
import { useToast } from '../../Toast';
import { PAY_BADGE } from './adminTheme';

/**
 * Shared dark-glass modal for inspecting student details, securely loading the payment screenshot via JWT,
 * viewing expected vs verified transaction amounts, official receipt download, email delivery status + retry,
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
      className="fixed inset-0 z-[75] flex items-start justify-center overflow-auto bg-[#040611]/80 p-4 backdrop-blur-sm"
    >
      <div className="my-6 w-full max-w-4xl rounded-3xl border border-cyan/25 bg-[#0B1024]/95 p-6 text-white shadow-[0_30px_90px_-15px_rgba(0,0,0,0.9)] backdrop-blur-2xl">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-xl font-bold text-white">{student?.name || 'Participant'}</h2>
              <span className="badge border border-white/15 bg-white/10 text-cyan">{student?.level || payment.category}</span>
              <span className={`badge ${PAY_BADGE[payment.status] || PAY_BADGE.pending}`}>{payment.status}</span>
            </div>
            <p className="mt-1 font-mono text-xs text-mutedgrey">
              {payment.paymentId ? `Payment ID: ${payment.paymentId} · ` : ''}Submitted {fmtDate(payment.submittedAt)}
            </p>
          </div>
          <button type="button" onClick={onClose} className="btn-admin-ghost">Close</button>
        </div>

        <div className="mt-5 grid gap-6 lg:grid-cols-[1.15fr_1fr]">
          <div className="space-y-4">
            <div className="admin-card p-4 text-sm">
              <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-cyan">Participant details</h3>
              <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
                <dt className="text-mutedgrey">Roll number</dt><dd className="font-mono font-semibold text-white">{student?.rollNumber || '—'}</dd>
                <dt className="text-mutedgrey">Email</dt><dd className="text-softwhite">{student?.email || '—'}</dd>
                <dt className="text-mutedgrey">Mobile</dt><dd className="font-mono text-softwhite">{student?.mobileNumber || '—'}</dd>
                <dt className="text-mutedgrey">College</dt><dd className="text-softwhite">{student?.college || '—'}</dd>
                <dt className="text-mutedgrey">Department</dt><dd className="text-softwhite">{student?.department || '—'}</dd>
                <dt className="text-mutedgrey">Year of study</dt><dd className="text-softwhite">{student?.yearOfStudy || '—'}</dd>
              </dl>
              {registrations.length > 0 && (
                <div className="mt-3 border-t border-white/10 pt-2.5">
                  <p className="text-xs font-semibold text-mutedgrey">Registration IDs</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {registrations.map((rid) => (
                      <span key={rid} className="rounded-lg border border-cyan/30 bg-cyan/10 px-2 py-0.5 font-mono text-xs font-semibold text-cyan">{rid}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="admin-card p-4 text-sm">
              <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-vibrant">Payment &amp; verification details</h3>
              <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
                <dt className="text-mutedgrey">Category &amp; Fee</dt>
                <dd className="font-bold text-white">{payment.category || student?.level} · {inr(payment.expectedAmount ?? payment.amount)}</dd>
                {payment.merchantUpiId && (
                  <>
                    <dt className="text-mutedgrey">Merchant UPI ID</dt>
                    <dd className="font-mono text-xs font-semibold text-softwhite">{payment.merchantUpiId}</dd>
                  </>
                )}
                <dt className="text-mutedgrey">Submitted UTR</dt>
                <dd className="font-mono font-bold text-cyan">{payment.submittedUtr || payment.transactionId || '—'}</dd>
                <dt className="text-mutedgrey">Transaction Status</dt>
                <dd className="font-semibold text-white">{payment.transactionStatus || 'UNVERIFIED'}</dd>
                <dt className="text-mutedgrey">Verification Source</dt>
                <dd className="font-mono text-xs text-softwhite">{payment.verificationSource || 'MANUAL_REVIEW_REQUIRED'}</dd>
                {payment.verifiedTransactionAmount !== null && payment.verifiedTransactionAmount !== undefined && (
                  <>
                    <dt className="text-mutedgrey">Verified Amount</dt>
                    <dd className="font-bold text-emerald-300">{inr(payment.verifiedTransactionAmount)}</dd>
                  </>
                )}
                <dt className="text-mutedgrey">Submitted at</dt>
                <dd className="text-softwhite">{fmtDate(payment.submittedAt)}</dd>
                {payment.verifiedAt && (
                  <>
                    <dt className="text-mutedgrey">{payment.status === 'REJECTED' ? 'Rejected at' : 'Approved at'}</dt>
                    <dd className="text-softwhite">{fmtDate(payment.verifiedAt)}</dd>
                  </>
                )}
                {payment.verifiedBy && (
                  <>
                    <dt className="text-mutedgrey">Reviewed by</dt>
                    <dd className="text-softwhite">{payment.verifiedBy.name} ({payment.verifiedBy.email})</dd>
                  </>
                )}
              </dl>
              {payment.verificationDetails && (
                <p className="mt-3 rounded-lg border border-white/10 bg-[#0D1229] p-2.5 text-xs text-softwhite/85">
                  <strong className="text-white">Verification note:</strong> {payment.verificationDetails}
                </p>
              )}
              {payment.status === 'REJECTED' && payment.rejectionReason && (
                <div className="mt-3 rounded-lg border border-rose-500/40 bg-rose-950/50 p-3 text-xs text-rose-200">
                  <strong>Rejection reason:</strong> {payment.rejectionReason}
                </div>
              )}
            </div>

            {payment.status === 'APPROVED' && (
              <div className="rounded-xl border border-emerald-400/35 bg-emerald-950/35 p-4 text-sm space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-bold text-emerald-200">Official payment receipt</h3>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => admin.downloadReceipt(payment.id).catch((e) => toast(e.message, 'error'))}
                    className="inline-flex items-center rounded-xl bg-emerald-500 px-3.5 py-1.5 text-xs font-bold text-night transition hover:bg-emerald-400"
                  >
                    Download PDF Receipt
                  </button>
                </div>
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs">
                  <dt className="text-emerald-200/75">Receipt Number</dt>
                  <dd className="font-mono font-bold text-white">{payment.receipt?.receiptNumber || 'Generated on download'}</dd>
                  <dt className="text-emerald-200/75">Amount Paid</dt>
                  <dd className="font-bold text-white">{inr(payment.receipt?.amount ?? payment.verifiedTransactionAmount ?? payment.amount)}</dd>
                  <dt className="text-emerald-200/75">Transaction ID / UTR</dt>
                  <dd className="font-mono font-semibold text-cyan">{payment.receipt?.transactionId || payment.submittedUtr || payment.transactionId || '—'}</dd>
                  {payment.receipt?.generatedAt && (
                    <>
                      <dt className="text-emerald-200/75">Generated at</dt>
                      <dd className="text-emerald-100">{fmtDate(payment.receipt.generatedAt)}</dd>
                    </>
                  )}
                </dl>
              </div>
            )}

            {emailInfo && (
              <div className="admin-card p-4 text-sm space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-bold text-white">Email notification status</h3>
                  {emailInfo.status === 'failed' && (
                    <button type="button" disabled={busy} onClick={handleRetryEmail} className="inline-flex items-center rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-bold text-night hover:bg-amber-300">
                      {busy ? 'Sending…' : payment.status === 'APPROVED' ? 'Resend Receipt Email' : 'Retry Email'}
                    </button>
                  )}
                </div>
                <p className="text-xs text-softwhite/85">
                  Recipient: <strong className="text-white">{emailInfo.recipient || student?.email}</strong> · Status:{' '}
                  <strong className="uppercase text-cyan">{emailInfo.status}</strong>
                  {emailInfo.lastType ? ` (${emailInfo.lastType})` : ''}
                  {emailInfo.retryCount ? ` · Retries: ${emailInfo.retryCount}` : ''}
                </p>
                {emailInfo.error && (
                  <p className="rounded-lg border border-rose-500/35 bg-rose-950/50 p-2 text-xs text-rose-200">{emailInfo.error}</p>
                )}
              </div>
            )}

            <div className="admin-card p-4 text-sm">
              <h3 className="font-bold text-white">Verification history</h3>
              {(!payment.verificationHistory || payment.verificationHistory.length === 0) ? (
                <p className="mt-2 text-xs text-mutedgrey">Submitted on {fmtDate(payment.submittedAt)}.</p>
              ) : (
                <ul className="mt-2 space-y-2 text-xs">
                  {payment.verificationHistory.map((h, i) => (
                    <li key={i} className="flex flex-wrap items-baseline justify-between gap-2 rounded-lg border border-white/10 bg-[#0D1229] px-3 py-2 text-softwhite/85">
                      <span>
                        <strong className="uppercase text-white">{h.action}</strong>
                        {h.byName ? ` by ${h.byName}` : h.source ? ` (${h.source})` : ''}
                        {h.reason ? ` — "${h.reason}"` : ''}
                      </span>
                      <span className="font-mono text-mutedgrey">{fmtDate(h.at)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="space-y-4">
            <div className="admin-card p-4">
              <h3 className="text-sm font-bold text-white">Uploaded payment screenshot</h3>
              <div className="mt-3 flex min-h-[260px] items-center justify-center rounded-xl border border-white/10 bg-[#050814] p-2">
                {imgLoading && <p className="text-sm text-mutedgrey">Loading screenshot…</p>}
                {!imgLoading && imgError && <p className="text-sm text-rose-300">{imgError}</p>}
                {!imgLoading && !imgError && !payment.hasScreenshot && (
                  <p className="text-sm text-mutedgrey">No screenshot uploaded for this record.</p>
                )}
                {!imgLoading && imgUrl && (
                  <a href={imgUrl} target="_blank" rel="noreferrer" title="Open full size">
                    <img src={imgUrl} alt="Payment proof screenshot" className="max-h-[380px] w-auto rounded-lg object-contain" />
                  </a>
                )}
              </div>
              {imgUrl && (
                <p className="mt-2 text-right text-xs text-mutedgrey">Click the image to open full resolution in a new tab.</p>
              )}
            </div>

            {isManualReview ? (
              <div className="admin-card p-4 space-y-3">
                <h3 className="text-sm font-bold text-white">Admin review action</h3>
                {!rejectMode ? (
                  <div className="flex flex-wrap gap-2">
                    <button type="button" disabled={busy} onClick={handleApprove} className="inline-flex items-center rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-night transition hover:bg-emerald-400">
                      {busy ? 'Processing…' : 'Approve Registration'}
                    </button>
                    <button type="button" disabled={busy} onClick={() => setRejectMode(true)} className="inline-flex items-center rounded-xl bg-rose-500 px-4 py-2 text-xs font-bold text-white transition hover:bg-rose-400">
                      Reject Registration
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleReject} className="space-y-3">
                    <label className="block text-xs font-semibold text-softwhite">
                      Rejection reason (mandatory — emailed to participant)
                      <textarea
                        rows={3}
                        className="admin-field mt-1.5 text-sm"
                        placeholder="e.g. UTR not found in bank statement, or screenshot amount does not match fee."
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                      />
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <button type="submit" disabled={busy} className="inline-flex items-center rounded-xl bg-rose-500 px-4 py-2 text-xs font-bold text-white hover:bg-rose-400">
                        {busy ? 'Rejecting…' : 'Confirm Reject'}
                      </button>
                      <button type="button" disabled={busy} onClick={() => { setRejectMode(false); setReason(''); }} className="btn-admin-ghost">
                        Cancel
                      </button>
                    </div>
                  </form>
                )}
              </div>
            ) : (
              <div className="admin-card p-4 text-xs text-softwhite/85 space-y-2.5">
                <p>
                  {payment.status === 'APPROVED' && 'This registration has been APPROVED. Repeated approval is locked.'}
                  {payment.status === 'REJECTED' && 'This registration was REJECTED.'}
                </p>
                {payment.status === 'REJECTED' && (
                  <button type="button" disabled={busy} onClick={handleMarkManualReview} className="btn-admin-ghost">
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
