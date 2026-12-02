import type { MiddlewareHandler } from 'hono';
import type { Config } from '../config.ts';

const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

/** Strict own-origin headers on every response. */
export const securityHeaders: MiddlewareHandler = async (c, next) => {
  await next();
  const h = c.res.headers;
  if (!h.has('content-security-policy')) h.set('content-security-policy', CSP);
  h.set('x-content-type-options', 'nosniff');
  h.set('referrer-policy', 'no-referrer');
  h.set('x-frame-options', 'DENY');
  h.set('cross-origin-opener-policy', 'same-origin');
};

/**
 * When the portal knows its addresses, the API answers only on them (and on localhost),
 * so a page on another name that points at this server cannot use it.
 */
export function allowedHosts(config: Config): MiddlewareHandler {
  const hosts = new Set(
    [config.publicUrl, config.localUrl].filter((u): u is string => !!u).map((u) => new URL(u).host),
  );
  return async (c, next) => {
    if (hosts.size > 0) {
      const url = new URL(c.req.url);
      const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1' || url.hostname === '[::1]';
      if (!local && !hosts.has(url.host)) return c.text('Misdirected request', 421);
    }
    await next();
  };
}

/**
 * True when the browser reached the portal over HTTPS: directly, on the host of an https PUBLIC_URL
 * (any proxy in front keeps the Host header), or through Cloudflare.
 */
export function isHttps(req: Request, config: Config): boolean {
  const url = new URL(req.url);
  if (url.protocol === 'https:') return true;
  if (config.publicUrl?.startsWith('https:') && new URL(config.publicUrl).host === url.host) return true;
  if (config.trustProxy !== 'cloudflare') return false;
  const visitor = req.headers.get('cf-visitor');
  if (visitor?.includes('"https"')) return true;
  return req.headers.get('x-forwarded-proto') === 'https';
}
