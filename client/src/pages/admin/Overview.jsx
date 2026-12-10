import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { admin } from '../../lib/api';
import { fmtDate, inr } from '../../lib/format';
import { useToast } from '../../Toast';
import { SegmentedDonutCard, TrendAreaChart } from './AdminCharts';
import { PAY_BADGE, PAY_LABEL } from './adminTheme';

function StatTile({ label, value, tone = 'cyan', sub, to }) {
  const tones = {
    cyan: 'text-cyan',
    electric: 'text-electric',
    emerald: 'text-emerald-300',
    amber: 'text-amber-300',
    rose: 'text-rose-300',
    vibrant: 'text-vibrant',
    white: 'text-white',
  };
  const topLines = {
    cyan: 'from-cyan/60 via-electric/40 to-transparent',
    electric: 'from-electric/65 via-neon/40 to-transparent',
    emerald: 'from-emerald-400/60 via-cyan/30 to-transparent',
    amber: 'from-amber-400/60 via-vibrant/40 to-transparent',
    rose: 'from-rose-400/60 via-neon/30 to-transparent',
    vibrant: 'from-vibrant/70 via-[#F2DCA8]/40 to-transparent',
    white: 'from-white/40 via-cyan/30 to-transparent',
  };

  const inner = (
    <div className="admin-panel group relative overflow-hidden p-4 transition duration-200 hover:-translate-y-0.5 hover:border-cyan/35">
      <div className={`absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r ${topLines[tone] || topLines.cyan}`} />
      <p className="font-mono text-[11px] uppercase tracking-wider text-mutedgrey">{label}</p>
      <p className={`mt-2 font-display text-2xl font-extrabold tabular-nums sm:text-3xl ${tones[tone] || 'text-white'}`}>
        {value}
      </p>
      {sub && <p className="mt-1 truncate text-xs text-softwhite/70">{sub}</p>}
    </div>
  );

  return to ? <Link to={to} className="block">{inner}</Link> : inner;
}

function buildDailySeries(items, getDate, getAmount = () => 1) {
  const byDay = new Map();
  items.forEach((item) => {
    const raw = getDate(item);
    if (!raw) return;
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return;
    const key = d.toISOString().slice(0, 10);
    byDay.set(key, (byDay.get(key) || 0) + getAmount(item));
  });

  const sortedKeys = [...byDay.keys()].sort();
  if (sortedKeys.length === 0) return [];

  let cumulative = 0;
  return sortedKeys.map((k) => {
    const val = byDay.get(k) || 0;
    cumulative += val;
    const [, m, day] = k.split('-');
    return {
      key: k,
      label: k,
      shortLabel: `${day}/${m}`,
      value: val,
      cumulative,
    };
  });
}

