import { Hono } from 'hono';
import type { Config } from '../../config.ts';
import { httpGuard, refuse } from '../auth/http.ts';
import type { Accounts } from '../auth/service.ts';
import type { Images } from './images.ts';

/** Posters and photos travel as plain HTTP, like icons, so `<img>` tags and the browser cache work. */
export function liveRoutes(images: Images, accounts: Accounts, config: Config) {
  const signedIn = httpGuard(accounts, config);
  const app = new Hono();

  app.get('/api/live/images/:ref', signedIn(), async (c) => {
    const found = await images.serve(c.req.param('ref'));
    if (!found) return refuse(c, 404, 'There is no such image.');
    // An image never changes under its reference.
    return c.body(found.bytes as Uint8Array<ArrayBuffer>, 200, {
      'content-type': found.type,
      'content-security-policy': 'sandbox',
      'cache-control': 'private, max-age=2592000, immutable',
    });
  });

  return app;
}
