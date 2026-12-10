export const PAY_BADGE = {
  APPROVED: 'border border-emerald-400/35 bg-emerald-500/15 text-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.16)]',
  verified: 'border border-emerald-400/35 bg-emerald-500/15 text-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.16)]',
  REJECTED: 'border border-rose-400/35 bg-rose-500/15 text-rose-300',
  rejected: 'border border-rose-400/35 bg-rose-500/15 text-rose-300',
  'MANUAL REVIEW': 'border border-amber-400/40 bg-amber-500/15 text-amber-300 shadow-[0_0_12px_rgba(245,158,11,0.15)]',
  pending: 'border border-amber-400/40 bg-amber-500/15 text-amber-300',
};

export const PAY_LABEL = {
  APPROVED: 'APPROVED',
  verified: 'APPROVED',
  REJECTED: 'REJECTED',
  rejected: 'REJECTED',
  'MANUAL REVIEW': 'MANUAL REVIEW',
  pending: 'MANUAL REVIEW',
};

export const TX_BADGE = {
  SUCCESS: 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300',
  FAILED: 'border-rose-400/35 bg-rose-500/15 text-rose-300',
  INVALID: 'border-rose-400/35 bg-rose-500/15 text-rose-300',
  AMOUNT_MISMATCH: 'border-rose-400/35 bg-rose-500/15 text-rose-300',
  UNVERIFIED: 'border-white/15 bg-white/5 text-mutedgrey',
};

export const EMAIL_BADGE = {
  sent: 'border border-emerald-400/30 bg-emerald-500/15 text-emerald-300',
  failed: 'border border-rose-400/35 bg-rose-500/15 text-rose-300',
  sending: 'border border-cyan/35 bg-cyan/15 text-cyan',
  pending: 'border border-amber-400/35 bg-amber-500/15 text-amber-300',
};

export const EMAIL_TEXT_TONE = {
  sent: 'text-emerald-300',
  failed: 'text-rose-300',
  sending: 'text-cyan',
  pending: 'text-mutedgrey',
};

export function AdminBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-midnight">
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 80% 55% at 20% -5%, rgba(57, 123, 255, 0.22), transparent 68%), radial-gradient(ellipse 65% 50% at 88% 18%, rgba(139, 92, 246, 0.18), transparent 64%), radial-gradient(ellipse 60% 45% at 50% 95%, rgba(255, 138, 0, 0.10), transparent 70%), linear-gradient(180deg, #080B1C 0%, #0D122A 55%, #080B1C 100%)',
        }}
      />
      <div
        className="absolute inset-0 opacity-[0.045]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(220,227,245,0.5) 1px, transparent 1px), linear-gradient(to bottom, rgba(220,227,245,0.5) 1px, transparent 1px)',
          backgroundSize: '56px 56px',
        }}
      />
    </div>
  );
}

const ICONS = {
  dashboard: (
    <path d="M3 13h8V3H3v10Zm0 8h8v-6H3v6Zm10 0h8V11h-8v10Zm0-18v6h8V3h-8Z" />
  ),
  registrations: (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </>
  ),
  payments: (
    <>
      <rect x="2" y="5" width="20" height="14" rx="2" />
      <line x1="2" y1="10" x2="22" y2="10" />
    </>
  ),
  approved: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
  rejected: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m15 9-6 6M9 9l6 6" />
    </>
  ),
  events: (
    <>
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </>
  ),
  emails: (
    <>
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
    </>
  ),
  reports: (
    <>
      <path d="M3 3v18h18" />
      <path d="m19 9-5 5-4-4-3 3" />
    </>
  ),
  certificates: (
    <>
      <circle cx="12" cy="8" r="6" />
      <path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11" />
    </>
  ),
  settings: (
    <>
      <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  collapse: <path d="M15 18l-6-6 6-6" />,
  expand: <path d="m9 18 6-6-6-6" />,
  menu: (
    <>
      <line x1="3" y1="6" x2="21" y2="6" />
      <line x1="3" y1="12" x2="21" y2="12" />
      <line x1="3" y1="18" x2="21" y2="18" />
    </>
  ),
  close: <path d="M18 6 6 18M6 6l12 12" />,
  external: (
    <>
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
      <polyline points="15 3 21 3 21 9" />
      <line x1="10" y1="14" x2="21" y2="3" />
    </>
  ),
  logout: (
    <>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </>
  ),
};

export function AdminIcon({ name, className = 'h-[18px] w-[18px]' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      {ICONS[name] || ICONS.dashboard}
    </svg>
  );
}
