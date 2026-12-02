import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { migrate } from 'drizzle-orm/bun-sqlite/migrator';
import type { Db } from './db.ts';
import type { Logger } from './logger.ts';

/**
 * Brings the database up to date. Before any pending migration runs, a copy of the database is kept
 * beside it (portal.db.bak-<version>); the migrations then run in one transaction, and foreign keys
 * are checked before the server accepts requests.
 */
export function runMigrations(db: Db, opts: { dir: string; backupPath?: string; log: Logger }) {
  const journal = JSON.parse(readFileSync(join(opts.dir, 'meta/_journal.json'), 'utf8')) as {
    entries: { tag: string }[];
  };
  const client = db.$client;
  const hasTable = client
    .query("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = '__drizzle_migrations'")
    .get();
  const done = hasTable
    ? (client.query('SELECT count(*) AS n FROM __drizzle_migrations').get() as { n: number }).n
    : 0;
  const pending = journal.entries.length - done;
  if (pending <= 0) return;

  const hasData = client.query("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'user'").get();
  if (hasData && opts.backupPath && !existsSync(opts.backupPath)) {
    client.run(`VACUUM INTO '${opts.backupPath.replaceAll("'", "''")}'`);
    opts.log.info('Kept a copy of the database before upgrading it', { copy: opts.backupPath });
  }
  migrate(db, { migrationsFolder: opts.dir });
  const broken = client.query('PRAGMA foreign_key_check').all();
  if (broken.length) throw new Error(`The upgraded database has ${broken.length} broken references`);
  opts.log.info('Database upgraded', { migrations: pending });
}
