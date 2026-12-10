import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { admin } from '../../lib/api';
import { useToast } from '../../Toast';
import { EMAIL_BADGE } from './adminTheme';
import CertificateCanvasPreview from './CertificateCanvasPreview';

const DEFAULT_FIELDS = {
  studentName: {
    xPct: 45,
    yPct: 43.2,
    maxWidthPct: 44.5,
    fontSize: 18,
    minFontSize: 10,
    fontFamily: 'timesBold',
    align: 'center',
    color: '#111827',
    uppercase: false,
  },
  college: {
    xPct: 12.5,
    yPct: 48.8,
    maxWidthPct: 77,
    fontSize: 15,
    minFontSize: 9,
    fontFamily: 'timesBold',
    align: 'center',
    color: '#1e3a8a',
    uppercase: false,
  },
  eventName: {
    xPct: 41.5,
    yPct: 54.4,
    maxWidthPct: 48,
    fontSize: 16,
    minFontSize: 10,
    fontFamily: 'timesBold',
    align: 'center',
    color: '#111827',
    uppercase: false,
  },
};

const FIELD_META = [
  { key: 'studentName', label: 'Participant Name', sample: 'Kishore T E' },
  { key: 'college', label: 'College Name', sample: 'Nandha Engineering College' },
  { key: 'eventName', label: 'Event Name', sample: 'Business Quiz' },
];

const FONT_OPTIONS = [
  { value: 'timesBold', label: 'Times Serif Bold' },
  { value: 'times', label: 'Times Serif Regular' },
  { value: 'helveticaBold', label: 'Helvetica Sans Bold' },
  { value: 'helvetica', label: 'Helvetica Sans Regular' },
  { value: 'courierBold', label: 'Courier Mono Bold' },
];

const COLOR_SWATCHES = ['#111827', '#1e3a8a', '#1b3fa6', '#7c2d12', '#92400e', '#0f766e'];

const CAMPAIGN_STATUS_BADGE = {
  'Ready to Send': 'border border-cyan/35 bg-cyan/15 text-cyan',
  Processing: 'border border-electric/40 bg-electric/20 text-sky-200',
  Sending: 'border border-electric/45 bg-electric/25 text-cyan shadow-[0_0_16px_rgba(32,217,255,0.22)]',
  'Paused – Daily Limit Reached': 'border border-amber-400/45 bg-amber-500/15 text-amber-300',
  Completed: 'border border-emerald-400/40 bg-emerald-500/15 text-emerald-300',
  'Completed with Errors': 'border border-amber-400/45 bg-amber-500/15 text-amber-300',
  Failed: 'border border-rose-400/45 bg-rose-500/15 text-rose-300',
};

const fmtBytes = (n) => (!n ? '0 KB' : n >= 1024 * 1024 ? `${(n / (1024 * 1024)).toFixed(2)} MB` : `${Math.round(n / 1024)} KB`);
const fmtDateTime = (d) =>
  d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

function KpiTile({ label, value, sub, tone = 'text-white' }) {
  return (
    <div className="admin-panel p-4">
      <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-mutedgrey">{label}</p>
      <p className={`mt-1.5 font-display text-2xl font-extrabold tabular-nums ${tone}`}>{value}</p>
      {sub && <p className="mt-0.5 text-[11px] text-mutedgrey">{sub}</p>}
    </div>
  );
}

