import { z } from 'zod';
import type { Db } from './db.js';
import { parse } from './errors.js';
import { EVENT_COLUMNS } from './event-store.js';

// Empty strings come from blank form fields and mean "no filter".
const optional = <T extends z.ZodType>(schema: T) => z.preprocess((v) => (v === '' ? undefined : v), schema.optional());

/** A full ISO date-time, or a YYYY-MM-DD day (UTC) widened to its start or end. */
const boundary = (timeOfDay: string) =>
  z
    .union([z.iso.date(), z.iso.datetime({ offset: true })], { error: 'Use YYYY-MM-DD or an ISO 8601 date-time' })
    .transform((value) => new Date(value.length === 10 ? `${value}T${timeOfDay}Z` : value).toISOString());

const price = z.string().regex(/^\d{1,10}$/, 'Use a whole number of minor units').transform(Number);

const searchSchema = z
  .strictObject({
    name: optional(z.string().max(150)),
    venue: optional(z.string().max(150)),
    category: optional(z.string().max(50)),
    from: optional(boundary('00:00:00.000')),
    to: optional(boundary('23:59:59.999')),
    minPriceMinor: optional(price),
    maxPriceMinor: optional(price),
  })
  .refine((q) => !q.from || !q.to || q.from <= q.to, { path: ['to'], message: 'Must not be before "from"' })
  .refine((q) => q.minPriceMinor === undefined || q.maxPriceMinor === undefined || q.minPriceMinor <= q.maxPriceMinor, {
    path: ['maxPriceMinor'],
    message: 'Must not be below the minimum price',
  });

const contains = (value: string) => `%${value.replace(/[\\%_]/g, '\\$&')}%`;

/** Lists upcoming events matching every supplied filter. */
export function searchEvents(db: Db, query: unknown, now: Date) {
  const q = parse(searchSchema, query);
  const conditions = ['deleted_at IS NULL', 'starts_at > ?'];
  const values: (string | number)[] = [now.toISOString()];
  const where = (condition: string, value: string | number | undefined) => {
    if (value === undefined) return;
    conditions.push(condition);
    values.push(value);
  };

  where("name LIKE ? ESCAPE '\\'", q.name === undefined ? undefined : contains(q.name));
  where("venue LIKE ? ESCAPE '\\'", q.venue === undefined ? undefined : contains(q.venue));
  where('category = ? COLLATE NOCASE', q.category);
  where('starts_at >= ?', q.from);
  where('starts_at <= ?', q.to);
  where('price_minor >= ?', q.minPriceMinor);
  where('price_minor <= ?', q.maxPriceMinor);

  return db
    .prepare(`SELECT ${EVENT_COLUMNS} FROM events WHERE ${conditions.join(' AND ')} ORDER BY starts_at, id`)
    .all(...values);
}
