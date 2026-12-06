import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useData } from '../DataContext.jsx';
import { Gate } from '../components/ui.jsx';
import Logo from '../components/Logo.jsx';
import Countdown from '../components/Countdown.jsx';
import EventCard from '../components/EventCard.jsx';
import { inr } from '../lib/format.js';

const OBJECTIVES = [
  {
    code: '01',
    title: 'Strategic Thinking',
    desc: 'Put classroom frameworks to the test through live business quizzes, case auctions and executive simulations.',
    accent: 'text-cyan border-cyan/30 bg-cyan/10',
  },
  {
    code: '02',
    title: 'Creative Expression',
    desc: 'Command the spotlight in AdSpark, brand storytelling, digital poster/meme creation and cultural group dance.',
    accent: 'text-neon border-neon/30 bg-neon/10',
  },
  {
    code: '03',
    title: 'Leadership & Poise',
    desc: 'Step forward on the Corporate Walk, Best CEO and IPL Auction arenas built for emerging UG & PG leaders.',
    accent: 'text-vibrant border-vibrant/30 bg-vibrant/10',
  },
];

export default function Home() {
  const { config, events, loading, error, reload } = useData();

  return (
    <Gate loading={loading} error={error} onRetry={reload}>
      {config && (
        <main className="relative z-10 overflow-hidden">
          {/* HERO SECTION */}
          <section className="relative mx-auto flex min-h-[calc(100vh-72px)] max-w-6xl flex-col justify-center px-4 pb-16 pt-10 sm:px-6 sm:pb-20 sm:pt-14">
            {/* Floating geometric corner accents */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-4 top-14 -z-10 hidden h-28 w-28 rotate-12 rounded-3xl border border-cyan/20 bg-cyan/5 backdrop-blur-sm lg:block"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-6 left-[42%] -z-10 hidden h-20 w-20 -rotate-12 rounded-2xl border border-neon/25 bg-neon/5 backdrop-blur-sm lg:block"
            />

            <div className="relative z-10 grid items-center gap-12 lg:grid-cols-12">
              {/* Left Hero Copy */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55 }}
                className="lg:col-span-7"
              >
                {/* Institutional Identity Header */}
                <div className="rounded-2xl bg-gradient-to-r from-cyan/45 via-electric/40 to-neon/40 p-[1px] shadow-[0_12px_42px_-12px_rgba(32,217,255,0.32),0_0_28px_rgba(57,123,255,0.2)]">
                  <div className="flex flex-col items-center gap-4 rounded-[15px] bg-gradient-to-br from-[#091026]/95 via-[#10152D]/92 to-[#19113B]/95 px-5 py-5 text-center backdrop-blur-xl sm:flex-row sm:items-center sm:gap-5 sm:px-6 sm:py-5 sm:text-left">
                    <div className="relative shrink-0">
                      <div
                        aria-hidden="true"
                        className="absolute -inset-1.5 rounded-2xl bg-gradient-to-tr from-electric/35 via-cyan/30 to-neon/35 opacity-75 blur-md"
                      />
                      <div className="relative flex h-24 w-24 items-center justify-center rounded-2xl border border-cyan/45 bg-midnight/95 p-2 shadow-[0_0_24px_rgba(32,217,255,0.24)] sm:h-28 sm:w-28 sm:p-2.5">
                        <img
                          src="/nec-logo.png"
                          alt="Nandha Engineering College"
                          className="h-full w-full object-contain"
                        />
                      </div>
                    </div>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="font-display text-lg font-extrabold leading-snug tracking-wide sm:text-xl lg:text-[22px]">
                        {config.college.name.includes('(Autonomous)') ? (
                          <>
                            <span className="text-white">
                              {config.college.name.replace(' (Autonomous)', '')}{' '}
                            </span>
                            <span className="bg-gradient-to-r from-cyan via-sky-300 to-electric bg-clip-text text-transparent">
                              (Autonomous)
                            </span>
                          </>
                        ) : (
                          <span className="text-white">{config.college.name}</span>
                        )}
                      </div>

                      <p className="font-sans text-xs font-medium leading-relaxed text-[#CBD5E1] sm:text-[13px]">
                        ({config.college.affiliation})
                      </p>

                      <div className="pt-0.5">
                        <span className="inline-block bg-gradient-to-r from-cyan via-[#8BE9FF] to-[#F2C97D] bg-clip-text font-display text-xs font-bold tracking-wide text-transparent sm:text-sm">
                          {config.department.name} - {config.college.place}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Subtitle */}
                <div className="mt-7 inline-flex items-center gap-2.5 rounded-full border border-electric/35 bg-electric/12 px-4 py-1.5 font-mono text-xs font-semibold uppercase tracking-[0.22em] text-cyan">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-vibrant" />
                  NATIONAL LEVEL TALENT FEST
                </div>

                {/* Main Headline */}
                <h1 className="mt-5 font-display text-5xl font-bold leading-[0.95] tracking-tight text-white sm:text-6xl lg:text-7xl">
                  MIND MERGE{' '}
                  <span className="bg-gradient-to-r from-vibrant via-amber-300 to-vibrant bg-clip-text text-transparent">
                    2K27
                  </span>
                </h1>

                <p className="mt-5 max-w-xl font-display text-xl font-medium text-softwhite sm:text-2xl">
                  {config.tagline || 'Think Together. Create Together. Lead Together.'}
                </p>

                <p className="mt-3 max-w-xl text-sm leading-relaxed text-mutedgrey sm:text-base">
                  A full-day inter-collegiate arena combining business intelligence, corporate flair, creative storytelling and high-energy stage performance.
                </p>

                {/* Audience & Quick Highlights */}
                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-2 rounded-full border border-neon/40 bg-neon/15 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider text-white">
                    <span className="h-1.5 w-1.5 rounded-full bg-neon" />
                    For UG and PG Students
                  </span>
                  <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-space/70 px-3.5 py-1.5 text-xs font-medium text-softwhite">
                    9 Competitive Arenas
                  </span>
                  <span className="inline-flex items-center gap-2 rounded-full border border-vibrant/35 bg-vibrant/10 px-3.5 py-1.5 text-xs font-semibold text-vibrant">
                    21 January 2027 · Thursday
                  </span>
                </div>

                {/* CTA Buttons */}
                <div className="mt-8 flex flex-wrap items-center gap-4">
                  <Link to="/register" className="btn-primary px-7 py-3.5 text-sm uppercase tracking-wider">
                    REGISTER NOW
                    <svg className="h-4 w-4" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                      <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </Link>
                  <Link to="/events" className="btn-ghost px-7 py-3.5 text-sm uppercase tracking-wider">
                    EXPLORE EVENTS
                  </Link>
                </div>
              </motion.div>

              {/* Right Hero Emblem + Live Countdown Card */}
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.08 }}
                className="lg:col-span-5"
              >
                <div className="glass-panel relative overflow-hidden border-electric/30 p-6 sm:p-8">
                  {/* Top glowing bar */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-electric via-cyan to-vibrant"
                  />

                  {/* Glowing Emblem Halo */}
                  <div className="relative mx-auto flex max-w-[210px] flex-col items-center">
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 -m-6 rounded-full opacity-75 blur-2xl"
                      style={{
                        background:
                          'radial-gradient(circle, rgba(57,123,255,0.45) 0%, rgba(139,92,246,0.28) 45%, transparent 72%)',
                      }}
                    />
                    <div className="relative rounded-2xl border border-white/15 bg-midnight/85 p-4 shadow-[0_0_40px_rgba(32,217,255,0.18)]">
                      <Logo className="h-24 w-auto object-contain sm:h-28" />
                    </div>
                  </div>

                  {/* Date / Venue / Opens Grid */}
                  <div className="mt-7 rounded-2xl border border-white/10 bg-midnight/75 p-4 sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3.5">
                      <div>
                        <div className="font-mono text-xs font-bold uppercase tracking-[0.2em] text-vibrant">
                          21 JANUARY 2027
                        </div>
                        <div className="mt-0.5 text-xs font-semibold uppercase tracking-[0.18em] text-cyan">
                          THURSDAY
                        </div>
                      </div>
                      <span className="rounded-full border border-emerald-400/35 bg-emerald-400/12 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                        Registrations Open
                      </span>
                    </div>

                    <div className="mt-3.5 grid grid-cols-2 gap-3 text-left">
                      <div>
                        <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-mutedgrey">
                          Venue
                        </div>
                        <div className="mt-1 text-sm font-semibold text-white">
                          {config.venue || 'Placement Auditorium'}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-mutedgrey">
                          Registration Opens
                        </div>
                        <div className="mt-1 text-sm font-semibold text-white">
                          {config.registrationTime || '09:30 AM'}
                        </div>
                      </div>
                    </div>

                    <div className="mt-5">
                      <div className="mb-2.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-mutedgrey">
                        Countdown to Kickoff
                      </div>
                      <Countdown target={config.startsAt} />
                    </div>
                  </div>
                </div>
              </motion.div>
            </div>
          </section>

          {/* ABOUT MIND MERGE & NANDHA BUSINESS SCHOOL */}
          <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
            <div className="glass-panel relative overflow-hidden p-7 sm:p-10">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-electric/15 blur-3xl"
              />

              <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
                <div className="lg:col-span-5">
                  <div className="font-mono text-xs font-semibold uppercase tracking-[0.22em] text-cyan">
                    ABOUT THE SYMPOSIUM
                  </div>
                  <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                    Where Strategy Meets Stage Presence.
                  </h2>
                  <p className="mt-4 text-sm leading-relaxed text-softwhite/85 sm:text-base">
                    Organized by <strong className="text-white">{config.department.name}</strong> at{' '}
                    <strong className="text-white">{config.college.name}</strong>, Mind Merge 2K27 is a national-level talent fest crafted to challenge aspiring managers, creators, analysts and performers across UG and PG streams.
                  </p>
                  <div className="mt-6 flex flex-wrap gap-3">
                    <Link to="/about" className="btn-ghost px-5 py-2.5 text-xs uppercase tracking-wider">
                      Read Full Story
                    </Link>
                    <Link to="/status" className="btn-dark px-5 py-2.5 text-xs uppercase tracking-wider">
                      Track Registration Status
                    </Link>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-3 lg:col-span-7">
                  {OBJECTIVES.map((item) => (
                    <div
                      key={item.code}
                      className="rounded-2xl border border-white/10 bg-midnight/75 p-5 transition hover:border-electric/40"
                    >
                      <span
                        className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border font-mono text-xs font-bold ${item.accent}`}
                      >
                        {item.code}
                      </span>
                      <h3 className="mt-4 font-display text-base font-bold text-white">
                        {item.title}
                      </h3>
                      <p className="mt-2 text-xs leading-relaxed text-softwhite/75">
                        {item.desc}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* ALL 9 EVENTS SHOWCASE */}
          <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
            <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="font-mono text-xs font-semibold uppercase tracking-[0.22em] text-cyan">
                  COMPETITIVE LINEUP
                </div>
                <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                  All {events.length} Signature Events
                </h2>
                <p className="mt-2 max-w-2xl text-sm text-softwhite/80 sm:text-base">
                  Explore dedicated UG challenges, PG strategic boards and open common stages. Pick one or multiple events under a single registration pass.
                </p>
              </div>
              <Link to="/events" className="btn-ghost px-5 py-2.5 text-xs uppercase tracking-wider">
                Filter by Category
              </Link>
            </div>

            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {events.map((event, idx) => (
                <EventCard key={event.slug} event={event} index={idx} />
              ))}
            </div>
          </section>

          {/* REGISTRATION PASS & PERKS */}
          <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
            <div className="grid gap-6 lg:grid-cols-12">
              {/* Fee Matrix */}
              <div className="glass-panel p-7 sm:p-8 lg:col-span-5">
                <div className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-vibrant">
                  REGISTRATION PASS
                </div>
                <h2 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">
                  Transparent Entry Fees
                </h2>
                <p className="mt-2 text-sm text-softwhite/75">
                  One registration covers your eligible events, campus hospitality and participation credentials.
                </p>

                <div className="mt-6 space-y-3.5">
                  <div className="flex items-center justify-between rounded-2xl border border-vibrant/35 bg-vibrant/10 px-5 py-4">
                    <div>
                      <div className="text-sm font-bold text-white">Undergraduate (UG) Pass</div>
                      <div className="text-xs text-softwhite/75">
                        On-spot fee: {inr(config.fees.onSpot.UG)}
                      </div>
                    </div>
                    <div className="font-mono text-2xl font-bold text-vibrant">
                      {inr(config.fees.online.UG)}
                    </div>
                  </div>

                  <div className="flex items-center justify-between rounded-2xl border border-cyan/35 bg-cyan/10 px-5 py-4">
                    <div>
                      <div className="text-sm font-bold text-white">Postgraduate (PG) Pass</div>
                      <div className="text-xs text-softwhite/75">
                        On-spot fee: {inr(config.fees.onSpot.PG)}
                      </div>
                    </div>
                    <div className="font-mono text-2xl font-bold text-cyan">
                      {inr(config.fees.online.PG)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Perks & Rewards */}
              <div className="glass-panel flex flex-col justify-between p-7 sm:p-8 lg:col-span-7">
                <div>
                  <div className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-cyan">
                    PARTICIPANT PERKS &amp; HONOURS
                  </div>
                  <h2 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">
                    Built for an Unforgettable Campus Experience
                  </h2>

                  <div className="mt-6 grid gap-3 sm:grid-cols-2">
                    {config.perks.map((perk) => (
                      <div
                        key={perk}
                        className="flex items-center gap-3 rounded-xl border border-white/10 bg-midnight/70 px-4 py-3 text-sm text-softwhite"
                      >
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-electric/20 text-cyan">
                          <svg className="h-3.5 w-3.5" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                            <path d="M3.5 8.5l3 3 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </span>
                        <span>{perk}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {config.prizes && (
                  <div className="mt-6 rounded-2xl border border-neon/30 bg-neon/10 p-4">
                    <div className="text-xs font-semibold uppercase tracking-wider text-neon">
                      Recognition &amp; Rewards
                    </div>
                    <div className="mt-1 text-sm text-softwhite">
                      {Array.isArray(config.prizes) ? config.prizes.join(' · ') : config.prizes}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* FINAL CTA BANNER */}
          <section className="mx-auto max-w-6xl px-4 pb-8 pt-4 sm:px-6">
            <div className="relative overflow-hidden rounded-3xl border border-electric/35 bg-gradient-to-r from-space via-cosmos to-space p-8 text-center shadow-glass sm:p-12">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-45"
                style={{
                  background:
                    'radial-gradient(circle at 20% 20%, rgba(32,217,255,0.25), transparent 50%), radial-gradient(circle at 80% 80%, rgba(255,138,0,0.22), transparent 50%)',
                }}
              />
              <div className="relative z-10 mx-auto max-w-2xl">
                <div className="font-mono text-xs font-semibold uppercase tracking-[0.25em] text-vibrant">
                  RESERVE YOUR SEAT · 21 JANUARY 2027
                </div>
                <h2 className="mt-3 font-display text-3xl font-bold text-white sm:text-4xl">
                  Ready to Claim the Stage at Mind Merge 2K27?
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-softwhite/85 sm:text-base">
                  Complete your registration in minutes, submit your UPI transaction reference and receive instant verification updates via email and your live status portal.
                </p>
                <div className="mt-7 flex flex-wrap justify-center gap-4">
                  <Link to="/register" className="btn-primary px-8 py-3.5 text-sm uppercase tracking-wider">
                    REGISTER NOW
                  </Link>
                  <Link to="/contact" className="btn-ghost px-7 py-3.5 text-sm uppercase tracking-wider">
                    CONTACT COORDINATORS
                  </Link>
                </div>
              </div>
            </div>
          </section>
        </main>
      )}
    </Gate>
  );
}
