import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import EventIcon from './EventIcon.jsx';
import { EVENT_DETAILS } from '../data/eventDetails.js';

export const accent = {
  UG: {
    bar: 'bg-gradient-to-r from-vibrant to-amber-300',
    pill: 'border border-vibrant/40 bg-vibrant/15 text-[#FFB35C]',
    iconBox: 'border-vibrant/35 bg-vibrant/12 text-vibrant shadow-[0_0_20px_rgba(255,138,0,0.18)]',
    glow: 'hover:border-vibrant/45 hover:shadow-[0_14px_38px_-12px_rgba(255,138,0,0.28)]',
  },
  PG: {
    bar: 'bg-gradient-to-r from-cyan to-electric',
    pill: 'border border-cyan/40 bg-cyan/15 text-cyan',
    iconBox: 'border-cyan/35 bg-cyan/12 text-cyan shadow-[0_0_20px_rgba(32,217,255,0.18)]',
    glow: 'hover:border-cyan/45 hover:shadow-[0_14px_38px_-12px_rgba(32,217,255,0.28)]',
  },
  Common: {
    bar: 'bg-gradient-to-r from-neon to-electric',
    pill: 'border border-neon/40 bg-neon/15 text-[#C4A8FF]',
    iconBox: 'border-neon/35 bg-neon/15 text-[#C4A8FF] shadow-[0_0_20px_rgba(139,92,246,0.22)]',
    glow: 'hover:border-neon/45 hover:shadow-[0_14px_38px_-12px_rgba(139,92,246,0.3)]',
  },
};

export default function EventCard({ event, index = 0 }) {
  const a = accent[event.category] || accent.Common;
  const spec = EVENT_DETAILS[event.slug];
  const summaryText =
    event.shortDescription ||
    spec?.overview ||
    (event.slug === 'cultural-group-dance'
      ? 'High-energy group dance competition celebrating synchronization, creativity, costume presentation and stage presence.'
      : event.rules?.[0] || '');
  const highlights =
    spec?.highlights ||
    (event.slug === 'cultural-group-dance'
      ? [
          { label: 'Duration', value: '3–5 mins' },
          { label: 'Music', value: 'MP3 ≤ 3 MB' },
        ]
      : []);

  return (
    <motion.article
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, delay: Math.min(index * 0.03, 0.2) }}
      className={`group glass-card relative flex h-full flex-col overflow-hidden transition-all duration-300 hover:-translate-y-1 ${a.glow}`}
    >
      <div className={`h-1 w-full ${a.bar}`} />

      <div className="flex flex-1 flex-col p-6">
        <div className="flex items-start justify-between gap-3">
          <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border transition-transform duration-300 group-hover:scale-105 ${a.iconBox}`}>
            <EventIcon slug={event.slug} className="h-6 w-6" />
          </div>

          <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider ${a.pill}`}>
            {event.category === 'Common' ? 'UG & PG' : event.category}
          </span>
        </div>

        <h3 className="mt-5 font-display text-xl font-bold tracking-tight text-white transition-colors group-hover:text-cyan">
          {event.name}
        </h3>

        {summaryText && (
          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-softwhite/80">
            {summaryText}
          </p>
        )}

        {highlights.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {highlights.slice(0, 3).map((item) => (
              <span
                key={item.label}
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-midnight/75 px-2.5 py-1 text-[11px] font-medium text-softwhite/90"
              >
                <span className="text-mutedgrey">{item.label}:</span>
                <span className="font-semibold text-white">{item.value}</span>
              </span>
            ))}
          </div>
        )}

        <div className="mt-auto pt-5">
          <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-4">
            <Link
              to={`/events/${event.slug}`}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-cyan transition hover:text-white"
            >
              View Details
              <svg className="h-4 w-4 transition-transform group-hover:translate-x-0.5" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </Link>

            <Link
              to={`/register?event=${event.slug}`}
              className="rounded-lg border border-vibrant/40 bg-vibrant/15 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-[#FFB35C] transition hover:bg-vibrant hover:text-midnight"
            >
              Register
            </Link>
          </div>
        </div>
      </div>
    </motion.article>
  );
}
