import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { createApp } from '../server/app.js';
import { migrate, openDatabase } from '../server/db.js';

export const JWT_SECRET = 'test-secret-that-is-long-enough-for-hs256';

/** Each context gets its own SQLite file and a controllable clock. */
export function createTestContext() {
  const directory = mkdtempSync(path.join(tmpdir(), 'tickets-'));
  const file = path.join(directory, 'test.db');
  const db = openDatabase(file);
  migrate(db);
  const clock = { now: new Date('2030-01-01T00:00:00.000Z') };
  const app = createApp({ db, jwtSecret: JWT_SECRET, now: () => clock.now });
  return {
    app,
    db,
    file,
    clock,
    api: () => request(app),
    close() {
      db.close();
      rmSync(directory, { recursive: true, force: true });
    },
  };
}

export type TestContext = ReturnType<typeof createTestContext>;

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

let sequence = 0;

export async function signUp(ctx: TestContext, role: 'user' | 'admin' = 'user') {
  const email = `person${++sequence}@example.com`;
  const res = await ctx.api().post('/api/auth/register').send({ name: 'Person', email, password: 'password-123' });
  // Public registration cannot create admins, so tests promote directly in the database.
  if (role === 'admin') ctx.db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(res.body.user.id);
  return { token: res.body.token as string, id: res.body.user.id as number, auth: bearer(res.body.token) };
}

export const eventBody = (overrides: Record<string, unknown> = {}) => ({
  code: `EVT-${++sequence}`,
  name: 'Indie Night',
  venue: 'Town Hall',
  category: 'Music',
  startsAt: '2030-06-15T18:30:00.000Z',
  priceMinor: 49900,
  availableSeats: 10,
  ...overrides,
});
