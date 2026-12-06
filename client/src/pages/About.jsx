import { Link } from 'react-router-dom';
import { useData } from '../DataContext.jsx';
import { Gate, PageShell } from '../components/ui.jsx';
import Logo from '../components/Logo.jsx';

export default function About() {
  const { config, events, loading, error, reload } = useData();
  const c = config;

  return (
    <Gate loading={loading} error={error} onRetry={reload}>
      {c && (
        <PageShell
          eyebrow="About the Symposium"
          title="Mind Merge 2K27 & Nandha Business School"
          lead={c.tagline || 'Think Together. Create Together. Lead Together.'}
          right={
            <Link to="/register" className="btn-primary px-6 py-3 text-xs uppercase tracking-wider">
              Register Now
            </Link>
          }
        >
          {/* Identity Hero Card */}
          <section className="glass-panel grid gap-8 p-7 sm:grid-cols-12 sm:items-center sm:p-10">
            <div className="flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-midnight/80 p-6 sm:col-span-4">
              <Logo className="h-28 w-auto object-contain" />
              <div className="mt-4 flex items-center gap-2.5 text-center">
                <img
                  src="/nec-logo.png"
                  alt="Nandha Engineering College"
                  className="h-8 w-8 rounded-lg border border-white/15 bg-midnight object-contain p-1"
                />
                <span className="text-xs font-semibold text-softwhite">
                  {c.college.name}
                </span>
              </div>
            </div>

            <div className="space-y-4 sm:col-span-8">
              <div className="inline-flex rounded-full border border-cyan/35 bg-cyan/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-cyan">
                {c.subtitle}
              </div>
              <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
                Built to Challenge Emerging Leaders Across India
              </h2>
              <p className="text-sm leading-relaxed text-softwhite/85 sm:text-base">
                Hosted by <strong className="text-white">{c.department.name}</strong> under{' '}
                <strong className="text-white">{c.college.name} ({c.college.affiliation})</strong>,{' '}
                {c.college.place}, Mind Merge 2K27 convenes undergraduate and postgraduate talent for a high-energy day of {events.length} curated management, strategy, marketing, design and cultural competitions.
              </p>

              <div className="grid gap-3 pt-2 sm:grid-cols-3">
                <div className="rounded-xl border border-white/10 bg-midnight/70 p-3.5">
                  <div className="font-mono text-xs text-vibrant">DATE</div>
                  <div className="mt-1 text-sm font-semibold text-white">{c.dateLabel}</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-midnight/70 p-3.5">
                  <div className="font-mono text-xs text-cyan">VENUE</div>
                  <div className="mt-1 text-sm font-semibold text-white">{c.venue}</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-midnight/70 p-3.5">
                  <div className="font-mono text-xs text-neon">ELIGIBILITY</div>
                  <div className="mt-1 text-sm font-semibold text-white">{c.audience}</div>
                </div>
              </div>
            </div>
          </section>

          {/* Participation & Objectives */}
          <section className="mt-8 grid gap-6 md:grid-cols-3">
            <article className="glass-card p-6">
              <div className="font-mono text-xs font-bold text-vibrant">TRACK 01 · UG</div>
              <h3 className="mt-2 font-display text-xl font-bold text-white">Undergraduate Arena</h3>
              <p className="mt-2 text-sm leading-relaxed text-softwhite/80">
                Tailored for ambitious UG students across Arts, Science, Commerce, Engineering and Management streams looking to benchmark skills early.
              </p>
            </article>
            <article className="glass-card p-6">
              <div className="font-mono text-xs font-bold text-cyan">TRACK 02 · PG</div>
              <h3 className="mt-2 font-display text-xl font-bold text-white">Postgraduate Arena</h3>
              <p className="mt-2 text-sm leading-relaxed text-softwhite/80">
                Executive-grade arenas including Best CEO, Business Auction and strategic decision challenges crafted for MBA and PG scholars.
              </p>
            </article>
            <article className="glass-card p-6">
              <div className="font-mono text-xs font-bold text-neon">TRACK 03 · COMMON</div>
              <h3 className="mt-2 font-display text-xl font-bold text-white">Open National Stages</h3>
              <p className="mt-2 text-sm leading-relaxed text-softwhite/80">
                Cross-stream arenas such as Cultural Group Dance, Corporate Walk, AdSpark and IPL Auction celebrating creativity and team synergy.
              </p>
            </article>
          </section>

          {/* Leadership & Patronage */}
          <section className="mt-8 glass-panel p-7 sm:p-8">
            <div className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-cyan">
              INSTITUTIONAL LEADERSHIP
            </div>
            <h2 className="mt-2 font-display text-2xl font-bold text-white">
              Patrons &amp; Faculty Convenors
            </h2>

            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {c.contacts.principal && (
                <div className="rounded-2xl border border-white/10 bg-midnight/75 p-4">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-vibrant">
                    {c.contacts.principal.role || 'Principal'}
                  </div>
                  <div className="mt-1.5 font-display text-base font-bold text-white">
                    {c.contacts.principal.name}
                  </div>
                  <div className="mt-1 text-xs text-mutedgrey">{c.college.name}</div>
                </div>
              )}

              {c.contacts.head && (
                <div className="rounded-2xl border border-white/10 bg-midnight/75 p-4">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-cyan">
                    {c.contacts.head.role || 'Head of Department'}
                  </div>
                  <div className="mt-1.5 font-display text-base font-bold text-white">
                    {c.contacts.head.name}
                  </div>
                  <div className="mt-1 text-xs text-mutedgrey">{c.department.name}</div>
                </div>
              )}

              {c.contacts.convenors?.map((p) => (
                <div key={p.name} className="rounded-2xl border border-white/10 bg-midnight/75 p-4">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-neon">
                    {p.role || 'Faculty Convenor'}
                  </div>
                  <div className="mt-1.5 font-display text-base font-bold text-white">{p.name}</div>
                  {p.phone && <div className="mt-1 font-mono text-xs text-softwhite/75">{p.phone}</div>}
                </div>
              ))}
            </div>
          </section>
        </PageShell>
      )}
    </Gate>
  );
}
