// First-run setup: creates .env with a random secret, then migrates and seeds.
import { execSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

if (existsSync('.env')) {
  console.log('.env already exists, keeping it');
} else {
  const template = readFileSync('.env.example', 'utf8');
  writeFileSync('.env', template.replace(/^JWT_SECRET=.*$/m, `JWT_SECRET=${randomBytes(48).toString('hex')}`));
  console.log('Created .env with a random JWT_SECRET');
}
execSync('npm run migrate', { stdio: 'inherit' });
execSync('npm run seed', { stdio: 'inherit' });
console.log('\nSetup complete. Next: npm run create-admin, then npm run dev');
