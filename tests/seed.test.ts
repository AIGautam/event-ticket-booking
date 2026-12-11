import { afterEach, expect, it } from 'vitest';
import { seedDemoEvents } from '../server/seed.js';
import { createTestContext } from './helpers.js';

const ctx = createTestContext();
afterEach(() => ctx.close());

it('can be run repeatedly without duplicating events, and revives stale ones', () => {
  expect(seedDemoEvents(ctx.db, new Date('2030-01-01T00:00:00Z'))).toEqual({ added: 6, rescheduled: 0 });
  expect(seedDemoEvents(ctx.db, new Date('2030-01-01T00:00:00Z'))).toEqual({ added: 0, rescheduled: 0 });
  expect(seedDemoEvents(ctx.db, new Date('2031-01-01T00:00:00Z'))).toEqual({ added: 0, rescheduled: 6 });
});
