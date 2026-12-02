import { ORPCError } from '@orpc/server';
import { os } from '../../rpc.ts';
import type { Accounts } from './service.ts';

/** Middleware for procedures that need someone signed in, and for the ones only the admin may call. */
export function guards(accounts: Accounts) {
  const signedIn = os.middleware(async ({ context, next }) => {
    const account = await accounts.fromHeaders(context.headers, context.resHeaders, context.https);
    if (!account) throw new ORPCError('UNAUTHORIZED');
    return next({ context: { account } });
  });
  const adminOnly = signedIn.concat(async ({ context, next }) => {
    if (context.account.role !== 'admin') throw new ORPCError('FORBIDDEN');
    return next();
  });
  return { signedIn, adminOnly };
}

export type Guards = ReturnType<typeof guards>;
