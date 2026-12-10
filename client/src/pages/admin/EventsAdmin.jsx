import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { admin, ApiError } from '../../lib/api';
import { useAdmin } from './AdminLayout';
import { useToast } from '../../Toast';

const blank = { name: '', category: 'UG', description: '', rulesText: '', coordText: '', order: 0, isActive: true };

const toForm = (e) => ({
  name: e.name,
  category: e.category,
  description: e.description || '',
  rulesText: (e.rules || []).join('\n'),
  coordText: (e.coordinators || []).map((c) => [c.name, c.role || '', c.phone || ''].join(' | ')).join('\n'),
  order: e.order || 0,
  isActive: e.isActive,
});

const toBody = (f) => ({
  name: f.name.trim(),
  category: f.category,
  description: f.description.trim(),
  rules: f.rulesText.split('\n').map((s) => s.trim()).filter(Boolean),
  coordinators: f.coordText.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
    const [name, role = '', phone = ''] = l.split('|').map((s) => s.trim());
    return { name, role, phone };
  }),
  order: Number(f.order) || 0,
  isActive: f.isActive,
});

function Editor({ initial, onClose, onSaved, editing }) {
  const toast = useToast();
  const [f, setF] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  async function save(e) {
    e.preventDefault();
    setErr('');
    if (f.name.trim().length < 2) return setErr('Enter an event name.');
    setBusy(true);
    try {
      const body = toBody(f);
      if (editing) await admin.updateEvent(editing.id, body); else await admin.createEvent(body);
      toast(editing ? 'Event updated.' : 'Event added.');
      onSaved();
    } catch (e2) {
      setErr(e2 instanceof ApiError && e2.errors ? `${e2.message} ${Object.values(e2.errors).join(' ')}` : e2.message);
    } finally { setBusy(false); }
  }

  return (
    <div role="dialog" aria-modal="true" aria-label={editing ? `Edit ${editing.name}` : 'Add event'} className="fixed inset-0 z-[70] flex items-start justify-center overflow-auto bg-[#040611]/80 p-4 backdrop-blur-sm">
      <form onSubmit={save} noValidate className="my-6 w-full max-w-2xl space-y-4 rounded-3xl border border-cyan/25 bg-[#0B1024]/95 p-6 text-white shadow-2xl backdrop-blur-2xl">
        <h2 className="font-display text-xl font-bold">{editing ? `Edit ${editing.name}` : 'Add event'}</h2>
        <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
          <label className="block text-xs font-semibold uppercase tracking-wider text-softwhite">
            Event name
            <input className="admin-field mt-1.5" value={f.name} onChange={set('name')} />
          </label>
          <label className="block text-xs font-semibold uppercase tracking-wider text-softwhite">
            Open to
            <select className="admin-field mt-1.5" value={f.category} onChange={set('category')}>
              <option value="UG">UG students</option>
              <option value="PG">PG students</option>
              <option value="Common">UG and PG (common)</option>
            </select>
          </label>
        </div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-softwhite">
          Description <span className="font-normal normal-case text-mutedgrey">(shown on the website; leave empty until approved)</span>
          <textarea rows={3} className="admin-field mt-1.5" value={f.description} onChange={set('description')} />
        </label>
        <label className="block text-xs font-semibold uppercase tracking-wider text-softwhite">
          Rules <span className="font-normal normal-case text-mutedgrey">(one rule per line)</span>
          <textarea rows={4} className="admin-field mt-1.5" value={f.rulesText} onChange={set('rulesText')} />
        </label>
        <label className="block text-xs font-semibold uppercase tracking-wider text-softwhite">
          Event coordinators <span className="font-normal normal-case text-mutedgrey">(one per line: Name | Role | Phone)</span>
          <textarea rows={3} className="admin-field mt-1.5 font-mono text-sm" placeholder="Ms. A. Example | Student coordinator | 98765 43210" value={f.coordText} onChange={set('coordText')} />
        </label>
        <div className="flex flex-wrap items-center gap-6">
          <label className="text-xs font-semibold uppercase tracking-wider text-softwhite">
            Display order
            <input type="number" min="0" className="admin-field mt-1.5 !w-28" value={f.order} onChange={set('order')} />
          </label>
          <label className="flex items-center gap-2 text-sm font-medium text-softwhite">
            <input type="checkbox" checked={f.isActive} onChange={set('isActive')} className="h-4 w-4 rounded border-white/25 bg-midnight accent-cyan" />
            Open for registration and visible on the website
          </label>
        </div>
        {err && <p role="alert" className="rounded-xl border border-rose-500/40 bg-rose-950/60 p-3 text-sm font-medium text-rose-200">{err}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="btn-admin-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" disabled={busy} className="btn-primary !px-5 !py-2 text-xs">{busy ? 'Saving…' : 'Save event'}</button>
        </div>
      </form>
    </div>
  );
}

export default function EventsAdmin() {
  const { me } = useAdmin();
  const toast = useToast();
  const [events, setEvents] = useState(null);
  const [error, setError] = useState('');
  const [editor, setEditor] = useState(null);
  const canEdit = me.role === 'superadmin';

  const load = useCallback(() => { setError(''); admin.events().then((r) => setEvents(r.events)).catch((e) => setError(e.message)); }, []);
  useEffect(load, [load]);

  if (error) return <div role="alert" className="admin-panel border-rose-500/40 bg-rose-950/40 p-4 text-rose-200">{error} <button type="button" className="ml-2 text-cyan underline" onClick={load}>Try again</button></div>;
  if (!events) return <div role="status" className="admin-panel py-16 text-center text-sm text-softwhite/75">Loading events…</div>;

  return (
    <div className="space-y-5">
      <div className="admin-panel flex flex-wrap items-end justify-between gap-4 p-5">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-cyan">Symposium Portfolio</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-white">Event Management</h1>
          <p className="mt-0.5 text-sm text-softwhite/70">
            {canEdit ? 'Configure descriptions, rules, display order, and active status.' : 'Only a superadmin can add or edit events.'}
          </p>
        </div>
        {canEdit && (
          <button type="button" className="btn-primary !px-4 !py-2 text-xs" onClick={() => setEditor({ initial: blank })}>
            + Add event
          </button>
        )}
      </div>

      <div className="admin-table-wrap">
        <table className="w-full min-w-[720px] text-left text-sm">
          <caption className="sr-only">All events</caption>
          <thead className="border-b border-white/10 bg-[#080B1C]/70 text-xs uppercase tracking-wider text-mutedgrey">
            <tr>
              <th className="p-3.5">Event</th>
              <th className="p-3.5">Open to</th>
              <th className="p-3.5">Registrations</th>
              <th className="p-3.5">Details published</th>
              <th className="p-3.5">Status</th>
              <th className="p-3.5 text-right"><span className="sr-only">Actions</span>Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.06]">
            {events.map((e) => (
              <tr key={e.id} className="transition hover:bg-white/[0.03]">
                <td className="p-3.5 font-semibold text-white">{e.name}</td>
                <td className="p-3.5 text-softwhite/85">{e.category === 'Common' ? 'UG and PG' : e.category}</td>
                <td className="p-3.5">
                  <Link className="font-mono font-bold text-cyan hover:underline" to={`/admin/registrations?event=${e.id}`}>
                    {e.registrations}
                  </Link>
                </td>
                <td className="p-3.5 text-mutedgrey">{e.description ? 'Description' : 'No description'}, {e.rules.length ? `${e.rules.length} rules` : 'no rules'}</td>
                <td className="p-3.5">
                  <span className={`badge ${e.isActive ? 'border border-emerald-400/35 bg-emerald-500/15 text-emerald-300' : 'border border-white/15 bg-white/5 text-mutedgrey'}`}>
                    {e.isActive ? 'Open' : 'Closed'}
                  </span>
                </td>
                <td className="p-3.5">
                  <div className="flex flex-wrap justify-end gap-2">
                    <button type="button" className="btn-admin-ghost" onClick={() => admin.download('/admin/export', { format: 'xlsx', event: e.id }).catch((x) => toast(x.message, 'error'))}>
                      Download list
                    </button>
                    {canEdit && (
                      <button type="button" className="btn-admin-ghost" onClick={() => setEditor({ initial: toForm(e), editing: e })}>
                        Edit
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editor && <Editor {...editor} onClose={() => setEditor(null)} onSaved={() => { setEditor(null); load(); }} />}
    </div>
  );
}
