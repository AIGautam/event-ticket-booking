import { Router } from 'express';
import { z } from 'zod';
import { requireAdmin } from './auth.js';
import { bookTickets } from './bookings.js';
import { transaction, type Db } from './db.js';
import { HttpError, parse } from './errors.js';
import { searchEvents } from './search.js';

export const MAX_SEATS = 1_000_000;
const MAX_PRICE_MINOR = 1_000_000_000;

const text = (max: number) => z.string().trim().min(1).max(max);

const detailsSchema = z.strictObject({
  code: text(30)
    .regex(/^[A-Za-z0-9_-]+$/, 'Use letters, digits, - or _')
    .transform((value) => value.toUpperCase()),
  name: text(150),
  venue: text(150),
  category: text(50),
  startsAt: z.iso
    .datetime({ offset: true, error: 'Use an ISO 8601 date-time with a timezone' })
    .transform((value) => new Date(value).toISOString()),
  priceMinor: z.number().int().min(0).max(MAX_PRICE_MINOR),
});
export const createEventSchema = detailsSchema.extend({
  availableSeats: z.number().int().min(0).max(MAX_SEATS),
});
const bookSchema = z.strictObject({ tickets: z.number().int().min(1).max(MAX_SEATS) });
const addSeatsSchema = z.strictObject({ seats: z.number().int().min(1).max(MAX_SEATS) });
export const idSchema = z.coerce.number().int().positive();

export const EVENT_COLUMNS = `id, code, name, venue, category, starts_at AS startsAt,
  price_minor AS priceMinor, available_seats AS availableSeats`;

export function findEvent(db: Db, id: number) {
  const event = db.prepare(`SELECT ${EVENT_COLUMNS} FROM events WHERE id = ? AND deleted_at IS NULL`).get(id);
  if (!event) throw new HttpError(404, 'Event not found');
  return event as { id: number; startsAt: string; priceMinor: number; availableSeats: number };
}

function rejectDuplicateCode<T>(work: () => T): T {
  try {
    return work();
  } catch (error) {
    if (error instanceof Error && error.message.includes('UNIQUE constraint failed: events.code')) {
      throw new HttpError(409, 'An event with this code already exists');
    }
    throw error;
  }
}

export function createEvent(db: Db, input: z.output<typeof createEventSchema>, now: Date) {
  const result = rejectDuplicateCode(() =>
    db
      .prepare(
        `INSERT INTO events (code, name, venue, category, starts_at, price_minor, available_seats, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(input.code, input.name, input.venue, input.category, input.startsAt, input.priceMinor, input.availableSeats,
        now.toISOString(), now.toISOString()),
  );
  return findEvent(db, Number(result.lastInsertRowid));
}

export function eventsRouter(db: Db, now: () => Date) {
  const router = Router();

  router.get('/', (_req, res) => {
    res.json({ events: searchEvents(db, {}, now()) });
  });

  router.get('/search', (req, res) => {
    res.json({ events: searchEvents(db, req.query, now()) });
  });

  router.post('/', requireAdmin, (req, res) => {
    res.status(201).json({ event: createEvent(db, parse(createEventSchema, req.body), now()) });
  });

  // Seats are deliberately not updatable here: a stale form could undo bookings. Use add-seats.
  router.put('/:id', requireAdmin, (req, res) => {
    const id = parse(idSchema, req.params.id);
    const input = parse(detailsSchema, req.body);
    findEvent(db, id);
    rejectDuplicateCode(() =>
      db
        .prepare(
          `UPDATE events SET code = ?, name = ?, venue = ?, category = ?, starts_at = ?, price_minor = ?, updated_at = ?
           WHERE id = ?`,
        )
        .run(input.code, input.name, input.venue, input.category, input.startsAt, input.priceMinor, now().toISOString(), id),
    );
    res.json({ event: findEvent(db, id) });
  });

  // Soft delete keeps booking history. Bookings for an event that has not started are cancelled with it.
  router.delete('/:id', requireAdmin, (req, res) => {
    const id = parse(idSchema, req.params.id);
    transaction(db, () => {
      const { startsAt } = findEvent(db, id);
      const at = now().toISOString();
      db.prepare('UPDATE events SET deleted_at = ? WHERE id = ?').run(at, id);
      if (startsAt > at) {
        db.prepare("UPDATE bookings SET status = 'cancelled', cancelled_at = ? WHERE event_id = ? AND status = 'confirmed'")
          .run(at, id);
      }
    });
    res.status(204).end();
  });

  router.post('/:id/book', (req, res) => {
    const id = parse(idSchema, req.params.id);
    const { tickets } = parse(bookSchema, req.body);
    res.status(201).json({ booking: bookTickets(db, res.locals.user.id, id, tickets, now()) });
  });

  router.post('/:id/add-seats', requireAdmin, (req, res) => {
    const id = parse(idSchema, req.params.id);
    const { seats } = parse(addSeatsSchema, req.body);
    const event = transaction(db, () => {
      if (findEvent(db, id).availableSeats + seats > MAX_SEATS) {
        throw new HttpError(409, `An event cannot have more than ${MAX_SEATS} available seats`);
      }
      db.prepare('UPDATE events SET available_seats = available_seats + ?, updated_at = ? WHERE id = ?')
        .run(seats, now().toISOString(), id);
      return findEvent(db, id);
    });
    res.json({ event });
  });

  return router;
}
