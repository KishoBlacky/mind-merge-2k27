import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { QRCodeSVG } from 'qrcode.react';
import { useData } from '../DataContext.jsx';
import { api, ApiError } from '../lib/api.js';
import { validateRegistration, validateScreenshotFile } from '../lib/validate.js';
import { useToast } from '../Toast.jsx';
import { LogoMark } from '../components/Logo.jsx';
import { PageShell, Spinner, ErrorBox } from '../components/ui.jsx';
import { accent } from '../components/EventCard.jsx';
import PaymentAppPicker, { UPI_APPS, buildAppDeepLink } from '../components/PaymentAppPicker.jsx';
import { categoryLabel, inr } from '../lib/format.js';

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

function detectBrowserEnv() {
  if (typeof navigator === 'undefined') {
    return { platform: 'desktop', isAndroid: false, isIOS: false, isChrome: false };
  }
  const ua = navigator.userAgent || '';
  const isAndroid = /android/i.test(ua);
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isChrome = isAndroid && /Chrome\/[.0-9]*/.test(ua) && !/EdgA|OPR|SamsungBrowser|UCBrowser/i.test(ua);
  const platform = isAndroid ? 'android' : isIOS ? 'ios' : 'desktop';
  return { platform, isAndroid, isIOS, isChrome };
}

function buildFallbackUpiQuery({ upiId, payeeName, amount, level, registrationId }) {
  if (!upiId || !amount || !level) return '';
  const baseLabel = level === 'UG' ? 'UG Event Registration' : 'PG Event Registration';
  const transactionNote = registrationId ? `${baseLabel} ${registrationId}` : baseLabel;
  const transactionRef = registrationId ? registrationId.replace(/[^A-Z0-9]/g, '') : `MM27${level}`;
  return `pa=${upiId}&pn=${encodeURIComponent(payeeName || 'Mind Merge 2K27')}&am=${encodeURIComponent(String(amount))}&cu=INR&tn=${encodeURIComponent(transactionNote)}&tr=${encodeURIComponent(transactionRef)}`;
}

