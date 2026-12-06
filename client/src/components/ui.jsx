export function PageShell({ eyebrow, title, lead, right, children }) {
  return (
    <main className="relative z-10 mx-auto max-w-6xl px-4 pb-20 pt-10 sm:px-6 sm:pt-14">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-6 border-b border-white/10 pb-8">
        <div className="max-w-2xl">
          {eyebrow && (
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan/30 bg-cyan/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-cyan">
              <span className="h-1.5 w-1.5 rounded-full bg-cyan" />
              {eyebrow}
            </div>
          )}
          <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-white sm:text-5xl">
            {title}
          </h1>
          {lead && <p className="mt-3 text-base leading-relaxed text-softwhite/80 sm:text-lg">{lead}</p>}
        </div>
        {right}
      </div>
      {children}
    </main>
  );
}

export function Spinner({ label = 'Loading…' }) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-20 text-center">
      <div className="relative h-12 w-12" aria-hidden="true">
        <span className="absolute inset-0 animate-spin rounded-full border-2 border-electric/25 border-t-cyan" />
        <span
          className="absolute inset-2 animate-spin rounded-full border-2 border-neon/25 border-b-vibrant"
          style={{ animationDirection: 'reverse', animationDuration: '1.2s' }}
        />
      </div>
      <span className="text-sm font-medium tracking-wide text-softwhite/80">{label}</span>
    </div>
  );
}

export function ErrorBox({ message, onRetry }) {
  return (
    <div role="alert" className="mx-auto max-w-lg rounded-2xl border border-rose-500/40 bg-rose-950/50 p-6 text-rose-100 backdrop-blur-md">
      <div className="font-display text-base font-bold text-white">Couldn’t load page data</div>
      <p className="mt-1 text-sm text-rose-200/90">{message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn-primary mt-4 px-4 py-2 text-xs">
          Try again
        </button>
      )}
    </div>
  );
}

export function Gate({ loading, error, onRetry, children }) {
  if (loading) return <Spinner />;
  if (error) return <ErrorBox message={error} onRetry={onRetry} />;
  return children;
}
