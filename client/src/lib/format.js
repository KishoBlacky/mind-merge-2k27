export const inr = (n) => `₹${Number(n).toLocaleString('en-IN')}`;
export const fmtDate = (d) =>
  d ? new Date(d).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';
export const statusLabel = (s) => ({ registered: 'Registered', attended: 'Attended', completed: 'Completed', not_completed: 'Not completed' }[s] || s);
export const categoryLabel = (c) => ({ UG: 'UG event', PG: 'PG event', Common: 'Open to UG and PG' }[c] || c);
