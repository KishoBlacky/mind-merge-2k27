import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useData } from '../DataContext';
import { api, ApiError } from '../lib/api';
import { validateRegistration, validateScreenshotFile } from '../lib/validate';
import { useToast } from '../Toast';
import { LogoMark } from '../components/Logo';
import { PageShell, Spinner, ErrorBox } from '../components/ui';
import { accent } from '../components/EventCard';
import { categoryLabel, inr } from '../lib/format';

const empty = {
  name: '',
  rollNumber: '',
  mobileNumber: '',
  college: '',
  department: '',
  yearOfStudy: '',
  email: '',
  level: '',
  events: [],
  transactionRef: '',
  website: '',
};

const YEAR_OPTIONS = {
  UG: ['1st Year', '2nd Year', '3rd Year', '4th Year'],
  PG: ['1st Year', '2nd Year'],
};

function Field({ id, label, error, hint, children }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">{label}</label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-white/60">{hint}</p>}
      {error && <p id={`${id}-error`} role="alert" className="mt-1 text-sm font-medium text-red-200">{error}</p>}
    </div>
  );
}

export default function Register() {
  const { config, events, loading, error, reload } = useData();
  const toast = useToast();
  const [params] = useSearchParams();
  const [form, setForm] = useState(empty);
  const [screenshotFile, setScreenshotFile] = useState(null);
  const [screenshotPreview, setScreenshotPreview] = useState('');
  const [qrLoadError, setQrLoadError] = useState({ UG: false, PG: false });
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [done, setDone] = useState(null);
  const preselected = useRef(false);
  const errorRef = useRef(null);
  const fileInputRef = useRef(null);

  // Arriving from an event page: preselect that event (and the level, if the event is UG or PG only).
  useEffect(() => {
    if (preselected.current || !events.length) return;
    const ev = events.find((e) => e.slug === params.get('event'));
    preselected.current = true;
    if (ev) setForm((f) => ({ ...f, events: [ev.slug], level: ev.category === 'Common' ? f.level : ev.category }));
  }, [events, params]);

  useEffect(() => {
    if (!screenshotFile) {
      setScreenshotPreview('');
      return undefined;
    }
    const url = URL.createObjectURL(screenshotFile);
    setScreenshotPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [screenshotFile]);

  const paymentEnabled = Boolean(config?.payment?.enabled);
  const maxUploadMb = config?.payment?.maxUploadMb || 5;

  const set = (k) => (e) => {
    const v = e.target.value;
    setForm((f) => ({ ...f, [k]: v }));
    if (touched[k] || errors[k]) setErrors((x) => ({ ...x, [k]: undefined }));
  };

  const blur = (k) => () => {
    setTouched((t) => ({ ...t, [k]: true }));
    const all = validateRegistration(form, { paymentEnabled, maxUploadMb, screenshotFile });
    setErrors((x) => ({ ...x, [k]: all[k] }));
  };

  const eligible = (e) => form.level && (e.category === 'Common' || e.category === form.level);
  const chooseLevel = (level) => {
    setForm((f) => ({
      ...f,
      level,
      yearOfStudy: YEAR_OPTIONS[level].includes(f.yearOfStudy) ? f.yearOfStudy : '',
      events: f.events.filter((s) => {
        const ev = events.find((x) => x.slug === s);
        return ev && (ev.category === 'Common' || ev.category === level);
      }),
    }));
    setErrors((x) => ({ ...x, level: undefined }));
  };

  const toggle = (slug) => {
    setForm((f) => ({ ...f, events: f.events.includes(slug) ? f.events.filter((s) => s !== slug) : [...f.events, slug] }));
    setErrors((x) => ({ ...x, events: undefined }));
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0] || null;
    if (!file) {
      setScreenshotFile(null);
      return;
    }
    const err = validateScreenshotFile(file, maxUploadMb);
    if (err) {
      setScreenshotFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setErrors((x) => ({ ...x, screenshot: err }));
      toast(err, 'error');
      return;
    }
    setScreenshotFile(file);
    setErrors((x) => ({ ...x, screenshot: undefined }));
  };

  const clearFile = () => {
    setScreenshotFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const fee = form.level && config ? config.fees.online[form.level] : null;
  const qrImageSrc = form.level && config?.payment?.qrImages ? config.payment.qrImages[form.level] : null;
  const categoryName = form.level === 'UG' ? 'Undergraduate (UG)' : form.level === 'PG' ? 'Postgraduate (PG)' : null;
  const upiLink = useMemo(() => {
    if (!paymentEnabled || !fee || !config?.payment?.upiId) return null;
    const q = new URLSearchParams({ pa: config.payment.upiId, pn: config.payment.payeeName, am: String(fee), cu: 'INR', tn: `Mind Merge 2K27 ${form.level}` });
    return `upi://pay?${q.toString()}`;
  }, [paymentEnabled, fee, config, form.level]);

  const copyUpiId = async () => {
    if (!config?.payment?.upiId) return;
    try {
      await navigator.clipboard.writeText(config.payment.upiId);
      toast('UPI ID copied to clipboard.');
    } catch {
      toast(`UPI ID: ${config.payment.upiId}`);
    }
  };

  if (loading) return <Spinner />;
  if (error || !config) return <ErrorBox message={error} onRetry={reload} />;

  async function onSubmit(e) {
    e.preventDefault();
    setFormError('');
    const v = validateRegistration(form, { paymentEnabled, maxUploadMb, screenshotFile });
    setErrors(v);
    setTouched({
      name: 1,
      rollNumber: 1,
      mobileNumber: 1,
      college: 1,
      department: 1,
      yearOfStudy: 1,
      email: 1,
      level: 1,
      events: 1,
      transactionRef: 1,
      screenshot: 1,
    });
    if (Object.keys(v).length) {
      const first = Object.keys(v)[0];
      document.getElementById(first === 'events' ? 'events-group' : first === 'level' ? 'level-group' : first)?.focus();
      toast('Please review the highlighted fields before submitting.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('name', form.name.trim());
      fd.append('rollNumber', form.rollNumber.trim());
      fd.append('mobileNumber', form.mobileNumber.trim());
      fd.append('college', form.college.trim());
      fd.append('department', form.department.trim());
      fd.append('yearOfStudy', form.yearOfStudy.trim());
      fd.append('email', form.email.trim());
      fd.append('level', form.level);
      form.events.forEach((slug) => fd.append('events', slug));
      if (form.transactionRef.trim()) fd.append('transactionRef', form.transactionRef.trim());
      if (form.website) fd.append('website', form.website);
      if (screenshotFile) fd.append('screenshot', screenshotFile);

      const res = await api.register(fd);
      setDone(res);
      toast(res.message || 'Registration and payment details submitted!');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      if (err instanceof ApiError && err.errors && Object.keys(err.errors).length) setErrors(err.errors);
      setFormError(err.message);
      toast(err.message, 'error');
      setTimeout(() => errorRef.current?.focus(), 0);
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    const primaryRegId = done.registrations?.[0]?.registrationId || '';
    const statusQuery = `?registrationId=${encodeURIComponent(primaryRegId)}&email=${encodeURIComponent(done.student.email)}`;
    const regStatus = done.payment?.status || 'RECEIVED';
    const isApproved = regStatus === 'APPROVED';
    const isRejected = regStatus === 'REJECTED';
    const headerBg = isApproved ? 'bg-emerald-600' : isRejected ? 'bg-red-600' : 'bg-royal';
    const badgeCls = isApproved
      ? 'bg-emerald-100 text-emerald-800'
      : isRejected
        ? 'bg-red-100 text-red-800'
        : 'bg-sky/20 text-royal';
    const badgeText = isApproved ? 'APPROVED' : isRejected ? 'REJECTED' : (done.payment?.statusLabel || 'Payment Details Received');

    return (
      <PageShell>
        <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="mx-auto max-w-xl text-night shadow-ticket">
          <div className={`rounded-t-3xl p-6 text-white ${headerBg}`}>
            <p className="text-sm font-semibold">
              {isApproved ? 'Registration Confirmed' : isRejected ? 'Payment Verification Unsuccessful' : 'Payment Details Received'}
            </p>
            <h1 className="mt-1 text-3xl font-extrabold">
              {isApproved ? `You're confirmed, ${done.student.name.split(' ')[0]}!` : isRejected ? 'Verification Failed' : `Details received, ${done.student.name.split(' ')[0]}!`}
            </h1>
            <p className="mt-2 rounded-xl bg-white/15 p-3 text-sm font-medium">
              {done.message}
            </p>
          </div>
          <div className="space-y-5 rounded-b-3xl bg-paper p-6">
            <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
              {done.registrations.map((r) => (
                <li key={r.registrationId} className="flex flex-wrap items-center justify-between gap-2 p-4">
                  <span className="font-semibold">{r.eventName}</span>
                  <span className="rounded-lg bg-slate-100 px-3 py-1 font-mono text-sm font-bold">{r.registrationId}</span>
                </li>
              ))}
            </ul>
            <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-700 space-y-1.5">
              {done.payment?.paymentId && (
                <p><strong>Payment ID:</strong> <span className="font-mono font-bold">{done.payment.paymentId}</span></p>
              )}
              <p><strong>Registration fee:</strong> {inr(done.payment.amount)} ({done.student.level})</p>
              {done.payment?.transactionId && (
                <p><strong>UTR / Transaction ID:</strong> <span className="font-mono">{done.payment.transactionId}</span></p>
              )}
              <p>
                <strong>Registration status:</strong>{' '}
                <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${badgeCls}`}>
                  {badgeText}
                </span>
              </p>
              {isRejected && done.payment?.rejectionReason && (
                <p className="rounded-lg bg-red-50 p-2.5 text-xs text-red-800">
                  <strong>Reason:</strong> {done.payment.rejectionReason}
                </p>
              )}
              <p className="pt-1 text-slate-600"><strong>Bring:</strong> your college ID. Report to the {config.venue} by {config.registrationTime} on {config.dateLabel}.</p>
            </div>
            <p className="text-sm text-slate-700">Save your Registration ID above to check updates for <strong>{done.student.email}</strong>.</p>
            <div className="flex flex-wrap gap-3">
              <Link to={`/status${statusQuery}`} className="btn btn-dark">Check registration status</Link>
              <button
                type="button"
                className="btn btn-outline-dark"
                onClick={() => {
                  setDone(null);
                  setForm({ ...empty });
                  clearFile();
                  setTouched({});
                  setErrors({});
                }}
              >
                Register another student
              </button>
              <Link to="/events" className="btn btn-outline-dark">Back to events</Link>
            </div>
          </div>
        </motion.div>
      </PageShell>
    );
  }

  const groups = [['UG', 'UG events'], ['PG', 'PG events'], ['Common', 'Common events']];
  const years = YEAR_OPTIONS[form.level] || ['1st Year', '2nd Year', '3rd Year', '4th Year'];

  return (
    <PageShell>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-extrabold sm:text-5xl">Register for Mind Merge 2K27</h1>
          <p className="mt-3 max-w-xl text-white/80">All fields are required. You can register for more than one event.</p>
        </div>
        <Link to="/status" className="btn btn-ghost text-sm">Check payment status</Link>
      </div>

      <form onSubmit={onSubmit} noValidate className="mt-8 grid gap-8 lg:grid-cols-[1.25fr_1fr]">
        <div className="space-y-6">
          <section className="space-y-5 rounded-2xl border border-white/15 bg-white/10 p-6">
            <h2 className="text-xl font-bold">Your details</h2>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field id="name" label="Student name" error={errors.name}>
                <input id="name" name="name" autoComplete="name" className={`field ${errors.name ? 'field-error' : ''}`} value={form.name} onChange={set('name')} onBlur={blur('name')} aria-invalid={!!errors.name} aria-describedby={errors.name ? 'name-error' : undefined} placeholder="As it should appear on your certificate" />
              </Field>
              <Field id="rollNumber" label="Roll number" error={errors.rollNumber}>
                <input id="rollNumber" name="rollNumber" autoComplete="off" className={`field ${errors.rollNumber ? 'field-error' : ''}`} value={form.rollNumber} onChange={set('rollNumber')} onBlur={blur('rollNumber')} aria-invalid={!!errors.rollNumber} aria-describedby={errors.rollNumber ? 'rollNumber-error' : undefined} placeholder="e.g. 21CS101" />
              </Field>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <Field id="email" label="Email address" error={errors.email} hint="We send your registration & payment updates here.">
                <input id="email" name="email" type="email" autoComplete="email" className={`field ${errors.email ? 'field-error' : ''}`} value={form.email} onChange={set('email')} onBlur={blur('email')} aria-invalid={!!errors.email} aria-describedby={errors.email ? 'email-error' : undefined} placeholder="name@college.edu" />
              </Field>
              <Field id="mobileNumber" label="Mobile number" error={errors.mobileNumber} hint="10-digit active WhatsApp/contact number.">
                <input id="mobileNumber" name="mobileNumber" type="tel" autoComplete="tel" className={`field ${errors.mobileNumber ? 'field-error' : ''}`} value={form.mobileNumber} onChange={set('mobileNumber')} onBlur={blur('mobileNumber')} aria-invalid={!!errors.mobileNumber} aria-describedby={errors.mobileNumber ? 'mobileNumber-error' : undefined} placeholder="e.g. 9876543210" />
              </Field>
            </div>

            <Field id="college" label="College name" error={errors.college}>
              <input id="college" name="college" autoComplete="organization" className={`field ${errors.college ? 'field-error' : ''}`} value={form.college} onChange={set('college')} onBlur={blur('college')} aria-invalid={!!errors.college} aria-describedby={errors.college ? 'college-error' : undefined} placeholder="Full name of your college" />
            </Field>

            <div className="grid gap-5 sm:grid-cols-2">
              <Field id="department" label="Department" error={errors.department}>
                <input id="department" name="department" className={`field ${errors.department ? 'field-error' : ''}`} value={form.department} onChange={set('department')} onBlur={blur('department')} aria-invalid={!!errors.department} aria-describedby={errors.department ? 'department-error' : undefined} placeholder="e.g. MBA / B.Com / BBA / CSE" />
              </Field>
              <Field id="yearOfStudy" label="Year of study" error={errors.yearOfStudy}>
                <select id="yearOfStudy" name="yearOfStudy" className={`field ${errors.yearOfStudy ? 'field-error' : ''} [&>option]:text-night`} value={form.yearOfStudy} onChange={set('yearOfStudy')} onBlur={blur('yearOfStudy')} aria-invalid={!!errors.yearOfStudy} aria-describedby={errors.yearOfStudy ? 'yearOfStudy-error' : undefined}>
                  <option value="">Select year</option>
                  {years.map((yr) => <option key={yr} value={yr}>{yr}</option>)}
                </select>
              </Field>
            </div>

            <div>
              <p className="mb-1.5 text-sm font-semibold" id="level-label">Registration category (UG / PG)</p>
              <div id="level-group" tabIndex={-1} role="radiogroup" aria-labelledby="level-label" className="grid max-w-md grid-cols-2 gap-3">
                {[
                  ['UG', 'Undergraduate (UG)', config.fees.online.UG],
                  ['PG', 'Postgraduate (PG)', config.fees.online.PG],
                ].map(([l, label, amt]) => (
                  <label key={l} className={`cursor-pointer rounded-xl border px-4 py-3 text-center transition has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-lime ${form.level === l ? 'border-flame bg-flame text-night shadow-lg shadow-flame/20' : 'border-white/25 bg-white/10 hover:bg-white/15'}`}>
                    <input type="radio" name="level" value={l} checked={form.level === l} onChange={() => chooseLevel(l)} className="sr-only" />
                    <span className="block font-semibold">{label}</span>
                    <span className={`mt-0.5 block text-xs font-medium ${form.level === l ? 'text-night/80' : 'text-white/70'}`}>
                      Fee: {inr(amt)}
                    </span>
                  </label>
                ))}
              </div>
              {errors.level && <p role="alert" className="mt-1 text-sm font-medium text-red-200">{errors.level}</p>}
            </div>
          </section>

          <section className="rounded-2xl border border-white/15 bg-white/10 p-6">
            <h2 className="text-xl font-bold">Select events</h2>
            <p className="mt-1 text-sm text-white/65">{form.level ? `Showing events open to ${form.level} students.` : 'Choose UG or PG above to unlock your events.'}</p>
            <div id="events-group" tabIndex={-1} role="group" aria-label="Events" className="mt-4 space-y-5">
              {groups.map(([cat, title]) => (
                <fieldset key={cat}>
                  <legend className="mb-2 text-sm font-semibold text-white/80">{title}</legend>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {events.filter((e) => e.category === cat).map((e) => {
                      const ok = eligible(e);
                      const on = form.events.includes(e.slug);
                      return (
                        <label key={e.id} className={`flex items-start gap-3 rounded-xl border p-3 transition has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-lime ${!ok ? 'cursor-not-allowed border-white/10 opacity-40' : on ? 'cursor-pointer border-lime bg-lime/15' : 'cursor-pointer border-white/20 hover:bg-white/10'}`}>
                          <input type="checkbox" disabled={!ok} checked={on} onChange={() => toggle(e.slug)} className="mt-1 h-4 w-4 accent-flame" />
                          <span>
                            <span className="block font-medium leading-snug">{e.name}</span>
                            <span className={`mt-1 inline-block rounded-full px-2 text-[11px] font-semibold ${accent[e.category].pill}`}>{categoryLabel(e.category)}</span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              ))}
            </div>
            {errors.events && <p role="alert" className="mt-3 text-sm font-medium text-red-200">{errors.events}</p>}
          </section>
        </div>

        <div className="space-y-6 lg:sticky lg:top-24 lg:self-start">
          {/* Payment Summary Card */}
          <section className="overflow-hidden rounded-3xl bg-paper text-night shadow-ticket">
            <div className="bg-gradient-to-r from-royal to-grape px-6 py-4 text-white">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <LogoMark size={30} />
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-white/75">Mind Merge 2K27</p>
                    <h2 className="text-lg font-extrabold leading-tight">Payment Summary</h2>
                  </div>
                </div>
                <span className={`rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wide ${fee !== null ? 'bg-lime text-night' : 'bg-white/15 text-white'}`}>
                  {fee !== null ? 'Ready to Pay' : 'Select Category'}
                </span>
              </div>
            </div>

            <div className="p-6 space-y-5">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="text-slate-500 font-medium">Registration Category</span>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${form.level === 'UG' ? 'bg-sky/25 text-royal' : form.level === 'PG' ? 'bg-grape/15 text-grape' : 'bg-slate-100 text-slate-600'}`}>
                    {categoryName || 'Not selected'}
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-2 border-t border-slate-100 pt-3">
                  <div>
                    <span className="text-sm font-medium text-slate-500">Registration Fee</span>
                    {fee !== null && (
                      <p className="text-xs text-slate-500">Fixed online fee · On-spot {inr(config.fees.onSpot[form.level])}</p>
                    )}
                  </div>
                  <p className="text-3xl font-extrabold text-royal tabular-nums" aria-live="polite">
                    {fee !== null ? inr(fee) : '—'}
                  </p>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
                  <span className="text-slate-500 font-medium">Payment Method</span>
                  <span className="font-semibold text-royal">
                    {fee !== null ? 'UPI QR Code & UTR Verification' : 'Choose UG or PG to continue'}
                  </span>
                </div>
              </div>

              {fee === null && (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 p-4 text-sm text-slate-600">
                  Select <strong>Undergraduate (UG)</strong> ({inr(config.fees.online.UG)}) or <strong>Postgraduate (PG)</strong> ({inr(config.fees.online.PG)}) in <em>Your details</em> to load your payment QR code and instructions.
                </div>
              )}

              {paymentEnabled && fee !== null && (
                <div className="space-y-5">
                  {/* QR Payment Card */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm text-center">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 text-left">
                      <div>
                        <h3 className="text-base font-extrabold text-royal">Scan &amp; Pay</h3>
                        <p className="text-xs text-slate-500">{categoryName} UPI Payment</p>
                      </div>
                      <span className={`rounded-full px-3 py-1 text-xs font-extrabold tracking-wide ${form.level === 'UG' ? 'bg-royal text-white' : 'bg-grape text-white'}`}>
                        {form.level} - {inr(fee)}
                      </span>
                    </div>

                    <div className="mt-4 flex justify-center">
                      {!qrLoadError[form.level] && qrImageSrc ? (
                        <img
                          key={`${form.level}-${qrImageSrc}`}
                          src={qrImageSrc}
                          alt={`${categoryName} official UPI QR code for ${inr(fee)}`}
                          onError={() => setQrLoadError((prev) => ({ ...prev, [form.level]: true }))}
                          className="h-auto w-full max-w-[270px] rounded-2xl border border-slate-200 bg-white object-contain shadow-sm"
                        />
                      ) : (
                        <div className="w-full rounded-xl border border-dashed border-amber-400 bg-amber-50 p-4 text-left text-xs text-amber-900">
                          <p className="font-bold">{form.level} Payment QR code image could not be loaded</p>
                          <p className="mt-1">
                            Ensure the {form.level} QR image is available at <code className="font-mono font-semibold">client/public{qrImageSrc}</code>.
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="mt-4 rounded-xl bg-slate-50 p-3 text-xs text-slate-700 space-y-1.5">
                      <p className="font-semibold text-slate-900">
                        Amount to pay: <span className="text-sm font-extrabold text-royal">{inr(fee)}</span>
                      </p>
                      {config.payment.upiId && (
                        <div className="flex flex-wrap items-center justify-center gap-2">
                          <span className="text-slate-500">UPI ID:</span>
                          <code className="break-all rounded bg-white px-2 py-0.5 font-mono font-bold text-slate-900 border border-slate-200">
                            {config.payment.upiId}
                          </code>
                          <button
                            type="button"
                            onClick={copyUpiId}
                            className="rounded-lg border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-royal hover:bg-slate-100"
                          >
                            Copy
                          </button>
                        </div>
                      )}
                      {upiLink && (
                        <div className="pt-1 md:hidden">
                          <a href={upiLink} className="inline-flex items-center justify-center rounded-full bg-royal px-4 py-1.5 text-xs font-semibold text-white hover:bg-royal-700">
                            Open in UPI App ({inr(fee)})
                          </a>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Payment Instructions */}
                  <div className="rounded-2xl border border-slate-200 bg-slate-100/90 p-4 text-xs leading-relaxed text-slate-700">
                    <p className="font-bold text-slate-900">UPI Payment Instructions</p>
                    <ol className="mt-1.5 list-decimal space-y-1 pl-4">
                      <li>Scan the <strong>{form.level}</strong> QR code above using any UPI app (GPay, PhonePe, Paytm, BHIM).</li>
                      <li>Verify the payable amount is <strong>{inr(fee)}</strong> and complete the payment.</li>
                      <li>Enter the 6–30 character <strong>Transaction ID / UTR</strong> from your payment receipt below.</li>
                      <li>Upload a clear <strong>JPG, JPEG, or PNG</strong> payment confirmation screenshot and submit.</li>
                    </ol>
                  </div>

                  {/* UTR + Screenshot */}
                  <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div>
                      <label htmlFor="transactionRef" className="mb-1.5 block text-sm font-semibold">Transaction ID / UTR</label>
                      <input
                        id="transactionRef"
                        name="transactionRef"
                        className={`light-field font-mono ${errors.transactionRef ? '!border-red-500' : ''}`}
                        value={form.transactionRef}
                        onChange={set('transactionRef')}
                        onBlur={blur('transactionRef')}
                        aria-invalid={!!errors.transactionRef}
                        placeholder="e.g. 412345678901"
                        autoComplete="off"
                      />
                      {errors.transactionRef && <p role="alert" className="mt-1 text-sm font-medium text-red-600">{errors.transactionRef}</p>}
                    </div>

                    <div>
                      <label htmlFor="screenshot" className="mb-1.5 block text-sm font-semibold">
                        Payment screenshot <span className="font-normal text-slate-500">(JPG, JPEG, PNG · max {maxUploadMb} MB)</span>
                      </label>
                      <input
                        ref={fileInputRef}
                        id="screenshot"
                        name="screenshot"
                        type="file"
                        accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                        onChange={handleFileChange}
                        aria-invalid={!!errors.screenshot}
                        className="block w-full cursor-pointer rounded-lg border border-slate-300 bg-white text-sm text-slate-700 file:mr-3 file:cursor-pointer file:rounded-l-lg file:border-0 file:bg-royal file:px-3 file:py-2 file:text-sm file:font-semibold file:text-white hover:file:bg-royal-700"
                      />
                      {errors.screenshot && <p role="alert" className="mt-1 text-sm font-medium text-red-600">{errors.screenshot}</p>}

                      {screenshotFile && screenshotPreview && (
                        <div className="mt-3 flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                          <img src={screenshotPreview} alt="Selected payment screenshot preview" className="h-16 w-16 rounded-lg border border-slate-200 object-cover" />
                          <div className="min-w-0 flex-1 text-xs">
                            <p className="truncate font-semibold text-slate-800">{screenshotFile.name}</p>
                            <p className="text-slate-500">{(screenshotFile.size / 1024).toFixed(1)} KB</p>
                          </div>
                          <button type="button" onClick={clearFile} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                            Remove
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
              {!paymentEnabled && <p className="text-sm text-slate-600">The organizers will share payment details after you register.</p>}
            </div>
          </section>

          {/* Honeypot for bots; hidden from people and assistive tech */}
          <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
            <label>Website<input tabIndex={-1} autoComplete="off" name="website" value={form.website} onChange={set('website')} /></label>
          </div>

          <AnimatePresence>
            {formError && (
              <motion.div ref={errorRef} tabIndex={-1} role="alert" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded-xl border border-red-300/50 bg-red-500/20 p-4 text-sm font-medium">
                {formError}
              </motion.div>
            )}
          </AnimatePresence>

          <button type="submit" disabled={submitting} className="btn btn-primary w-full text-lg">
            {submitting
              ? (<><span className="h-5 w-5 animate-spin rounded-full border-2 border-night/30 border-t-night" /> Submitting…</>)
              : `Submit registration & payment${form.events.length > 1 ? ` (${form.events.length} events)` : ''}`}
          </button>
        </div>
      </form>
    </PageShell>
  );
}
