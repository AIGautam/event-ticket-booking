import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, eventBody, signUp, type TestContext } from './helpers.js';

let ctx: TestContext;
let admin: Awaited<ReturnType<typeof signUp>>;
let user: Awaited<ReturnType<typeof signUp>>;
let eventId: number;
const START = '2030-06-15T18:30:00.000Z';

beforeEach(async () => {
  ctx = createTestContext();
  admin = await signUp(ctx, 'admin');
  user = await signUp(ctx);
  const res = await ctx.api().post('/api/events').set(admin.auth)
    .send(eventBody({ priceMinor: 49999, availableSeats: 10, startsAt: START }));
  eventId = res.body.event.id;
});
afterEach(() => ctx.close());

const book = (body: object, id: number | string = eventId) =>
  ctx.api().post(`/api/events/${id}/book`).set(user.auth).send(body);
const seats = () =>
  (ctx.db.prepare('SELECT available_seats AS n FROM events WHERE id = ?').get(eventId) as { n: number }).n;
const bookingCount = () => (ctx.db.prepare('SELECT COUNT(*) AS n FROM bookings').get() as { n: number }).n;

describe('booking tickets', () => {
  it('records the booking and deducts seats', async () => {
    const res = await book({ tickets: 3 });
    expect(res.status).toBe(201);
    expect(res.body.booking).toMatchObject({
      userId: user.id, eventId, tickets: 3, totalPriceMinor: 149997, status: 'confirmed',
      bookedAt: '2030-01-01T00:00:00.000Z',
    });
    expect(seats()).toBe(7);
  });

  it('keeps the total when the event price later changes', async () => {
    await book({ tickets: 2 });
    const { availableSeats: _seats, ...update } = eventBody({ priceMinor: 1, startsAt: START });
    await ctx.api().put(`/api/events/${eventId}`).set(admin.auth).send(update);
    const row = ctx.db.prepare('SELECT total_price_minor AS total FROM bookings').get();
    expect(row).toMatchObject({ total: 99998 });
  });

  it.each([{ tickets: 0 }, { tickets: -1 }, { tickets: 1.5 }, { tickets: '2' }, { tickets: null }, {}])(
    'rejects invalid quantity %j without changing inventory',
    async (body) => {
      expect((await book(body)).status).toBe(400);
      expect(seats()).toBe(10);
      expect(bookingCount()).toBe(0);
    },
  );

  it('rejects more tickets than are available', async () => {
    const res = await book({ tickets: 11 });
    expect(res.status).toBe(409);
    expect(res.body.error.message).toMatch(/seats/i);
    expect(seats()).toBe(10);
    expect(bookingCount()).toBe(0);
  });

  it.each(['2030-06-15T18:30:00.000Z', '2030-06-16T00:00:00.000Z'])(
    'rejects booking at or after the start time (now = %s)',
    async (now) => {
      ctx.clock.now = new Date(now);
      const res = await book({ tickets: 1 });
      expect(res.status).toBe(409);
      expect(res.body.error.message).toMatch(/started/i);
      expect(seats()).toBe(10);
    },
  );

  it('returns 404 for unknown or deleted events', async () => {
    expect((await book({ tickets: 1 }, 999)).status).toBe(404);
    await ctx.api().delete(`/api/events/${eventId}`).set(admin.auth);
    expect((await book({ tickets: 1 })).status).toBe(404);
  });
});

describe('concurrency', () => {
  it('never oversells when many HTTP requests arrive together', async () => {
    const results = await Promise.all(Array.from({ length: 25 }, () => book({ tickets: 1 })));
    expect(results.filter((r) => r.status === 201)).toHaveLength(10);
    expect(results.filter((r) => r.status === 409)).toHaveLength(15);
    expect(seats()).toBe(0);
    expect(bookingCount()).toBe(10);
  });

  it('never oversells across separate processes sharing the database file', async () => {
    const startAt = String(Date.now() + 2500);
    const run = () =>
      promisify(execFile)(process.execPath,
        ['--import', 'tsx', 'tests/concurrent-booker.ts', ctx.file, String(eventId), String(user.id), startAt]);
    const outputs = await Promise.all([run(), run(), run(), run()]); // 20 attempts for 10 seats
    expect(outputs.reduce((sum, o) => sum + Number(o.stdout), 0)).toBe(10);
    expect(seats()).toBe(0);
    expect(bookingCount()).toBe(10);
  });
});
