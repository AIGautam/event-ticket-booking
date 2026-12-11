import { loadConfig } from '../server/config.js';
import { migrate, openDatabase } from '../server/db.js';
import { seedDemoEvents } from '../server/seed.js';

const db = openDatabase(loadConfig().databaseFile);
migrate(db);
const { added, rescheduled } = seedDemoEvents(db);
console.log(`Demo events: ${added} added, ${rescheduled} rescheduled`);
db.close();
