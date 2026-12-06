import { Link } from 'react-router-dom';
import { useData } from '../DataContext.jsx';
import { Gate, PageShell } from '../components/ui.jsx';

function ContactCard({ label, person, accentClass = 'text-cyan border-cyan/30 bg-cyan/10' }) {
  if (!person) return null;
  return (
    <div className="glass-card p-5 transition hover:border-electric/40">
      <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${accentClass}`}>
        {person.role || label}
      </span>
      <div className="mt-3 font-display text-lg font-bold text-white">{person.name}</div>
      {person.phone && (
        <a
          href={`tel:${person.phone}`}
          className="mt-2 inline-flex items-center gap-2 font-mono text-sm font-medium text-cyan transition hover:text-white"
        >
          <svg className="h-4 w-4" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M3.5 2.5h3l1.2 3-1.7 1.2a8.5 8.5 0 0 0 3.3 3.3l1.2-1.7 3 1.2v3a1.5 1.5 0 0 1-1.6 1.5A10.5 10.5 0 0 1 2 4.1 1.5 1.5 0 0 1 3.5 2.5Z" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {person.phone}
        </a>
      )}
    </div>
  );
}

export default function Contact() {
  const { config, loading, error, reload } = useData();
  const c = config;

  return (
    <Gate loading={loading} error={error} onRetry={reload}>
      {c && (
        <PageShell
          eyebrow="Organizing Desk"
          title="Contact & Campus Info"
          lead="Have questions about eligibility, registration status, or team rules? Reach out to our faculty convenors or student coordinators."
          right={
            <Link to="/status" className="btn-ghost px-5 py-2.5 text-xs uppercase tracking-wider">
              Check Registration Status
            </Link>
          }
        >
          <div className="grid gap-8 lg:grid-cols-12">
            {/* Coordinators & Convenors */}
            <div className="space-y-8 lg:col-span-7">
              <div>
                <div className="mb-4 font-mono text-xs font-semibold uppercase tracking-[0.2em] text-vibrant">
                  STUDENT COORDINATORS
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  {c.contacts.studentCoordinators?.map((p) => (
                    <ContactCard
                      key={p.name}
                      label="Student Coordinator"
                      person={p}
                      accentClass="text-vibrant border-vibrant/35 bg-vibrant/12"
                    />
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-4 font-mono text-xs font-semibold uppercase tracking-[0.2em] text-cyan">
                  FACULTY CONVENORS &amp; LEADERSHIP
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  {c.contacts.convenors?.map((p) => (
                    <ContactCard
                      key={p.name}
                      label="Faculty Convenor"
                      person={p}
                      accentClass="text-cyan border-cyan/35 bg-cyan/12"
                    />
                  ))}
                  <ContactCard
                    label="Head of Department"
                    person={c.contacts.head}
                    accentClass="text-neon border-neon/35 bg-neon/15"
                  />
                  <ContactCard
                    label="Principal"
                    person={c.contacts.principal}
                    accentClass="text-electric border-electric/35 bg-electric/15"
                  />
                </div>
              </div>
            </div>

            {/* Venue & Map Card */}
            <aside className="lg:col-span-5">
              <div className="glass-panel overflow-hidden p-6 sm:p-7">
                <div className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-cyan">
                  FIND THE CAMPUS
                </div>
                <h2 className="mt-2 font-display text-2xl font-bold text-white">
                  {c.college.name}
                </h2>
                <p className="mt-1 text-sm text-softwhite/80">
                  {c.department.name} · {c.college.affiliation}
                </p>

                <div className="mt-5 space-y-3 rounded-2xl border border-white/10 bg-midnight/75 p-4 text-sm">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-mutedgrey">
                      Location
                    </div>
                    <div className="mt-0.5 font-medium text-white">
                      Perundurai Main Road, Vaikkalmedu, {c.college.place}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-mutedgrey">
                      Symposium Auditorium
                    </div>
                    <div className="mt-0.5 font-medium text-white">
                      {c.venue} · Opens {c.registrationTime} ({c.dateLabel})
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-mutedgrey">
                      Official Website
                    </div>
                    <a
                      href={c.college.website}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-0.5 inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-cyan hover:underline"
                    >
                      {c.college.websiteLabel || c.college.website}
                      <svg className="h-3.5 w-3.5" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                        <path d="M5 11L11 5M6 5h5v5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </a>
                  </div>
                </div>

                {/* Campus Landmark Card */}
                <div className="mt-5 relative overflow-hidden rounded-2xl border border-electric/25 bg-gradient-to-br from-midnight via-space to-cosmos p-5">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 opacity-20"
                    style={{
                      backgroundImage:
                        'linear-gradient(to right, rgba(32,217,255,0.25) 1px, transparent 1px), linear-gradient(to bottom, rgba(32,217,255,0.25) 1px, transparent 1px)',
                      backgroundSize: '28px 28px',
                    }}
                  />
                  <div className="relative z-10 flex items-center gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-vibrant/40 bg-vibrant/15 text-vibrant shadow-[0_0_20px_rgba(255,138,0,0.22)]">
                      <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path d="M12 21s7-5.7 7-11a7 7 0 1 0-14 0c0 5.3 7 11 7 11Z" stroke="currentColor" strokeWidth="1.8" />
                        <circle cx="12" cy="10" r="2.5" stroke="currentColor" strokeWidth="1.8" />
                      </svg>
                    </div>
                    <div className="min-w-0">
                      <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-cyan">
                        CAMPUS NAVIGATION
                      </div>
                      <div className="mt-0.5 truncate font-display text-base font-bold text-white">
                        Nandha Engineering College
                      </div>
                      <div className="text-xs text-mutedgrey">
                        Erode – Perundurai Main Road, Tamil Nadu
                      </div>
                    </div>
                  </div>
                </div>

                <a
                  href="https://maps.google.com/?q=Nandha+Engineering+College+Erode+Tamil+Nadu"
                  target="_blank"
                  rel="noreferrer"
                  className="btn-ghost mt-4 w-full py-3 text-xs uppercase tracking-wider"
                >
                  Open in Google Maps
                </a>
              </div>
            </aside>
          </div>
        </PageShell>
      )}
    </Gate>
  );
}
