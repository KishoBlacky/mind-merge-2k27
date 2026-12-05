import { Link } from 'react-router-dom';
import { useData } from '../DataContext';
import { PageShell, Spinner, ErrorBox } from '../components/ui';

export default function About() {
  const { config, events, loading, error, reload } = useData();
  if (loading) return <Spinner />;
  if (error || !config) return <ErrorBox message={error} onRetry={reload} />;
  const { contacts } = config;

  return (
    <PageShell>
      <h1 className="text-4xl font-extrabold sm:text-5xl">About Mind Merge 2K27</h1>
      <p className="mt-4 max-w-2xl text-lg text-white/80">
        Mind Merge is a {config.subtitle.toLowerCase()} {config.audience.toLowerCase()}, hosted by {config.department.name} at {config.college.name}, {config.college.place}.
        Its theme for 2027 is “{config.tagline.replace(' – 2027', '')}”.
      </p>

      <div className="mt-10 grid gap-5 md:grid-cols-3">
        <div className="rounded-2xl border border-white/15 bg-white/10 p-6">
          <h2 className="text-xl font-bold">When and where</h2>
          <p className="mt-2 text-white/80">{config.dateLabel}</p>
          <p className="text-white/80">{config.venue}</p>
          <p className="text-white/80">Registration desk opens at {config.registrationTime}</p>
        </div>
        <div className="rounded-2xl border border-white/15 bg-white/10 p-6">
          <h2 className="text-xl font-bold">What you get</h2>
          <ul className="mt-2 space-y-1 text-white/80">
            {config.perks.map((p) => <li key={p}>{p}</li>)}
            <li>A chance to win {config.prizes.toLowerCase()}</li>
          </ul>
        </div>
        <div className="rounded-2xl border border-white/15 bg-white/10 p-6">
          <h2 className="text-xl font-bold">The events</h2>
          <p className="mt-2 text-white/80">
            {events.filter((e) => e.category === 'UG').length} for UG, {events.filter((e) => e.category === 'PG').length} for PG and {events.filter((e) => e.category === 'Common').length} common events for everyone.
          </p>
          <Link to="/events" className="mt-3 inline-block font-semibold text-sky hover:underline">See all events</Link>
        </div>
      </div>

      <section className="mt-14">
        <h2 className="text-2xl font-bold">The institution</h2>
        <p className="mt-3 max-w-3xl text-white/80">
          {config.college.name} is {config.college.affiliation.charAt(0).toLowerCase() + config.college.affiliation.slice(1)}. The college is celebrating 25 years of excellence under the line “{config.college.motto}”.
        </p>
      </section>

      <section className="mt-12">
        <h2 className="text-2xl font-bold">Leadership and organizers</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[contacts.principal, contacts.head, ...contacts.convenors].map((p) => (
            <div key={p.name} className="rounded-xl bg-white/10 p-4">
              <p className="font-semibold">{p.name}</p>
              <p className="text-sm text-white/70">{p.role}</p>
            </div>
          ))}
        </div>
      </section>
    </PageShell>
  );
}
