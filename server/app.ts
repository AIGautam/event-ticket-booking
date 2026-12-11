import express from 'express';
import { authRouter, requireAuth } from './auth.js';
import { bookingsRouter } from './bookings.js';
import type { Db } from './db.js';
import { errorHandler, HttpError } from './errors.js';
import { eventsRouter } from './events.js';

export interface AppDeps {
  db: Db;
  jwtSecret: string;
  now?: () => Date;
}

export function createApp({ db, jwtSecret, now = () => new Date() }: AppDeps) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '20kb' }));

  app.use('/api/auth', authRouter(db, jwtSecret));
  app.use(['/api/events', '/api/bookings'], requireAuth(db, jwtSecret));
  app.use('/api/events', eventsRouter(db, now));
  app.use('/api/bookings', bookingsRouter(db, now));
  app.use('/api', () => {
    throw new HttpError(404, 'Not found');
  });
  app.use(errorHandler);
  return app;
}
