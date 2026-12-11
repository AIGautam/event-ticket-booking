import { transaction, type Db } from './db.js';
import { HttpError } from './errors.js';
import { findEvent } from './events.js';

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
