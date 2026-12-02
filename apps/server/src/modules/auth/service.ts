import { ORPCError } from '@orpc/server';
import type { Account, Member, NewAccount, Role } from '@server-portal/contract';
import { APIError } from 'better-auth/api';
import { count, eq } from 'drizzle-orm';
import type { Db } from '../../platform/db.ts';
import type { Auth } from './auth.ts';
import { copyCookies } from './cookies.ts';
import { user } from './tables.ts';

type AuthUser = { id: string; name: string; email: string; role?: string | null; banned?: boolean | null };

const roleOf = (u: AuthUser): Role => (u.role === 'admin' ? 'admin' : 'member');
export const toAccount = (u: AuthUser): Account => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: roleOf(u),
});

/** Turns Better Auth's refusals into the API's own errors, with words a person can act on. */
async function call<T>(run: () => Promise<T>, messages: Record<string, string> = {}): Promise<T> {
  try {
    return await run();
  } catch (err) {
    if (err instanceof APIError) {
      const code = String((err.body as { code?: string } | undefined)?.code ?? '');
      if (code === 'USER_ALREADY_EXISTS' || code === 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL') {
        throw new ORPCError('CONFLICT', { message: 'Someone already uses that email.' });
      }
      if (messages[code]) throw new ORPCError('BAD_REQUEST', { message: messages[code] });
      if (err.statusCode === 401) throw new ORPCError('UNAUTHORIZED');
      if (err.statusCode === 403) throw new ORPCError('FORBIDDEN');
      throw new ORPCError('BAD_REQUEST', { message: err.message });
    }
    throw err;
  }
}

/** Accounts on top of Better Auth: the rules of the household live here, the mechanics there. */
export function createAccounts(auth: Auth, db: Db) {
  return {
    async anyone() {
      const [row] = await db.select({ n: count() }).from(user);
      return (row?.n ?? 0) > 0;
    },

    /** The signed-in account for these request headers, or undefined. Renewed cookies go to resHeaders. */
    async fromHeaders(headers: Headers, resHeaders: Headers | undefined, https: boolean) {
      const res = await auth.api.getSession({ headers, returnHeaders: true });
      if (resHeaders) copyCookies(res.headers, resHeaders, https);
      const u = res.response?.user as AuthUser | undefined;
      return u && !u.banned ? toAccount(u) : undefined;
    },

    async createAdmin(input: NewAccount): Promise<Account> {
      if (await this.anyone()) throw new ORPCError('CONFLICT', { message: 'The portal is already set up.' });
      try {
        const created = await call(() => auth.api.createUser({ body: { ...input, role: 'admin' } }));
        return toAccount(created.user as AuthUser);
      } catch (err) {
        // Two setups at once: the one-admin index lets only the first through.
        if (err instanceof Error && /UNIQUE/i.test(String(err.message))) {
          throw new ORPCError('CONFLICT', { message: 'The portal is already set up.' });
        }
        throw err;
      }
    },

    changePassword(headers: Headers, currentPassword: string, newPassword: string) {
      return call(() => auth.api.changePassword({ body: { currentPassword, newPassword }, headers }), {
        INVALID_PASSWORD: 'The current password is not right.',
      });
    },

    async listMembers(headers: Headers): Promise<Member[]> {
      const res = await call(() =>
        auth.api.listUsers({ query: { limit: 500, sortBy: 'createdAt', sortDirection: 'asc' }, headers }),
      );
      return (res.users as (AuthUser & { createdAt: Date })[]).map((u) => ({
        ...toAccount(u),
        signInAllowed: !u.banned,
        createdAt: new Date(u.createdAt).getTime(),
      }));
    },

    async createMember(headers: Headers, input: NewAccount): Promise<Member> {
      const res = await call(() => auth.api.createUser({ body: { ...input, role: 'user' }, headers }));
      const u = res.user as AuthUser & { createdAt: Date };
      return { ...toAccount(u), signInAllowed: true, createdAt: new Date(u.createdAt).getTime() };
    },

    async setPassword(headers: Headers, userId: string, newPassword: string) {
      await call(() => auth.api.setUserPassword({ body: { userId, newPassword }, headers }));
    },

    async setSignIn(headers: Headers, userId: string, allowed: boolean) {
      if (allowed) await call(() => auth.api.unbanUser({ body: { userId }, headers }));
      else await call(() => auth.api.banUser({ body: { userId }, headers }));
    },

    async remove(headers: Headers, userId: string) {
      await call(() => auth.api.removeUser({ body: { userId }, headers }));
    },

    async exists(id: string) {
      const [row] = await db.select({ id: user.id }).from(user).where(eq(user.id, id));
      return !!row;
    },
  };
}

export type Accounts = ReturnType<typeof createAccounts>;
