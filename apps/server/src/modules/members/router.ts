import { ORPCError } from '@orpc/server';
import { os } from '../../rpc.ts';
import type { Guards } from '../auth/middleware.ts';
import type { Accounts } from '../auth/service.ts';

const notYourself = (self: string, id: string) => {
  if (self === id) throw new ORPCError('BAD_REQUEST', { message: 'Change your own account from Password.' });
};

export function membersRouter(accounts: Accounts, { adminOnly }: Guards) {
  return {
    list: os.members.list.use(adminOnly).handler(({ context }) => accounts.listMembers(context.headers)),
    create: os.members.create
      .use(adminOnly)
      .handler(({ context, input }) => accounts.createMember(context.headers, input)),
    setPassword: os.members.setPassword.use(adminOnly).handler(async ({ context, input }) => {
      notYourself(context.account.id, input.id);
      await accounts.setPassword(context.headers, input.id, input.password);
    }),
    setSignIn: os.members.setSignIn.use(adminOnly).handler(async ({ context, input }) => {
      notYourself(context.account.id, input.id);
      await accounts.setSignIn(context.headers, input.id, input.allowed);
    }),
    remove: os.members.remove.use(adminOnly).handler(async ({ context, input }) => {
      notYourself(context.account.id, input.id);
      await accounts.remove(context.headers, input.id);
    }),
  };
}
