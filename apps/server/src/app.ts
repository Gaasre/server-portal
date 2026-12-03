import { RPCHandler } from '@orpc/server/fetch';
import { ResponseHeadersPlugin, SimpleCsrfProtectionHandlerPlugin } from '@orpc/server/plugins';
import { connectionUrl, type IntegrationId } from '@server-portal/contract';
import { Hono } from 'hono';
import type { Config } from './config.ts';
import type { AppTarget, IntegrationServerPart } from './integrations/part.ts';
import { integrationParts } from './integrations/registry.ts';
import { createAuth } from './modules/auth/auth.ts';
import { guards } from './modules/auth/middleware.ts';
import { authRoutes } from './modules/auth/routes.ts';
import { createAccounts } from './modules/auth/service.ts';
import { boardRouter } from './modules/board/router.ts';
import { createBoard } from './modules/board/service.ts';
import { createConnections } from './modules/connections/service.ts';
import { iconsRouter } from './modules/icons/router.ts';
import { iconRoutes } from './modules/icons/routes.ts';
import { createIcons } from './modules/icons/service.ts';
import { createLive } from './modules/live/hub.ts';
import { createImages } from './modules/live/images.ts';
import { liveRouter } from './modules/live/router.ts';
import { liveRoutes } from './modules/live/routes.ts';
import { meRouter } from './modules/me/router.ts';
import { membersRouter } from './modules/members/router.ts';
import { setupRouter } from './modules/setup/router.ts';
import { statusRouter } from './modules/status/router.ts';
import { createStatus } from './modules/status/service.ts';
import { systemRouter } from './modules/system/router.ts';
import { type AppHttp, createAppHttp } from './platform/app-http.ts';
import { createTrueNasSocket, type TrueNasSocket } from './platform/clients/truenas-socket.ts';
import { type Clock, realClock } from './platform/clock.ts';
import type { Db } from './platform/db.ts';
import { createHttpProbe, type HttpProbe } from './platform/http-probe.ts';
import type { IconCatalog } from './platform/icon-catalog.ts';
import type { Logger } from './platform/logger.ts';
import { allowedHosts, isHttps, securityHeaders } from './platform/security.ts';
import { createWebFiles } from './platform/web-files.ts';
import { os } from './rpc.ts';
import { liveTargetsOf, statusUrlOf } from './widgets/registry.ts';

export type Deps = {
  config: Config;
  log: Logger;
  version: string;
  /** An open, migrated database. */
  db: Db;
  /** The key that signs sessions. */
  secret: string;
  /** Where icons are searched and downloaded from. */
  iconCatalog: IconCatalog;
  /** Folder of the built web app. Left out in tests and while Vite serves the app. */
  webDir?: string;
  /** How status checks reach the apps. Tests hand in a fake. */
  probe?: HttpProbe;
  /** How connected tiles reach their apps, and TrueNAS's socket. Tests hand in fakes. */
  appHttp?: AppHttp;
  trueNasSocket?: TrueNasSocket;
  /** Integrations to use instead of the real ones. Tests hand in fakes. */
  integrations?: Partial<Record<IntegrationId, IntegrationServerPart>>;
  /** The clock the live hub schedules by. Tests turn one by hand. */
  clock?: Clock;
};

/** Builds the whole server from its parts, so tests can swap any of them. */
export function createApp(deps: Deps) {
  const { config, log, db } = deps;

  const auth = createAuth({ db, secret: deps.secret });
  const accounts = createAccounts(auth, db);
  const guard = guards(accounts);
  const board = createBoard(db, { onSaved: (w) => void status.checkOne(w.id) });
  const clients = {
    http: deps.appHttp ?? createAppHttp(),
    socket: deps.trueNasSocket ?? createTrueNasSocket(),
  };
  const parts = { ...integrationParts, ...deps.integrations };
  const connections = createConnections({ db, clients, parts });
  const icons = createIcons({ db, dataDir: config.dataDir, catalog: deps.iconCatalog, log });
  const status = createStatus({
    probe: deps.probe ?? createHttpProbe(),
    log,
    targets: () =>
      board.list().flatMap((w) => {
        const url = statusUrlOf(w);
        return url ? [{ id: w.id, url }] : [];
      }),
  });
  /** Every connected app tile that has a key, with where its app answers. */
  const connected = (): AppTarget[] => {
    const keys = connections.keys();
    return board.list().flatMap((w) => {
      if (w.kind !== 'app') return [];
      const c = w.settings.connection;
      const key = keys.get(w.id);
      const url = connectionUrl(w.settings);
      if (!c || !key || !url) return [];
      const options = c.options ?? {};
      return [{ id: w.id, integration: c.integration, view: c.view, size: w.size, options, url, key }];
    });
  };
  const images = createImages({
    dataDir: config.dataDir,
    secret: deps.secret,
    target: (id) => connected().find((t) => t.id === id),
    parts,
    clients,
    log,
  });
  const live = createLive({
    parts,
    clients,
    clock: deps.clock ?? realClock,
    log,
    report: (id, up) => status.report(id, up),
    targets: () => liveTargetsOf(board.list(), { parts, clients, apps: connected(), imageRef: images.ref }),
  });

  const router = os.router({
    system: systemRouter(deps.version),
    setup: setupRouter(accounts),
    me: meRouter(accounts, guard),
    members: membersRouter(accounts, guard),
    ...boardRouter(board, connections, guard, () => live.refresh()),
    icons: iconsRouter(icons, guard),
    status: statusRouter(status, guard),
    live: liveRouter(live, guard),
  });

  const rpc = new RPCHandler(router, {
    plugins: [new SimpleCsrfProtectionHandlerPlugin(), new ResponseHeadersPlugin()],
    // The live stream's keep-alive, well under Cloudflare's 100 s idle limit.
    eventIteratorKeepAliveInterval: 25_000,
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

  app.route('/', authRoutes(auth, config));
  app.route('/', iconRoutes(icons, accounts, config));
  app.route('/', liveRoutes(images, accounts, config));

  app.all('/rpc/*', async (c) => {
    const { matched, response } = await rpc.handle(c.req.raw, {
      prefix: '/rpc',
      context: { headers: c.req.raw.headers, https: isHttps(c.req.raw, config) },
    });
    return matched ? response : c.notFound();
  });
  app.all('/api/*', (c) => c.notFound());

  const web = createWebFiles(deps.webDir);
  app.get('*', (c) => web(new URL(c.req.url).pathname));

  /** Work that runs beside the requests. `main.ts` starts it; tests call the parts by hand. */
  const background = {
    /** Deletes widgets removed over an hour ago, the icons no widget uses, and the least used images over the cap. */
    sweep(now = Date.now()) {
      board.sweep(now);
      icons.removeUnused(board.iconIds(), now);
      images.sweep();
    },
    start() {
      const sweep = () => background.sweep();
      sweep();
      const timer = setInterval(sweep, 60 * 60 * 1000);
      const stopStatus = status.start();
      return () => {
        clearInterval(timer);
        stopStatus();
        live.stop();
      };
    },
  };

  return { app, accounts, board, icons, status, live, background };
}
