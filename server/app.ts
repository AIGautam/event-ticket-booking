import express from 'express';
import type { Db } from './db.js';

export interface AppDeps {
  db: Db;
  jwtSecret: string;
  now?: () => Date;
}

export function createApp(_deps: AppDeps) {
  const app = express();
  app.use(express.json({ limit: '20kb' }));
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: { message: 'Not found' } });
  });
  return app;
}
