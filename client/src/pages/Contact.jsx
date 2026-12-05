import { useData } from '../DataContext';
import { PageShell, Spinner, ErrorBox } from '../components/ui';

const tel = (p) => `tel:+91${p.replace(/\s/g, '')}`;

function Person({ p }) {
  return (
    <li className="rounded-xl bg-white/10 p-4">
      <p className="font-semibold">{p.name}</p>
      <p className="text-sm text-white/65">{p.role}</p>
      {p.phone && <a href={tel(p.phone)} className="mt-1 inline-block text-lg font-medium text-sky hover:underline">{p.phone}</a>}
    </li>
  );
}

export default function Contact() {
  const { config, loading, error, reload } = useData();
  if (loading) return <Spinner />;
  if (error || !config) return <ErrorBox message={error} onRetry={reload} />;
  const { contacts } = config;

  return (
    <PageShell>
      <h1 className="text-4xl font-extrabold sm:text-5xl">Contact us</h1>
      <p className="mt-3 max-w-xl text-white/80">Call the student coordinators for registration help, or the convenors for anything about the events.</p>

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <section>
          <h2 className="mb-3 text-xl font-bold">Student coordinators</h2>
          <ul className="grid gap-3 sm:grid-cols-2">{contacts.studentCoordinators.map((p) => <Person key={p.name} p={p} />)}</ul>
        </section>
        <section>
          <h2 className="mb-3 text-xl font-bold">Convenors</h2>
          <ul className="grid gap-3 sm:grid-cols-2">{contacts.convenors.map((p) => <Person key={p.name} p={p} />)}</ul>
          <h2 className="mb-3 mt-8 text-xl font-bold">Head and Principal</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            <Person p={contacts.head} />
            <Person p={contacts.principal} />
          </ul>
        </section>
      </div>

      <section className="mt-10 rounded-2xl bg-paper p-6 text-night">
        <h2 className="text-xl font-bold text-royal">Find us</h2>
        <p className="mt-2 font-semibold">{config.venue}</p>
        <p>{config.college.name}, {config.college.place}</p>
        <a href={config.college.website} target="_blank" rel="noreferrer" className="mt-2 inline-block font-semibold text-royal underline-offset-4 hover:underline">{config.college.websiteLabel}</a>
      </section>
    </PageShell>
  );
}
