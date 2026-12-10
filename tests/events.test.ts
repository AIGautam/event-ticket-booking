import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, eventBody, signUp, type TestContext } from './helpers.js';

let ctx: TestContext;
let admin: Awaited<ReturnType<typeof signUp>>;
let user: Awaited<ReturnType<typeof signUp>>;
beforeEach(async () => {
  ctx = createTestContext();
  admin = await signUp(ctx, 'admin');
  user = await signUp(ctx);
});
afterEach(() => ctx.close());

const create = (body = eventBody()) => ctx.api().post('/api/events').set(admin.auth).send(body);
const list = () => ctx.api().get('/api/events').set(user.auth);

describe('admin permissions', () => {
  it('forbids regular users from changing events', async () => {
    const { body } = await create();
    const id = body.event.id;
    const attempts = [
      ctx.api().post('/api/events').set(user.auth).send(eventBody()),
      ctx.api().put(`/api/events/${id}`).set(user.auth).send(eventBody()),
      ctx.api().delete(`/api/events/${id}`).set(user.auth),
      ctx.api().post(`/api/events/${id}/add-seats`).set(user.auth).send({ seats: 5 }),
    ];
    for (const attempt of attempts) expect((await attempt).status).toBe(403);
    expect((await list()).body.events).toHaveLength(1);
  });
});

describe('creating and listing', () => {
  it('creates an event with a unique ID', async () => {
    const res = await create(eventBody({ code: 'jazz-1' }));
    expect(res.status).toBe(201);
    expect(res.body.event).toMatchObject({ code: 'JAZZ-1', priceMinor: 49900, availableSeats: 10 });
    expect(res.body.event.id).toEqual(expect.any(Number));
  });

  it('lists only upcoming events, soonest first', async () => {
    await create(eventBody({ code: 'LATER', startsAt: '2030-09-01T10:00:00.000Z' }));
    await create(eventBody({ code: 'SOON', startsAt: '2030-02-01T10:00:00+05:30' }));
    await create(eventBody({ code: 'GONE', startsAt: '2030-03-01T10:00:00.000Z' }));
    ctx.clock.now = new Date('2030-03-01T10:00:00.000Z'); // exactly at GONE's start
    const res = await list();
    expect(res.status).toBe(200);
    expect(res.body.events.map((e: { code: string }) => e.code)).toEqual(['LATER']);
  });

  it.each([
    ['empty name', { name: '  ' }],
    ['fractional price', { priceMinor: 10.5 }],
    ['negative price', { priceMinor: -1 }],
    ['negative seats', { availableSeats: -1 }],
    ['date without a timezone', { startsAt: '2030-06-15 18:30' }],
    ['unknown field', { surprise: true }],
  ])('rejects %s', async (_label, override) => {
    const res = await create(eventBody(override));
    expect(res.status).toBe(400);
  });
});

describe('event codes', () => {
  it('returns 409 when creating a duplicate code (case-insensitive)', async () => {
    await create(eventBody({ code: 'DUP' }));
    const res = await create(eventBody({ code: 'dup' }));
    expect(res.status).toBe(409);
    expect(res.body.error.message).toMatch(/code/i);
  });

  it('returns 409 when updating to another event\'s code', async () => {
    await create(eventBody({ code: 'FIRST' }));
    const second = (await create(eventBody({ code: 'SECOND' }))).body.event;
    const { availableSeats: _seats, ...update } = eventBody({ code: 'FIRST' });
    const res = await ctx.api().put(`/api/events/${second.id}`).set(admin.auth).send(update);
    expect(res.status).toBe(409);
    expect((await list()).body.events.map((e: { code: string }) => e.code)).toContain('SECOND');
  });

  it('is enforced by the database itself', async () => {
    await create(eventBody({ code: 'DBU' }));
    expect(() =>
      ctx.db.exec(`INSERT INTO events (code, name, venue, category, starts_at, price_minor, available_seats, created_at, updated_at)
                   VALUES ('dbu', 'x', 'x', 'x', '2030-01-01', 0, 0, 'x', 'x')`),
    ).toThrow(/UNIQUE/);
  });
});

describe('updating, deleting and adding seats', () => {
  it('updates details but never overwrites seat inventory', async () => {
    const { event } = (await create()).body;
    const { availableSeats: _seats, ...update } = eventBody({ code: event.code, name: 'Renamed' });
    const res = await ctx.api().put(`/api/events/${event.id}`).set(admin.auth).send(update);
    expect(res.status).toBe(200);
    expect(res.body.event).toMatchObject({ name: 'Renamed', availableSeats: 10 });

    const withSeats = await ctx.api().put(`/api/events/${event.id}`).set(admin.auth).send({ ...update, availableSeats: 99 });
    expect(withSeats.status).toBe(400);
  });

  it('deletes an event so it is no longer listed or editable', async () => {
    const { event } = (await create()).body;
    expect((await ctx.api().delete(`/api/events/${event.id}`).set(admin.auth)).status).toBe(204);
    expect((await list()).body.events).toEqual([]);
    expect((await ctx.api().delete(`/api/events/${event.id}`).set(admin.auth)).status).toBe(404);
  });

  it('adds seats', async () => {
    const { event } = (await create()).body;
    const res = await ctx.api().post(`/api/events/${event.id}/add-seats`).set(admin.auth).send({ seats: 50 });
    expect(res.status).toBe(200);
    expect(res.body.event.availableSeats).toBe(60);
  });

  it.each([0, -5, 1.5, '10', null])('rejects adding %j seats', async (seats) => {
    const { event } = (await create()).body;
    const res = await ctx.api().post(`/api/events/${event.id}/add-seats`).set(admin.auth).send({ seats });
    expect(res.status).toBe(400);
    expect((await list()).body.events[0].availableSeats).toBe(10);
  });

  it('returns 404 for an unknown event and 400 for a malformed ID', async () => {
    expect((await ctx.api().post('/api/events/999/add-seats').set(admin.auth).send({ seats: 1 })).status).toBe(404);
    expect((await ctx.api().delete('/api/events/abc').set(admin.auth)).status).toBe(400);
  });
});
