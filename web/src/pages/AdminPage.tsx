import { useState, type FormEvent } from 'react';
import { api, type EventItem } from '../api';
import { Alert, Empty, Loading, type Notice } from '../components/Feedback';
import { formatDate, formatMoney, toLocalInput, toMinor } from '../format';
import { useResource } from '../hooks';

const BLANK = { code: '', name: '', venue: '', category: '', startsAt: '', price: '', seats: '' };

export function AdminPage() {
  const { data, error, loading, reload } = useResource<{ events: EventItem[] }>('/events');
  const [form, setForm] = useState(BLANK);
  const [editing, setEditing] = useState<EventItem>();
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (action: () => Promise<unknown>, success: string) => {
    setBusy(true);
    setNotice(null);
    let ok = false;
    try {
      await action();
      setNotice({ kind: 'success', text: success });
      ok = true;
    } catch (cause) {
      setNotice({ kind: 'error', text: (cause as Error).message });
    }
    await reload();
    setBusy(false);
    return ok;
  };

  const reset = () => { setForm(BLANK); setEditing(undefined); };

  const save = async (submit: FormEvent) => {
    submit.preventDefault();
    const priceMinor = toMinor(form.price);
    if (priceMinor === undefined) {
      setNotice({ kind: 'error', text: 'Enter the price as a number, for example 250 or 249.50' });
      return;
    }
    const details = {
      code: form.code, name: form.name, venue: form.venue, category: form.category,
      startsAt: new Date(form.startsAt).toISOString(), priceMinor,
    };
    const ok = await run(
      () => editing
        ? api(`/events/${editing.id}`, 'PUT', details)
        : api('/events', 'POST', { ...details, availableSeats: Number(form.seats) }),
      editing ? `Updated ${form.name}.` : `Created ${form.name}.`,
    );
    if (ok) reset();
  };

  const edit = (event: EventItem) => {
    setEditing(event);
    setNotice(null);
    setForm({
      code: event.code, name: event.name, venue: event.venue, category: event.category,
      startsAt: toLocalInput(event.startsAt), price: (event.priceMinor / 100).toFixed(2), seats: '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const remove = (event: EventItem) => {
    if (!window.confirm(`Delete ${event.name}? Confirmed bookings for it will be cancelled.`)) return;
    if (editing?.id === event.id) reset();
    void run(() => api(`/events/${event.id}`, 'DELETE'), `Deleted ${event.name}.`);
  };

  const field = (key: keyof typeof BLANK, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label className="label" htmlFor={`event-${key}`}>{label}</label>
      <input id={`event-${key}`} className="input" required value={form[key]}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })} {...props} />
    </div>
  );

  return (
    <>
      <h1 className="mb-4 text-2xl font-bold">Manage events</h1>
      <Alert notice={notice} />

      <form onSubmit={save} aria-labelledby="form-title" className="card mb-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <h2 id="form-title" className="text-lg font-bold sm:col-span-2 lg:col-span-3">
          {editing ? `Edit ${editing.code}` : 'Create event'}
        </h2>
        {field('code', 'Event code', { maxLength: 30, pattern: '[A-Za-z0-9_\\-]+', title: 'Letters, digits, - or _' })}
        {field('name', 'Event name', { maxLength: 150 })}
        {field('venue', 'Venue', { maxLength: 150 })}
        {field('category', 'Category', { maxLength: 50 })}
        {field('startsAt', 'Starts at', { type: 'datetime-local' })}
        {field('price', 'Ticket price (₹)', { inputMode: 'decimal' })}
        {!editing && field('seats', 'Available seats', { type: 'number', min: 0, step: 1 })}
        <div className="flex items-end gap-2">
          <button className="btn-primary" disabled={busy}>{editing ? 'Save changes' : 'Create event'}</button>
          {editing && <button type="button" className="btn-secondary" onClick={reset}>Cancel edit</button>}
        </div>
      </form>

      <h2 className="mb-3 text-lg font-bold">Upcoming events</h2>
      <Alert notice={error ? { kind: 'error', text: error } : null} />
      {loading ? <Loading /> : data && data.events.length === 0 ? <Empty>No upcoming events.</Empty> : (
        <ul className="space-y-3">
          {data?.events.map((event) => (
            <li key={event.id} aria-label={event.name} className="card flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h3 className="font-bold">{event.name} <span className="text-sm font-normal text-stone-400">{event.code}</span></h3>
                <p className="text-sm text-stone-600">{event.venue} · {formatDate(event.startsAt)}</p>
                <p className="text-sm text-stone-600">{formatMoney(event.priceMinor)} · {event.availableSeats} seats available</p>
              </div>
              <div className="flex flex-wrap items-end gap-2">
                <AddSeats event={event} busy={busy}
                  onAdd={(seats) => run(() => api(`/events/${event.id}/add-seats`, 'POST', { seats }), `Added ${seats} seats to ${event.name}.`)} />
                <button className="btn-secondary" onClick={() => edit(event)} aria-label={`Edit ${event.name}`}>Edit</button>
                <button className="btn-danger" disabled={busy} onClick={() => remove(event)} aria-label={`Delete ${event.name}`}>Delete</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function AddSeats({ event, busy, onAdd }: { event: EventItem; busy: boolean; onAdd: (seats: number) => Promise<boolean> }) {
  const [seats, setSeats] = useState('');
  return (
    <form className="flex items-end gap-2" onSubmit={async (submit) => {
      submit.preventDefault();
      if (await onAdd(Number(seats))) setSeats('');
    }}>
      <div className="w-28">
        <label className="label" htmlFor={`seats-${event.id}`}>Add seats</label>
        <input id={`seats-${event.id}`} className="input" type="number" min={1} step={1} required value={seats}
          onChange={(e) => setSeats(e.target.value)} />
      </div>
      <button className="btn-secondary" disabled={busy} aria-label={`Add seats to ${event.name}`}>Add</button>
    </form>
  );
}
