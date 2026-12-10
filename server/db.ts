import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export type Db = DatabaseSync;

export function openDatabase(file: string): Db {
  mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA busy_timeout = 5000');
  db.exec('PRAGMA journal_mode = WAL');
  db.exec('PRAGMA foreign_keys = ON');
  return db;
}

/** Runs `work` inside a write transaction. `work` must be synchronous. */
export function transaction<T>(db: Db, work: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

function migrationsDirectory(): string {
  // server/ in development, dist/server/ after a production build.
  const candidates = ['../migrations', '../../migrations'].map((p) => path.resolve(import.meta.dirname, p));
  const found = candidates.find((p) => existsSync(p));
  if (!found) throw new Error('Migrations directory not found');
  return found;
}

export function migrate(db: Db): string[] {
  db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)');
  const directory = migrationsDirectory();
  const applied: string[] = [];
  for (const name of readdirSync(directory).filter((f) => f.endsWith('.sql')).sort()) {
    transaction(db, () => {
      if (db.prepare('SELECT 1 FROM schema_migrations WHERE name = ?').get(name)) return;
      db.exec(readFileSync(path.join(directory, name), 'utf8'));
      db.prepare('INSERT INTO schema_migrations VALUES (?, ?)').run(name, new Date().toISOString());
      applied.push(name);
    });
  }
  return applied;
}
