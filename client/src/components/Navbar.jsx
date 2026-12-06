import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { LogoMark } from './Logo.jsx';

const links = [
  { to: '/', label: 'Home' },
  { to: '/about', label: 'About' },
  { to: '/events', label: 'Events' },
  { to: '/status', label: 'Check Status' },
  { to: '/contact', label: 'Contact' },
];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-40 transition-all duration-300 ${
        scrolled
          ? 'border-b border-white/10 bg-midnight/85 shadow-glass backdrop-blur-xl'
          : 'border-b border-transparent bg-gradient-to-b from-midnight/75 via-midnight/35 to-transparent backdrop-blur-sm'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:h-[72px] sm:px-6">
        <Link
          to="/"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="group flex items-center gap-3"
        >
          <div className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-electric/30 bg-space/80 p-1.5 shadow-[0_0_20px_rgba(57,123,255,0.22)] transition group-hover:border-cyan/60">
            <LogoMark className="h-full w-full" />
          </div>
          <div className="leading-none">
            <div className="font-display text-sm font-bold tracking-wider text-white sm:text-base">
              MIND MERGE <span className="text-vibrant">2K27</span>
            </div>
            <div className="mt-0.5 text-[10px] font-medium uppercase tracking-[0.2em] text-mutedgrey">
              Nandha Business School
            </div>
          </div>
        </Link>

        {/* Desktop navigation */}
        <nav aria-label="Main navigation" className="hidden items-center gap-0.5 rounded-full border border-white/10 bg-space/60 p-1 backdrop-blur-md md:flex lg:gap-1">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.to === '/'}
              className={({ isActive }) =>
                `relative whitespace-nowrap rounded-full px-2.5 py-1.5 text-xs font-medium transition-colors duration-200 lg:px-3.5 lg:text-sm ${
                  isActive ? 'text-white' : 'text-softwhite/75 hover:text-white'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="nav-active-pill"
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                      className="absolute inset-0 rounded-full border border-cyan/35 bg-gradient-to-r from-electric/30 to-neon/30 shadow-[0_0_16px_rgba(32,217,255,0.25)]"
                    />
                  )}
                  <span className="relative z-10">{l.label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2.5">
          <Link to="/register" className="btn-primary hidden px-5 py-2.5 text-xs uppercase tracking-wider sm:inline-flex">
            Register Now
            <svg className="h-3.5 w-3.5" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </Link>

          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-space/80 text-white transition hover:border-cyan/50 md:hidden"
          >
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              {open ? (
                <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              ) : (
                <path d="M3 6h14M3 10h14M3 14h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              )}
            </svg>
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      <AnimatePresence>
        {open && (
          <motion.nav
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22 }}
            aria-label="Mobile navigation"
            className="overflow-hidden border-t border-white/10 bg-midnight/95 backdrop-blur-xl md:hidden"
          >
            <div className="space-y-1.5 px-4 py-4">
              {links.map((l) => (
                <NavLink
                  key={l.to}
                  to={l.to}
                  end={l.to === '/'}
                  className={({ isActive }) =>
                    `flex items-center justify-between rounded-xl px-4 py-3 text-sm font-medium transition ${
                      isActive
                        ? 'border border-cyan/35 bg-electric/20 text-white'
                        : 'text-softwhite/85 hover:bg-white/5 hover:text-white'
                    }`
                  }
                >
                  <span>{l.label}</span>
                  <svg className="h-4 w-4 opacity-50" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <path d="M6 3l5 5-5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </NavLink>
              ))}
              <Link to="/register" className="btn-primary mt-2 w-full py-3 text-sm uppercase tracking-wider">
                Register Now
              </Link>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
