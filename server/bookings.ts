import { Router } from 'express';
import { transaction, type Db } from './db.js';
import { HttpError, idSchema, parse } from './errors.js';
import { findEvent } from './event-store.js';

const BOOKING_COLUMNS = `id, user_id AS userId, event_id AS eventId, tickets, unit_price_minor AS unitPriceMinor,
  total_price_minor AS totalPriceMinor, status, booked_at AS bookedAt, cancelled_at AS cancelledAt`;

const findBooking = (db: Db, id: number) => db.prepare(`SELECT ${BOOKING_COLUMNS} FROM bookings WHERE id = ?`).get(id);

/**
 * Checks, seat deduction and the booking insert share one write transaction
 * (BEGIN IMMEDIATE), so no other writer can take the same seats in between.
 */
export function bookTickets(db: Db, userId: number, eventId: number, tickets: number, now: Date) {
  return transaction(db, () => {
    const event = findEvent(db, eventId);
    if (event.startsAt <= now.toISOString()) throw new HttpError(409, 'This event has already started');
    if (tickets > event.availableSeats) throw new HttpError(409, `Only ${event.availableSeats} seats are available`);

    db.prepare('UPDATE events SET available_seats = available_seats - ? WHERE id = ?').run(tickets, eventId);
    const result = db
      .prepare(
        `INSERT INTO bookings (user_id, event_id, tickets, unit_price_minor, total_price_minor, status, booked_at)
         VALUES (?, ?, ?, ?, ?, 'confirmed', ?)`,
      )
      .run(userId, eventId, tickets, event.priceMinor, event.priceMinor * tickets, now.toISOString());
    return findBooking(db, Number(result.lastInsertRowid));
  });
}

export function cancelBooking(db: Db, userId: number, bookingId: number, now: Date) {
  return transaction(db, () => {
    const booking = db
      .prepare(
        `SELECT b.user_id AS userId, b.event_id AS eventId, b.tickets, b.status, e.starts_at AS startsAt
         FROM bookings b JOIN events e ON e.id = b.event_id WHERE b.id = ?`,
      )
      .get(bookingId) as { userId: number; eventId: number; tickets: number; status: string; startsAt: string } | undefined;
    if (!booking) throw new HttpError(404, 'Booking not found');
    if (booking.userId !== userId) throw new HttpError(403, 'You can only cancel your own bookings');
    if (booking.status === 'cancelled') throw new HttpError(409, 'This booking is already cancelled');
    if (booking.startsAt <= now.toISOString()) throw new HttpError(409, 'The event has already started');

    db.prepare("UPDATE bookings SET status = 'cancelled', cancelled_at = ? WHERE id = ?").run(now.toISOString(), bookingId);
    db.prepare('UPDATE events SET available_seats = available_seats + ? WHERE id = ?').run(booking.tickets, booking.eventId);
    return findBooking(db, bookingId);
  });
}

function listBookings(db: Db, userId: number) {
  const rows = db
    .prepare(
      `SELECT b.id, b.event_id AS eventId, b.tickets, b.unit_price_minor AS unitPriceMinor,
         b.total_price_minor AS totalPriceMinor, b.status, b.booked_at AS bookedAt, b.cancelled_at AS cancelledAt,
         e.code, e.name, e.venue, e.category, e.starts_at AS startsAt, e.deleted_at AS deletedAt
       FROM bookings b JOIN events e ON e.id = b.event_id
       WHERE b.user_id = ? ORDER BY b.booked_at DESC, b.id DESC`,
    )
    .all(userId);
  return rows.map(({ code, name, venue, category, startsAt, deletedAt, ...booking }) => ({
    ...booking,
    event: { code, name, venue, category, startsAt, deleted: deletedAt !== null },
  }));
}

export function bookingsRouter(db: Db, now: () => Date) {
  const router = Router();

  router.get('/me', (_req, res) => {
    res.json({ bookings: listBookings(db, res.locals.user.id) });
  });

  router.post('/:id/cancel', (req, res) => {
    const id = parse(idSchema, req.params.id);
    res.json({ booking: cancelBooking(db, res.locals.user.id, id, now()) });
  });

  return router;
}
