import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import { fmtDate, inr } from '../lib/format';
import { PageShell } from '../components/ui';

const statusMeta = {
  RECEIVED: {
    badge: 'bg-sky/20 text-royal border-royal/30',
    box: 'border-royal/30 bg-indigo-50 text-indigo-950',
    title: 'Payment Details Received',
    label: 'DETAILS RECEIVED',
  },
  APPROVED: {
    badge: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    box: 'border-emerald-300 bg-emerald-50 text-emerald-950',
    title: 'Registration Confirmed',
    label: 'APPROVED',
  },
  REJECTED: {
    badge: 'bg-red-100 text-red-800 border-red-300',
    box: 'border-red-300 bg-red-50 text-red-950',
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
    <PageShell>
      <div className="mx-auto max-w-2xl">
        <h1 className="text-4xl font-extrabold sm:text-5xl">Registration &amp; Payment Status</h1>
        <p className="mt-3 text-white/80">
          Enter your Registration ID and the email address used during registration to check your registration status.
        </p>

        <form onSubmit={onSubmit} noValidate className="mt-8 space-y-4 rounded-2xl border border-white/15 bg-white/10 p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="registrationId" className="mb-1.5 block text-sm font-semibold">Registration ID</label>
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
              <label htmlFor="statusEmail" className="mb-1.5 block text-sm font-semibold">Registered Email</label>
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
            <p role="alert" className="rounded-xl border border-red-300/40 bg-red-500/20 p-3 text-sm font-medium text-red-100">
              {error}
            </p>
          )}

          <button type="submit" disabled={loading} className="btn btn-primary">
            {loading ? 'Checking status…' : 'Check Payment Status'}
          </button>
        </form>

        {result && meta && (
          <div className="mt-8 rounded-3xl bg-paper p-6 text-night shadow-ticket">
            <div className={`rounded-2xl border p-5 ${meta.box}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-bold uppercase tracking-wide">{meta.title}</span>
                <span className={`rounded-full border px-3 py-0.5 text-xs font-extrabold ${meta.badge}`}>
                  {result.payment.statusLabel || meta.label}
                </span>
              </div>
              <p className="mt-2 text-lg font-bold">{result.payment.statusMessage}</p>
              {result.payment.status === 'REJECTED' && result.payment.rejectionReason && (
                <div className="mt-3 rounded-xl bg-white/80 p-3 text-sm">
                  <span className="font-bold">Reason provided by admin: </span>
                  <span>{result.payment.rejectionReason}</span>
                </div>
              )}
            </div>

            <div className="mt-6 grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 text-sm sm:grid-cols-2">
              <div>
                <p className="text-slate-500">Student</p>
                <p className="font-bold text-slate-900">{result.student.name} ({result.student.level})</p>
                <p className="font-mono text-xs text-slate-600">{result.student.rollNumber}</p>
                <p className="text-slate-600">{result.student.college}</p>
                {result.student.department && (
                  <p className="text-slate-600">{result.student.department}{result.student.yearOfStudy ? ` · ${result.student.yearOfStudy}` : ''}</p>
                )}
              </div>
              <div className="space-y-1">
                <p className="text-slate-500">Payment Details</p>
                {result.payment.paymentId && <p><strong>Payment ID:</strong> <span className="font-mono">{result.payment.paymentId}</span></p>}
                <p><strong>Amount:</strong> {inr(result.payment.amount)}</p>
                <p><strong>UTR / Transaction ID:</strong> <span className="font-mono">{result.payment.transactionId || '—'}</span></p>
                <p><strong>Submitted:</strong> {fmtDate(result.payment.submittedAt)}</p>
                {result.payment.verifiedAt && <p><strong>Reviewed:</strong> {fmtDate(result.payment.verifiedAt)}</p>}
              </div>
            </div>

            <div className="mt-5">
              <h2 className="text-sm font-bold text-slate-700">Registered Events</h2>
              <ul className="mt-2 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white text-sm">
                {result.registrations.map((r) => (
                  <li key={r.registrationId} className="flex flex-wrap items-center justify-between gap-2 p-3">
                    <span className="font-semibold">{r.eventName}</span>
                    <span className="rounded-md bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-bold">{r.registrationId}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/contact" className="btn btn-outline-dark btn-sm">Need help? Contact coordinators</Link>
              <Link to="/events" className="btn btn-dark btn-sm">Browse events</Link>
            </div>
          </div>
        )}
      </div>
    </PageShell>
  );
}
