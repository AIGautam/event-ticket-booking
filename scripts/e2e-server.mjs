// Starts the production build against a throwaway database for browser tests.
import { execSync } from 'node:child_process';
import { rmSync } from 'node:fs';

process.env.DATABASE_FILE = './data/e2e.db';
process.env.JWT_SECRET = 'e2e-only-secret-never-use-this-anywhere-else';
process.env.PORT = '3100';

for (const suffix of ['', '-wal', '-shm']) rmSync(`./data/e2e.db${suffix}`, { force: true });
execSync('npm run seed', { stdio: 'inherit' });
execSync('npm run create-admin -- admin@example.com admin-password-123', { stdio: 'inherit' });
await import('../dist/server/index.js');
