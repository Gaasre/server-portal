import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { admin } from 'better-auth/plugins/admin';
import type { Db } from '../../platform/db.ts';
import * as tables from './tables.ts';

/** The header our server sets to the client's address, so rate limiting counts the right visitor. */
export const CLIENT_IP_HEADER = 'x-portal-client-ip';

const DAY = 60 * 60 * 24;

/**
 * Better Auth owns passwords, sessions and sign-in rate limits. There is no public sign-up:
 * the setup screen creates the admin, and the admin creates everyone else.
 */
export function createAuth(opts: { db: Db; secret: string }) {
  return betterAuth({
    appName: 'Server Portal',
    secret: opts.secret,
    basePath: '/api/auth',
    // The portal answers on its home and public addresses; the host check in front of it decides which.
    baseURL: { allowedHosts: ['*'], protocol: 'auto', fallback: 'http://localhost' },
    trustedOrigins: (request) => (request ? [new URL(request.url).origin] : []),
    database: drizzleAdapter(opts.db, { provider: 'sqlite', schema: tables }),
    emailAndPassword: { enabled: true, disableSignUp: true, minPasswordLength: 8, maxPasswordLength: 128 },
    session: { expiresIn: 30 * DAY, updateAge: DAY },
    rateLimit: {
      enabled: true,
      // Each server keeps its own counts, so one test's sign-ins never count against another's.
      customStorage: memoryLimiter(),
      window: 60,
      max: 100,
      customRules: { '/sign-in/email': { window: 60, max: 10 } },
    },
    advanced: {
      // Secure is added per request, since the same portal answers over plain HTTP at home.
      useSecureCookies: false,
      cookiePrefix: 'portal',
      ipAddress: { ipAddressHeaders: [CLIENT_IP_HEADER] },
      database: { generateId: () => Bun.randomUUIDv7() },
    },
    telemetry: { enabled: false },
    plugins: [admin({ defaultRole: 'user', adminRoles: ['admin'] })],
  });
}

export type Auth = ReturnType<typeof createAuth>;

/** Sign-in attempts per address, counted in memory over a rolling window. */
function memoryLimiter() {
  const hits = new Map<string, { start: number; count: number }>();
  return {
    async consume(key: string, rule: { window: number; max: number }) {
      const now = Date.now();
      const span = rule.window * 1000;
      const hit = hits.get(key);
      if (!hit || now - hit.start >= span) {
        if (hits.size > 10_000) for (const [k, h] of hits) if (now - h.start >= span) hits.delete(k);
        hits.set(key, { start: now, count: 1 });
        return { allowed: true, retryAfter: null };
      }
      if (hit.count >= rule.max)
        return { allowed: false, retryAfter: Math.ceil((hit.start + span - now) / 1000) };
      hit.count++;
      return { allowed: true, retryAfter: null };
    },
  };
}
