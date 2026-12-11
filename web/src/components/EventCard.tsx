import { useState } from 'react';
import type { EventItem } from '../api';
import { formatDate, formatMoney } from '../format';

interface Props {
  event: EventItem;
  now: number;
  onBook: (event: EventItem, tickets: number) => Promise<void>;
}

export function EventCard({ event, now, onBook }: Props) {
  const [quantity, setQuantity] = useState('1');
  const [busy, setBusy] = useState(false);
  const started = new Date(event.startsAt).getTime() <= now;
  const soldOut = event.availableSeats === 0;
  const disabled = started || soldOut || busy;
  const tickets = Number(quantity);
  const valid = Number.isInteger(tickets) && tickets >= 1 && tickets <= event.availableSeats;
  const id = `quantity-${event.id}`;

  return (
    <li className="card flex flex-col">
      <div className="flex items-start justify-between gap-3">
        <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-800">{event.category}</span>
        <span className="text-xs text-stone-400">{event.code}</span>
      </div>
      <h2 className="mt-3 text-lg font-bold">{event.name}</h2>
      <p className="text-sm text-stone-600">{event.venue}</p>
      <p className="text-sm text-stone-600">{formatDate(event.startsAt)}</p>

      <div className="mt-4 flex items-end justify-between border-t border-dashed border-stone-300 pt-4">
        <p className="text-xl font-bold">{formatMoney(event.priceMinor)}</p>
        <p className={`text-sm font-medium ${soldOut || started ? 'text-red-700' : 'text-emerald-700'}`}>
          {started ? 'Already started' : soldOut ? 'Sold out' : `${event.availableSeats} seats left`}
        </p>
      </div>

      <form
        className="mt-4 flex items-end gap-3"
        onSubmit={async (submit) => {
          submit.preventDefault();
          setBusy(true);
          await onBook(event, tickets);
          setBusy(false);
          setQuantity('1');
        }}
      >
        <div className="w-24">
          <label className="label" htmlFor={id}>Tickets</label>
          <input id={id} className="input" type="number" min={1} max={event.availableSeats || 1} step={1} required
            value={quantity} disabled={disabled} onChange={(e) => setQuantity(e.target.value)} />
        </div>
        <button className="btn-primary flex-1" disabled={disabled || !valid} aria-label={`Book ${event.name}`}>
          {busy ? 'Booking…' : 'Book'}
        </button>
      </form>
    </li>
  );
}
