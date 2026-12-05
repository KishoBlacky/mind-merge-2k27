import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import Logo from './Logo';
import { useData } from '../DataContext';

export default function Footer() {
  const { config } = useData();
  return (
    <footer className="mt-24 border-t border-white/15 bg-night/60">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-3">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs text-sm text-white/70">{config?.tagline || 'Think Together, Lead Tomorrow – 2027'}</p>
        </div>
        <div className="text-sm text-white/75">
          <img src="/nec-logo.png" alt="Nandha Engineering College logo" width="92" height="60" className="mb-3 h-14 w-auto" />
          <p className="font-semibold text-white">{config?.department?.name || 'Nandha Business School'}</p>
          <p>{config?.college?.name || 'Nandha Engineering College (Autonomous)'}</p>
          <p>{config?.college?.place || 'Erode, Tamil Nadu'}</p>
          {config?.college?.website && (
            <a className="mt-2 inline-block text-sky underline-offset-4 hover:underline" href={config.college.website} target="_blank" rel="noreferrer">
              {config.college.websiteLabel}
            </a>
          )}
        </div>
        <nav aria-label="Footer" className="flex flex-col gap-1.5 text-sm text-white/75">
          <Link className="hover:text-white" to="/events">Events</Link>
          <Link className="hover:text-white" to="/register">Register</Link>
          <Link className="hover:text-white" to="/status">Check payment status</Link>
          <Link className="hover:text-white" to="/contact">Contact</Link>
          <Link className="text-white/45 hover:text-white" to="/admin">Organizer sign in</Link>
        </nav>
      </div>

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
            KISHO TECHNOLOGIES
          </span>
        </motion.div>
      </div>
    </footer>
  );
}
