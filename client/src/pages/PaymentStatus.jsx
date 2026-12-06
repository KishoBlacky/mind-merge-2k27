import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { fmtDate, inr } from '../lib/format.js';
import { PageShell } from '../components/ui.jsx';

const statusMeta = {
  RECEIVED: {
    badge: 'border-cyan/40 bg-cyan/15 text-cyan',
    box: 'border-electric/40 bg-electric/15 text-white',
    title: 'Payment Details Received',
    label: 'DETAILS RECEIVED',
  },
  APPROVED: {
    badge: 'border-emerald-400/40 bg-emerald-500/20 text-emerald-200',
    box: 'border-emerald-400/40 bg-emerald-950/50 text-white',
    title: 'Registration Confirmed',
    label: 'APPROVED',
  },
  REJECTED: {
    badge: 'border-rose-400/40 bg-rose-500/20 text-rose-200',
    box: 'border-rose-400/40 bg-rose-950/50 text-white',
    title: 'Payment Verification Unsuccessful',
    label: 'REJECTED',
  },
};

export default function PaymentStatus() {
  const [params] = useSearchParams();
  const [registrationId, setRegistrationId] = useState(() => params.get('registrationId') || '');
  const [email, setEmail] = useState(() => params.get('email') || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  async function lookup(regIdVal, emailVal) {
    setError('');
    const rid = regIdVal.trim().toUpperCase();
    const em = emailVal.trim().toLowerCase();
    if (!/^MM27-[A-Z0-9]{8}$/.test(rid)) {
      setError('Enter a valid Registration ID (for example, MM27-7K3Q9XZA).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)) {
      setError('Enter your registered email address.');
      return;
    }
    setLoading(true);
    try {
      const data = await api.paymentStatus({ registrationId: rid, email: em });
      setResult(data);
    } catch (err) {
      setResult(null);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const rid = params.get('registrationId');
    const em = params.get('email');
    if (rid && em) {
      lookup(rid, em);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onSubmit = (e) => {
    e.preventDefault();
    lookup(registrationId, email);
  };

  const meta = result ? statusMeta[result.payment.status] || statusMeta.RECEIVED : null;

  return (
    <PageShell
      eyebrow="Verification Tracker"
      title="Registration & Payment Status"
      lead="Enter your Registration ID and the email address used during registration to view real-time verification status."
      right={
        <Link to="/register" className="btn-primary px-5 py-2.5 text-xs uppercase tracking-wider">
          New Registration
        </Link>
      }
    >
      <div className="mx-auto max-w-2xl">
        <form onSubmit={onSubmit} noValidate className="glass-panel space-y-5 p-6 sm:p-7">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="registrationId" className="mb-1.5 block text-sm font-semibold text-softwhite">
                Registration ID
              </label>
              <input
                id="registrationId"
                name="registrationId"
                className="field font-mono uppercase"
                placeholder="MM27-XXXXXXXX"
                value={registrationId}
                onChange={(e) => setRegistrationId(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="statusEmail" className="mb-1.5 block text-sm font-semibold text-softwhite">
                Registered Email
              </label>
              <input
                id="statusEmail"
                name="email"
                type="email"
                className="field"
                placeholder="name@college.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="rounded-xl border border-rose-500/40 bg-rose-950/60 p-3.5 text-sm font-medium text-rose-100">
              {error}
            </p>
          )}

          <button type="submit" disabled={loading} className="btn-primary w-full py-3.5 text-sm uppercase tracking-wider sm:w-auto sm:px-8">
            {loading ? 'Checking status…' : 'Check Payment Status'}
          </button>
        </form>

        {result && meta && (
          <div className="glass-panel mt-8 space-y-6 p-6 sm:p-7">
            <div className={`rounded-2xl border p-5 ${meta.box}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold uppercase tracking-wider text-softwhite">
                  {meta.title}
                </span>
                <span className={`rounded-full border px-3 py-0.5 text-xs font-extrabold ${meta.badge}`}>
                  {result.payment.statusLabel || meta.label}
                </span>
              </div>
              <p className="mt-2 font-display text-lg font-bold text-white">{result.payment.statusMessage}</p>
              {result.payment.status === 'REJECTED' && result.payment.rejectionReason && (
                <div className="mt-3 rounded-xl border border-rose-400/30 bg-black/30 p-3 text-sm text-rose-100">
                  <span className="font-bold">Reason provided by admin: </span>
                  <span>{result.payment.rejectionReason}</span>
                </div>
              )}
            </div>

            <div className="grid gap-5 rounded-2xl border border-white/10 bg-midnight/75 p-5 text-sm sm:grid-cols-2">
              <div className="space-y-1">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-cyan">Student</p>
                <p className="font-display text-base font-bold text-white">
                  {result.student.name} ({result.student.level})
                </p>
                <p className="font-mono text-xs text-softwhite/80">{result.student.rollNumber}</p>
                <p className="text-softwhite/85">{result.student.college}</p>
                {result.student.department && (
                  <p className="text-mutedgrey">
                    {result.student.department}
                    {result.student.yearOfStudy ? ` · ${result.student.yearOfStudy}` : ''}
                  </p>
                )}
              </div>

              <div className="space-y-1.5 text-softwhite/90">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-vibrant">
                  Payment Details
                </p>
                {result.payment.paymentId && (
                  <p>
                    <strong className="text-white">Payment ID:</strong>{' '}
                    <span className="font-mono text-cyan">{result.payment.paymentId}</span>
                  </p>
                )}
                <p>
                  <strong className="text-white">Amount:</strong> {inr(result.payment.amount)}
                </p>
                <p>
                  <strong className="text-white">UTR / Transaction ID:</strong>{' '}
                  <span className="font-mono">{result.payment.transactionId || '—'}</span>
                </p>
                <p>
                  <strong className="text-white">Submitted:</strong> {fmtDate(result.payment.submittedAt)}
                </p>
                {result.payment.verifiedAt && (
                  <p>
                    <strong className="text-white">Reviewed:</strong> {fmtDate(result.payment.verifiedAt)}
                  </p>
                )}
              </div>
            </div>

            <div>
              <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-cyan">
                Registered Events
              </h2>
              <ul className="mt-2.5 divide-y divide-white/10 rounded-2xl border border-white/10 bg-midnight/75 text-sm">
                {result.registrations.map((r) => (
                  <li key={r.registrationId} className="flex flex-wrap items-center justify-between gap-2 p-3.5">
                    <span className="font-semibold text-white">{r.eventName}</span>
                    <span className="rounded-md border border-cyan/30 bg-cyan/10 px-2.5 py-0.5 font-mono text-xs font-bold text-cyan">
                      {r.registrationId}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-wrap gap-3 pt-1">
              <Link to="/contact" className="btn-ghost px-4 py-2 text-xs uppercase tracking-wider">
                Need help? Contact coordinators
              </Link>
              <Link to="/events" className="btn-dark px-4 py-2 text-xs uppercase tracking-wider">
                Browse events
              </Link>
            </div>
          </div>
        )}
      </div>
    </PageShell>
  );
}
