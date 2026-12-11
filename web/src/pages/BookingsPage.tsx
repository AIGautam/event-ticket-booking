import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, type Booking } from '../api';
import { Alert, Empty, Loading, type Notice } from '../components/Feedback';
import { formatDate, formatMoney } from '../format';
import { useNow, useResource } from '../hooks';

export function BookingsPage() {
  const { data, error, loading, reload } = useResource<{ bookings: Booking[] }>('/bookings/me');
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busyId, setBusyId] = useState<number>();
  const now = useNow();

  const cancel = async (booking: Booking) => {
    if (!window.confirm(`Cancel your booking for ${booking.event.name}?`)) return;
    setBusyId(booking.id);
    setNotice(null);
    try {
      await api(`/bookings/${booking.id}/cancel`, 'POST');
      setNotice({ kind: 'success', text: `Booking for ${booking.event.name} cancelled. Seats released.` });
    } catch (cause) {
      setNotice({ kind: 'error', text: (cause as Error).message });
    }
    await reload();
    setBusyId(undefined);
  };

  return (
    <>
      <h1 className="mb-4 text-2xl font-bold">My bookings</h1>
      <Alert notice={notice} />
      <Alert notice={error ? { kind: 'error', text: error } : null} />
      {loading ? <Loading /> : data && data.bookings.length === 0 ? (
        <Empty>You have no bookings yet. <Link className="font-semibold text-indigo-700 underline" to="/">Browse events</Link></Empty>
      ) : (
        <ul className="space-y-4">
          {data?.bookings.map((booking) => {
            const confirmed = booking.status === 'confirmed';
            const cancellable = confirmed && !booking.event.deleted && new Date(booking.event.startsAt).getTime() > now;
            return (
              <li key={booking.id} className="card flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-lg font-bold">{booking.event.name}</h2>
                  <p className="text-sm text-stone-600">{booking.event.venue} · {formatDate(booking.event.startsAt)}</p>
                  <p className="text-sm text-stone-500">
                    {booking.event.code} · Booked on {formatDate(booking.bookedAt)}
                    {booking.event.deleted && ' · Event removed by organiser'}
                  </p>
                </div>
                <div className="flex items-center justify-between gap-5 sm:justify-end">
                  <div className="sm:text-right">
                    <p className="text-lg font-bold">{formatMoney(booking.totalPriceMinor)}</p>
                    <p className="text-sm text-stone-500">{booking.tickets} × {formatMoney(booking.unitPriceMinor)}</p>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    confirmed ? 'bg-emerald-50 text-emerald-800' : 'bg-stone-100 text-stone-600'}`}>
                    {confirmed ? 'Confirmed' : 'Cancelled'}
                  </span>
                  {cancellable && (
                    <button className="btn-danger" disabled={busyId === booking.id} onClick={() => cancel(booking)}
                      aria-label={`Cancel booking for ${booking.event.name}`}>
                      {busyId === booking.id ? 'Cancelling…' : 'Cancel'}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
