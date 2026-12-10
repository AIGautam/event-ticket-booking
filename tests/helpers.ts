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
