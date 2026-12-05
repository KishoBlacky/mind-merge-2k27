import { motion } from 'framer-motion';

export function PageShell({ children, className = '' }) {
  return (
    <motion.main
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={`mx-auto max-w-6xl px-4 pb-4 pt-8 sm:px-6 ${className}`}
    >
      {children}
    </motion.main>
  );
}

export function Spinner({ label = 'Loading' }) {
  return (
    <div role="status" className="flex items-center justify-center gap-3 py-16 text-white/80">
      <span className="h-6 w-6 animate-spin rounded-full border-2 border-white/30 border-t-white" />
      <span>{label}…</span>
    </div>
  );
}

export function ErrorBox({ message, onRetry }) {
  return (
    <div role="alert" className="mx-auto my-10 max-w-lg rounded-2xl border border-red-300/40 bg-red-500/15 p-6 text-center">
      <p className="font-semibold">We couldn't load this page.</p>
      <p className="mt-1 text-sm text-white/80">{message}</p>
      {onRetry && <button type="button" onClick={onRetry} className="btn btn-primary btn-sm mt-4">Try again</button>}
    </div>
  );
}

export function Gate({ children }) {
  // Shows loading/error state of the shared config + events fetch.
  return children;
}
