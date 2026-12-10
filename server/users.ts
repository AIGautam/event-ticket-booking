import bcrypt from 'bcryptjs';
import { z } from 'zod';
import type { Db } from './db.js';
import { HttpError } from './errors.js';

export type Role = 'user' | 'admin';
export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
}

// bcrypt silently ignores everything after 72 bytes, so longer passwords are refused.
export const credentialsSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .refine((value) => Buffer.byteLength(value) <= 72, 'Password must be at most 72 bytes'),
});

export async function createUser(db: Db, input: z.output<typeof credentialsSchema>, role: Role = 'user'): Promise<User> {
  const hash = await bcrypt.hash(input.password, 10);
  const result = db
    .prepare(
      `INSERT INTO users (name, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (email) DO NOTHING`,
    )
    .run(input.name, input.email, hash, role, new Date().toISOString());
  if (result.changes === 0) throw new HttpError(409, 'An account with this email already exists');
  return { id: Number(result.lastInsertRowid), name: input.name, email: input.email, role };
}

export function findUserById(db: Db, id: number): User | undefined {
  return db.prepare('SELECT id, name, email, role FROM users WHERE id = ?').get(id) as User | undefined;
}

// Compared against when the email is unknown so both failures take similar time.
const DUMMY_HASH = bcrypt.hashSync('no-such-user', 10);

export async function verifyCredentials(db: Db, email: string, password: string): Promise<User | undefined> {
  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as (User & { password_hash: string }) | undefined;
  const matches = await bcrypt.compare(password, row?.password_hash ?? DUMMY_HASH);
  if (!row || !matches) return undefined;
  return { id: row.id, name: row.name, email: row.email, role: row.role };
}
