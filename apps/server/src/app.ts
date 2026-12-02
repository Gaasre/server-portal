import { RPCHandler } from '@orpc/server/fetch';
import { SimpleCsrfProtectionHandlerPlugin } from '@orpc/server/plugins';
import { Hono } from 'hono';
import type { Config } from './config.ts';
import { systemRouter } from './modules/system/router.ts';
import type { Logger } from './platform/logger.ts';
import { allowedHosts, securityHeaders } from './platform/security.ts';
import { createWebFiles } from './platform/web-files.ts';
import { os } from './rpc.ts';

export type Deps = {
  config: Config;
  log: Logger;
  version: string;
  /** Folder of the built web app. Left out in tests and while Vite serves the app. */
  webDir?: string;
};

/** Builds the whole server from its parts, so tests can swap any of them. */
export function createApp(deps: Deps) {
  const { config, log } = deps;

  const router = os.router({
    system: systemRouter(deps.version),
  });

  const rpc = new RPCHandler(router, {
    plugins: [new SimpleCsrfProtectionHandlerPlugin()],
    interceptors: [
      async ({ next }) => {
        try {
          return await next();
        } catch (err) {
          if (!(err instanceof Error && 'status' in err)) log.error('Procedure failed', { err });
          throw err;
        }
      },
    ],
  });

  const app = new Hono();
  app.use(securityHeaders);

  app.get('/healthz', (c) => c.text('ok'));

  app.use('/api/*', allowedHosts(config));
  app.use('/rpc/*', allowedHosts(config));

  app.all('/rpc/*', async (c) => {
    const { matched, response } = await rpc.handle(c.req.raw, {
      prefix: '/rpc',
      context: { headers: c.req.raw.headers },
    });
    return matched ? response : c.notFound();
  });
  app.all('/api/*', (c) => c.notFound());

  const web = createWebFiles(deps.webDir);
  app.get('*', (c) => web(new URL(c.req.url).pathname));

  return { app };
}
