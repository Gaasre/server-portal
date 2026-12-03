import type { Context, MiddlewareHandler } from 'hono';
import type { Config } from '../../config.ts';
import { isHttps } from '../../platform/security.ts';
import type { Accounts } from './service.ts';

/** A refusal as plain HTTP, for the routes that are not oRPC. */
export const refuse = (c: Context, status: 401 | 403 | 404 | 413 | 415 | 502 | 503, message: string) =>
  c.json({ message }, status);

/**
 * Middleware for plain HTTP routes: lets through a signed-in account, or only the admin.
 * Renewed session cookies go out with the answer.
 */
export function httpGuard(accounts: Accounts, config: Config) {
  return (adminOnly = false): MiddlewareHandler =>
    async (c, next) => {
      const renewed = new Headers();
      const account = await accounts.fromHeaders(c.req.raw.headers, renewed, isHttps(c.req.raw, config));
      if (!account) return refuse(c, 401, 'You are signed out. Sign in again.');
      if (adminOnly && account.role !== 'admin') return refuse(c, 403, 'Only the admin can do that.');
      await next();
      for (const cookie of renewed.getSetCookie()) c.res.headers.append('set-cookie', cookie);
    };
}