export default function CertificateManagement() {
  const toast = useToast();
  const fileInputRef = useRef(null);

  const [tab, setTab] = useState('studio');
  const [loading, setLoading] = useState(true);
  const [statusData, setStatusData] = useState(null);
  const [templateBlob, setTemplateBlob] = useState(null);
  const [fields, setFields] = useState(DEFAULT_FIELDS);
  const [fieldsDirty, setFieldsDirty] = useState(false);
  const [activeFieldKey, setActiveFieldKey] = useState('studentName');

  const [events, setEvents] = useState([]);
  const [recipientData, setRecipientData] = useState({ summary: {}, recipients: [] });
  const [recipientFilters, setRecipientFilters] = useState({
    level: '',
    eventId: '',
    search: '',
    eligibilityMode: 'approved_eligible',
    deliveryFilter: '',
  });

  const [sampleRegId, setSampleRegId] = useState('');
  const [sampleModalUrl, setSampleModalUrl] = useState('');
  const [sampleModalMeta, setSampleModalMeta] = useState(null);
  const [testEmail, setTestEmail] = useState('');

  const [batchConfig, setBatchConfig] = useState({
    batchSize: 25,
    batchDelayMs: 4000,
    itemDelayMs: 350,
    dailyLimit: 450,
    hourlyLimit: 80,
  });
  const [batchDefaultsLoaded, setBatchDefaultsLoaded] = useState(false);

  const [historyFilters, setHistoryFilters] = useState({ status: 'all', search: '', eventId: '', page: 1 });
  const [historyData, setHistoryData] = useState({ total: 0, page: 1, pages: 1, summary: {}, items: [] });

  const [busy, setBusy] = useState({
    upload: false,
    saveConfig: false,
    remove: false,
    sample: false,
    testMail: false,
    distribute: false,
    retry: false,
    rowId: '',
  });
  const [confirmDistributeOpen, setConfirmDistributeOpen] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const loadTemplatePdfBlob = useCallback(async (sha) => {
    if (!sha) {
      setTemplateBlob(null);
      return;
    }
    try {
      const blob = await admin.fetchCertTemplateBlob();
      setTemplateBlob(blob);
    } catch {
      setTemplateBlob(null);
    }
  }, []);

  const loadStatus = useCallback(
    async ({ syncFields = false } = {}) => {
      const res = await admin.certStatus();
      setStatusData(res);

      if (res.provider && !batchDefaultsLoaded) {
        setBatchConfig({
          batchSize: res.provider.batchSizeDefault || 25,
          batchDelayMs: res.provider.batchDelayMsDefault ?? 4000,
          itemDelayMs: res.provider.itemDelayMsDefault ?? 350,
          dailyLimit: res.provider.dailyLimitDefault || 450,
          hourlyLimit: res.provider.hourlyLimitDefault || 80,
        });
        setBatchDefaultsLoaded(true);
      }

      if (res.template) {
        if (syncFields || !fieldsDirty) {
          setFields(res.template.fields || DEFAULT_FIELDS);
        }
        return res.template.sha256;
      } else {
        setTemplateBlob(null);
        return null;
      }
    },
    [batchDefaultsLoaded, fieldsDirty]
  );

  const loadRecipients = useCallback(async () => {
    const res = await admin.certRecipients(recipientFilters);
    setRecipientData(res);
    setSampleRegId((prev) => {
      if (prev && res.recipients.some((r) => r.registrationObjectId === prev)) return prev;
      const firstEligible = res.recipients.find((r) => r.eligible);
      return firstEligible?.registrationObjectId || res.recipients[0]?.registrationObjectId || '';
    });
  }, [recipientFilters]);

  const loadHistory = useCallback(async () => {
    const res = await admin.certHistory({ ...historyFilters, limit: 50 });
    setHistoryData(res);
  }, [historyFilters]);

  const initialBoot = useCallback(async () => {
    setLoading(true);
    try {
      const [evRes, sha] = await Promise.all([admin.events(), loadStatus({ syncFields: true })]);
      setEvents(evRes.events || []);
      await Promise.all([loadRecipients(), loadHistory(), sha ? loadTemplatePdfBlob(sha) : Promise.resolve()]);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [loadHistory, loadRecipients, loadStatus, loadTemplatePdfBlob, toast]);

  useEffect(() => {
    initialBoot();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!loading) loadRecipients().catch(() => {});
  }, [recipientFilters, loading, loadRecipients]);

  useEffect(() => {
    if (!loading) loadHistory().catch(() => {});
  }, [historyFilters, loading, loadHistory]);

  // Real-time polling while distribution is active
  const activeCampaign = statusData?.campaign;
  const isActivelySending = activeCampaign && (activeCampaign.status === 'Processing' || activeCampaign.status === 'Sending');

  useEffect(() => {
    if (!isActivelySending) return undefined;
    const id = setInterval(() => {
      loadStatus().catch(() => {});
      loadRecipients().catch(() => {});
      loadHistory().catch(() => {});
    }, 1800);
    return () => clearInterval(id);
  }, [isActivelySending, loadHistory, loadRecipients, loadStatus]);

  useEffect(() => () => {
    if (sampleModalUrl) URL.revokeObjectURL(sampleModalUrl);
  }, [sampleModalUrl]);

  const template = statusData?.template || null;
  const provider = statusData?.provider || null;
  const quota = statusData?.quota || { sentLast24h: 0, sentLast1h: 0 };
  const summary = recipientData.summary || {};

  const selectedSampleParticipant = useMemo(
    () => recipientData.recipients.find((r) => r.registrationObjectId === sampleRegId) || null,
    [recipientData.recipients, sampleRegId]
  );

  const previewValues = useMemo(
    () => ({
      studentName: selectedSampleParticipant?.name || 'Kishore T E',
      college: selectedSampleParticipant?.college || 'Nandha Engineering College',
      eventName: selectedSampleParticipant?.eventName || 'Business Quiz',
    }),
    [selectedSampleParticipant]
  );

  const updateFieldProp = useCallback((fieldKey, patch) => {
    setFields((prev) => ({
      ...prev,
      [fieldKey]: { ...prev[fieldKey], ...patch },
    }));
    setFieldsDirty(true);
  }, []);

  async function handlePdfUpload(file) {
    setUploadError('');
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf') || (file.type && !/pdf/i.test(file.type))) {
      const msg = 'Invalid file format. Upload a PDF file (.pdf) only.';
      setUploadError(msg);
      toast(msg, 'error');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      const msg = 'Certificate PDF exceeds the 8 MB maximum file size limit.';
      setUploadError(msg);
      toast(msg, 'error');
      return;
    }

    setBusy((b) => ({ ...b, upload: true }));
    try {
      const res = await admin.uploadCertTemplate(file);
      setFields(res.template.fields || DEFAULT_FIELDS);
      setFieldsDirty(false);
      await Promise.all([loadStatus({ syncFields: true }), loadTemplatePdfBlob(res.template.sha256), loadRecipients()]);
      toast(`Certificate PDF "${res.template.originalFilename}" uploaded cleanly.`);
    } catch (err) {
      setUploadError(err.message);
      toast(err.message, 'error');
    } finally {
      setBusy((b) => ({ ...b, upload: false }));
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  async function handleRemoveTemplate() {
    if (!window.confirm('Remove the currently uploaded certificate PDF template before distribution?')) return;
    setBusy((b) => ({ ...b, remove: true }));
    try {
      await admin.removeCertTemplate();
      setTemplateBlob(null);
      setFields(DEFAULT_FIELDS);
      setFieldsDirty(false);
      await Promise.all([loadStatus({ syncFields: true }), loadRecipients()]);
      toast('Uploaded certificate PDF removed.');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy((b) => ({ ...b, remove: false }));
    }
  }

  async function saveTemplatePositions() {
    setBusy((b) => ({ ...b, saveConfig: true }));
    try {
      const res = await admin.updateCertConfig(fields);
      setFields(res.template.fields);
      setFieldsDirty(false);
      await loadStatus({ syncFields: true });
      toast('Certificate field positions & styling saved.');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy((b) => ({ ...b, saveConfig: false }));
    }
  }

  async function ensurePositionsSavedFirst() {
    if (fieldsDirty && template) {
      await admin.updateCertConfig(fields);
      setFieldsDirty(false);
    }
  }

  async function previewSamplePdf() {
    if (!template) return toast('Upload a certificate PDF first.', 'error');
    setBusy((b) => ({ ...b, sample: true }));
    try {
      await ensurePositionsSavedFirst();
      const payload = sampleRegId
        ? { registrationId: sampleRegId }
        : {
            sampleData: {
              studentName: previewValues.studentName,
              college: previewValues.college,
              eventName: previewValues.eventName,
            },
          };
      const blob = await admin.fetchSampleCertBlob(payload);
      if (sampleModalUrl) URL.revokeObjectURL(sampleModalUrl);
      const url = URL.createObjectURL(blob);
      setSampleModalUrl(url);
      setSampleModalMeta(previewValues);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy((b) => ({ ...b, sample: false }));
    }
  }

  async function downloadSamplePdf() {
    if (!template) return toast('Upload a certificate PDF first.', 'error');
    setBusy((b) => ({ ...b, sample: true }));
    try {
      await ensurePositionsSavedFirst();
      const payload = sampleRegId ? { registrationId: sampleRegId } : { sampleData: previewValues };
      await admin.downloadSampleCert(payload);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy((b) => ({ ...b, sample: false }));
    }
  }

  async function sendTestEmail(e) {
    e.preventDefault();
    if (!template) return toast('Upload a certificate PDF first.', 'error');
    if (!testEmail.trim()) return toast('Enter a valid email address for the test email.', 'error');
    setBusy((b) => ({ ...b, testMail: true }));
    try {
      await ensurePositionsSavedFirst();
      const res = await admin.sendCertTestEmail({
        toEmail: testEmail.trim(),
        ...(sampleRegId ? { registrationId: sampleRegId } : {}),
      });
      toast(`Test certificate PDF delivered to ${res.toEmail}.`);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy((b) => ({ ...b, testMail: false }));
    }
  }

  async function launchBulkDistribution() {
    setBusy((b) => ({ ...b, distribute: true }));
    try {
      await ensurePositionsSavedFirst();
      const res = await admin.startCertDistribution({
        level: recipientFilters.level,
        eventId: recipientFilters.eventId,
        search: recipientFilters.search,
        eligibilityMode: recipientFilters.eligibilityMode,
        ...batchConfig,
      });
      setConfirmDistributeOpen(false);
      setTab('distribute');
      await Promise.all([loadStatus(), loadRecipients(), loadHistory()]);
      toast(
        `Bulk certificate distribution started for ${res.queuedCount} participant(s)${
          res.alreadySentSkipped ? ` (${res.alreadySentSkipped} already sent skipped)` : ''
        }.`
      );
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy((b) => ({ ...b, distribute: false }));
    }
  }

  async function handleRetryFailed() {
    setBusy((b) => ({ ...b, retry: true }));
    try {
      const res = await admin.retryFailedCerts({});
      await Promise.all([loadStatus(), loadRecipients(), loadHistory()]);
      toast(`Queued ${res.retriedCount} failed certificate delivery(s) for retry.`);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy((b) => ({ ...b, retry: false }));
    }
  }

  async function handleSingleResend(row) {
    if (
      row.status === 'sent' &&
      !window.confirm(`Resend the certificate PDF to ${row.studentName} (${row.email}) again?\nThis will be recorded in the audit log.`)
    ) {
      return;
    }
    setBusy((b) => ({ ...b, rowId: row.id }));
    try {
      const res = await admin.resendSingleCertDistribution(row.id);
      await Promise.all([loadStatus(), loadRecipients(), loadHistory()]);
      if (res.sent) toast(`Certificate emailed to ${row.email}.`);
      else toast(`Resend failed: ${res.error}`, 'error');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy((b) => ({ ...b, rowId: '' }));
    }
  }

  const eligiblePendingCount = useMemo(
    () => recipientData.recipients.filter((r) => r.eligible && r.distribution?.status !== 'sent').length,
    [recipientData.recipients]
  );

  const cCounters = activeCampaign?.counters || {};
  const totalInJob = cCounters.totalRecipients || 0;
  const processedInJob = (cCounters.sentCount || 0) + (cCounters.failedCount || 0);
  const progressPct = totalInJob > 0 ? Math.min(100, Math.round((processedInJob / totalInJob) * 100)) : 0;

  if (loading) {
    return (
      <div role="status" className="admin-panel py-16 text-center text-sm text-softwhite/75">
        Loading Certificate Management workspace…
      </div>
    );
  }

  const activeField = fields[activeFieldKey] || DEFAULT_FIELDS.studentName;

  return (
    <div className="space-y-6">
      {/* Header Hero */}
      <div className="admin-panel relative overflow-hidden p-5 sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-electric/15 blur-3xl"
        />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-cyan">
              Post-Event Credential Automation
            </p>
            <h1 className="mt-1 font-display text-2xl font-extrabold text-white sm:text-3xl">
              Certificate Management &amp; Distribution
            </h1>
            <p className="mt-1 text-sm text-softwhite/70">
              Upload the official certificate PDF, align participant details, verify a real sample, and dispatch individually personalized certificates.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => initialBoot()}
              className="btn-admin-ghost"
            >
              Refresh Workspace
            </button>
            <button
              type="button"
              disabled={!template || isActivelySending || eligiblePendingCount === 0}
              onClick={() => setConfirmDistributeOpen(true)}
              className="btn-primary !px-5 !py-2.5 text-xs uppercase tracking-wider disabled:cursor-not-allowed disabled:opacity-45"
            >
              {isActivelySending ? 'Sending in Progress…' : `SEND CERTIFICATES (${eligiblePendingCount})`}
            </button>
          </div>
        </div>

        {/* Navigation Sub-tabs + Provider Quota Strip */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
          <div className="inline-flex flex-wrap gap-1.5 rounded-xl border border-white/10 bg-[#080B1C]/75 p-1">
            {[
              { id: 'studio', label: '1. Template & Position Studio' },
              { id: 'distribute', label: '2. Recipients & Bulk Send' },
              { id: 'history', label: `3. Distribution History (${historyData.summary?.all || 0})` },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                  tab === item.id
                    ? 'bg-gradient-to-r from-electric to-neon text-white shadow-[0_0_16px_rgba(57,123,255,0.35)]'
                    : 'text-softwhite/75 hover:bg-white/5 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {provider && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span
                className={`badge ${
                  provider.configured
                    ? 'border border-emerald-400/35 bg-emerald-500/15 text-emerald-300'
                    : 'border border-rose-400/35 bg-rose-500/15 text-rose-300'
                }`}
              >
                {provider.providerName}
              </span>
              <span className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 font-mono text-[11px] text-softwhite/85">
                24h Quota: {quota.sentLast24h}/{batchConfig.dailyLimit} · 1h: {quota.sentLast1h}/{batchConfig.hourlyLimit}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Live Distribution Banner (Always visible when a campaign exists) */}
      {activeCampaign && (
        <div className="admin-panel p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className={`badge ${CAMPAIGN_STATUS_BADGE[activeCampaign.status] || EMAIL_BADGE.pending}`}>
                {activeCampaign.status}
              </span>
              <span className="font-mono text-xs text-cyan">{activeCampaign.campaignId}</span>
              <span className="text-xs text-mutedgrey">Template: {activeCampaign.templateFilename}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {cCounters.failedCount > 0 && !isActivelySending && (
                <button
                  type="button"
                  disabled={busy.retry}
                  onClick={handleRetryFailed}
                  className="btn-admin-ghost !border-amber-400/40 !text-amber-300 hover:!bg-amber-500/15"
                >
                  {busy.retry ? 'Retrying…' : `Retry Failed (${cCounters.failedCount})`}
                </button>
              )}
              <button type="button" onClick={() => setTab('history')} className="btn-admin-ghost">
                View History Log
              </button>
            </div>
          </div>

          {activeCampaign.pauseReason && (
            <div className="mt-3 rounded-xl border border-amber-400/35 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
              <strong>Auto-Paused:</strong> {activeCampaign.pauseReason}
              {activeCampaign.resumeAfter && ` Scheduled auto-resume: ${fmtDateTime(activeCampaign.resumeAfter)}.`}
            </div>
          )}

          <div className="mt-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between text-xs text-softwhite/85">
              <span>
                Batch <strong>{cCounters.currentBatch || 0}</strong> of <strong>{cCounters.totalBatches || 1}</strong> ·{' '}
                {processedInJob} of {totalInJob} processed
              </span>
              <span className="font-mono font-bold text-cyan">{progressPct}%</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-cyan via-electric to-vibrant transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1 text-xs sm:grid-cols-3 lg:grid-cols-6">
              <div className="admin-card px-3 py-2">
                <span className="text-mutedgrey">Total</span>
                <p className="font-mono font-bold text-white">{cCounters.totalRecipients || 0}</p>
              </div>
              <div className="admin-card px-3 py-2">
                <span className="text-mutedgrey">Generated</span>
                <p className="font-mono font-bold text-cyan">{cCounters.generatedCount || 0}</p>
              </div>
              <div className="admin-card px-3 py-2">
                <span className="text-mutedgrey">Sent</span>
                <p className="font-mono font-bold text-emerald-300">{cCounters.sentCount || 0}</p>
              </div>
              <div className="admin-card px-3 py-2">
                <span className="text-mutedgrey">Failed</span>
                <p className="font-mono font-bold text-rose-300">{cCounters.failedCount || 0}</p>
              </div>
              <div className="admin-card px-3 py-2">
                <span className="text-mutedgrey">Pending / Queue</span>
                <p className="font-mono font-bold text-amber-300">{cCounters.pendingCount || 0}</p>
              </div>
              <div className="admin-card px-3 py-2">
                <span className="text-mutedgrey">Remaining</span>
                <p className="font-mono font-bold text-white">{Math.max(0, totalInJob - processedInJob)}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 1: TEMPLATE UPLOAD, VISUAL POSITION CONFIG & SAMPLE VERIFICATION */}
      {tab === 'studio' && (
        <div className="space-y-6">
          {/* Upload / Template Status Panel */}
          <section className="admin-panel p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-bold text-white">Original Certificate PDF Template</h2>
                <p className="mt-0.5 text-xs text-mutedgrey">
                  Upload your blank participation certificate PDF (.pdf only, max 8 MB). Original artwork, logos, borders &amp; signatures are preserved 100%.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,application/pdf"
                  className="hidden"
                  onChange={(e) => handlePdfUpload(e.target.files?.[0])}
                />
                <button
                  type="button"
                  disabled={busy.upload || isActivelySending}
                  onClick={() => fileInputRef.current?.click()}
                  className="btn-primary !px-4 !py-2 text-xs"
                >
                  {busy.upload ? 'Validating & Uploading…' : template ? 'Replace Certificate PDF' : 'Upload Certificate PDF'}
                </button>
                {template && (
                  <button
                    type="button"
                    disabled={busy.remove || isActivelySending}
                    onClick={handleRemoveTemplate}
                    className="btn-admin-ghost !border-rose-400/35 !text-rose-300 hover:!bg-rose-500/15"
                  >
                    {busy.remove ? 'Removing…' : 'Remove PDF'}
                  </button>
                )}
              </div>
            </div>

            {uploadError && (
              <div role="alert" className="mt-3 rounded-xl border border-rose-500/40 bg-rose-950/60 px-4 py-2.5 text-xs text-rose-200">
                {uploadError}
              </div>
            )}

            {template ? (
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <div className="admin-card px-3.5 py-2.5">
                  <p className="font-mono text-[10px] uppercase text-mutedgrey">Uploaded Filename</p>
                  <p className="mt-1 truncate text-xs font-semibold text-white" title={template.originalFilename}>
                    {template.originalFilename}
                  </p>
                </div>
                <div className="admin-card px-3.5 py-2.5">
                  <p className="font-mono text-[10px] uppercase text-mutedgrey">Upload Status</p>
                  <p className="mt-1 text-xs font-bold text-emerald-300">Validated PDF Ready</p>
                </div>
                <div className="admin-card px-3.5 py-2.5">
                  <p className="font-mono text-[10px] uppercase text-mutedgrey">File Size &amp; Pages</p>
                  <p className="mt-1 font-mono text-xs text-white">
                    {fmtBytes(template.sizeBytes)} · {template.pageCount} pg
                  </p>
                </div>
                <div className="admin-card px-3.5 py-2.5">
                  <p className="font-mono text-[10px] uppercase text-mutedgrey">Page Dimensions</p>
                  <p className="mt-1 font-mono text-xs text-cyan">
                    {Math.round(template.pageWidth)} × {Math.round(template.pageHeight)} pt
                  </p>
                </div>
                <div className="admin-card px-3.5 py-2.5">
                  <p className="font-mono text-[10px] uppercase text-mutedgrey">Uploaded At</p>
                  <p className="mt-1 font-mono text-xs text-softwhite/85">{fmtDateTime(template.uploadedAt)}</p>
                </div>
              </div>
            ) : (
              <div
                onClick={() => !busy.upload && fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && fileInputRef.current?.click()}
                className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-cyan/35 bg-[#080B1C]/60 px-6 py-10 text-center transition hover:border-cyan hover:bg-cyan/5"
              >
                <p className="font-display text-base font-bold text-white">Drop or select your official Certificate PDF</p>
                <p className="mt-1 text-xs text-mutedgrey">Accepts unencrypted PDF documents up to 8 MB</p>
              </div>
            )}
          </section>

          {/* Interactive Position Configuration + Sample Verification */}
          {template && (
            <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
              {/* Left: Interactive Canvas Preview */}
              <section className="admin-panel p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-bold text-white">Live Certificate Position Preview</h2>
                    <p className="text-xs text-mutedgrey">
                      Previewing: <span className="text-cyan">{previewValues.studentName}</span> · {previewValues.college}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" disabled={busy.sample} onClick={previewSamplePdf} className="btn-admin-ghost !border-cyan/40 !text-cyan">
                      {busy.sample ? 'Generating…' : 'Preview Exact PDF'}
                    </button>
                    <button type="button" disabled={busy.sample} onClick={downloadSamplePdf} className="btn-admin-ghost">
                      Download Sample PDF
                    </button>
                  </div>
                </div>

                <CertificateCanvasPreview
                  pdfBlob={templateBlob}
                  pageWidth={template.pageWidth}
                  pageHeight={template.pageHeight}
                  fields={fields}
                  activeFieldKey={activeFieldKey}
                  onSelectField={setActiveFieldKey}
                  onMoveField={updateFieldProp}
                  previewValues={previewValues}
                />
              </section>

              {/* Right: Field Styling Controls + Sample Picker + Test Email */}
              <div className="space-y-5">
                <section className="admin-panel p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-display text-base font-bold text-white">Text Field Configuration</h2>
                    <button
                      type="button"
                      onClick={() => {
                        setFields(DEFAULT_FIELDS);
                        setFieldsDirty(true);
                      }}
                      className="text-xs font-semibold text-cyan hover:underline"
                    >
                      Reset Defaults
                    </button>
                  </div>

                  {/* Field Selector Pills */}
                  <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-xl border border-white/10 bg-[#080B1C]/80 p-1">
                    {FIELD_META.map((f) => (
                      <button
                        key={f.key}
                        type="button"
                        onClick={() => setActiveFieldKey(f.key)}
                        className={`rounded-lg px-2 py-2 text-[11px] font-semibold transition ${
                          activeFieldKey === f.key
                            ? 'bg-electric text-white shadow'
                            : 'text-softwhite/75 hover:bg-white/5 hover:text-white'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  <div className="mt-4 space-y-3.5 text-xs">
                    <div className="grid grid-cols-2 gap-3">
                      <label className="block text-softwhite/85">
                        Horizontal X ({activeField.xPct}%)
                        <input
                          type="range"
                          min="0"
                          max="90"
                          step="0.5"
                          value={activeField.xPct}
                          onChange={(e) => updateFieldProp(activeFieldKey, { xPct: Number(e.target.value) })}
                          className="mt-1.5 w-full accent-[#20D9FF]"
                        />
                      </label>
                      <label className="block text-softwhite/85">
                        Vertical Y ({activeField.yPct}%)
                        <input
                          type="range"
                          min="5"
                          max="95"
                          step="0.4"
                          value={activeField.yPct}
                          onChange={(e) => updateFieldProp(activeFieldKey, { yPct: Number(e.target.value) })}
                          className="mt-1.5 w-full accent-[#20D9FF]"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <label className="block text-softwhite/85">
                        Max Box Width ({activeField.maxWidthPct}%)
                        <input
                          type="range"
                          min="15"
                          max="92"
                          step="0.5"
                          value={activeField.maxWidthPct}
                          onChange={(e) => updateFieldProp(activeFieldKey, { maxWidthPct: Number(e.target.value) })}
                          className="mt-1.5 w-full accent-[#20D9FF]"
                        />
                      </label>
                      <label className="block text-softwhite/85">
                        Font Size ({activeField.fontSize} pt)
                        <input
                          type="number"
                          min="8"
                          max="64"
                          value={activeField.fontSize}
                          onChange={(e) => updateFieldProp(activeFieldKey, { fontSize: Number(e.target.value) || 14 })}
                          className="admin-field mt-1 !py-1.5 text-xs"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <label className="block text-softwhite/85">
                        Font Family
                        <select
                          className="admin-field mt-1 !py-1.5 text-xs"
                          value={activeField.fontFamily}
                          onChange={(e) => updateFieldProp(activeFieldKey, { fontFamily: e.target.value })}
                        >
                          {FONT_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block text-softwhite/85">
                        Text Alignment
                        <select
                          className="admin-field mt-1 !py-1.5 text-xs"
                          value={activeField.align}
                          onChange={(e) => updateFieldProp(activeFieldKey, { align: e.target.value })}
                        >
                          <option value="left">Left</option>
                          <option value="center">Center</option>
                          <option value="right">Right</option>
                        </select>
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <div className="flex items-center gap-2">
                        <span className="text-softwhite/85">Color:</span>
                        <input
                          type="color"
                          aria-label="Font color"
                          value={activeField.color || '#111827'}
                          onChange={(e) => updateFieldProp(activeFieldKey, { color: e.target.value })}
                          className="h-7 w-9 cursor-pointer rounded border border-white/20 bg-transparent"
                        />
                        {COLOR_SWATCHES.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => updateFieldProp(activeFieldKey, { color: hex })}
                            className="h-5 w-5 rounded-full border border-white/25"
                            style={{ backgroundColor: hex }}
                            title={hex}
                          />
                        ))}
                      </div>
                      <label className="flex items-center gap-2 text-softwhite/90">
                        <input
                          type="checkbox"
                          checked={Boolean(activeField.uppercase)}
                          onChange={(e) => updateFieldProp(activeFieldKey, { uppercase: e.target.checked })}
                          className="h-4 w-4 rounded accent-[#20D9FF]"
                        />
                        UPPERCASE
                      </label>
                    </div>

                    <button
                      type="button"
                      disabled={busy.saveConfig}
                      onClick={saveTemplatePositions}
                      className="btn-primary mt-2 w-full !py-2.5 text-xs"
                    >
                      {busy.saveConfig
                        ? 'Saving Configuration…'
                        : fieldsDirty
                          ? 'Save Certificate Positions *'
                          : 'Positions Saved'}
                    </button>
                  </div>
                </section>

                {/* Participant Verification & Test Email */}
                <section className="admin-panel space-y-4 p-5">
                  <div>
                    <h2 className="font-display text-base font-bold text-white">Participant Preview &amp; Test Email</h2>
                    <p className="mt-0.5 text-xs text-mutedgrey">
                      Verify how real MongoDB participant details fit before starting bulk distribution.
                    </p>
                  </div>

                  <label className="block text-xs text-softwhite/85">
                    Preview Participant
                    <select
                      className="admin-field mt-1 text-xs"
                      value={sampleRegId}
                      onChange={(e) => setSampleRegId(e.target.value)}
                    >
                      {recipientData.recipients.length === 0 ? (
                        <option value="">Sample Preview (No registrations in DB yet)</option>
                      ) : (
                        recipientData.recipients.map((r) => (
                          <option key={r.registrationObjectId} value={r.registrationObjectId}>
                            {r.name} · {r.college} · {r.eventName} {r.eligible ? '' : '(Ineligible)'}
                          </option>
                        ))
                      )}
                    </select>
                  </label>

                  <form onSubmit={sendTestEmail} className="space-y-2 border-t border-white/10 pt-3">
                    <label className="block text-xs text-softwhite/85">
                      Send Test Email With Personalized PDF Attachment
                      <div className="mt-1.5 flex gap-2">
                        <input
                          type="email"
                          required
                          placeholder="organizer.test@college.edu"
                          value={testEmail}
                          onChange={(e) => setTestEmail(e.target.value)}
                          className="admin-field flex-1 text-xs"
                        />
                        <button type="submit" disabled={busy.testMail} className="btn-admin-ghost !border-cyan/40 !text-cyan">
                          {busy.testMail ? 'Sending…' : 'Send Test'}
                        </button>
                      </div>
                    </label>
                  </form>
                </section>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: RECIPIENTS & BULK DISTRIBUTION */}
      {tab === 'distribute' && (
        <div className="space-y-6">
          {/* 8 KPI Metrics */}
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <KpiTile label="Total Registered" value={summary.totalRegistrations || 0} sub={`${summary.excludedParticipants || 0} excluded / ineligible`} />
            <KpiTile label="Eligible Participants" value={summary.eligibleParticipants || 0} tone="text-cyan" sub="Valid email & approved" />
            <KpiTile label="UG / PG Breakdown" value={`${summary.ugParticipants || 0} / ${summary.pgParticipants || 0}`} tone="text-sky-300" sub="Eligible UG vs PG" />
            <KpiTile label="Sent / Generated" value={`${summary.certificatesSent || 0} / ${summary.certificatesGenerated || 0}`} tone="text-emerald-300" sub={`${summary.pendingCertificates || 0} pending · ${summary.failedDeliveries || 0} failed`} />
          </div>

          {/* Batch & Provider Quota Settings */}
          <section className="admin-panel p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-base font-bold text-white">Bulk Distribution &amp; Provider Rate Limits</h2>
                <p className="mt-0.5 text-xs text-mutedgrey">{provider?.restrictionNote}</p>
              </div>
              <button
                type="button"
                disabled={!template || isActivelySending || eligiblePendingCount === 0}
                onClick={() => setConfirmDistributeOpen(true)}
                className="btn-primary !px-6 !py-2.5 text-xs uppercase tracking-wider disabled:cursor-not-allowed disabled:opacity-45"
              >
                SEND CERTIFICATES ({eligiblePendingCount})
              </button>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <label className="block text-xs text-softwhite/85">
                Batch Size (Emails/Batch)
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={batchConfig.batchSize}
                  onChange={(e) => setBatchConfig((c) => ({ ...c, batchSize: Number(e.target.value) || 25 }))}
                  className="admin-field mt-1"
                />
              </label>
              <label className="block text-xs text-softwhite/85">
                Delay Between Batches (ms)
                <input
                  type="number"
                  min="0"
                  max="300000"
                  step="500"
                  value={batchConfig.batchDelayMs}
                  onChange={(e) => setBatchConfig((c) => ({ ...c, batchDelayMs: Math.max(0, Number(e.target.value)) }))}
                  className="admin-field mt-1"
                />
              </label>
              <label className="block text-xs text-softwhite/85">
                Delay Per Email (ms)
                <input
                  type="number"
                  min="0"
                  max="30000"
                  step="50"
                  value={batchConfig.itemDelayMs}
                  onChange={(e) => setBatchConfig((c) => ({ ...c, itemDelayMs: Math.max(0, Number(e.target.value)) }))}
                  className="admin-field mt-1"
                />
              </label>
              <label className="block text-xs text-softwhite/85">
                Daily Quota Cap (24h)
                <input
                  type="number"
                  min="1"
                  max="50000"
                  value={batchConfig.dailyLimit}
                  onChange={(e) => setBatchConfig((c) => ({ ...c, dailyLimit: Number(e.target.value) || 450 }))}
                  className="admin-field mt-1"
                />
              </label>
              <label className="block text-xs text-softwhite/85">
                Hourly Rate Cap (1h)
                <input
                  type="number"
                  min="1"
                  max="10000"
                  value={batchConfig.hourlyLimit}
                  onChange={(e) => setBatchConfig((c) => ({ ...c, hourlyLimit: Number(e.target.value) || 80 }))}
                  className="admin-field mt-1"
                />
              </label>
            </div>
          </section>

          {/* Event-Wise Eligible Summary */}
          {(summary.eventWise || []).length > 0 && (
            <section className="admin-panel p-5">
              <h2 className="font-display text-base font-bold text-white">Event-Wise Participant Breakdown</h2>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {summary.eventWise.map((ev) => (
                  <div key={ev.eventId} className="admin-card flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-white">{ev.eventName}</p>
                      <p className="text-[11px] text-mutedgrey">{ev.category} · Total {ev.total}</p>
                    </div>
                    <div className="text-right font-mono text-[11px]">
                      <p className="text-cyan">{ev.eligible} eligible</p>
                      <p className="text-emerald-300">{ev.sent} sent · {ev.pending} pending</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Recipient Filter Toolbar & Table */}
          <div className="admin-panel grid gap-2.5 p-3.5 sm:grid-cols-2 lg:grid-cols-5">
            <input
              type="search"
              placeholder="Search name, email, college, roll no…"
              value={recipientFilters.search}
              onChange={(e) => setRecipientFilters((f) => ({ ...f, search: e.target.value }))}
              className="admin-field"
            />
            <select
              className="admin-field"
              value={recipientFilters.level}
              onChange={(e) => setRecipientFilters((f) => ({ ...f, level: e.target.value }))}
            >
              <option value="">All Categories (UG &amp; PG)</option>
              <option value="UG">UG Only</option>
              <option value="PG">PG Only</option>
            </select>
            <select
              className="admin-field"
              value={recipientFilters.eventId}
              onChange={(e) => setRecipientFilters((f) => ({ ...f, eventId: e.target.value }))}
            >
              <option value="">All Events</option>
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.name}
                </option>
              ))}
            </select>
            <select
              className="admin-field"
              value={recipientFilters.eligibilityMode}
              onChange={(e) => setRecipientFilters((f) => ({ ...f, eligibilityMode: e.target.value }))}
            >
              <option value="approved_eligible">Approved (Exclude Not Completed)</option>
              <option value="completed_only">Completed Status Only</option>
            </select>
            <select
              className="admin-field"
              value={recipientFilters.deliveryFilter}
              onChange={(e) => setRecipientFilters((f) => ({ ...f, deliveryFilter: e.target.value }))}
            >
              <option value="">All Recipients</option>
              <option value="eligible_only">Eligible Only</option>
              <option value="pending">Pending Certificates</option>
              <option value="sent">Already Sent</option>
              <option value="failed">Failed Deliveries</option>
              <option value="excluded">Excluded / Rejected</option>
            </select>
          </div>

          <div className="admin-table-wrap">
            <table className="w-full min-w-[920px] text-left text-sm">
              <thead className="border-b border-white/10 bg-[#080B1C]/70 text-xs uppercase tracking-wider text-mutedgrey">
                <tr>
                  <th className="p-3.5">Participant</th>
                  <th className="p-3.5">College &amp; Track</th>
                  <th className="p-3.5">Event</th>
                  <th className="p-3.5">Eligibility</th>
                  <th className="p-3.5">Certificate Delivery</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {recipientData.recipients.length === 0 && (
                  <tr>
                    <td colSpan={5} className="p-10 text-center text-mutedgrey">
                      No participants match the current filters.
                    </td>
                  </tr>
                )}
                {recipientData.recipients.map((r) => (
                  <tr key={r.registrationObjectId} className="transition hover:bg-white/[0.03]">
                    <td className="p-3.5">
                      <p className="font-semibold text-white">{r.name}</p>
                      <p className="text-xs text-mutedgrey">{r.email}</p>
                      <p className="font-mono text-[11px] text-cyan/80">{r.registrationId}</p>
                    </td>
                    <td className="p-3.5">
                      <p className="text-softwhite">{r.college}</p>
                      <p className="font-mono text-[11px] text-mutedgrey">{r.level} · {r.rollNumber}</p>
                    </td>
                    <td className="p-3.5 text-softwhite">{r.eventName}</td>
                    <td className="p-3.5">
                      {r.eligible ? (
                        <span className="badge border border-emerald-400/35 bg-emerald-500/15 text-emerald-300">Eligible</span>
                      ) : (
                        <div>
                          <span className="badge border border-rose-400/35 bg-rose-500/15 text-rose-300">Excluded</span>
                          <p className="mt-1 text-[11px] text-rose-300/80">{r.exclusionReason}</p>
                        </div>
                      )}
                    </td>
                    <td className="p-3.5">
                      {r.distribution ? (
                        <div>
                          <span className={`badge ${EMAIL_BADGE[r.distribution.status] || EMAIL_BADGE.pending}`}>
                            {r.distribution.status.toUpperCase()}
                          </span>
                          {r.distribution.sentAt && (
                            <p className="mt-1 font-mono text-[11px] text-mutedgrey">{fmtDateTime(r.distribution.sentAt)}</p>
                          )}
                          {r.distribution.failureReason && (
                            <p className="mt-1 text-[11px] text-rose-300">{r.distribution.failureReason}</p>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-mutedgrey">{r.eligible ? 'Queued for SEND CERTIFICATES' : '—'}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: DISTRIBUTION HISTORY & CSV EXPORT */}
      {tab === 'history' && (
        <div className="space-y-5">
          <div className="admin-panel flex flex-wrap items-center justify-between gap-4 p-4">
            <div className="flex flex-wrap gap-2">
              {[
                { key: 'all', label: `All (${historyData.summary?.all || 0})` },
                { key: 'sent', label: `Successful (${historyData.summary?.sent || 0})` },
                { key: 'failed', label: `Failed (${historyData.summary?.failed || 0})` },
                { key: 'pending', label: `Pending (${historyData.summary?.pending || 0})` },
              ].map((st) => (
                <button
                  key={st.key}
                  type="button"
                  onClick={() => setHistoryFilters((f) => ({ ...f, status: st.key, page: 1 }))}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    historyFilters.status === st.key
                      ? 'bg-electric text-white'
                      : 'border border-white/10 bg-white/5 text-softwhite/75 hover:text-white'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {(historyData.summary?.failed || 0) > 0 && !isActivelySending && (
                <button
                  type="button"
                  disabled={busy.retry}
                  onClick={handleRetryFailed}
                  className="btn-admin-ghost !border-amber-400/40 !text-amber-300"
                >
                  {busy.retry ? 'Retrying…' : 'Retry All Failed'}
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  admin
                    .exportCertHistoryCsv({
                      status: historyFilters.status,
                      search: historyFilters.search,
                      eventId: historyFilters.eventId,
                    })
                    .catch((e) => toast(e.message, 'error'))
                }
                className="btn-primary !px-4 !py-2 text-xs"
              >
                Export Report (CSV)
              </button>
            </div>
          </div>

          <div className="admin-panel grid gap-2.5 p-3.5 sm:grid-cols-2">
            <input
              type="search"
              placeholder="Search name, email, college, filename, or distribution ID…"
              value={historyFilters.search}
              onChange={(e) => setHistoryFilters((f) => ({ ...f, search: e.target.value, page: 1 }))}
              className="admin-field"
            />
            <select
              className="admin-field"
              value={historyFilters.eventId}
              onChange={(e) => setHistoryFilters((f) => ({ ...f, eventId: e.target.value, page: 1 }))}
            >
              <option value="">All Events</option>
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.name}
                </option>
              ))}
            </select>
          </div>

          <div className="admin-table-wrap">
            <table className="w-full min-w-[1040px] text-left text-sm">
              <thead className="border-b border-white/10 bg-[#080B1C]/70 text-xs uppercase tracking-wider text-mutedgrey">
                <tr>
                  <th className="p-3.5">Participant</th>
                  <th className="p-3.5">Event &amp; College</th>
                  <th className="p-3.5">Certificate File</th>
                  <th className="p-3.5">Dates</th>
                  <th className="p-3.5">Delivery Status</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {historyData.items.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-10 text-center text-mutedgrey">
                      No certificate distribution records yet.
                    </td>
                  </tr>
                )}
                {historyData.items.map((row) => (
                  <tr key={row.id} className="transition hover:bg-white/[0.03]">
                    <td className="p-3.5">
                      <p className="font-semibold text-white">{row.studentName}</p>
                      <p className="text-xs text-mutedgrey">{row.email}</p>
                      <p className="font-mono text-[11px] text-cyan/80">{row.registrationId}</p>
                    </td>
                    <td className="p-3.5">
                      <p className="text-softwhite">{row.eventName}</p>
                      <p className="text-xs text-mutedgrey">{row.college}</p>
                    </td>
                    <td className="p-3.5">
                      <p className="font-mono text-xs text-white">{row.generatedFilename}</p>
                      <p className="text-[11px] text-mutedgrey">{row.distributionId}</p>
                    </td>
                    <td className="p-3.5 text-xs text-mutedgrey">
                      <p>Gen: {fmtDateTime(row.generatedAt)}</p>
                      <p className="text-softwhite">Sent: {fmtDateTime(row.sentAt)}</p>
                    </td>
                    <td className="p-3.5">
                      <span className={`badge ${EMAIL_BADGE[row.status] || EMAIL_BADGE.pending}`}>
                        {row.status.toUpperCase()}
                      </span>
                      {row.failureReason && <p className="mt-1 max-w-xs text-[11px] text-rose-300">{row.failureReason}</p>}
                    </td>
                    <td className="p-3.5 text-right">
                      <div className="inline-flex flex-wrap justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => admin.downloadCertDistributionPdf(row.id).catch((e) => toast(e.message, 'error'))}
                          className="btn-admin-ghost"
                        >
                          Download PDF
                        </button>
                        <button
                          type="button"
                          disabled={busy.rowId === row.id}
                          onClick={() => handleSingleResend(row)}
                          className={`btn-admin-ghost ${row.status === 'failed' ? '!border-amber-400/40 !text-amber-300' : ''}`}
                        >
                          {busy.rowId === row.id ? 'Sending…' : row.status === 'failed' ? 'Retry' : 'Resend'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {historyData.pages > 1 && (
            <div className="flex items-center justify-between text-xs text-softwhite/80">
              <span>
                Page {historyData.page} of {historyData.pages} ({historyData.total} records)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={historyData.page <= 1}
                  onClick={() => setHistoryFilters((f) => ({ ...f, page: f.page - 1 }))}
                  className="btn-admin-ghost"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={historyData.page >= historyData.pages}
                  onClick={() => setHistoryFilters((f) => ({ ...f, page: f.page + 1 }))}
                  className="btn-admin-ghost"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Confirmation Modal for One-Click SEND CERTIFICATES */}
      {confirmDistributeOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm certificate distribution"
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#040611]/85 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-lg space-y-4 rounded-3xl border border-cyan/30 bg-[#0B1024]/95 p-6 text-white shadow-2xl">
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-cyan">Confirm Bulk Dispatch</p>
            <h2 className="font-display text-xl font-bold">Start Automated Certificate Distribution?</h2>
            <p className="text-sm text-softwhite/80">
              Each eligible recipient will receive their own personalized certificate PDF (stamped with Participant Name, College Name &amp; Event Name) sent automatically in controlled batches.
            </p>
            <div className="admin-card space-y-1.5 p-4 text-xs">
              <p>
                <span className="text-mutedgrey">Recipients Queued Now:</span>{' '}
                <strong className="font-mono text-cyan">{eligiblePendingCount}</strong>
              </p>
              <p>
                <span className="text-mutedgrey">Certificate Template:</span>{' '}
                <strong className="text-white">{template?.originalFilename}</strong>
              </p>
              <p>
                <span className="text-mutedgrey">Batch Settings:</span>{' '}
                <strong className="font-mono text-white">
                  {batchConfig.batchSize} emails/batch · {batchConfig.batchDelayMs}ms pause · Daily cap {batchConfig.dailyLimit}
                </strong>
              </p>
              <p>
                <span className="text-mutedgrey">Email Subject:</span>{' '}
                <strong className="text-white">Your Mind Merge 2K27 Participation Certificate</strong>
              </p>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setConfirmDistributeOpen(false)} className="btn-admin-ghost">
                Cancel
              </button>
              <button type="button" disabled={busy.distribute} onClick={launchBulkDistribution} className="btn-primary !px-5 !py-2.5 text-xs">
                {busy.distribute ? 'Starting Distribution…' : `Confirm & Send (${eligiblePendingCount})`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Preview of Exact Engine-Generated PDF */}
      {sampleModalUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Sample personalized certificate preview"
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#040611]/85 p-4 backdrop-blur-sm"
        >
          <div className="flex h-[88vh] w-full max-w-5xl flex-col rounded-3xl border border-cyan/30 bg-[#0B1024]/95 p-5 text-white shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <h2 className="font-display text-lg font-bold">Generated Sample Certificate Verification</h2>
                <p className="text-xs text-mutedgrey">
                  {sampleModalMeta?.studentName} · {sampleModalMeta?.college} · {sampleModalMeta?.eventName}
                </p>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={downloadSamplePdf} className="btn-admin-ghost !border-emerald-400/40 !text-emerald-300">
                  Download PDF
                </button>
                <button
                  type="button"
                  onClick={() => {
                    URL.revokeObjectURL(sampleModalUrl);
                    setSampleModalUrl('');
                  }}
                  className="btn-admin-ghost"
                >
                  Close
                </button>
              </div>
            </div>
            <iframe
              src={sampleModalUrl}
              title="Personalized Certificate PDF Preview"
              className="mt-4 flex-1 rounded-xl border border-white/15 bg-white"
            />
          </div>
        </div>
      )}
    </div>
  );
}
