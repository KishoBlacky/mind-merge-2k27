import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { categoryLabel } from '../lib/format';

export const accent = {
  UG: { bar: 'bg-flame', pill: 'bg-flame text-night' },
  PG: { bar: 'bg-sky', pill: 'bg-sky text-night' },
  Common: { bar: 'bg-lime', pill: 'bg-lime text-night' },
};

export default function EventCard({ event }) {
  const a = accent[event.category];
  return (
    <motion.article
      whileHover={{ y: -6 }}
      transition={{ type: 'spring', stiffness: 300, damping: 22 }}
      className="relative flex h-full flex-col overflow-hidden rounded-2xl border border-white/15 bg-white/10 backdrop-blur-sm"
    >
      <span className={`absolute inset-y-0 left-0 w-1.5 ${a.bar}`} aria-hidden="true" />
      <div className="flex flex-1 flex-col p-6 pl-7">
        <span className={`badge self-start ${a.pill}`}>{categoryLabel(event.category)}</span>
        <h3 className="mt-3 text-xl font-bold leading-snug">
          <Link to={`/events/${event.slug}`} className="hover:underline">{event.name}</Link>
        </h3>
        <p className="mt-2 flex-1 text-sm leading-relaxed text-white/75">
          {event.description ? event.description.slice(0, 140) + (event.description.length > 140 ? '…' : '') : 'The organizers will share the description and rules for this event.'}
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link to={`/register?event=${event.slug}`} className="btn btn-primary btn-sm">Register for this event</Link>
          <Link to={`/events/${event.slug}`} className="btn btn-ghost btn-sm">Details</Link>
        </div>
      </div>
    </motion.article>
  );
}
