import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { admin } from '../../lib/api';
import { ApiError } from '../../lib/api';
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
    <div role="dialog" aria-modal="true" aria-label={editing ? `Edit ${editing.name}` : 'Add event'} className="fixed inset-0 z-[70] flex items-start justify-center overflow-auto bg-slate-900/60 p-4">
      <form onSubmit={save} noValidate className="my-6 w-full max-w-2xl space-y-4 rounded-2xl bg-white p-6 shadow-2xl">
        <h2 className="text-xl font-bold">{editing ? `Edit ${editing.name}` : 'Add event'}</h2>
        <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
          <label className="block text-sm font-semibold">Event name<input className="light-field mt-1" value={f.name} onChange={set('name')} /></label>
          <label className="block text-sm font-semibold">Open to
            <select className="light-field mt-1" value={f.category} onChange={set('category')}><option value="UG">UG students</option><option value="PG">PG students</option><option value="Common">UG and PG (common)</option></select>
          </label>
        </div>
        <label className="block text-sm font-semibold">Description <span className="font-normal text-slate-500">(shown on the website; leave empty until approved)</span>
          <textarea rows={3} className="light-field mt-1" value={f.description} onChange={set('description')} />
        </label>
        <label className="block text-sm font-semibold">Rules <span className="font-normal text-slate-500">(one rule per line)</span>
          <textarea rows={4} className="light-field mt-1" value={f.rulesText} onChange={set('rulesText')} />
        </label>
        <label className="block text-sm font-semibold">Event coordinators <span className="font-normal text-slate-500">(one per line: Name | Role | Phone)</span>
          <textarea rows={3} className="light-field mt-1 font-mono text-sm" placeholder="Ms. A. Example | Student coordinator | 98765 43210" value={f.coordText} onChange={set('coordText')} />
        </label>
        <div className="flex flex-wrap items-center gap-6">
          <label className="text-sm font-semibold">Display order<input type="number" min="0" className="light-field mt-1 !w-28" value={f.order} onChange={set('order')} /></label>
          <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={f.isActive} onChange={set('isActive')} /> Open for registration and visible on the website</label>
        </div>
        {err && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm font-medium text-red-700">{err}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-outline-dark" onClick={onClose}>Cancel</button>
          <button type="submit" disabled={busy} className="btn btn-dark">{busy ? 'Saving…' : 'Save event'}</button>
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

  if (error) return <div role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">{error} <button type="button" className="underline" onClick={load}>Try again</button></div>;
  if (!events) return <p role="status" className="py-10 text-slate-500">Loading events…</p>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Events</h1>
          <p className="text-sm text-slate-500">{canEdit ? 'Add descriptions, rules and coordinators once the organizers approve them.' : 'Only a superadmin can add or edit events.'}</p>
        </div>
        {canEdit && <button type="button" className="btn btn-dark btn-sm" onClick={() => setEditor({ initial: blank })}>Add event</button>}
      </div>
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full min-w-[720px] text-left text-sm">
          <caption className="sr-only">All events</caption>
          <thead className="bg-slate-50 text-slate-600"><tr><th className="p-3">Event</th><th className="p-3">Open to</th><th className="p-3">Registrations</th><th className="p-3">Details published</th><th className="p-3">Status</th><th className="p-3"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {events.map((e) => (
              <tr key={e.id} className="border-t border-slate-100">
                <td className="p-3 font-semibold">{e.name}</td>
                <td className="p-3">{e.category === 'Common' ? 'UG and PG' : e.category}</td>
                <td className="p-3"><Link className="font-semibold text-royal hover:underline" to={`/admin/registrations?event=${e.id}`}>{e.registrations}</Link></td>
                <td className="p-3 text-slate-600">{e.description ? 'Description' : 'No description'}, {e.rules.length ? `${e.rules.length} rules` : 'no rules'}</td>
                <td className="p-3"><span className={`badge ${e.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>{e.isActive ? 'Open' : 'Closed'}</span></td>
                <td className="p-3">
                  <div className="flex flex-wrap justify-end gap-2">
                    <button type="button" className="btn btn-outline-dark btn-sm" onClick={() => admin.download('/admin/export', { format: 'xlsx', event: e.id }).catch((x) => toast(x.message, 'error'))}>Download list</button>
                    {canEdit && <button type="button" className="btn btn-outline-dark btn-sm" onClick={() => setEditor({ initial: toForm(e), editing: e })}>Edit</button>}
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
