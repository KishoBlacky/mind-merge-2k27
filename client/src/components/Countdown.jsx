import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

function parts(ms) {
  if (ms <= 0) return { days: 0, hours: 0, minutes: 0, seconds: 0 };
  const s = Math.floor(ms / 1000);
  return {
    days: Math.floor(s / 86400),
    hours: Math.floor((s % 86400) / 3600),
    minutes: Math.floor((s % 3600) / 60),
    seconds: s % 60,
  };
}

const UNITS = [
  { key: 'days', label: 'Days', accent: 'from-electric/25 to-electric/5 border-electric/35 text-cyan' },
  { key: 'hours', label: 'Hours', accent: 'from-neon/25 to-neon/5 border-neon/35 text-white' },
  { key: 'minutes', label: 'Minutes', accent: 'from-cyan/20 to-electric/5 border-cyan/35 text-white' },
  { key: 'seconds', label: 'Seconds', accent: 'from-vibrant/25 to-vibrant/5 border-vibrant/40 text-vibrant' },
];

export default function Countdown({ target }) {
  const [left, setLeft] = useState(() => Math.max(0, new Date(target).getTime() - Date.now()));

  useEffect(() => {
    const end = new Date(target).getTime();
    const tick = () => setLeft(Math.max(0, end - Date.now()));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [target]);

  const p = parts(left);

  if (left === 0) {
    return (
      <div className="inline-flex items-center gap-2.5 rounded-full border border-vibrant/40 bg-vibrant/15 px-4 py-2 text-sm font-semibold text-vibrant shadow-[0_0_24px_rgba(255,138,0,0.2)]">
        <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-vibrant" />
        Symposium Day is Live!
      </div>
    );
  }

  return (
    <div className="grid grid-cols-4 gap-1.5 sm:gap-3">
      {UNITS.map((unit) => {
        const value = String(p[unit.key]).padStart(2, '0');
        return (
          <div
            key={unit.key}
            className={`relative overflow-hidden rounded-2xl border bg-gradient-to-b px-1.5 py-3 text-center backdrop-blur-md sm:px-3 sm:py-3.5 ${unit.accent}`}
          >
            <div className="relative h-8 overflow-hidden sm:h-10">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.div
                  key={value}
                  initial={{ y: -10, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: 10, opacity: 0 }}
                  transition={{ duration: 0.2, ease: 'easeOut' }}
                  className="font-mono text-2xl font-bold leading-8 tracking-tight tabular-nums sm:text-3xl sm:leading-10"
                >
                  {value}
                </motion.div>
              </AnimatePresence>
            </div>
            <div className="mt-1 text-[9px] font-semibold uppercase tracking-[0.06em] text-mutedgrey sm:text-[10px] sm:tracking-[0.16em]">
              {unit.label}
            </div>
          </div>
        );
      })}
    </div>
  );
}
