import { existsSync } from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { migrate, openDatabase } from './db.js';

const config = loadConfig();
if (config.jwtSecret.length < 32) {
  console.error('JWT_SECRET must be at least 32 characters. Run "npm run setup" to create .env.');
  process.exit(1);
}

const db = openDatabase(config.databaseFile);
migrate(db);
const app = createApp({ db, jwtSecret: config.jwtSecret });

// After "npm run build" the same server also serves the single-page app.
const webRoot = path.resolve(import.meta.dirname, '../web');
if (existsSync(path.join(webRoot, 'assets'))) {
  app.use(express.static(webRoot));
  app.get('/{*path}', (_req, res) => res.sendFile(path.join(webRoot, 'index.html')));
}

app.listen(config.port, (error) => {
  if (error) throw error;
  console.log(`API listening on http://localhost:${config.port}`);
});
