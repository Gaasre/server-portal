import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pkg from '../package.json' with { type: 'json' };
import { createApp } from './app.ts';
import { readConfig } from './config.ts';
import { openDb } from './platform/db.ts';
import { dashboardIcons } from './platform/icon-catalog.ts';
import { createLogger } from './platform/logger.ts';
import { runMigrations } from './platform/migrate.ts';
import { readOrCreateSecret } from './platform/secret.ts';

const config = readConfig();
const log = createLogger(config.logLevel);
// In the image the bundle sits in /app/dist, beside /app/drizzle and /app/public; from source this is apps/server.
const root = fileURLToPath(new URL('..', import.meta.url));

mkdirSync(config.dataDir, { recursive: true });
const dbPath = join(config.dataDir, 'portal.db');
const db = openDb(dbPath);
runMigrations(db, { dir: join(root, 'drizzle'), backupPath: `${dbPath}.bak-${pkg.version}`, log });

const { app, background } = createApp({
  config,
  log,
  version: pkg.version,
  db,
  secret: readOrCreateSecret(config.dataDir),
  iconCatalog: dashboardIcons(),
  webDir: process.env.WEB_DIR ?? join(root, 'public'),
});

// Bun closes a connection after 10 s with nothing sent. The live stream sends its keep-alive
// only every 25 s, so a quiet board would be cut and reconnect over and over.
const server = Bun.serve({ port: config.port, fetch: app.fetch, idleTimeout: 60 });
const stopBackground = background.start();
log.info('Server Portal is running', { port: server.port, version: pkg.version });

const stop = () => {
  log.info('Stopping');
  stopBackground();
  server.stop();
  db.$client.close();
  process.exit(0);
};
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
