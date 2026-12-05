import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useData } from '../DataContext';
import Countdown from '../components/Countdown';
import { accent } from '../components/EventCard';
import { Spinner, ErrorBox } from '../components/ui';
import { inr } from '../lib/format';

const ease = [0.22, 1, 0.36, 1];

export default function Home() {
  const { config, events, loading, error, reload } = useData();
  if (loading) return <Spinner />;
  if (error || !config) return <ErrorBox message={error} onRetry={reload} />;

  const tracks = [
    ['UG', 'UG events', 'for undergraduate students'],
    ['PG', 'PG events', 'for postgraduate students'],
    ['Common', 'Common events', 'open to both'],
  ];

  return (
    <>
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-10 pt-8 sm:px-6 lg:grid-cols-[1.2fr_0.8fr] lg:pt-14">
        <div>
          <div className="flex items-center gap-4 sm:gap-5">
            <img src="/nec-logo.png" alt="Nandha Engineering College logo" width="111" height="72" className="h-14 w-auto shrink-0 sm:h-[4.5rem]" />
            <div>
              <p className="text-2xl font-extrabold leading-tight text-white sm:text-3xl">{config.college.name}</p>
              <p className="mt-1 text-lg font-bold text-white/90 sm:text-xl">{config.department.name}, {config.college.place}</p>
            </div>
          </div>

          <h1 aria-label="Mind Merge 2K27" className="mt-4 select-none">
            <motion.img
              src="/logo.png"
              alt=""
              width="1000"
              height="795"
              fetchpriority="high"
              initial={{ opacity: 0, scale: 0.85, y: 24 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.9, ease }}
              className="h-auto w-[min(88vw,480px)] drop-shadow-[0_12px_40px_rgba(247,147,30,0.35)]"
            />
          </h1>

          <p className="mt-6 text-xl font-medium text-sky sm:text-2xl">{config.subtitle}</p>
          <p className="text-white/75">{config.audience}</p>
          <p className="mt-4 whitespace-pre-line font-mono text-base text-white/90">
            Think Together{'\n'}Lead Tomorrow – 2027
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/register" className="btn btn-primary text-lg">Register now</Link>
            <Link to="/events" className="btn btn-ghost text-lg">Explore events</Link>
          </div>
        </div>

        {/* Ticket */}
        <motion.aside
          initial={{ opacity: 0, y: 30, rotate: 2 }}
          animate={{ opacity: 1, y: 0, rotate: 0 }}
          transition={{ delay: 0.5, duration: 0.7, ease }}
          aria-label="Event details"
          className="relative mx-auto w-full max-w-md text-night shadow-ticket"
        >
          <div className="rounded-t-3xl bg-paper p-6 pb-5">
            <p className="text-sm font-semibold text-royal">{config.dateLabel.split(',')[0]}</p>
            <p className="text-7xl font-extrabold leading-none text-royal">21<span className="ml-2 text-3xl text-flame">Jan 2027</span></p>
            <dl className="mt-5 space-y-3">
              <div>
                <dt className="text-sm text-slate-500">Venue</dt>
                <dd className="text-lg font-semibold">{config.venue}</dd>
              </div>
              <div>
                <dt className="text-sm text-slate-500">Registration opens</dt>
                <dd className="text-lg font-semibold">{config.registrationTime}</dd>
              </div>
            </dl>
          </div>
          <div className="relative h-0 border-t-2 border-dashed border-slate-300 bg-paper" aria-hidden="true">
            <span className="absolute -left-4 -top-4 h-8 w-8 rounded-full bg-[#2f34a0]" />
            <span className="absolute -right-4 -top-4 h-8 w-8 rounded-full bg-[#2f34a0]" />
          </div>
          <div className="rounded-b-3xl bg-paper p-6 pt-5">
            <p className="mb-2 text-sm font-semibold text-slate-600">Starts in</p>
            <Countdown target={config.startsAt} />
          </div>
        </motion.aside>
      </section>

      {/* Tracks */}
      <section className="mx-auto mt-16 max-w-6xl px-4 sm:px-6">
        <h2 className="text-3xl font-bold sm:text-4xl">Nine events, three tracks</h2>
        <p className="mt-2 max-w-xl text-white/75">Pick events from your own track or the common one. You can register for more than one.</p>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {tracks.map(([cat, title, sub]) => (
            <div key={cat} className="rounded-2xl border border-white/15 bg-white/10 p-6 backdrop-blur-sm">
              <div className={`h-1.5 w-14 rounded-full ${accent[cat].bar}`} />
              <h3 className="mt-4 text-xl font-bold">{title}</h3>
              <p className="text-sm text-white/65">{sub}</p>
              <ul className="mt-4 space-y-2">
                {events.filter((e) => e.category === cat).map((e) => (
                  <li key={e.id}>
                    <Link to={`/events/${e.slug}`} className="block rounded-lg px-3 py-2 text-white/90 transition hover:bg-white/10 hover:text-white">{e.name}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* Fees */}
      <section className="mx-auto mt-20 max-w-6xl px-4 sm:px-6">
        <div className="grid gap-8 rounded-3xl bg-paper p-6 text-night sm:p-10 lg:grid-cols-[1fr_1.2fr]">
          <div>
            <h2 className="text-3xl font-bold text-royal">Register online, pay less</h2>
            <p className="mt-3 text-slate-600">
              Online registration is {inr(config.fees.onSpot.UG - config.fees.online.UG)} cheaper than registering at the venue.
            </p>
            <p className="mt-6 font-semibold">{config.perks.join(', ')} will be provided.</p>
            <p className="mt-1 font-semibold text-flame-600">Participate and win {config.prizes.toLowerCase()}.</p>
          </div>
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <table className="w-full text-left">
              <caption className="sr-only">Registration fees</caption>
              <thead className="bg-royal text-white">
                <tr><th className="p-4 font-semibold">Registration</th><th className="p-4 font-semibold">UG students</th><th className="p-4 font-semibold">PG students</th></tr>
              </thead>
              <tbody>
                <tr className="border-b border-slate-200">
                  <th scope="row" className="p-4 font-semibold">Online</th>
                  <td className="p-4 text-2xl font-extrabold text-royal">{inr(config.fees.online.UG)}</td>
                  <td className="p-4 text-2xl font-extrabold text-royal">{inr(config.fees.online.PG)}</td>
                </tr>
                <tr>
                  <th scope="row" className="p-4 font-semibold text-slate-600">On-spot</th>
                  <td className="p-4 text-xl font-bold text-slate-600">{inr(config.fees.onSpot.UG)}</td>
                  <td className="p-4 text-xl font-bold text-slate-600">{inr(config.fees.onSpot.PG)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="mx-auto mt-20 max-w-6xl px-4 text-center sm:px-6">
        <h2 className="text-3xl font-bold sm:text-4xl">Your seat is one form away</h2>
        <p className="mx-auto mt-2 max-w-md text-white/75">Registration takes about two minutes. Your confirmation arrives by email.</p>
        <Link to="/register" className="btn btn-primary mt-6 text-lg">Register now</Link>
      </section>
    </>
  );
}
