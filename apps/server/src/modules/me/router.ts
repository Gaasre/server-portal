import { os } from '../../rpc.ts';
import type { Guards } from '../auth/middleware.ts';
import type { Accounts } from '../auth/service.ts';

export function meRouter(accounts: Accounts, { signedIn }: Guards) {
  return {
    get: os.me.get.use(signedIn).handler(({ context }) => context.account),
    changePassword: os.me.changePassword.use(signedIn).handler(async ({ context, input }) => {
      await accounts.changePassword(context.headers, input.currentPassword, input.newPassword);
    }),
  };
}
