import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import pkg from '../package.json' with { type: 'json' };
import { createApp } from './app.ts';
import { readConfig } from './config.ts';
import { createLogger } from './platform/logger.ts';

const config = readConfig();
const log = createLogger(config.logLevel);
// In the image the bundle sits in /app/dist, beside /app/public; from source this is apps/server.
const root = fileURLToPath(new URL('..', import.meta.url));

mkdirSync(config.dataDir, { recursive: true });

const { app } = createApp({
  config,
  log,
  version: pkg.version,
  webDir: process.env.WEB_DIR ?? `${root}public`,
});

const server = Bun.serve({ port: config.port, fetch: app.fetch });
log.info('Server Portal is running', { port: server.port, version: pkg.version });

const stop = () => {
  log.info('Stopping');
  server.stop();
  process.exit(0);
};
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
