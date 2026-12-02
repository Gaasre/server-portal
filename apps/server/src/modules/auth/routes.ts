import { Hono } from 'hono';
import { getConnInfo } from 'hono/bun';
import type { Config } from '../../config.ts';
import { isHttps } from '../../platform/security.ts';
import { type Auth, CLIENT_IP_HEADER } from './auth.ts';
import { copyCookies } from './cookies.ts';

// Better Auth has many routes; the portal opens only these two.
const OPEN = new Set(['/api/auth/sign-in/email', '/api/auth/sign-out']);

/** The visitor's address: Cloudflare's header when trusted, otherwise the connection itself. */
function clientIp(req: Request, config: Config, socket: () => string | undefined) {
  if (config.trustProxy === 'cloudflare') return req.headers.get('cf-connecting-ip') ?? undefined;
  return socket();
}

export function authRoutes(auth: Auth, config: Config) {
  const app = new Hono();
  app.post('/api/auth/*', async (c) => {
    const url = new URL(c.req.url);
    if (!OPEN.has(url.pathname)) return c.notFound();
    const https = isHttps(c.req.raw, config);

    const headers = new Headers(c.req.raw.headers);
    headers.delete(CLIENT_IP_HEADER);
    const ip = clientIp(c.req.raw, config, () => {
      try {
        return getConnInfo(c).remote.address;
      } catch {
        return undefined;
      }
    });
    if (ip) headers.set(CLIENT_IP_HEADER, ip);

    // Better Auth checks the Origin against the address the browser used, scheme included.
    url.protocol = https ? 'https:' : 'http:';
    const res = await auth.handler(
      new Request(url.href, { method: 'POST', headers, body: c.req.raw.body, duplex: 'half' } as RequestInit),
    );
    const out = new Headers(res.headers);
    out.delete('set-cookie');
    copyCookies(res.headers, out, https);
    return new Response(res.body, { status: res.status, headers: out });
  });
  return app;
}
