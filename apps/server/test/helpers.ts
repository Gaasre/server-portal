import { afterEach } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createORPCClient } from '@orpc/client';
import { RPCLink } from '@orpc/client/fetch';
import { SimpleCsrfProtectionLinkPlugin } from '@orpc/client/plugins';
import type { ContractRouterClient } from '@orpc/contract';
import type { Contract } from '@server-portal/contract';
import { createApp, type Deps } from '../src/app.ts';
import { readConfig } from '../src/config.ts';
import { silentLogger } from '../src/platform/logger.ts';

const cleanups: (() => void)[] = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
});

/** A whole server in memory, in a fresh temporary data folder. */
export function testApp(opts: { env?: Record<string, string>; deps?: Partial<Deps> } = {}) {
  const dataDir = mkdtempSync(join(tmpdir(), 'portal-test-'));
  cleanups.push(() => rmSync(dataDir, { recursive: true, force: true }));
  const built = createApp({
    config: readConfig({ DATA_DIR: dataDir, ...opts.env }),
    log: silentLogger,
    version: '0.0.0-test',
    ...opts.deps,
  });

  /** A typed client that calls the app in process. */
  const client = () =>
    createORPCClient<ContractRouterClient<Contract>>(
      new RPCLink({
        url: 'http://localhost/rpc',
        fetch: async (request) => built.app.request(request),
        plugins: [new SimpleCsrfProtectionLinkPlugin()],
      }),
    );

  return { ...built, dataDir, client };
}
