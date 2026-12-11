// Usage: npm run create-admin            (asks for the details)
//        npm run create-admin -- <email> <password> [name]
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { loadConfig } from '../server/config.js';
import { migrate, openDatabase } from '../server/db.js';
import { createUser, credentialsSchema } from '../server/users.js';

async function prompt() {
  let hidden = false;
  const output = new Writable({
    write(chunk, _encoding, done) {
      if (!hidden) process.stdout.write(chunk);
      done();
    },
  });
  const lines = createInterface({ input: process.stdin, output, terminal: process.stdin.isTTY });
  const answers = lines[Symbol.asyncIterator]();
  const ask = async (label: string, secret = false) => {
    process.stdout.write(label);
    hidden = secret;
    const { value } = await answers.next();
    hidden = false;
    if (secret) process.stdout.write('\n');
    return String(value ?? '');
  };
  const email = await ask('Admin email: ');
  const password = await ask('Password (min 8 characters, hidden): ', true);
  const name = await ask('Name [Admin]: ');
  lines.close();
  return { email, password, name };
}

const [email, password, name] = process.argv.slice(2);
const input = email ? { email, password, name } : await prompt();
const parsed = credentialsSchema.safeParse({ ...input, name: input.name || 'Admin' });
if (!parsed.success) {
  for (const issue of parsed.error.issues) console.error(`${issue.path.join('.')}: ${issue.message}`);
  process.exit(1);
}

const db = openDatabase(loadConfig().databaseFile);
migrate(db);
const promoted = db.prepare("UPDATE users SET role = 'admin' WHERE email = ?").run(parsed.data.email);
if (promoted.changes) {
  console.log(`Existing account ${parsed.data.email} is now an admin (password unchanged)`);
} else {
  await createUser(db, parsed.data, 'admin');
  console.log(`Admin ${parsed.data.email} created`);
}
db.close();
