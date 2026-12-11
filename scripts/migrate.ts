import { loadConfig } from '../server/config.js';
import { migrate, openDatabase } from '../server/db.js';

const db = openDatabase(loadConfig().databaseFile);
const applied = migrate(db);
console.log(applied.length ? `Applied: ${applied.join(', ')}` : 'Database is up to date');
db.close();
