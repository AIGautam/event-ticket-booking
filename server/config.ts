import { existsSync } from 'node:fs';

/** Reads .env (if present) without overriding variables already set in the shell. */
export function loadConfig() {
  if (existsSync('.env')) process.loadEnvFile('.env');
  return {
    port: Number(process.env.PORT || 3001),
    databaseFile: process.env.DATABASE_FILE || './data/tickets.db',
    jwtSecret: process.env.JWT_SECRET ?? '',
  };
}
