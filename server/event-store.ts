import type { Db } from './db.js';
import { HttpError } from './errors.js';

export const EVENT_COLUMNS = `id, code, name, venue, category, starts_at AS startsAt,
  price_minor AS priceMinor, available_seats AS availableSeats`;

export interface EventRecord {
  id: number;
  startsAt: string;
  priceMinor: number;
  availableSeats: number;
}

export function findEvent(db: Db, id: number): EventRecord {
  const event = db.prepare(`SELECT ${EVENT_COLUMNS} FROM events WHERE id = ? AND deleted_at IS NULL`).get(id);
  if (!event) throw new HttpError(404, 'Event not found');
  return event as unknown as EventRecord;
}
