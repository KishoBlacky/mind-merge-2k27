import { useEffect, useState } from 'react';

const DAY = 86400000;

function parts(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}

export default function Countdown({ target }) {
  const t = new Date(target).getTime();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const diff = t - now;

  if (diff <= 0) {
    return (
      <p className="rounded-xl bg-night px-4 py-3 text-center font-semibold text-lime">
        {now < t + DAY ? 'Mind Merge 2K27 is happening today.' : 'Mind Merge 2K27 has concluded. Thank you for joining us.'}
      </p>
    );
  }
  const p = parts(diff);
  const cells = [['Days', p.d], ['Hours', p.h], ['Minutes', p.m], ['Seconds', p.s]];
  return (
    <div role="timer" aria-label={`${p.d} days, ${p.h} hours, ${p.m} minutes to go`} className="grid grid-cols-4 gap-2">
      {cells.map(([label, v]) => (
        <div key={label} className="rounded-xl bg-night px-1 py-3 text-center text-white">
          <div className="font-mono text-2xl font-bold tabular-nums sm:text-3xl">{String(v).padStart(2, '0')}</div>
          <div className="mt-0.5 text-[11px] text-white/70">{label}</div>
        </div>
      ))}
    </div>
  );
}
