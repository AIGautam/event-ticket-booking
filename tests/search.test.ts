import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, eventBody, signUp, type TestContext } from './helpers.js';

let ctx: TestContext;
let user: Awaited<ReturnType<typeof signUp>>;

beforeEach(async () => {
  ctx = createTestContext();
  const admin = await signUp(ctx, 'admin');
  user = await signUp(ctx);
  const rows: [string, string, string, string, string, number][] = [
    ['A', 'Jazz Evening', 'Blue Hall', 'Music', '2030-03-10T14:00:00.000Z', 50000],
    ['B', 'Jazz Brunch', 'Garden Cafe', 'Food', '2030-04-05T06:00:00.000Z', 80000],
    ['C', 'Rock Night', 'Blue Hall', 'Music', '2030-05-20T14:00:00.000Z', 120000],
    ['D', '100% Comedy', 'Laugh Club', 'Comedy', '2030-06-01T14:00:00.000Z', 0],
    ['OLD', 'Jazz Past', 'Blue Hall', 'Music', '2029-12-01T14:00:00.000Z', 50000],
  ];
  for (const [code, name, venue, category, startsAt, priceMinor] of rows) {
    await ctx.api().post('/api/events').set(admin.auth)
      .send(eventBody({ code, name, venue, category, startsAt, priceMinor }));
  }
});
afterEach(() => ctx.close());

const search = (query: Record<string, string>) => ctx.api().get('/api/events/search').query(query).set(user.auth);
const codes = async (query: Record<string, string>) => {
  const res = await search(query);
  expect(res.status).toBe(200);
  return res.body.events.map((e: { code: string }) => e.code);
};

describe('search', () => {
  it('returns all upcoming events when there are no filters', async () => {
    expect(await codes({})).toEqual(['A', 'B', 'C', 'D']);
  });

  it('matches name and venue partially and case-insensitively', async () => {
    expect(await codes({ name: 'jazz' })).toEqual(['A', 'B']);
    expect(await codes({ venue: 'blue' })).toEqual(['A', 'C']);
  });

  it('matches category exactly, ignoring case', async () => {
    expect(await codes({ category: 'music' })).toEqual(['A', 'C']);
    expect(await codes({ category: 'Mus' })).toEqual([]);
  });

  it('treats LIKE wildcards as literal text', async () => {
    expect(await codes({ name: '%' })).toEqual(['D']);
    expect(await codes({ name: '_' })).toEqual([]);
  });

  it('filters by an inclusive date range', async () => {
    expect(await codes({ from: '2030-04-05', to: '2030-05-20' })).toEqual(['B', 'C']);
    expect(await codes({ from: '2030-04-05T06:00:00.001Z' })).toEqual(['C', 'D']);
  });

  it('filters by an inclusive price range in minor units', async () => {
    expect(await codes({ minPriceMinor: '50000', maxPriceMinor: '80000' })).toEqual(['A', 'B']);
    expect(await codes({ maxPriceMinor: '0' })).toEqual(['D']);
  });

  it('combines every filter', async () => {
    expect(
      await codes({ name: 'jazz', venue: 'hall', category: 'Music', from: '2030-03-01', to: '2030-03-31',
        minPriceMinor: '10000', maxPriceMinor: '60000' }),
    ).toEqual(['A']);
    expect(await codes({ name: 'jazz', category: 'Music', minPriceMinor: '60000' })).toEqual([]);
  });

  it('ignores blank parameters', async () => {
    expect(await codes({ name: '', from: '', minPriceMinor: '' })).toEqual(['A', 'B', 'C', 'D']);
  });

  it.each<Record<string, string>>([
    { from: 'yesterday' },
    { from: '2030-02-30' },
    { minPriceMinor: 'cheap' },
    { minPriceMinor: '-1' },
    { from: '2030-05-01', to: '2030-04-01' },
    { minPriceMinor: '200', maxPriceMinor: '100' },
    { colour: 'red' },
  ])('rejects invalid query %j', async (query) => {
    expect((await search(query)).status).toBe(400);
  });
});
