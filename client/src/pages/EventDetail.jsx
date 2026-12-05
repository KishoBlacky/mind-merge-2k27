import { Link, useParams } from 'react-router-dom';
import { useData } from '../DataContext';
import { PageShell, Spinner, ErrorBox } from '../components/ui';
import { accent } from '../components/EventCard';
import { categoryLabel, inr } from '../lib/format';

export default function EventDetail() {
  const { slug } = useParams();
  const { events, config, loading, error, reload } = useData();
  if (loading) return <Spinner />;
  if (error || !config) return <ErrorBox message={error} onRetry={reload} />;
  const event = events.find((e) => e.slug === slug);

  if (!event) {
    return (
      <PageShell>
        <h1 className="text-3xl font-bold">We couldn't find that event</h1>
        <p className="mt-2 text-white/75">It may have been renamed or closed for registration.</p>
        <Link to="/events" className="btn btn-primary mt-6">See all events</Link>
      </PageShell>
    );
  }

  const fees = event.category === 'Common' ? [['UG students', config.fees.online.UG], ['PG students', config.fees.online.PG]] : [[`${event.category} students`, config.fees.online[event.category]]];
  const contacts = event.coordinators.length ? event.coordinators : [...config.contacts.convenors, ...config.contacts.studentCoordinators.slice(0, 2)];

  return (
    <PageShell>
      <Link to="/events" className="text-sm text-white/70 hover:text-white">← All events</Link>
      <span className={`badge ml-3 ${accent[event.category].pill}`}>{categoryLabel(event.category)}</span>
      <h1 className="mt-3 max-w-3xl text-4xl font-extrabold leading-tight sm:text-5xl">{event.name}</h1>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          <section className="rounded-2xl border border-white/15 bg-white/10 p-6">
            <h2 className="text-xl font-bold">About this event</h2>
            {event.description ? (
              <div className="mt-3 space-y-1.5 text-white/80">
                {event.description.split('\n').map((line, i) => {
                  const trimmed = line.trim();
                  if (!trimmed) return <div key={i} className="h-2" aria-hidden="true" />;
                  const isBoldHeading = /[A-Z]/.test(trimmed) && trimmed === trimmed.toUpperCase() && !/^\d+\./.test(trimmed);
                  let lineClass = '';
                  if (isBoldHeading) {
                    if (/IMPORTANT/i.test(trimmed)) {
                      lineClass = 'font-bold tracking-wide text-sky';
                    } else if (/JUDGING/i.test(trimmed)) {
                      lineClass = 'font-bold tracking-wide text-lime';
                    } else if (/ROCK THE STAGE|GIVE YOUR BEST/i.test(trimmed)) {
                      lineClass = 'pt-1 font-extrabold tracking-wider bg-gradient-to-r from-flame via-[#fde047] to-flame bg-clip-text text-transparent';
                    } else {
                      lineClass = 'font-bold tracking-wide text-white';
                    }
                  }
                  return (
                    <p key={i} className={lineClass}>
                      {trimmed}
                    </p>
                  );
                })}
              </div>
            ) : (
              <p className="mt-2 whitespace-pre-line text-white/80">
                The organizers will share the description for this event soon. Registration is already open.
              </p>
            )}
          </section>
          <section className="rounded-2xl border border-white/15 bg-white/10 p-6">
            <h2 className="text-xl font-bold">Rules</h2>
            {event.rules.length ? (
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-white/80">{event.rules.map((r, i) => <li key={i}>{r}</li>)}</ul>
            ) : (
              <p className="mt-2 text-white/80">The rules for this event are not published yet. The organizers will announce them before the event.</p>
            )}
          </section>
          <section className="rounded-2xl border border-white/15 bg-white/10 p-6">
            <h2 className="text-xl font-bold">{event.coordinators.length ? 'Event coordinators' : 'Who to ask'}</h2>
            <ul className="mt-3 grid gap-3 sm:grid-cols-2">
              {contacts.map((c) => (
                <li key={c.name} className="rounded-xl bg-white/10 p-3">
                  <p className="font-semibold">{c.name}</p>
                  <p className="text-sm text-white/65">{c.role}</p>
                  {c.phone && <a className="text-sky hover:underline" href={`tel:${c.phone.replace(/\s/g, '')}`}>{c.phone}</a>}
                </li>
              ))}
            </ul>
          </section>
        </div>

        <aside className="h-fit rounded-2xl bg-paper p-6 text-night lg:sticky lg:top-24">
          <h2 className="text-xl font-bold text-royal">Join this event</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div><dt className="text-slate-500">Date</dt><dd className="font-semibold">{config.dateLabel}</dd></div>
            <div><dt className="text-slate-500">Venue</dt><dd className="font-semibold">{config.venue}</dd></div>
            <div><dt className="text-slate-500">Online registration fee</dt>
              {fees.map(([who, amt]) => <dd key={who} className="font-semibold">{inr(amt)} <span className="font-normal text-slate-500">for {who}</span></dd>)}
            </div>
          </dl>
          <Link to={`/register?event=${event.slug}`} className="btn btn-primary mt-6 w-full">Register for {event.name.length > 22 ? 'this event' : event.name}</Link>
        </aside>
      </div>
    </PageShell>
  );
}
