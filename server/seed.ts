import type { Db } from './db.js';
import { createEvent, createEventSchema } from './events.js';

const DAY = 24 * 60 * 60 * 1000;

// code, name, venue, category, days from today, price in paise, seats
const DEMO_EVENTS: [string, string, string, string, number, number, number][] = [
  ['DEMO-JAZZ', 'Monsoon Jazz Evening', 'Blue Frog Hall, Mumbai', 'Music', 12, 79900, 120],
  ['DEMO-TECH', 'Web Developers Summit', 'HITEX Centre, Hyderabad', 'Technology', 20, 149900, 300],
  ['DEMO-COMEDY', 'Open Mic Comedy Night', 'The Laugh Store, Delhi', 'Comedy', 6, 29900, 45],
  ['DEMO-FOOD', 'Street Food Festival', 'Palace Grounds, Bengaluru', 'Food', 30, 19900, 500],
  ['DEMO-THEATRE', 'Tales of the Old City', 'Ranga Shankara, Bengaluru', 'Theatre', 17, 45000, 3],
  ['DEMO-SOLDOUT', 'Acoustic Rooftop Session', 'Skyline Terrace, Pune', 'Music', 9, 59900, 0],
];

/**
 * Safe to run repeatedly: missing demo events are added, and demo events that are
 * in the past and have no bookings are moved forward again. Nothing else changes.
 */
export function seedDemoEvents(db: Db, now = new Date()) {
  let added = 0;
  let rescheduled = 0;
  for (const [code, name, venue, category, days, priceMinor, availableSeats] of DEMO_EVENTS) {
    const start = new Date(now.getTime() + days * DAY);
    start.setUTCHours(13, 30, 0, 0); // 7:00 pm IST
    const startsAt = start.toISOString();
    if (!db.prepare('SELECT 1 FROM events WHERE code = ?').get(code)) {
      createEvent(db, createEventSchema.parse({ code, name, venue, category, startsAt, priceMinor, availableSeats }), now);
      added++;
    } else {
      const result = db
        .prepare(
          `UPDATE events SET starts_at = ? WHERE code = ? AND starts_at <= ? AND deleted_at IS NULL
           AND NOT EXISTS (SELECT 1 FROM bookings WHERE bookings.event_id = events.id)`,
        )
        .run(startsAt, code, now.toISOString());
      rescheduled += Number(result.changes);
    }
  }
  return { added, rescheduled };
}
