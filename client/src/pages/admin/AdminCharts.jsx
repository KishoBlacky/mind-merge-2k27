import { useId, useState } from 'react';

/**
 * Interactive SVG Area + Bar analytics chart with hover tooltips (no external chart library needed).
 * Supports daily counts/revenue and cumulative growth curves.
 */
export function TrendAreaChart({
  title,
  subtitle,
  series = [],
  valueFormatter = (v) => String(v),
  accentHex = '#20D9FF',
  secondaryHex = '#397BFF',
  rightSlot = null,
}) {
  const gradId = useId().replace(/:/g, '');
  const [hoverIdx, setHoverIdx] = useState(null);

  const safe = series.length > 0 ? series : [{ label: 'Today', value: 0, cumulative: 0 }];
  const maxVal = Math.max(1, ...safe.map((d) => d.value));

  const W = 540;
  const H = 190;
  const padX = 22;
  const padTop = 18;
  const padBottom = 26;
  const innerW = W - padX * 2;
  const innerH = H - padTop - padBottom;

  const pts = safe.map((d, i) => {
    const x = safe.length === 1 ? padX + innerW / 2 : padX + (i / (safe.length - 1)) * innerW;
    const y = padTop + innerH - (d.value / maxVal) * innerH;
    return { x, y, ...d };
  });

  const linePath = pts
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath =
    pts.length > 0
      ? `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} Z`
      : '';

  const active = hoverIdx !== null && pts[hoverIdx] ? pts[hoverIdx] : pts[pts.length - 1];

  return (
    <div className="admin-panel flex flex-col justify-between p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-base font-bold text-white">{title}</h3>
          {subtitle && <p className="mt-0.5 text-xs text-mutedgrey">{subtitle}</p>}
        </div>
        {rightSlot}
      </div>

      {/* Live readout strip */}
      <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2 rounded-xl border border-white/10 bg-[#080B1C]/65 px-3.5 py-2 text-xs">
        <span className="font-mono text-[11px] uppercase tracking-wider text-mutedgrey">
          {active.label}
        </span>
        <div className="flex items-center gap-3">
          <span className="font-mono font-bold text-white">
            {valueFormatter(active.value)}
          </span>
          {active.cumulative !== undefined && (
            <span className="text-[11px] text-cyan">
              Total: <strong className="font-mono">{valueFormatter(active.cumulative)}</strong>
            </span>
          )}
        </div>
      </div>

      <div className="relative mt-3">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-44 w-full overflow-visible" role="img" aria-label={title}>
          <defs>
            <linearGradient id={`area-${gradId}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={accentHex} stopOpacity="0.38" />
              <stop offset="100%" stopColor={secondaryHex} stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Subtle horizontal gridlines */}
          {[0, 0.33, 0.66, 1].map((f, idx) => {
            const gy = padTop + innerH * f;
            return (
              <line
                key={idx}
                x1={padX}
                x2={W - padX}
                y1={gy}
                y2={gy}
                stroke="rgba(220,227,245,0.08)"
                strokeDasharray="4 4"
              />
            );
          })}

          {areaPath && <path d={areaPath} fill={`url(#area-${gradId})`} />}
          {linePath && (
            <path
              d={linePath}
              fill="none"
              stroke={accentHex}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {pts.map((p, i) => {
            const isHover = hoverIdx === i;
            return (
              <g key={p.label + i}>
                <rect
                  x={p.x - Math.max(12, innerW / Math.max(2, pts.length) / 2)}
                  y={padTop}
                  width={Math.max(24, innerW / Math.max(1, pts.length))}
                  height={innerH + 10}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setHoverIdx(i)}
                  onMouseLeave={() => setHoverIdx(null)}
                />
                {isHover && (
                  <line
                    x1={p.x}
                    x2={p.x}
                    y1={padTop}
                    y2={padTop + innerH}
                    stroke={accentHex}
                    strokeOpacity="0.35"
                    strokeDasharray="3 3"
                  />
                )}
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={isHover ? 5.5 : 3.5}
                  fill={isHover ? '#FFFFFF' : accentHex}
                  stroke="#080B1C"
                  strokeWidth="2"
                />
                {(pts.length <= 7 || i === 0 || i === pts.length - 1 || i % Math.ceil(pts.length / 5) === 0) && (
                  <text
                    x={p.x}
                    y={H - 6}
                    textAnchor="middle"
                    fill="rgba(146,155,181,0.85)"
                    fontSize="10"
                    fontFamily="Space Mono, monospace"
                  >
                    {p.shortLabel || p.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

/**
 * Interactive multi-segment SVG Donut comparison chart with legend & center readout.
 */
export function SegmentedDonutCard({ title, subtitle, segments = [], centerLabel = 'Total', centerValue }) {
  const [hovered, setHovered] = useState(null);
  const total = segments.reduce((sum, s) => sum + (s.value || 0), 0);
  const displayTotal = centerValue !== undefined ? centerValue : total;

  const r = 52;
  const C = 2 * Math.PI * r;
  let offsetAcc = 0;

  return (
    <div className="admin-panel flex flex-col justify-between p-5">
      <div>
        <h3 className="font-display text-base font-bold text-white">{title}</h3>
        {subtitle && <p className="mt-0.5 text-xs text-mutedgrey">{subtitle}</p>}
      </div>

      <div className="mt-4 flex flex-col items-center gap-5 sm:flex-row">
        <div className="relative h-36 w-36 shrink-0">
          <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90" role="img" aria-label={title}>
            <circle cx="70" cy="70" r={r} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="16" />
            {total > 0 &&
              segments.map((seg, idx) => {
                const len = (seg.value / total) * C;
                const dashArray = `${Math.max(0, len - 2)} ${C}`;
                const dashOffset = -offsetAcc;
                offsetAcc += len;
                const isActive = hovered === idx;
                return (
                  <circle
                    key={seg.label}
                    cx="70"
                    cy="70"
                    r={r}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth={isActive ? 19 : 16}
                    strokeDasharray={dashArray}
                    strokeDashoffset={dashOffset}
                    strokeLinecap="round"
                    className="cursor-pointer transition-all duration-200"
                    style={{ opacity: hovered === null || isActive ? 1 : 0.45 }}
                    onMouseEnter={() => setHovered(idx)}
                    onMouseLeave={() => setHovered(null)}
                  />
                );
              })}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="font-mono text-[10px] uppercase tracking-wider text-mutedgrey">
              {hovered !== null ? segments[hovered].label : centerLabel}
            </span>
            <span className="mt-0.5 font-display text-xl font-extrabold tabular-nums text-white">
              {hovered !== null ? segments[hovered].value : displayTotal}
            </span>
          </div>
        </div>

        <ul className="w-full flex-1 space-y-2.5 text-xs">
          {segments.map((seg, idx) => {
            const pct = total > 0 ? Math.round((seg.value / total) * 100) : 0;
            const isActive = hovered === idx;
            return (
              <li
                key={seg.label}
                onMouseEnter={() => setHovered(idx)}
                onMouseLeave={() => setHovered(null)}
                className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 transition ${
                  isActive
                    ? 'border-cyan/40 bg-white/[0.08]'
                    : 'border-white/10 bg-[#080B1C]/55 hover:border-white/20'
                }`}
              >
                <span className="flex items-center gap-2 text-softwhite">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: seg.color }} />
                  <span className="font-medium">{seg.label}</span>
                </span>
                <span className="font-mono font-bold tabular-nums text-white">
                  {seg.displayValue ?? seg.value}{' '}
                  <span className="font-normal text-mutedgrey">({pct}%)</span>
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
