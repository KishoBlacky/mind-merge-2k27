import { useCallback, useEffect, useMemo, useState } from 'react';
import { admin } from '../../lib/api';
import { fmtDate } from '../../lib/format';
import { useToast } from '../../Toast';
import { EMAIL_BADGE } from './adminTheme';

export default function EmailManagement() {
  const toast = useToast();
  const [channel, setChannel] = useState('all'); // 'all' | 'payment' | 'certificate'
  const [statusFilter, setStatusFilter] = useState(''); // '' | 'sent' | 'failed' | 'pending'
  const [search, setSearch] = useState('');
  const [payments, setPayments] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyKey, setBusyKey] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [payRes, regRes] = await Promise.all([
        admin.payments({ page: 1, limit: 100 }),
        admin.registrations({ page: 1, limit: 200 }),
      ]);
      setPayments(payRes.items || []);
      setRegistrations(regRes.items || []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const rows = useMemo(() => {
    const payRows = payments.map((p) => ({
      key: `pay-${p.id}`,
      channel: 'payment',
      typeLabel: p.status === 'APPROVED' ? 'Receipt & Confirmation' : p.status === 'REJECTED' ? 'Payment Rejection' : 'Manual Review Notice',
      refId: p.receipt?.receiptNumber || p.paymentId,
      recipientName: p.student?.name || '—',
      recipientEmail: p.emailNotification?.recipient || p.student?.email || '—',
      status: p.emailNotification?.status || 'pending',
      attempts: p.emailNotification?.retryCount ?? 0,
      timestamp: p.emailNotification?.lastAttemptAt || p.verifiedAt || p.submittedAt,
      error: p.emailNotification?.error || '',
      raw: p,
    }));

    const certRows = registrations
      .filter((r) => r.certificate)
      .map((r) => ({
        key: `cert-${r.certificate.id}`,
        channel: 'certificate',
        typeLabel: `E-Certificate (${r.event?.name || 'Event'})`,
        refId: r.certificate.certificateId,
        recipientName: r.student?.name || '—',
        recipientEmail: r.student?.email || '—',
        status: r.certificate.emailStatus || 'pending',
        attempts: r.certificate.attempts ?? 0,
        timestamp: r.certificate.emailedAt || r.certificate.generatedAt,
        error: r.certificate.lastError || '',
        raw: r,
      }));

    return [...payRows, ...certRows].filter((row) => {
      if (channel !== 'all' && row.channel !== channel) return false;
      if (statusFilter && row.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hay = `${row.recipientName} ${row.recipientEmail} ${row.refId} ${row.typeLabel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [payments, registrations, channel, statusFilter, search]);

  const counts = useMemo(() => {
    const all = [
      ...payments.map((p) => p.emailNotification?.status || 'pending'),
      ...registrations.filter((r) => r.certificate).map((r) => r.certificate.emailStatus || 'pending'),
    ];
    return {
      total: all.length,
      sent: all.filter((s) => s === 'sent').length,
      failed: all.filter((s) => s === 'failed').length,
      pending: all.filter((s) => s === 'pending' || s === 'sending').length,
    };
  }, [payments, registrations]);

  const handleAction = async (row) => {
    setBusyKey(row.key);
    try {
      if (row.channel === 'payment') {
        const res = await admin.retryPaymentEmail(row.raw.id);
        if (res.email?.sent) toast(`Email delivered to ${row.recipientEmail}.`);
        else toast(`Email failed: ${res.email?.error || 'Unknown error'}`, 'error');
      } else {
        const cert = row.raw.certificate;
        const res =
          cert.emailStatus === 'sent'
            ? await admin.resendCertificate(cert.id)
            : await admin.issueCertificate(row.raw.id);
        if (res.sent) toast(`Certificate emailed to ${row.recipientEmail}.`);
        else toast(`Certificate email failed: ${res.error || 'Unknown error'}`, 'error');
      }
      await load();
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusyKey('');
    }
  };

  return (
    <div className="space-y-5">
      <div className="admin-panel flex flex-wrap items-end justify-between gap-4 p-5">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-cyan">
            Automated Communications
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-white">Email Management</h1>
          <p className="mt-0.5 text-sm text-softwhite/70">
            Track registration receipts, verification alerts, and e-certificate email delivery.
          </p>
        </div>
        <button type="button" className="btn-admin-ghost" onClick={load}>
          Refresh Logs
        </button>
      </div>

      {/* Summary strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="admin-panel p-4">
          <p className="font-mono text-[11px] uppercase tracking-wider text-mutedgrey">Total Dispatches</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-white">{counts.total}</p>
        </div>
        <div className="admin-panel p-4">
          <p className="font-mono text-[11px] uppercase tracking-wider text-mutedgrey">Delivered</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-emerald-300">{counts.sent}</p>
        </div>
        <div className="admin-panel p-4">
          <p className="font-mono text-[11px] uppercase tracking-wider text-mutedgrey">Failed</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-rose-300">{counts.failed}</p>
        </div>
        <div className="admin-panel p-4">
          <p className="font-mono text-[11px] uppercase tracking-wider text-mutedgrey">Pending / Queued</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-amber-300">{counts.pending}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="admin-panel grid gap-2.5 p-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <label className="lg:col-span-2">
          <span className="sr-only">Search recipient or reference ID</span>
          <input
            type="search"
            className="admin-field"
            placeholder="Search participant, email, receipt number, or certificate ID"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <label>
          <span className="sr-only">Email category</span>
          <select className="admin-field" value={channel} onChange={(e) => setChannel(e.target.value)}>
            <option value="all">All email types</option>
            <option value="payment">Payment &amp; Receipt Emails</option>
            <option value="certificate">E-Certificate Emails</option>
          </select>
        </label>
        <label>
          <span className="sr-only">Delivery status</span>
          <select className="admin-field" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All delivery states</option>
            <option value="sent">Delivered (sent)</option>
            <option value="failed">Failed</option>
            <option value="pending">Pending</option>
          </select>
        </label>
      </div>

      {error && (
        <div role="alert" className="admin-panel border-rose-500/40 bg-rose-950/40 p-4 text-sm text-rose-200">
          {error} <button type="button" className="ml-2 text-cyan underline" onClick={load}>Try again</button>
        </div>
      )}

      <div className="admin-table-wrap">
        <table className="w-full min-w-[960px] text-left text-sm">
          <caption className="sr-only">Email delivery records</caption>
          <thead className="border-b border-white/10 bg-[#080B1C]/70 text-xs uppercase tracking-wider text-mutedgrey">
            <tr>
              <th className="p-3.5">Email Type</th>
              <th className="p-3.5">Reference ID</th>
              <th className="p-3.5">Recipient</th>
              <th className="p-3.5">Delivery Status</th>
              <th className="p-3.5">Last Updated</th>
              <th className="p-3.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className={`divide-y divide-white/[0.06] ${loading ? 'opacity-50' : ''}`}>
            {!loading && rows.length === 0 && (
              <tr>
                <td colSpan={6} className="p-12 text-center text-mutedgrey">
                  No email dispatch records match these filters.
                </td>
              </tr>
            )}
            {rows.map((row) => (
              <tr key={row.key} className="align-top transition hover:bg-white/[0.03]">
                <td className="p-3.5 font-medium text-white">{row.typeLabel}</td>
                <td className="p-3.5 font-mono text-xs font-semibold text-cyan">{row.refId}</td>
                <td className="p-3.5">
                  <p className="font-semibold text-white">{row.recipientName}</p>
                  <p className="text-xs text-softwhite/75">{row.recipientEmail}</p>
                </td>
                <td className="p-3.5 space-y-1">
                  <span className={`badge uppercase ${EMAIL_BADGE[row.status] || EMAIL_BADGE.pending}`}>
                    {row.status}
                  </span>
                  {row.error && <p className="max-w-xs text-xs text-rose-300">{row.error}</p>}
                </td>
                <td className="p-3.5 font-mono text-xs text-mutedgrey">{fmtDate(row.timestamp)}</td>
                <td className="p-3.5 text-right">
                  {row.channel === 'payment' ? (
                    row.status === 'failed' || row.raw.status === 'APPROVED' ? (
                      <button
                        type="button"
                        disabled={busyKey === row.key}
                        onClick={() => handleAction(row)}
                        className="btn-admin-ghost"
                      >
                        {busyKey === row.key ? 'Sending…' : row.raw.status === 'APPROVED' ? 'Resend Receipt' : 'Retry Email'}
                      </button>
                    ) : (
                      <span className="text-xs text-mutedgrey">Processed</span>
                    )
                  ) : (
                    <button
                      type="button"
                      disabled={busyKey === row.key}
                      onClick={() => handleAction(row)}
                      className="btn-admin-ghost"
                    >
                      {busyKey === row.key ? 'Sending…' : row.status === 'sent' ? 'Resend Certificate' : 'Retry Certificate'}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
