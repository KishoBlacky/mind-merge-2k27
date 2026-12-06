import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useData } from '../DataContext.jsx';
import Logo from './Logo.jsx';

export default function Footer() {
  const { config } = useData();
  const c = config;

  return (
    <footer className="relative z-10 mt-16 border-t border-white/10 bg-midnight/90 backdrop-blur-xl">
      {/* Subtle top cyber beam */}
      <div
        aria-hidden="true"
        className="h-px w-full bg-gradient-to-r from-transparent via-electric/60 to-transparent"
      />

      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:grid-cols-12 sm:px-6">
        <div className="sm:col-span-5">
          <div className="flex items-center gap-3.5">
            <div className="rounded-xl border border-white/10 bg-space/90 p-2 shadow-[0_0_24px_rgba(57,123,255,0.2)]">
              <Logo className="h-11 w-auto" />
            </div>
            <div>
              <div className="font-display text-lg font-bold tracking-wider text-white">
                {c?.name || 'MIND MERGE 2K27'}
              </div>
              <div className="text-xs font-medium uppercase tracking-[0.16em] text-cyan">
                {c?.subtitle || 'National Level Talent Fest'}
              </div>
            </div>
          </div>

          <p className="mt-4 max-w-md text-sm leading-relaxed text-softwhite/75">
            {c?.tagline || 'Think Together. Create Together. Lead Together.'} Hosted by{' '}
            {c?.department?.name || 'Nandha Business School'} at{' '}
            {c?.college?.name || 'Nandha Engineering College (Autonomous)'}, {c?.college?.place || 'Erode, Tamil Nadu'}.
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <a
              href={c?.college?.website || 'https://nandhaengg.org'}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-space/70 px-3 py-1.5 text-xs font-medium text-softwhite transition hover:border-cyan/50 hover:text-white"
            >
              <span>{c?.college?.websiteLabel || 'nandhaengg.org'}</span>
              <svg className="h-3.5 w-3.5" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d="M5 11L11 5M6 5h5v5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </a>
            <Link
              to="/register"
              className="inline-flex items-center gap-1.5 rounded-lg border border-vibrant/40 bg-vibrant/15 px-3 py-1.5 text-xs font-semibold text-vibrant transition hover:bg-vibrant hover:text-midnight"
            >
              Register Now
            </Link>
          </div>
        </div>

        <div className="sm:col-span-3">
          <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-cyan">
            Navigation
          </div>
          <ul className="mt-4 space-y-2.5 text-sm text-softwhite/80">
            <li><Link className="transition hover:text-white" to="/">Home</Link></li>
            <li><Link className="transition hover:text-white" to="/about">About Fest</Link></li>
            <li><Link className="transition hover:text-white" to="/events">All Events</Link></li>
            <li><Link className="transition hover:text-white" to="/register">Register Now</Link></li>
            <li><Link className="transition hover:text-white" to="/status">Check Payment Status</Link></li>
            <li><Link className="transition hover:text-white" to="/contact">Contact Us</Link></li>
          </ul>
        </div>

        <div className="sm:col-span-4">
          <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-cyan">
            Event Schedule &amp; Venue
          </div>
          <div className="mt-4 space-y-3 text-sm text-softwhite/80">
            <div className="rounded-xl border border-white/10 bg-space/60 p-3.5">
              <div className="font-semibold text-vibrant">{c?.dateLabel || 'Thursday, 21 January 2027'}</div>
              <div className="mt-1 text-xs text-softwhite/85">
                {c?.venue || 'Placement Auditorium'} · Registration Opens {c?.registrationTime || '09:30 AM'}
              </div>
              <div className="mt-1 text-xs text-mutedgrey">
                {c?.college?.name || 'Nandha Engineering College'}, {c?.college?.place || 'Erode'}
              </div>
            </div>
            <div className="flex items-center justify-between text-xs text-mutedgrey">
              <span>{c?.college?.affiliation || 'Autonomous Institution'}</span>
              <Link className="whitespace-nowrap text-softwhite/70 transition hover:text-cyan" to="/admin/login">
                Admin Login
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom copyright strip */}
      <div className="border-t border-white/10 bg-black/25">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-mutedgrey sm:px-6">
          <span>&copy; 2027 {c?.name || 'Mind Merge 2K27'} · {c?.department?.name || 'Nandha Business School'}</span>
          <span>{c?.college?.motto || 'Learn · Lead · Excel'}</span>
        </div>

        {/* Preserved Developer Attribution Block */}
        <div className="mx-auto max-w-6xl px-4 pb-7 sm:px-6">
          <div
            aria-hidden="true"
            className="mx-auto h-px w-full max-w-[220px] bg-gradient-to-r from-transparent via-[#D6B36A]/50 to-transparent sm:max-w-[280px]"
          />
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 'some' }}
            transition={{ duration: 0.55, ease: 'easeOut' }}
            className="mt-4 flex flex-col items-center justify-center text-center select-none"
          >
            <span className="text-[8.5px] font-medium uppercase tracking-[0.28em] text-[#F4F0E8] sm:text-[9.5px]">
              POWERED BY
            </span>
            <span
              style={{ fontFamily: "'Cinzel', Georgia, 'Times New Roman', serif" }}
              className="mt-1 bg-gradient-to-r from-[#C8A152] via-[#F2DCA8] to-[#D6B36A] bg-clip-text text-xs font-semibold uppercase tracking-[0.2em] text-transparent sm:text-[13px] sm:tracking-[0.22em]"
            >
              KISHO TECH
            </span>
          </motion.div>
        </div>
      </div>
    </footer>
  );
}
