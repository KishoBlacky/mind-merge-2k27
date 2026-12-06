import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useData } from '../DataContext.jsx';
import { ErrorBox, Spinner } from '../components/ui.jsx';
import { accent } from '../components/EventCard.jsx';
import EventIcon from '../components/EventIcon.jsx';
import { EVENT_DETAILS } from '../data/eventDetails.js';
import { api } from '../lib/api.js';
import { categoryLabel, inr } from '../lib/format.js';

function SectionHeader({ icon, title, subtitle, right }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cyan/35 bg-cyan/12 text-cyan">
          {icon}
        </div>
        <div>
          <h2 className="font-display text-lg font-bold tracking-wide text-white sm:text-xl">
            {title}
          </h2>
          {subtitle && <p className="text-xs text-mutedgrey">{subtitle}</p>}
        </div>
      </div>
      {right}
    </div>
  );
}

const ICONS = {
  overview: (
    <svg className="h-4.5 w-4.5 h-5 w-5" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" />
      <path d="M12 10v6M12 7h.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  ),
  eligibility: (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M16 19v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 17.5V19" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="10" cy="8" r="3" stroke="currentColor" strokeWidth="1.8" />
      <path d="M20 19v-1.5a3.5 3.5 0 0 0-2.5-3.35M15.5 5.2a3 3 0 0 1 0 5.6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  ),
  rounds: (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 3L3 8l9 5 9-5-9-5Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M3 13l9 5 9-5M3 18l9 5 9-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  timing: (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" />
      <path d="M12 7v5l3.5 2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  rules: (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M9 12l2 2 4-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
};

function renderDescriptionBlock(block, idx) {
  const trimmed = block.trim();
  if (!trimmed) return null;

  const upper = trimmed.toUpperCase();
  const isImportant = upper.includes('IMPORTANT INSTRUCTIONS') || upper.includes('IMPORTANT QUESTIONS');
  const isJudging = upper.includes('JUDGING CRITERIA');
  const isCheer = upper.includes('GIVE YOUR BEST') || upper.includes('ROCK THE STAGE');
  const isRulesTitle = upper === 'RULES & REGULATIONS' || upper.startsWith('RULES & REGULATIONS');

  if (isCheer) {
    return (
      <p
        key={idx}
        className="mt-5 inline-block bg-gradient-to-r from-vibrant via-amber-300 to-cyan bg-clip-text font-display text-lg font-extrabold tracking-wide text-transparent sm:text-xl"
      >
        {trimmed}
      </p>
    );
  }

  if (isImportant) {
    const lines = trimmed.split('\n');
    return (
      <div key={idx} className="mt-5 rounded-2xl border border-cyan/30 bg-cyan/10 p-4">
        <div className="font-display text-sm font-extrabold uppercase tracking-wider text-cyan sm:text-base">
          {lines[0]}
        </div>
        {lines.slice(1).length > 0 && (
          <div className="mt-2 space-y-1 text-sm leading-relaxed text-softwhite/90">
            {lines.slice(1).map((line, i) => (
              <p key={i}>{line}</p>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (isJudging) {
    const lines = trimmed.split('\n');
    return (
      <div key={idx} className="mt-5 rounded-2xl border border-vibrant/35 bg-vibrant/10 p-4">
        <div className="font-display text-sm font-extrabold uppercase tracking-wider text-vibrant sm:text-base">
          {lines[0]}
        </div>
        {lines.slice(1).length > 0 && (
          <div className="mt-2 space-y-1 text-sm leading-relaxed text-softwhite/90">
            {lines.slice(1).map((line, i) => (
              <p key={i}>{line}</p>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (isRulesTitle) {
    const lines = trimmed.split('\n');
    return (
      <div key={idx} className="mt-5">
        <div className="font-display text-sm font-extrabold uppercase tracking-wider text-neon sm:text-base">
          {lines[0]}
        </div>
        {lines.slice(1).length > 0 && (
          <div className="mt-2 space-y-1 text-sm leading-relaxed text-softwhite/85">
            {lines.slice(1).map((line, i) => (
              <p key={i}>{line}</p>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <p key={idx} className="mt-3 whitespace-pre-line text-sm leading-relaxed text-softwhite/85 sm:text-base">
      {trimmed}
    </p>
  );
}

export default function EventDetail() {
  const { slug } = useParams();
  const { config, events } = useData();
  const [event, setEvent] = useState(() => events.find((e) => e.slug === slug) || null);
  const [err, setErr] = useState(null);
  const [loading, setLoading] = useState(!event);
  const [openRounds, setOpenRounds] = useState({});

  const spec = EVENT_DETAILS[slug] || null;

  useEffect(() => {
    const cached = events.find((e) => e.slug === slug);
    if (cached) {
      setEvent(cached);
      setLoading(false);
    } else {
      setLoading(true);
    }
    setErr(null);

    // Open all round accordions by default when viewing an event
    const initialRounds = {};
    (EVENT_DETAILS[slug]?.rounds || []).forEach((_, idx) => {
      initialRounds[idx] = true;
    });
    setOpenRounds(initialRounds);

    api
      .event(slug)
      .then((d) => {
        setEvent(d.event);
        setLoading(false);
      })
      .catch((e) => {
        setErr(e.message || 'Event not found');
        setLoading(false);
      });
  }, [slug, events]);

  if (loading) {
    return (
      <main className="relative z-10 mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <Spinner label="Loading event details…" />
      </main>
    );
  }

  if (err || !event) {
    return (
      <main className="relative z-10 mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <ErrorBox message={err || 'We could not find that event.'} />
        <div className="mt-6 text-center">
          <Link to="/events" className="btn-ghost px-5 py-2.5 text-sm">
            Back to Events
          </Link>
        </div>
      </main>
    );
  }

  const a = accent[event.category] || accent.Common;
  const blocks = (event.description || '').split(/\n{2,}/).filter(Boolean);
  const feeText = config
    ? event.category === 'UG'
      ? inr(config.fees.online.UG)
      : event.category === 'PG'
        ? inr(config.fees.online.PG)
        : `UG ${inr(config.fees.online.UG)} · PG ${inr(config.fees.online.PG)}`
    : '';

  const toggleRound = (idx) => setOpenRounds((prev) => ({ ...prev, [idx]: !prev[idx] }));
  const allRoundsExpanded = spec?.rounds?.length ? spec.rounds.every((_, i) => Boolean(openRounds[i])) : false;
  const toggleAllRounds = () => {
    const next = {};
    (spec?.rounds || []).forEach((_, i) => {
      next[i] = !allRoundsExpanded;
    });
    setOpenRounds(next);
  };

  const mergedRules = [
    ...(spec?.rules || []),
    ...(event.rules || []).filter((r) => !(spec?.rules || []).includes(r)),
  ];

  const coordsList = event.coordinators?.length
    ? event.coordinators
    : config?.contacts?.studentCoordinators?.slice(0, 2) || [];

  return (
    <main className="relative z-10 mx-auto max-w-6xl px-4 pb-20 pt-10 sm:px-6 sm:pt-14">
      <Link
        to="/events"
        className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan transition hover:text-white"
      >
        <svg className="h-4 w-4" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="M10 3L5 8l5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        Back to All Events
      </Link>

      <div className="mt-6 grid gap-8 lg:grid-cols-12">
        {/* Main Structured Event Details */}
        <section className="glass-panel overflow-hidden lg:col-span-8">
          <div className={`h-1.5 w-full ${a.bar}`} />
          <div className="space-y-8 p-6 sm:p-10">
            {/* Event Title + Highlights */}
            <div>
              <div className="flex flex-wrap items-center gap-4">
                <div className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border ${a.iconBox}`}>
                  <EventIcon slug={event.slug} className="h-7 w-7" />
                </div>
                <div>
                  <span className={`inline-flex rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-wider ${a.pill}`}>
                    {categoryLabel(event.category)}
                  </span>
                  <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                    {event.name}
                  </h1>
                </div>
              </div>

              {spec?.highlights?.length > 0 && (
                <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {spec.highlights.map((h) => (
                    <div
                      key={h.label}
                      className="rounded-2xl border border-white/10 bg-midnight/80 px-4 py-3"
                    >
                      <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-cyan">
                        {h.label}
                      </div>
                      <div className="mt-1 font-display text-base font-bold text-white">
                        {h.value}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 1. Event Overview */}
            {spec?.overview && (
              <div className="space-y-3 border-t border-white/10 pt-7">
                <SectionHeader icon={ICONS.overview} title="Event Overview" />
                <p className="rounded-2xl border border-white/10 bg-midnight/70 p-4 text-sm leading-relaxed text-softwhite sm:text-base">
                  {spec.overview}
                </p>
              </div>
            )}

            {/* 2. Team Size & Eligibility */}
            {spec?.teamEligibility?.length > 0 && (
              <div className="space-y-4 border-t border-white/10 pt-7">
                <SectionHeader icon={ICONS.eligibility} title="Team Size & Eligibility" />
                <ul className="grid gap-2.5 sm:grid-cols-2">
                  {spec.teamEligibility.map((item, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-3 rounded-xl border border-white/10 bg-midnight/70 p-3.5 text-sm text-softwhite/90"
                    >
                      <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-vibrant" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* 3. Rounds & Activities (Expandable Accordion Cards) */}
            {spec?.rounds?.length > 0 && (
              <div className="space-y-4 border-t border-white/10 pt-7">
                <SectionHeader
                  icon={ICONS.rounds}
                  title="Rounds & Activities"
                  subtitle="Click any round to expand or collapse details"
                  right={
                    spec.rounds.length > 1 && (
                      <button
                        type="button"
                        onClick={toggleAllRounds}
                        className="rounded-full border border-white/15 bg-space/80 px-3 py-1.5 text-xs font-semibold text-cyan transition hover:border-cyan/50 hover:text-white"
                      >
                        {allRoundsExpanded ? 'Collapse All' : 'Expand All'}
                      </button>
                    )
                  }
                />

                <div className="space-y-3">
                  {spec.rounds.map((round, rIdx) => {
                    const isOpen = Boolean(openRounds[rIdx]);
                    return (
                      <div
                        key={round.title}
                        className="overflow-hidden rounded-2xl border border-electric/25 bg-midnight/75 transition hover:border-cyan/40"
                      >
                        <button
                          type="button"
                          onClick={() => toggleRound(rIdx)}
                          aria-expanded={isOpen}
                          className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left"
                        >
                          <div className="flex items-center gap-3">
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-cyan/35 bg-cyan/15 font-mono text-xs font-bold text-cyan">
                              {String(rIdx + 1).padStart(2, '0')}
                            </span>
                            <span className="font-display text-base font-bold text-white sm:text-lg">
                              {round.title}
                            </span>
                          </div>
                          <svg
                            className={`h-4 w-4 shrink-0 text-cyan transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                            viewBox="0 0 16 16"
                            fill="none"
                            aria-hidden="true"
                          >
                            <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </button>

                        <AnimatePresence initial={false}>
                          {isOpen && (
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: 'auto', opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              transition={{ duration: 0.2 }}
                              className="overflow-hidden border-t border-white/10"
                            >
                              <ul className="space-y-2 px-5 py-4">
                                {round.points.map((pt, pIdx) => (
                                  <li
                                    key={pIdx}
                                    className="flex items-start gap-2.5 text-sm leading-relaxed text-softwhite/90"
                                  >
                                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan" />
                                    <span>{pt}</span>
                                  </li>
                                ))}
                              </ul>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 4. Time Limits */}
            {spec?.timeLimits?.length > 0 && (
              <div className="space-y-4 border-t border-white/10 pt-7">
                <SectionHeader icon={ICONS.timing} title="Time Limits" />
                <div className="grid gap-3 sm:grid-cols-2">
                  {spec.timeLimits.map((t) => (
                    <div
                      key={t.label}
                      className="flex items-center justify-between gap-3 rounded-xl border border-vibrant/30 bg-vibrant/10 px-4 py-3"
                    >
                      <span className="text-xs font-semibold uppercase tracking-wider text-softwhite/90">
                        {t.label}
                      </span>
                      <span className="font-mono text-xs font-bold text-vibrant sm:text-sm">
                        {t.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Preserved Dynamic Description (e.g., Cultural Group Dance IMPORTANT INSTRUCTIONS / JUDGING CRITERIA) */}
            {blocks.length > 0 && (
              <div className="border-t border-white/10 pt-6">
                {blocks.map((block, idx) => renderDescriptionBlock(block, idx))}
              </div>
            )}

            {/* 5. General Rules */}
            {mergedRules.length > 0 && (
              <div className="space-y-4 border-t border-white/10 pt-7">
                <SectionHeader
                  icon={ICONS.rules}
                  title={spec ? 'General Rules' : 'RULES & REGULATIONS'}
                />
                <ol className="space-y-2.5">
                  {mergedRules.map((rule, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-3 rounded-xl border border-white/10 bg-midnight/70 px-4 py-3 text-sm text-softwhite/90"
                    >
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-electric/25 font-mono text-[11px] font-bold text-cyan">
                        {i + 1}
                      </span>
                      <span>{rule}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        </section>

        {/* Sticky Join Card */}
        <aside className="lg:col-span-4">
          <div className="glass-panel sticky top-24 p-6 sm:p-7">
            <div className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-cyan">
              EVENT PARTICIPATION
            </div>
            <h2 className="mt-2 font-display text-2xl font-bold text-white">
              Join {event.name}
            </h2>

            <dl className="mt-5 space-y-3 border-y border-white/10 py-4 text-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-mutedgrey">Eligibility</dt>
                <dd className="font-semibold text-white">{categoryLabel(event.category)}</dd>
              </div>
              {feeText && (
                <div className="flex justify-between gap-2">
                  <dt className="text-mutedgrey">Online Fee</dt>
                  <dd className="font-mono font-bold text-vibrant">{feeText}</dd>
                </div>
              )}
              {spec?.highlights?.[0] && (
                <div className="flex justify-between gap-2">
                  <dt className="text-mutedgrey">{spec.highlights[0].label}</dt>
                  <dd className="font-semibold text-white">{spec.highlights[0].value}</dd>
                </div>
              )}
              {config?.venue && (
                <div className="flex justify-between gap-2">
                  <dt className="text-mutedgrey">Campus</dt>
                  <dd className="text-right font-semibold text-softwhite">{config.venue}</dd>
                </div>
              )}
            </dl>

            <Link
              to={`/register?event=${event.slug}`}
              className="btn-primary mt-6 w-full py-3.5 text-sm uppercase tracking-wider"
            >
              Register for This Event
            </Link>
            <Link
              to="/events"
              className="btn-ghost mt-3 w-full py-3 text-xs uppercase tracking-wider"
            >
              Browse Other Events
            </Link>

            {coordsList.length > 0 && (
              <div className="mt-6 border-t border-white/10 pt-5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-mutedgrey">
                  Need Assistance?
                </div>
                <div className="mt-2.5 space-y-2 text-xs">
                  {coordsList.map((p) => (
                    <div key={p.name} className="flex items-center justify-between text-softwhite">
                      <span className="font-medium">{p.name}</span>
                      {p.phone && (
                        <a href={`tel:${p.phone}`} className="font-mono text-cyan hover:underline">
                          {p.phone}
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
    </main>
  );
}
