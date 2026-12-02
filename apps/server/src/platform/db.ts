import { Database } from 'bun:sqlite';
import { drizzle } from 'drizzle-orm/bun-sqlite';
import * as schema from './schema.ts';

export type Db = ReturnType<typeof openDb>;

/** Opens the database file, or an in-memory one for tests, with WAL and foreign keys on. */
export function openDb(path: string) {
  const sqlite = new Database(path, { create: true, strict: true });
  sqlite.run('PRAGMA journal_mode = WAL');
  sqlite.run('PRAGMA foreign_keys = ON');
  sqlite.run('PRAGMA busy_timeout = 5000');
  sqlite.run('PRAGMA synchronous = NORMAL');
  return drizzle({ client: sqlite, schema });
}