export default function Overview() {
  const toast = useToast();
  const [stats, setStats] = useState(null);
  const [recentRegs, setRecentRegs] = useState([]);
  const [allRegs, setAllRegs] = useState([]);
  const [allPayments, setAllPayments] = useState([]);
  const [regMode, setRegMode] = useState('cumulative'); // 'cumulative' | 'daily'
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const s = await admin.stats();
      setStats(s);
      const [regRes, payRes] = await Promise.allSettled([
        admin.registrations({ page: 1, limit: 200 }),
        admin.payments({ page: 1, limit: 100 }),
      ]);
      if (regRes.status === 'fulfilled') {
        setAllRegs(regRes.value.items || []);
        setRecentRegs((regRes.value.items || []).slice(0, 6));
      }
      if (payRes.status === 'fulfilled') {
        setAllPayments(payRes.value.items || []);
      }
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const regSeries = useMemo(() => {
    const raw = buildDailySeries(allRegs, (r) => r.registeredAt, () => 1);
    if (regMode === 'daily') return raw;
    return raw.map((d) => ({ ...d, value: d.cumulative }));
  }, [allRegs, regMode]);

  const revSeries = useMemo(() => {
    const approvedPays = allPayments.filter((p) => p.status === 'APPROVED');
    return buildDailySeries(
      approvedPays,
      (p) => p.approvedAt || p.verifiedAt || p.submittedAt,
      (p) => Number(p.verifiedTransactionAmount ?? p.amount ?? 0)
    );
  }, [allPayments]);

  const dl = async (params) => {
    try {
      await admin.download('/admin/export', params);
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  if (error) {
    return (
      <div role="alert" className="admin-panel border-rose-500/40 bg-rose-950/40 p-5 text-rose-200">
        {error}{' '}
        <button type="button" className="ml-2 font-semibold text-cyan underline" onClick={load}>
          Try again
        </button>
      </div>
    );
  }

  if (!stats) {
    return (
      <div role="status" className="admin-panel flex items-center justify-center py-20 text-sm text-softwhite/75">
        Loading executive telemetry…
      </div>
    );
  }

  const maxEvent = Math.max(1, ...stats.eventWise.map((e) => e.registrations));

  return (
    <div className="space-y-8">
      {/* Header banner */}
      <div className="admin-panel relative overflow-hidden p-5 sm:p-6">
        <div className="absolute -right-20 -top-20 h-56 w-56 rounded-full bg-electric/15 blur-3xl" aria-hidden="true" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.26em] text-cyan">
              Executive Command Center
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">
              Dashboard Overview
            </h1>
            <p className="mt-1 text-sm text-softwhite/75">
              {stats.symposium.name} · {stats.symposium.date}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/admin/payments" className="btn-primary !px-4 !py-2 text-xs uppercase tracking-wider">
              Verify Queue ({stats.payments.manualReview ?? 0})
            </Link>
            <button type="button" className="btn-admin-ghost" onClick={() => dl({ format: 'xlsx' })}>
              Export Excel
            </button>
            <button type="button" className="btn-admin-ghost" onClick={() => dl({ format: 'csv' })}>
              Export CSV
            </button>
            <button type="button" className="btn-admin-ghost" onClick={() => dl({ format: 'xlsx', layout: 'by-event' })}>
              Event Lists
            </button>
            <button type="button" className="btn-admin-ghost" onClick={load}>
              Refresh
            </button>
          </div>
        </div>
      </div>

      {/* KPI Grid */}
      <section aria-label="Key metrics">
        <div className="grid grid-cols-2 gap-3.5 md:grid-cols-4">
          <StatTile
            label="Total Registrations"
            value={stats.totalRegistrations}
            tone="cyan"
            sub={`${stats.totalStudents} unique participants`}
            to="/admin/registrations"
          />
          <StatTile
            label="UG Registrations"
            value={stats.ugRegistrations ?? 0}
            tone="electric"
            sub={`${stats.ugStudents ?? 0} UG students · ₹100 track`}
          />
          <StatTile
            label="PG Registrations"
            value={stats.pgRegistrations ?? 0}
            tone="white"
            sub={`${stats.pgStudents ?? 0} PG students · ₹150 track`}
          />
          <StatTile
            label="Total Revenue"
            value={inr(stats.payments.verifiedAmount ?? 0)}
            tone="vibrant"
            sub={`UG ${inr(stats.payments.ugAmount ?? 0)} · PG ${inr(stats.payments.pgAmount ?? 0)}`}
          />
          <StatTile
            label="Pending Payments"
            value={stats.payments.manualReview ?? 0}
            tone={stats.payments.manualReview ? 'amber' : 'white'}
            sub="Awaiting admin review"
            to="/admin/payments"
          />
          <StatTile
            label="Approved Payments"
            value={stats.payments.approved ?? 0}
            tone="emerald"
            sub="Verified & receipted"
            to="/admin/approved"
          />
          <StatTile
            label="Rejected Payments"
            value={stats.payments.rejected ?? 0}
            tone={stats.payments.rejected ? 'rose' : 'white'}
            sub="Flagged or declined"
            to="/admin/rejected"
          />
          <StatTile
            label="Certificates Emailed"
            value={stats.certificates.emailed}
            tone="emerald"
            sub={`${stats.certificates.generated} generated · ${stats.certificates.failed} failed`}
            to="/admin/emails"
          />
        </div>
      </section>

      {/* Interactive Analytics Charts */}
      <section aria-label="Analytics charts" className="grid gap-5 lg:grid-cols-2">
        <TrendAreaChart
          title="Registration Analytics"
          subtitle={regMode === 'cumulative' ? 'Cumulative registration growth over time' : 'Daily registration submissions'}
          series={regSeries}
          accentHex="#20D9FF"
          secondaryHex="#397BFF"
          rightSlot={
            <div className="inline-flex rounded-xl border border-white/15 bg-[#080B1C]/80 p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setRegMode('cumulative')}
                className={`rounded-lg px-2.5 py-1 transition ${
                  regMode === 'cumulative' ? 'bg-electric text-white' : 'text-mutedgrey hover:text-white'
                }`}
              >
                Growth
              </button>
              <button
                type="button"
                onClick={() => setRegMode('daily')}
                className={`rounded-lg px-2.5 py-1 transition ${
                  regMode === 'daily' ? 'bg-electric text-white' : 'text-mutedgrey hover:text-white'
                }`}
              >
                Daily
              </button>
            </div>
          }
        />

        <TrendAreaChart
          title="Revenue Analytics"
          subtitle="Verified revenue collection progression (INR)"
          series={revSeries}
          valueFormatter={(v) => inr(v)}
          accentHex="#FF8A00"
          secondaryHex="#8B5CF6"
        />

        <SegmentedDonutCard
          title="UG vs PG Comparison"
          subtitle="Track participation & verified revenue split"
          centerLabel="Registrations"
          centerValue={stats.totalRegistrations}
          segments={[
            {
              label: 'UG Track (₹100)',
              value: stats.ugRegistrations ?? 0,
              displayValue: `${stats.ugRegistrations ?? 0} (${inr(stats.payments.ugAmount ?? 0)})`,
              color: '#397BFF',
            },
            {
              label: 'PG Track (₹150)',
              value: stats.pgRegistrations ?? 0,
              displayValue: `${stats.pgRegistrations ?? 0} (${inr(stats.payments.pgAmount ?? 0)})`,
              color: '#20D9FF',
            },
          ]}
        />

        <SegmentedDonutCard
          title="Payment Verification Statistics"
          subtitle="Status distribution across submitted registrations"
          centerLabel="Submissions"
          segments={[
            { label: 'Approved', value: stats.payments.approved ?? 0, color: '#34D399' },
            { label: 'Pending Review', value: stats.payments.manualReview ?? 0, color: '#FBBF24' },
            { label: 'Rejected', value: stats.payments.rejected ?? 0, color: '#FB7185' },
          ]}
        />
      </section>

      {/* Bottom 2-column grid: Event bars + Recent Registrations */}
      <div className="grid gap-5 xl:grid-cols-[1fr_1.15fr]">
        {/* Event-wise breakdown */}
        <section aria-label="Event-wise registrations" className="admin-panel p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-white">Event-Wise Performance</h2>
              <p className="text-xs text-mutedgrey">Click an event to inspect its participant roster</p>
            </div>
            <Link to="/admin/events" className="text-xs font-semibold text-cyan hover:underline">
              Manage events →
            </Link>
          </div>

          <ul className="mt-4 space-y-3">
            {stats.eventWise.map((e) => (
              <li key={e.id}>
                <div className="flex items-baseline justify-between gap-3 text-xs">
                  <Link
                    to={`/admin/registrations?event=${e.id}`}
                    className="truncate font-semibold text-softwhite transition hover:text-cyan hover:underline"
                  >
                    {e.name} <span className="font-normal text-mutedgrey">({e.category})</span>
                  </Link>
                  <span className="shrink-0 font-mono tabular-nums text-softwhite/85">
                    <strong className="text-white">{e.registrations}</strong> reg · {e.completed} done
                  </span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/[0.06]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-electric via-cyan to-neon transition-all duration-500"
                    style={{ width: `${(e.registrations / maxEvent) * 100}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* Recent Registrations feed */}
        <section aria-label="Recent registrations" className="admin-panel flex flex-col justify-between p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-white">Recent Registrations</h2>
              <p className="text-xs text-mutedgrey">Latest participant entries &amp; payment statuses</p>
            </div>
            <Link to="/admin/registrations" className="text-xs font-semibold text-cyan hover:underline">
              View all →
            </Link>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-[11px] uppercase tracking-wider text-mutedgrey">
                <tr>
                  <th className="pb-2.5 pr-3">Participant</th>
                  <th className="pb-2.5 pr-3">Event</th>
                  <th className="pb-2.5 pr-3">Payment</th>
                  <th className="pb-2.5 text-right">Registered</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {recentRegs.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-10 text-center text-mutedgrey">
                      No registrations recorded yet.
                    </td>
                  </tr>
                ) : (
                  recentRegs.map((r) => (
                    <tr key={r.id} className="transition hover:bg-white/[0.03]">
                      <td className="py-2.5 pr-3">
                        <p className="font-semibold text-white">
                          {r.student?.name}{' '}
                          <span className="ml-1 rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-cyan">
                            {r.student?.level}
                          </span>
                        </p>
                        <p className="font-mono text-[11px] text-mutedgrey">{r.registrationId}</p>
                      </td>
                      <td className="py-2.5 pr-3 text-softwhite/85">{r.event?.name}</td>
                      <td className="py-2.5 pr-3">
                        <span className={`badge text-[10px] ${PAY_BADGE[r.student?.payment?.status] || PAY_BADGE.pending}`}>
                          {PAY_LABEL[r.student?.payment?.status] || 'MANUAL REVIEW'}
                        </span>
                      </td>
                      <td className="py-2.5 text-right font-mono text-[11px] text-mutedgrey">
                        {fmtDate(r.registeredAt)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