function Field({ id, label, error, hint, children }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-softwhite">
        {label}
      </label>
      {children}
      {hint && !error && <p className="mt-1.5 text-xs text-mutedgrey">{hint}</p>}
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-xs font-medium text-rose-300">
          {error}
        </p>
      )}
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
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [done, setDone] = useState(null);

  // Payment gateway selection, app deep-link & return confirmation state
  const [initiatingPayment, setInitiatingPayment] = useState(false);
  const [paymentInitiated, setPaymentInitiated] = useState(false);
  const [paymentIntent, setPaymentIntent] = useState(null);
  const [selectedAppId, setSelectedAppId] = useState('');
  const [launchingAppId, setLaunchingAppId] = useState('');
  const [unavailableApp, setUnavailableApp] = useState(null);
  const [upiNotice, setUpiNotice] = useState({ type: '', text: '' });
  const [completionChoice, setCompletionChoice] = useState(null); // null | 'completed' | 'not_completed'

  const preselected = useRef(false);
  const errorRef = useRef(null);
  const fileInputRef = useRef(null);
  const upiTimerRef = useRef(null);
  const visibilityHandlerRef = useRef(null);
  const hashHandlerRef = useRef(null);

  const browserEnv = useMemo(() => detectBrowserEnv(), []);

  // Arriving from an event page: preselect that event (and the level, if the event is UG or PG only).
  useEffect(() => {
    if (preselected.current || !events.length) return;
    const ev = events.find((e) => e.slug === params.get('event'));
    preselected.current = true;
    if (ev) {
      setForm((f) => ({
        ...f,
        events: [ev.slug],
        level: ev.category === 'Common' ? f.level : ev.category,
      }));
    }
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

  const cleanupUpiListeners = () => {
    if (upiTimerRef.current) {
      clearTimeout(upiTimerRef.current);
      upiTimerRef.current = null;
    }
    if (visibilityHandlerRef.current && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', visibilityHandlerRef.current);
      visibilityHandlerRef.current = null;
    }
    if (hashHandlerRef.current && typeof window !== 'undefined') {
      window.removeEventListener('hashchange', hashHandlerRef.current);
      hashHandlerRef.current = null;
    }
  };

  useEffect(() => cleanupUpiListeners, []);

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
    cleanupUpiListeners();
    setPaymentInitiated(false);
    setPaymentIntent(null);
    setInitiatingPayment(false);
    setSelectedAppId('');
    setLaunchingAppId('');
    setUnavailableApp(null);
    setUpiNotice({ type: '', text: '' });
    setCompletionChoice(null);
    setFormError('');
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
    setForm((f) => ({
      ...f,
      events: f.events.includes(slug) ? f.events.filter((s) => s !== slug) : [...f.events, slug],
    }));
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
  const merchantUpiId = config?.payment?.upiId || 'dharshanakumar18-1@okaxis';
  const payeeName = config?.payment?.payeeName || 'Mind Merge 2K27';
  const categoryName =
    form.level === 'UG' ? 'Undergraduate (UG)' : form.level === 'PG' ? 'Postgraduate (PG)' : null;
  const categoryFeeHeading =
    form.level && fee !== null ? `${form.level} Registration – ${inr(fee)}` : null;

  const activeUpiQuery = useMemo(() => {
    if (paymentIntent?.upiQuery && paymentIntent?.level === form.level) {
      return paymentIntent.upiQuery;
    }
    if (!paymentEnabled || !fee || !merchantUpiId || !form.level) return '';
    return buildFallbackUpiQuery({
      upiId: merchantUpiId,
      payeeName,
      amount: fee,
      level: form.level,
      registrationId: paymentIntent?.registrationId,
    });
  }, [paymentIntent, paymentEnabled, fee, merchantUpiId, payeeName, form.level]);

  const standardUpiUri = useMemo(() => (activeUpiQuery ? `upi://pay?${activeUpiQuery}` : ''), [activeUpiQuery]);

  const copyUpiId = async () => {
    if (!merchantUpiId) return;
    try {
      await navigator.clipboard.writeText(merchantUpiId);
      toast('Merchant UPI ID copied to clipboard.');
    } catch {
      toast(`UPI ID: ${merchantUpiId}`);
    }
  };

  const handleProceedToPay = async () => {
    if (initiatingPayment || submitting || !form.level) return;
    cleanupUpiListeners();
    setInitiatingPayment(true);
    setUnavailableApp(null);
    setUpiNotice({ type: '', text: '' });

    try {
      const intent = await api.initiatePayment({ level: form.level });
      setPaymentIntent(intent);
      setPaymentInitiated(true);
      setSelectedAppId('');
      setLaunchingAppId('');
      setCompletionChoice((prev) => (prev === 'completed' ? 'completed' : null));
    } catch (err) {
      const msg = err.message || 'Unable to prepare UPI payment options. Please try again.';
      setUpiNotice({ type: 'error', text: msg });
      toast(msg, 'error');
    } finally {
      setInitiatingPayment(false);
    }
  };

  const handleSelectPaymentApp = (app) => {
    if (!activeUpiQuery || launchingAppId || submitting) return;
    cleanupUpiListeners();
    setSelectedAppId(app.id);
    setUnavailableApp(null);
    setUpiNotice({ type: '', text: '' });

    if (browserEnv.platform === 'desktop') {
      setUpiNotice({
        type: 'info',
        text: `${app.name} selected — Desktop browsers cannot launch mobile UPI apps directly. Scan the dynamic UPI QR code below using ${app.name}, copy ${merchantUpiId}, or choose Payment Completed once paid.`,
      });
      return;
    }

    setLaunchingAppId(app.id);
    const fallbackMarker = `#upi-unavailable-${app.id}`;
    const baseWithoutHash = `${window.location.origin}${window.location.pathname}${window.location.search}`;
    const fallbackUrl = `${baseWithoutHash}${fallbackMarker}`;
    const targetUrl = buildAppDeepLink(app, activeUpiQuery, {
      isAndroid: browserEnv.isAndroid,
      isChrome: browserEnv.isChrome,
      fallbackUrl,
    });

    let leftToApp = false;
    const onVis = () => {
      if (document.hidden) {
        leftToApp = true;
      } else if (leftToApp) {
        cleanupUpiListeners();
        setLaunchingAppId('');
        setUpiNotice({
          type: 'info',
          text: `Returned from ${app.name}. Confirm whether your payment succeeded below, then enter your UTR and upload your screenshot.`,
        });
      }
    };

    const onHash = () => {
      if (window.location.hash === fallbackMarker) {
        cleanupUpiListeners();
        setLaunchingAppId('');
        setUnavailableApp(app);
        try {
          window.history.replaceState(null, '', baseWithoutHash);
        } catch {
          /* ignore */
        }
      }
    };

    visibilityHandlerRef.current = onVis;
    hashHandlerRef.current = onHash;
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('hashchange', onHash);

    try {
      window.location.href = targetUrl;
    } catch {
      cleanupUpiListeners();
      setLaunchingAppId('');
      setUnavailableApp(app);
      return;
    }

    upiTimerRef.current = setTimeout(() => {
      if (!leftToApp) {
        cleanupUpiListeners();
        setLaunchingAppId('');
        setUnavailableApp(app);
      }
    }, 2200);
  };

  const handleUseStandardUpi = () => {
    if (!standardUpiUri) return;
    setUpiNotice({
      type: 'info',
      text: 'Opening your device’s default UPI app chooser. After paying, confirm Payment Completed below and enter your UTR.',
    });
  };

  if (loading) {
    return (
      <main className="relative z-10 mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <Spinner label="Loading registration portal…" />
      </main>
    );
  }

  if (error || !config) {
    return (
      <main className="relative z-10 mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <ErrorBox message={error} onRetry={reload} />
      </main>
    );
  }

  async function onSubmit(e) {
    e.preventDefault();
    if (submitting || initiatingPayment || launchingAppId) return;
    setFormError('');

    if (paymentEnabled && completionChoice !== 'completed') {
      const msg =
        completionChoice === 'not_completed'
          ? 'Complete your UPI payment first, then choose "Payment Completed" to submit your UTR and screenshot.'
          : 'Click "Proceed to Pay" and confirm "Payment Completed" before submitting your registration.';
      setFormError(msg);
      toast(msg, 'error');
      setTimeout(() => errorRef.current?.focus(), 0);
      return;
    }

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
      document
        .getElementById(first === 'events' ? 'events-group' : first === 'level' ? 'level-group' : first)
        ?.focus();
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
      fd.append('paymentAmount', String(fee));
      fd.append('merchantUpiId', paymentIntent?.merchantUpiId || merchantUpiId);
      if (paymentIntent?.registrationId) {
        fd.append('registrationRef', paymentIntent.registrationId);
      }
      form.events.forEach((slug) => fd.append('events', slug));
      if (form.transactionRef.trim()) fd.append('transactionRef', form.transactionRef.trim());
      if (form.website) fd.append('website', form.website);
      if (screenshotFile) fd.append('screenshot', screenshotFile);

      const res = await api.register(fd);
      setDone(res);
      toast(res.message || 'Registration and payment details submitted!');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      if (err instanceof ApiError && err.errors && Object.keys(err.errors).length) {
        setErrors(err.errors);
      }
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
    const headerGradient = isApproved
      ? 'from-emerald-600 to-teal-700'
      : isRejected
        ? 'from-rose-600 to-red-700'
        : 'from-electric to-neon';
    const badgeCls = isApproved
      ? 'border border-emerald-400/40 bg-emerald-500/20 text-emerald-200'
      : isRejected
        ? 'border border-rose-400/40 bg-rose-500/20 text-rose-200'
        : 'border border-cyan/40 bg-cyan/15 text-cyan';
    const badgeText = isApproved
      ? 'APPROVED'
      : isRejected
        ? 'REJECTED'
        : done.payment?.statusLabel || 'Payment Details Received';

    return (
      <PageShell
        eyebrow="Registration Pass"
        title="Submission Summary"
        lead="Keep your Registration ID safe to track payment verification and event check-in."
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          className="glass-panel mx-auto max-w-2xl overflow-hidden"
        >
          <div className={`bg-gradient-to-r p-7 text-white ${headerGradient}`}>
            <p className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-white/85">
              {isApproved
                ? 'Registration Confirmed'
                : isRejected
                  ? 'Payment Verification Unsuccessful'
                  : 'Payment Details Received'}
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold">
              {isApproved
                ? `You’re confirmed, ${done.student.name.split(' ')[0]}!`
                : isRejected
                  ? 'Verification Failed'
                  : `Details received, ${done.student.name.split(' ')[0]}!`}
            </h2>
            <p className="mt-3 rounded-xl border border-white/20 bg-black/20 p-3.5 text-sm font-medium text-white">
              {done.message}
            </p>
          </div>

          <div className="space-y-5 p-6 sm:p-7">
            <ul className="divide-y divide-white/10 rounded-2xl border border-white/10 bg-midnight/75">
              {done.registrations.map((r) => (
                <li key={r.registrationId} className="flex flex-wrap items-center justify-between gap-2 p-4">
                  <span className="font-semibold text-white">{r.eventName}</span>
                  <span className="rounded-lg border border-cyan/30 bg-cyan/10 px-3 py-1 font-mono text-sm font-bold text-cyan">
                    {r.registrationId}
                  </span>
                </li>
              ))}
            </ul>

            <div className="space-y-2.5 rounded-2xl border border-white/10 bg-midnight/75 p-5 text-sm text-softwhite/85">
              {done.payment?.paymentId && (
                <p>
                  <strong className="text-white">Payment ID:</strong>{' '}
                  <span className="font-mono font-bold text-cyan">{done.payment.paymentId}</span>
                </p>
              )}
              <p>
                <strong className="text-white">Registration fee:</strong> {inr(done.payment.amount)} ({done.student.level})
              </p>
              {done.payment?.merchantUpiId && (
                <p>
                  <strong className="text-white">Merchant UPI ID:</strong>{' '}
                  <span className="font-mono text-softwhite">{done.payment.merchantUpiId}</span>
                </p>
              )}
              {done.payment?.transactionId && (
                <p>
                  <strong className="text-white">UTR / Transaction ID:</strong>{' '}
                  <span className="font-mono text-white">{done.payment.transactionId}</span>
                </p>
              )}
              <p>
                <strong className="text-white">Registration status:</strong>{' '}
                <span className={`inline-block rounded-full px-3 py-0.5 text-xs font-bold ${badgeCls}`}>
                  {badgeText}
                </span>
              </p>
              {isRejected && done.payment?.rejectionReason && (
                <p className="rounded-xl border border-rose-500/35 bg-rose-950/50 p-3 text-xs text-rose-200">
                  <strong>Reason:</strong> {done.payment.rejectionReason}
                </p>
              )}
              <p className="border-t border-white/10 pt-3 text-xs text-mutedgrey">
                <strong className="text-softwhite">Bring:</strong> your college ID. Report to the {config.venue} by{' '}
                {config.registrationTime} on {config.dateLabel}.
              </p>
            </div>

            <p className="text-sm text-softwhite/80">
              Save your Registration ID above to track status updates for <strong className="text-white">{done.student.email}</strong>.
            </p>

            <div className="flex flex-wrap gap-3">
              <Link to={`/status${statusQuery}`} className="btn-primary px-5 py-2.5 text-xs uppercase tracking-wider">
                Check registration status
              </Link>
              <button
                type="button"
                className="btn-ghost px-5 py-2.5 text-xs uppercase tracking-wider"
                onClick={() => {
                  setDone(null);
                  setForm({ ...empty });
                  clearFile();
                  setTouched({});
                  setErrors({});
                  setPaymentInitiated(false);
                  setPaymentIntent(null);
                  setSelectedAppId('');
                  setLaunchingAppId('');
                  setUnavailableApp(null);
                  setCompletionChoice(null);
                  setUpiNotice({ type: '', text: '' });
                }}
              >
                Register another student
              </button>
              <Link to="/events" className="btn-dark px-5 py-2.5 text-xs uppercase tracking-wider">
                Back to events
              </Link>
            </div>
          </div>
        </motion.div>
      </PageShell>
    );
  }

  const groups = [
    ['UG', 'UG events'],
    ['PG', 'PG events'],
    ['Common', 'Common events'],
  ];
  const years = YEAR_OPTIONS[form.level] || ['1st Year', '2nd Year', '3rd Year', '4th Year'];
  const selectedAppName = UPI_APPS.find((a) => a.id === selectedAppId)?.name;

  return (
    <PageShell
      eyebrow="Online Pass & Payment"
      title="Register for Mind Merge 2K27"
      lead="All fields are required. Select your UG or PG track, choose one or more events, pick your preferred UPI app and upload your screenshot."
      right={
        <Link to="/status" className="btn-ghost px-5 py-2.5 text-xs uppercase tracking-wider">
          Check Payment Status
        </Link>
      }
    >
      <form onSubmit={onSubmit} noValidate className="grid gap-8 lg:grid-cols-[1.22fr_1fr]">
        {/* Left Column: Participant Details + Event Selection */}
        <div className="space-y-6">
          <section className="glass-panel space-y-5 p-6 sm:p-7">
            <div className="border-b border-white/10 pb-3">
              <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-cyan">
                STEP 01 · PARTICIPANT PROFILE
              </div>
              <h2 className="mt-1 font-display text-xl font-bold text-white">Your details</h2>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <Field id="name" label="Student name" error={errors.name}>
                <input
                  id="name"
                  name="name"
                  autoComplete="name"
                  className={`field ${errors.name ? 'field-error' : ''}`}
                  value={form.name}
                  onChange={set('name')}
                  onBlur={blur('name')}
                  aria-invalid={!!errors.name}
                  aria-describedby={errors.name ? 'name-error' : undefined}
                  placeholder="As it should appear on your certificate"
                />
              </Field>
              <Field id="rollNumber" label="Roll number" error={errors.rollNumber}>
                <input
                  id="rollNumber"
                  name="rollNumber"
                  autoComplete="off"
                  className={`field ${errors.rollNumber ? 'field-error' : ''}`}
                  value={form.rollNumber}
                  onChange={set('rollNumber')}
                  onBlur={blur('rollNumber')}
                  aria-invalid={!!errors.rollNumber}
                  aria-describedby={errors.rollNumber ? 'rollNumber-error' : undefined}
                  placeholder="e.g. 21CS101"
                />
              </Field>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <Field
                id="email"
                label="Email address"
                error={errors.email}
                hint="We send your registration & payment updates here."
              >
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  className={`field ${errors.email ? 'field-error' : ''}`}
                  value={form.email}
                  onChange={set('email')}
                  onBlur={blur('email')}
                  aria-invalid={!!errors.email}
                  aria-describedby={errors.email ? 'email-error' : undefined}
                  placeholder="name@college.edu"
                />
              </Field>
              <Field
                id="mobileNumber"
                label="Mobile number"
                error={errors.mobileNumber}
                hint="10-digit active WhatsApp/contact number."
              >
                <input
                  id="mobileNumber"
                  name="mobileNumber"
                  type="tel"
                  autoComplete="tel"
                  className={`field ${errors.mobileNumber ? 'field-error' : ''}`}
                  value={form.mobileNumber}
                  onChange={set('mobileNumber')}
                  onBlur={blur('mobileNumber')}
                  aria-invalid={!!errors.mobileNumber}
                  aria-describedby={errors.mobileNumber ? 'mobileNumber-error' : undefined}
                  placeholder="e.g. 9876543210"
                />
              </Field>
            </div>

            <Field id="college" label="College name" error={errors.college}>
              <input
                id="college"
                name="college"
                autoComplete="organization"
                className={`field ${errors.college ? 'field-error' : ''}`}
                value={form.college}
                onChange={set('college')}
                onBlur={blur('college')}
                aria-invalid={!!errors.college}
                aria-describedby={errors.college ? 'college-error' : undefined}
                placeholder="Full name of your college"
              />
            </Field>

            <div className="grid gap-5 sm:grid-cols-2">
              <Field id="department" label="Department" error={errors.department}>
                <input
                  id="department"
                  name="department"
                  className={`field ${errors.department ? 'field-error' : ''}`}
                  value={form.department}
                  onChange={set('department')}
                  onBlur={blur('department')}
                  aria-invalid={!!errors.department}
                  aria-describedby={errors.department ? 'department-error' : undefined}
                  placeholder="e.g. MBA / B.Com / BBA / CSE"
                />
              </Field>
              <Field id="yearOfStudy" label="Year of study" error={errors.yearOfStudy}>
                <select
                  id="yearOfStudy"
                  name="yearOfStudy"
                  className={`field ${errors.yearOfStudy ? 'field-error' : ''} [&>option]:bg-space [&>option]:text-white`}
                  value={form.yearOfStudy}
                  onChange={set('yearOfStudy')}
                  onBlur={blur('yearOfStudy')}
                  aria-invalid={!!errors.yearOfStudy}
                  aria-describedby={errors.yearOfStudy ? 'yearOfStudy-error' : undefined}
                >
                  <option value="">Select year</option>
                  {years.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <div>
              <p className="mb-2 text-sm font-semibold text-softwhite" id="level-label">
                Registration category (UG / PG)
              </p>
              <div
                id="level-group"
                tabIndex={-1}
                role="radiogroup"
                aria-labelledby="level-label"
                className="grid max-w-md grid-cols-2 gap-3"
              >
                {[
                  ['UG', 'Undergraduate (UG)', config.fees.online.UG],
                  ['PG', 'Postgraduate (PG)', config.fees.online.PG],
                ].map(([l, label, amt]) => {
                  const active = form.level === l;
                  return (
                    <label
                      key={l}
                      className={`cursor-pointer rounded-2xl border px-4 py-3.5 text-center transition has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-cyan ${
                        active
                          ? 'border-vibrant bg-gradient-to-br from-vibrant to-amber-500 text-midnight shadow-[0_0_24px_rgba(255,138,0,0.3)]'
                          : 'border-white/15 bg-midnight/75 text-white hover:border-electric/50 hover:bg-space'
                      }`}
                    >
                      <input
                        type="radio"
                        name="level"
                        value={l}
                        checked={active}
                        onChange={() => chooseLevel(l)}
                        className="sr-only"
                      />
                      <span className="block font-display text-sm font-bold">{label}</span>
                      <span
                        className={`mt-1 block font-mono text-xs font-bold ${
                          active ? 'text-midnight/85' : 'text-cyan'
                        }`}
                      >
                        Fee: {inr(amt)}
                      </span>
                    </label>
                  );
                })}
              </div>
              {errors.level && (
                <p role="alert" className="mt-1.5 text-xs font-medium text-rose-300">
                  {errors.level}
                </p>
              )}
            </div>
          </section>

          <section className="glass-panel p-6 sm:p-7">
            <div className="border-b border-white/10 pb-3">
              <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-cyan">
                STEP 02 · CHOOSE COMPETITIONS
              </div>
              <h2 className="mt-1 font-display text-xl font-bold text-white">Select events</h2>
              <p className="mt-1 text-xs text-mutedgrey">
                {form.level
                  ? `Showing events open to ${form.level} students.`
                  : 'Choose UG or PG above to unlock your eligible events.'}
              </p>
            </div>

            <div id="events-group" tabIndex={-1} role="group" aria-label="Events" className="mt-5 space-y-5">
              {groups.map(([cat, title]) => (
                <fieldset key={cat}>
                  <legend className="mb-2.5 font-mono text-xs font-semibold uppercase tracking-wider text-softwhite/85">
                    {title}
                  </legend>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {events
                      .filter((e) => e.category === cat)
                      .map((e) => {
                        const ok = eligible(e);
                        const on = form.events.includes(e.slug);
                        return (
                          <label
                            key={e.id}
                            className={`flex items-start gap-3 rounded-xl border p-3.5 transition has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-cyan ${
                              !ok
                                ? 'cursor-not-allowed border-white/10 bg-midnight/30 opacity-40'
                                : on
                                  ? 'cursor-pointer border-cyan/60 bg-electric/20 shadow-[0_0_20px_rgba(32,217,255,0.16)]'
                                  : 'cursor-pointer border-white/15 bg-midnight/65 hover:border-electric/45 hover:bg-space'
                            }`}
                          >
                            <input
                              type="checkbox"
                              disabled={!ok}
                              checked={on}
                              onChange={() => toggle(e.slug)}
                              className="mt-1 h-4 w-4 accent-vibrant"
                            />
                            <span>
                              <span className="block text-sm font-semibold leading-snug text-white">
                                {e.name}
                              </span>
                              <span
                                className={`mt-1.5 inline-block rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${accent[e.category].pill}`}
                              >
                                {categoryLabel(e.category)}
                              </span>
                            </span>
                          </label>
                        );
                      })}
                  </div>
                </fieldset>
              ))}
            </div>
            {errors.events && (
              <p role="alert" className="mt-3 text-xs font-medium text-rose-300">
                {errors.events}
              </p>
            )}
          </section>
        </div>

        {/* Right Column: Sticky Payment Summary, App Selector Gateway, Dynamic QR & Verification */}
        <div className="space-y-6 lg:sticky lg:top-24 lg:self-start">
          <section className="glass-panel overflow-hidden">
            <div className="border-b border-white/10 bg-gradient-to-r from-electric/35 via-neon/30 to-cosmos px-6 py-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="rounded-lg border border-white/15 bg-midnight/85 p-1">
                    <LogoMark size={28} />
                  </div>
                  <div>
                    <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-cyan">
                      Mind Merge 2K27
                    </p>
                    <h2 className="font-display text-lg font-bold leading-tight text-white">
                      Payment Summary
                    </h2>
                  </div>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wide ${
                    fee !== null
                      ? 'border border-emerald-400/40 bg-emerald-500/20 text-emerald-200'
                      : 'border border-white/15 bg-white/10 text-softwhite'
                  }`}
                >
                  {fee !== null ? 'Ready to Pay' : 'Select Category'}
                </span>
              </div>
            </div>

            <div className="space-y-5 p-6">
              {/* Server-Locked Fee Breakdown */}
              <div className="space-y-3 rounded-2xl border border-white/10 bg-midnight/80 p-4">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="font-medium text-mutedgrey">Registration Category</span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      form.level === 'UG'
                        ? 'border border-vibrant/40 bg-vibrant/15 text-vibrant'
                        : form.level === 'PG'
                          ? 'border border-cyan/40 bg-cyan/15 text-cyan'
                          : 'bg-white/10 text-mutedgrey'
                    }`}
                  >
                    {categoryName || 'Not selected'}
                  </span>
                </div>

                <div className="flex items-baseline justify-between gap-2 border-t border-white/10 pt-3">
                  <div>
                    <span className="text-sm font-medium text-softwhite">
                      {categoryFeeHeading || 'Registration Fee'}
                    </span>
                    {fee !== null && (
                      <p className="text-xs text-mutedgrey">
                        Official INR fee · On-spot {inr(config.fees.onSpot[form.level])}
                      </p>
                    )}
                  </div>
                  <p className="font-mono text-3xl font-bold text-vibrant tabular-nums" aria-live="polite">
                    {fee !== null ? inr(fee) : '—'}
                  </p>
                </div>

                {merchantUpiId && (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs">
                    <span className="font-medium text-mutedgrey">Merchant UPI ID</span>
                    <div className="flex items-center gap-2">
                      <code className="break-all rounded-md border border-white/15 bg-space px-2 py-0.5 font-mono font-bold text-cyan">
                        {merchantUpiId}
                      </code>
                      <button
                        type="button"
                        onClick={copyUpiId}
                        className="rounded-lg border border-cyan/40 bg-cyan/15 px-2 py-0.5 text-[11px] font-semibold text-cyan transition hover:bg-cyan hover:text-midnight"
                      >
                        Copy
                      </button>
                    </div>
                  </div>
                )}

                {paymentIntent?.registrationId && (
                  <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs">
                    <span className="font-medium text-mutedgrey">Payment Reference</span>
                    <span className="rounded-md border border-neon/35 bg-neon/15 px-2.5 py-0.5 font-mono font-bold text-white">
                      {paymentIntent.registrationId}
                    </span>
                  </div>
                )}
              </div>

              {fee === null && (
                <div className="rounded-2xl border border-dashed border-white/20 bg-midnight/60 p-4 text-sm text-softwhite/80">
                  Select <strong className="text-vibrant">Undergraduate (UG)</strong> ({inr(config.fees.online.UG)}) or{' '}
                  <strong className="text-cyan">Postgraduate (PG)</strong> ({inr(config.fees.online.PG)}) in{' '}
                  <em>Your details</em> to activate <strong>Proceed to Pay</strong>.
                </div>
              )}

              {paymentEnabled && fee !== null && (
                <div className="space-y-5">
                  {/* Step A: Proceed to Pay Trigger */}
                  {!paymentInitiated && (
                    <div className="space-y-3 rounded-2xl border border-electric/25 bg-midnight/85 p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-display text-base font-bold text-white">{categoryFeeHeading}</p>
                          <p className="text-xs text-mutedgrey">
                            Currency: INR · Merchant: <span className="font-mono text-cyan">{merchantUpiId}</span>
                          </p>
                        </div>
                        <span
                          className={`rounded-full px-3 py-1 font-mono text-xs font-bold tracking-wide ${
                            form.level === 'UG' ? 'bg-vibrant text-midnight' : 'bg-cyan text-midnight'
                          }`}
                        >
                          {inr(fee)}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={handleProceedToPay}
                        disabled={initiatingPayment || submitting}
                        className="btn-primary w-full py-3.5 text-sm uppercase tracking-wider"
                      >
                        {initiatingPayment ? (
                          <>
                            <span className="h-4 w-4 animate-spin rounded-full border-2 border-midnight/30 border-t-midnight" />
                            Preparing Payment Gateway…
                          </>
                        ) : (
                          `Proceed to Pay (${inr(fee)})`
                        )}
                      </button>
                    </div>
                  )}

                  {/* Step B: Branded 5-App UPI Selector ("Choose Your Payment App") */}
                  {paymentInitiated && (
                    <PaymentAppPicker
                      selectedAppId={selectedAppId}
                      launchingAppId={launchingAppId}
                      unavailableApp={unavailableApp}
                      standardUpiUri={standardUpiUri}
                      amountLabel={inr(fee)}
                      onSelectApp={handleSelectPaymentApp}
                      onUseStandardUpi={handleUseStandardUpi}
                      disabled={submitting}
                    />
                  )}

                  {upiNotice.text && (
                    <div
                      role="status"
                      className={`rounded-xl border p-3.5 text-xs leading-relaxed ${
                        upiNotice.type === 'error'
                          ? 'border-rose-400/40 bg-rose-950/60 text-rose-100'
                          : upiNotice.type === 'warn'
                            ? 'border-amber-400/40 bg-amber-950/50 text-amber-100'
                            : 'border-cyan/35 bg-cyan/10 text-softwhite'
                      }`}
                    >
                      {upiNotice.text}
                    </div>
                  )}

                  {/* Step C: Dynamic UPI QR Code (Desktop default & instant scan fallback) */}
                  {paymentInitiated && standardUpiUri && (
                    <div className="rounded-2xl border border-white/15 bg-midnight/85 p-5 text-center">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3 text-left">
                        <div>
                          <h3 className="font-display text-sm font-bold text-white">
                            {browserEnv.platform === 'desktop'
                              ? selectedAppName
                                ? `Scan QR with ${selectedAppName}`
                                : 'Dynamic UPI QR Code'
                              : 'Dynamic UPI QR Fallback'}
                          </h3>
                          <p className="text-[11px] text-mutedgrey">
                            Pay {inr(fee)} to {merchantUpiId}
                            {paymentIntent?.registrationId ? ` · Ref ${paymentIntent.registrationId}` : ''}
                          </p>
                        </div>
                        <span className="rounded-full border border-cyan/30 bg-cyan/10 px-2.5 py-0.5 font-mono text-[10px] font-bold text-cyan">
                          INR {fee}
                        </span>
                      </div>

                      <div className="mt-4 flex justify-center">
                        <div className="rounded-2xl bg-white p-3 shadow-lg">
                          <QRCodeSVG
                            value={standardUpiUri}
                            size={208}
                            level="M"
                            includeMargin
                            aria-label={`${categoryFeeHeading} dynamic UPI QR code for ${merchantUpiId}`}
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Step D: Payment Return Confirmation Prompt */}
                  {paymentInitiated && (
                    <div className="space-y-4 rounded-2xl border border-neon/35 bg-midnight/85 p-5">
                      <div>
                        <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-cyan">
                          PAYMENT VERIFICATION STEP
                        </p>
                        <h3 className="mt-1 font-display text-base font-bold text-white">
                          Have you completed your payment?
                        </h3>
                        <p className="mt-1 text-xs text-mutedgrey">
                          Opening a UPI app never confirms payment automatically. Select below once paid to submit your UTR and screenshot for verification.
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={() => setCompletionChoice('completed')}
                          className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                            completionChoice === 'completed'
                              ? 'border-emerald-400 bg-emerald-500/25 text-emerald-100 shadow-[0_0_18px_rgba(16,185,129,0.25)]'
                              : 'border-white/15 bg-space/80 text-softwhite hover:border-emerald-400/50 hover:text-white'
                          }`}
                        >
                          Payment Completed
                        </button>
                        <button
                          type="button"
                          onClick={() => setCompletionChoice('not_completed')}
                          className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                            completionChoice === 'not_completed'
                              ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                              : 'border-white/15 bg-space/80 text-softwhite hover:border-amber-400/50 hover:text-white'
                          }`}
                        >
                          Payment Not Completed
                        </button>
                      </div>

                      {completionChoice === 'not_completed' && (
                        <div className="rounded-xl border border-amber-400/35 bg-amber-950/40 p-3 text-xs leading-relaxed text-amber-100">
                          No worries! Select one of the UPI apps above, scan the dynamic QR code, or copy{' '}
                          <code className="font-mono font-bold text-white">{merchantUpiId}</code> to pay{' '}
                          <strong>{inr(fee)}</strong>. Once done, click <strong>Payment Completed</strong>.
                        </div>
                      )}
                    </div>
                  )}

                  {/* Step E: UTR + Payment Screenshot (only once Payment Completed is selected) */}
                  {completionChoice === 'completed' && (
                    <div className="space-y-4 rounded-2xl border border-white/15 bg-midnight/85 p-4">
                      <div className="rounded-xl border border-white/10 bg-space/70 p-3 text-xs leading-relaxed text-softwhite/85">
                        <p className="font-display text-xs font-bold uppercase tracking-wider text-cyan">
                          Submit Transaction Proof
                        </p>
                        <ol className="mt-1.5 list-decimal space-y-1 pl-4">
                          <li>
                            Verify you paid <strong className="text-vibrant">{inr(fee)}</strong> to{' '}
                            <code className="font-mono text-white">{merchantUpiId}</code>.
                          </li>
                          <li>
                            Enter your 6–30 character <strong className="text-white">Transaction ID / UTR</strong> below.
                          </li>
                          <li>
                            Upload your payment screenshot (<strong className="text-white">JPG, JPEG, or PNG</strong>, max{' '}
                            {maxUploadMb} MB).
                          </li>
                        </ol>
                      </div>

                      <div>
                        <label htmlFor="transactionRef" className="mb-1.5 block text-sm font-semibold text-softwhite">
                          Transaction ID / UTR
                        </label>
                        <input
                          id="transactionRef"
                          name="transactionRef"
                          className={`field font-mono ${errors.transactionRef ? 'field-error' : ''}`}
                          value={form.transactionRef}
                          onChange={set('transactionRef')}
                          onBlur={blur('transactionRef')}
                          aria-invalid={!!errors.transactionRef}
                          placeholder="e.g. 412345678901"
                          autoComplete="off"
                        />
                        {errors.transactionRef && (
                          <p role="alert" className="mt-1.5 text-xs font-medium text-rose-300">
                            {errors.transactionRef}
                          </p>
                        )}
                      </div>

                      <div>
                        <label htmlFor="screenshot" className="mb-1.5 block text-sm font-semibold text-softwhite">
                          Payment screenshot{' '}
                          <span className="font-normal text-mutedgrey">(JPG, JPEG, PNG · max {maxUploadMb} MB)</span>
                        </label>
                        <input
                          ref={fileInputRef}
                          id="screenshot"
                          name="screenshot"
                          type="file"
                          accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                          onChange={handleFileChange}
                          aria-invalid={!!errors.screenshot}
                          className="block w-full cursor-pointer rounded-xl border border-white/15 bg-space/90 text-sm text-softwhite file:mr-3 file:cursor-pointer file:rounded-l-xl file:border-0 file:bg-electric file:px-3.5 file:py-2.5 file:text-xs file:font-semibold file:uppercase file:tracking-wider file:text-white hover:file:bg-cyan hover:file:text-midnight"
                        />
                        {errors.screenshot && (
                          <p role="alert" className="mt-1.5 text-xs font-medium text-rose-300">
                            {errors.screenshot}
                          </p>
                        )}

                        {screenshotFile && screenshotPreview && (
                          <div className="mt-3 flex items-center gap-3 rounded-xl border border-cyan/30 bg-space/90 p-2.5">
                            <img
                              src={screenshotPreview}
                              alt="Selected payment screenshot preview"
                              className="h-16 w-16 rounded-lg border border-white/15 object-cover"
                            />
                            <div className="min-w-0 flex-1 text-xs">
                              <p className="truncate font-semibold text-white">{screenshotFile.name}</p>
                              <p className="text-mutedgrey">{(screenshotFile.size / 1024).toFixed(1)} KB</p>
                            </div>
                            <button
                              type="button"
                              onClick={clearFile}
                              className="rounded-lg border border-white/20 bg-midnight px-2.5 py-1 text-xs font-semibold text-softwhite hover:border-rose-400 hover:text-rose-200"
                            >
                              Remove
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {!paymentEnabled && (
                <p className="text-sm text-softwhite/80">
                  The organizers will share payment details after you register.
                </p>
              )}
            </div>
          </section>

          {/* Honeypot for bots; hidden from people and assistive tech */}
          <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
            <label>
              Website
              <input tabIndex={-1} autoComplete="off" name="website" value={form.website} onChange={set('website')} />
            </label>
          </div>

          <AnimatePresence>
            {formError && (
              <motion.div
                ref={errorRef}
                tabIndex={-1}
                role="alert"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="rounded-2xl border border-rose-500/45 bg-rose-950/60 p-4 text-sm font-medium text-rose-100"
              >
                {formError}
              </motion.div>
            )}
          </AnimatePresence>

          {(!paymentEnabled || completionChoice === 'completed') && (
            <button
              type="submit"
              disabled={submitting || initiatingPayment || Boolean(launchingAppId)}
              className="btn-primary w-full py-4 text-base uppercase tracking-wider"
            >
              {submitting ? (
                <>
                  <span className="h-5 w-5 animate-spin rounded-full border-2 border-midnight/30 border-t-midnight" />{' '}
                  Submitting…
                </>
              ) : (
                `Submit registration & payment${form.events.length > 1 ? ` (${form.events.length} events)` : ''}`
              )}
            </button>
          )}
        </div>
      </form>
    </PageShell>
  );
}
