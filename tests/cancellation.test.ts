import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, eventBody, signUp, type TestContext } from './helpers.js';

let ctx: TestContext;
let admin: Awaited<ReturnType<typeof signUp>>;
let owner: Awaited<ReturnType<typeof signUp>>;
let other: Awaited<ReturnType<typeof signUp>>;
let eventId: number;
let bookingId: number;
const START = '2030-06-15T18:30:00.000Z';

beforeEach(async () => {
  ctx = createTestContext();
  admin = await signUp(ctx, 'admin');
  owner = await signUp(ctx);
  other = await signUp(ctx);
  const created = await ctx.api().post('/api/events').set(admin.auth)
    .send(eventBody({ code: 'SHOW', availableSeats: 10, priceMinor: 25000, startsAt: START }));
  eventId = created.body.event.id;
  const booked = await ctx.api().post(`/api/events/${eventId}/book`).set(owner.auth).send({ tickets: 4 });
  bookingId = booked.body.booking.id;
});
afterEach(() => ctx.close());

const cancel = (who = owner, id: number | string = bookingId) =>
  ctx.api().post(`/api/bookings/${id}/cancel`).set(who.auth);
const mine = (who = owner) => ctx.api().get('/api/bookings/me').set(who.auth);
const seats = () =>
  (ctx.db.prepare('SELECT available_seats AS n FROM events WHERE id = ?').get(eventId) as { n: number }).n;

describe('my bookings', () => {
  it("lists only the caller's bookings with event details", async () => {
    const res = await mine();
    expect(res.status).toBe(200);
    expect(res.body.bookings).toHaveLength(1);
    expect(res.body.bookings[0]).toMatchObject({
      id: bookingId, tickets: 4, totalPriceMinor: 100000, status: 'confirmed',
      event: { code: 'SHOW', name: 'Indie Night', venue: 'Town Hall', startsAt: START, deleted: false },
    });
    expect((await mine(other)).body.bookings).toEqual([]);
  });
});

describe('cancellation', () => {
  it('marks the booking cancelled and restores the seats', async () => {
    expect(seats()).toBe(6);
    const res = await cancel();
    expect(res.status).toBe(200);
    expect(res.body.booking).toMatchObject({ status: 'cancelled', cancelledAt: '2030-01-01T00:00:00.000Z' });
    expect(seats()).toBe(10);
  });

  it('forbids cancelling someone else\'s booking, admins included', async () => {
    expect((await cancel(other)).status).toBe(403);
    expect((await cancel(admin)).status).toBe(403);
    expect(seats()).toBe(6);
  });

  it('restores seats only once when repeated', async () => {
    await cancel();
    expect((await cancel()).status).toBe(409);
    expect(seats()).toBe(10);
  });

  it('restores seats only once when requests are concurrent', async () => {
    const results = await Promise.all(Array.from({ length: 10 }, () => cancel()));
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(9);
    expect(seats()).toBe(10);
  });

  it('rejects cancellation once the event has started', async () => {
    ctx.clock.now = new Date(START);
    expect((await cancel()).status).toBe(409);
    expect(seats()).toBe(6);
  });

  it('returns 404 for an unknown booking and 400 for a malformed ID', async () => {
    expect((await cancel(owner, 999)).status).toBe(404);
    expect((await cancel(owner, 'abc')).status).toBe(400);
  });
});

describe('deleting an event with bookings', () => {
  const remove = () => ctx.api().delete(`/api/events/${eventId}`).set(admin.auth);

  it('keeps the history and cancels bookings for an event that has not started', async () => {
    expect((await remove()).status).toBe(204);
    const [booking] = (await mine()).body.bookings;
    expect(booking).toMatchObject({ status: 'cancelled', totalPriceMinor: 100000, event: { code: 'SHOW', deleted: true } });
    expect((await cancel()).status).toBe(409);
  });

  it('leaves bookings confirmed when the event had already started', async () => {
    ctx.clock.now = new Date('2030-07-01T00:00:00.000Z');
    await remove();
    expect((await mine()).body.bookings[0]).toMatchObject({ status: 'confirmed', event: { deleted: true } });
  });
});
