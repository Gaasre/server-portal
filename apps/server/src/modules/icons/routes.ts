import { ORPCError } from '@orpc/server';
import { ICON_MAX_BYTES, IconId } from '@server-portal/contract';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import type { Config } from '../../config.ts';
import { httpGuard, refuse } from '../auth/http.ts';
import type { Accounts } from '../auth/service.ts';
import type { Icons } from './service.ts';

/**
 * Icons travel as plain HTTP, not oRPC, so `<img>` tags and the browser cache work. An SVG can carry
 * scripts: `<img>` never runs them, and the sandbox policy stops them when an icon is opened directly.
 */
const image = (type: string, cache: string) => ({
  'content-type': type,
  'content-security-policy': 'sandbox',
  'cache-control': cache,
});

export function iconRoutes(icons: Icons, accounts: Accounts, config: Config) {
  const signedIn = httpGuard(accounts, config);

  const app = new Hono();

  app.put(
    '/api/icons',
    signedIn(true),
    bodyLimit({ maxSize: ICON_MAX_BYTES, onError: (c) => refuse(c, 413, 'Use an image up to 1 MB.') }),
    async (c) => {
      const result = await icons.upload(new Uint8Array(await c.req.arrayBuffer()));
      return 'refused' in result ? refuse(c, result.status, result.refused) : c.json(result, 201);
    },
  );

  app.get('/api/icons/catalog/:name', signedIn(true), async (c) => {
    try {
      const { bytes, type } = await icons.preview(c.req.param('name'));
      return c.body(bytes, 200, image(type, 'private, max-age=86400'));
    } catch (err) {
      if (!(err instanceof ORPCError)) throw err;
      return refuse(c, err.status === 404 ? 404 : err.status === 502 ? 502 : 503, err.message);
    }
  });

  app.get('/api/icons/:id', signedIn(), async (c) => {
    const id = IconId.safeParse(c.req.param('id'));
    const found = id.success ? await icons.file(id.data) : undefined;
    if (!found) return refuse(c, 404, 'There is no such icon.');
    // An icon never changes under its id.
    return new Response(found.file, { headers: image(found.type, 'private, max-age=31536000, immutable') });
  });

  return app;
}
