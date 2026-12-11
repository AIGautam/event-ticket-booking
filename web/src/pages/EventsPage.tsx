import { useState, type FormEvent } from 'react';
import { api, type EventItem } from '../api';
import { EventCard } from '../components/EventCard';
import { Alert, Empty, Loading, type Notice } from '../components/Feedback';
import { formatMoney, toMinor } from '../format';
import { useNow, useResource } from '../hooks';

const BLANK = { name: '', venue: '', category: '', from: '', to: '', minPrice: '', maxPrice: '' };
type Filters = typeof BLANK;

const FIELDS: [keyof Filters, string, string][] = [
  ['name', 'Name', 'text'],
  ['venue', 'Venue', 'text'],
  ['category', 'Category', 'text'],
  ['from', 'From date', 'date'],
  ['to', 'To date', 'date'],
  ['minPrice', 'Min price (₹)', 'text'],
  ['maxPrice', 'Max price (₹)', 'text'],
];

/** Dates are whole days in the viewer's timezone; prices are sent in paise. */
function toQuery(filters: Filters): string {
  const query = new URLSearchParams();
  for (const key of ['name', 'venue', 'category'] as const) {
    if (filters[key].trim()) query.set(key, filters[key].trim());
  }
  if (filters.from) query.set('from', new Date(`${filters.from}T00:00:00`).toISOString());
  if (filters.to) query.set('to', new Date(`${filters.to}T23:59:59.999`).toISOString());
  for (const [field, param] of [['minPrice', 'minPriceMinor'], ['maxPrice', 'maxPriceMinor']] as const) {
    if (!filters[field].trim()) continue;
    const minor = toMinor(filters[field]);
    if (minor === undefined) throw new Error('Enter prices as numbers, for example 250 or 249.50');
    query.set(param, String(minor));
  }
  return query.toString();
}

export function EventsPage() {
  const [filters, setFilters] = useState<Filters>(BLANK);
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState<Notice | null>(null);
  const { data, error, loading, reload } = useResource<{ events: EventItem[] }>(
    query ? `/events/search?${query}` : '/events',
  );
  const now = useNow();

  const search = (submit: FormEvent) => {
    submit.preventDefault();
    setNotice(null);
    try {
      const next = toQuery(filters);
      if (next === query) void reload();
      else setQuery(next);
    } catch (cause) {
      setNotice({ kind: 'error', text: (cause as Error).message });
    }
  };

  const book = async (event: EventItem, tickets: number) => {
    setNotice(null);
    try {
      const { booking } = await api<{ booking: { totalPriceMinor: number } }>(`/events/${event.id}/book`, 'POST', { tickets });
      setNotice({
        kind: 'success',
        text: `Booked ${tickets} ticket(s) for ${event.name}. Total ${formatMoney(booking.totalPriceMinor)}.`,
      });
    } catch (cause) {
      setNotice({ kind: 'error', text: (cause as Error).message });
    }
    await reload(); // availability may have changed either way
  };

  return (
    <>
      <h1 className="mb-4 text-2xl font-bold">Upcoming events</h1>
      <form onSubmit={search} aria-label="Search events" className="card mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {FIELDS.map(([key, label, type]) => (
          <div key={key}>
            <label className="label" htmlFor={`filter-${key}`}>{label}</label>
            <input id={`filter-${key}`} className="input" type={type} value={filters[key]}
              inputMode={key.endsWith('Price') ? 'decimal' : undefined}
              onChange={(e) => setFilters({ ...filters, [key]: e.target.value })} />
          </div>
        ))}
        <div className="flex items-end gap-2">
          <button className="btn-primary flex-1">Search</button>
          <button type="button" className="btn-secondary"
            onClick={() => { setFilters(BLANK); setQuery(''); setNotice(null); }}>
            Clear
          </button>
        </div>
      </form>

      <Alert notice={notice} />
      <Alert notice={error ? { kind: 'error', text: error } : null} />
      {loading ? <Loading /> : data && data.events.length === 0 ? (
        <Empty>{query ? 'No events match these filters.' : 'No upcoming events yet.'}</Empty>
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {data?.events.map((event) => <EventCard key={event.id} event={event} now={now} onBook={book} />)}
        </ul>
      )}
    </>
  );
}
