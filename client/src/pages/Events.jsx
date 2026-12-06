import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useData } from '../DataContext.jsx';
import { Gate, PageShell } from '../components/ui.jsx';
import EventCard from '../components/EventCard.jsx';

const FILTERS = [
  { id: 'all', label: 'All Events' },
  { id: 'UG', label: 'UG' },
  { id: 'PG', label: 'PG' },
  { id: 'Common', label: 'UG & PG' },
];

export default function Events() {
  const { events, loading, error, reload } = useData();
  const [cat, setCat] = useState('all');

  const counts = useMemo(
    () => ({
      all: events.length,
      UG: events.filter((e) => e.category === 'UG').length,
      PG: events.filter((e) => e.category === 'PG').length,
      Common: events.filter((e) => e.category === 'Common').length,
    }),
    [events],
  );

  const visible = useMemo(
    () => (cat === 'all' ? events : events.filter((e) => e.category === cat)),
    [events, cat],
  );

  return (
    <Gate loading={loading} error={error} onRetry={reload}>
      <PageShell
        eyebrow="Competitive Arenas"
        title="Events & Competitions"
        lead="Explore all 9 arenas across Management, Marketing, Creativity, Corporate Flair, Strategy and Cultural Performance."
        right={
          <Link to="/register" className="btn-primary px-6 py-3 text-xs uppercase tracking-wider">
            Register Now
          </Link>
        }
      >
        {/* Category Filter Pills */}
        <div className="mb-8 flex flex-wrap items-center gap-2.5">
          {FILTERS.map((f) => {
            const active = cat === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setCat(f.id)}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold uppercase tracking-wider transition ${
                  active
                    ? 'border border-cyan/50 bg-gradient-to-r from-electric/35 to-neon/35 text-white shadow-[0_0_20px_rgba(32,217,255,0.22)]'
                    : 'border border-white/15 bg-space/70 text-softwhite/80 hover:border-white/30 hover:text-white'
                }`}
              >
                <span>{f.label}</span>
                <span className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${active ? 'bg-white/20 text-white' : 'bg-white/10 text-mutedgrey'}`}>
                  {counts[f.id]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((event, idx) => (
            <EventCard key={event.slug} event={event} index={idx} />
          ))}
        </div>
      </PageShell>
    </Gate>
  );
}
