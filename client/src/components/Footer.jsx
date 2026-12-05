import { Link } from 'react-router-dom';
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
    </footer>
  );
}
