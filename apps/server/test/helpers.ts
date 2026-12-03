import { afterEach } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createORPCClient } from '@orpc/client';
import { RPCLink } from '@orpc/client/fetch';
import { SimpleCsrfProtectionLinkPlugin } from '@orpc/client/plugins';
import type { ContractRouterClient } from '@orpc/contract';
import type { Contract, TileData } from '@server-portal/contract';
import { createApp, type Deps } from '../src/app.ts';
import { readConfig } from '../src/config.ts';
import { AppProblem } from '../src/platform/app-http.ts';
import type { Clock } from '../src/platform/clock.ts';
import { openDb } from '../src/platform/db.ts';
import { silentLogger } from '../src/platform/logger.ts';
import { runMigrations } from '../src/platform/migrate.ts';
import { fakeCatalog } from './fake-catalog.ts';

const MIGRATIONS = join(import.meta.dir, '../drizzle');

const cleanups: (() => void)[] = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
});

/** A whole server in memory, in a fresh temporary data folder. */
export function testApp(opts: { env?: Record<string, string>; deps?: Partial<Deps> } = {}) {
  const dataDir = mkdtempSync(join(tmpdir(), 'portal-test-'));
  cleanups.push(() => rmSync(dataDir, { recursive: true, force: true }));
  const db = openDb(':memory:');
  runMigrations(db, { dir: MIGRATIONS, log: silentLogger });
  cleanups.push(() => db.$client.close());
  const iconCatalog = fakeCatalog();
  const built = createApp({
    config: readConfig({ DATA_DIR: dataDir, ...opts.env }),
    log: silentLogger,
    version: '0.0.0-test',
    db,
    secret: 'test-secret-that-is-long-enough-to-sign',
    iconCatalog,
    // Tests never reach the network: every app answers 200 unless a test says otherwise.
    probe: async () => 200,
    // Nor does any connected app: they all go unanswered unless a test hands in a fake.
    appHttp: async () => {
      throw new AppProblem('unreachable');
    },
    trueNasSocket: async () => {
      throw new Error('No TrueNAS in tests');
    },
    ...opts.deps,
  });

  /** A typed client that calls the app in process, keeping its session cookie like a browser. */
  const client = (cookie = { value: '' }) =>
    createORPCClient<ContractRouterClient<Contract>>(
      new RPCLink({
        url: 'http://localhost/rpc',
        headers: () => (cookie.value ? { cookie: cookie.value } : {}),
        fetch: async (request) => built.app.request(request),
        plugins: [new SimpleCsrfProtectionLinkPlugin()],
      }),
    );

  /** Signs in through Better Auth's route and returns the session cookie. */
  async function sessionCookie(email: string, password: string) {
    const res = await built.app.request('http://localhost/api/auth/sign-in/email', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'http://localhost' },
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) throw new Error(`Sign-in failed: ${res.status} ${await res.text()}`);
    return res.headers
      .getSetCookie()
      .map((c) => c.split(';')[0])
      .join('; ');
  }

  /** Signs in and returns a client for that account. */
  async function signIn(email: string, password: string) {
    return client({ value: await sessionCookie(email, password) });
  }

  /** A set-up portal with its admin, signed in. */
  async function withAdmin() {
    await client().setup.createAdmin({ name: 'Alex', email: 'alex@example.com', password: 'admin-password' });
    return signIn('alex@example.com', 'admin-password');
  }

  /** A member the admin added, signed in. */
  async function withMember(admin: Awaited<ReturnType<typeof withAdmin>>) {
    await admin.members.create({ name: 'Sam', email: 'sam@example.com', password: 'member-password' });
    return signIn('sam@example.com', 'member-password');
  }

  return { ...built, dataDir, iconCatalog, client, sessionCookie, signIn, withAdmin, withMember };
}

/** A clock that moves only when a test turns it. */
export function handClock() {
  let now = 1_000_000;
  let timers: { at: number; fn: () => void }[] = [];
  const clock: Clock = {
    now: () => now,
    after(ms, fn) {
      const timer = { at: now + ms, fn };
      timers.push(timer);
      return () => {
        timers = timers.filter((t) => t !== timer);
      };
    },
  };
  /** Moves the time on, runs what fell due, and lets the jobs it started finish. */
  async function turn(ms: number) {
    now += ms;
    for (const t of timers.filter((t) => t.at <= now)) {
      timers = timers.filter((other) => other !== t);
      t.fn();
    }
    await Bun.sleep(5);
  }
  return { clock, turn };
}

/** Opens a board's stream and collects what it sends. */
export async function watch(client: ReturnType<ReturnType<typeof testApp>['client']>) {
  const stream = await client.live.watch();
  const got: TileData[] = [];
  // Closing the stream ends this loop with an abort, as when a tab closes.
  (async () => {
    for await (const tile of stream) got.push(tile);
  })().catch(() => {});
  await Bun.sleep(5);
  return { got, close: () => stream.return() };
}
