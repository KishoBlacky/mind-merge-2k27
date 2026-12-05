import { useState } from 'react';
import { useData } from '../DataContext';
import EventCard from '../components/EventCard';
import { PageShell, Spinner, ErrorBox } from '../components/ui';

const filters = [['all', 'All events'], ['UG', 'UG'], ['PG', 'PG'], ['Common', 'Common']];

export default function Events() {
  const { events, loading, error, reload } = useData();
  const [filter, setFilter] = useState('all');
  if (loading) return <Spinner />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  const shown = events.filter((e) => filter === 'all' || e.category === filter);

  return (
    <PageShell>
      <h1 className="text-4xl font-extrabold sm:text-5xl">Events</h1>
      <p className="mt-3 max-w-xl text-white/80">UG students can join UG and common events. PG students can join PG and common events.</p>

      <div role="group" aria-label="Filter events" className="mt-6 flex flex-wrap gap-2">
        {filters.map(([k, label]) => (
          <button
            key={k}
            type="button"
            aria-pressed={filter === k}
            onClick={() => setFilter(k)}
            className={`rounded-full px-5 py-2 font-medium transition ${filter === k ? 'bg-white text-night' : 'bg-white/10 text-white hover:bg-white/20'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="mt-10 text-white/70">No events in this group yet.</p>
      ) : (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((e) => <EventCard key={e.id} event={e} />)}
        </div>
      )}
    </PageShell>
  );
}
