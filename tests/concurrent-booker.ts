// Child process used by the cross-connection concurrency test.
import { bookTickets } from '../server/bookings.js';
import { openDatabase } from '../server/db.js';

const [file, eventId, userId, startAt] = process.argv.slice(2);
const db = openDatabase(file);
// Wait for a shared start time so the processes really contend for the write lock.
while (Date.now() < Number(startAt)) { /* spin */ }
let booked = 0;
for (let attempt = 0; attempt < 5; attempt++) {
  try {
    bookTickets(db, Number(userId), Number(eventId), 1, new Date('2030-01-01T00:00:00.000Z'));
    booked++;
  } catch (error) {
    if ((error as { status?: number }).status !== 409) throw error;
  }
}
db.close();
process.stdout.write(String(booked));
