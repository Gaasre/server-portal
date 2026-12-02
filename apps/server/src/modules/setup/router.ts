import { os } from '../../rpc.ts';
import type { Accounts } from '../auth/service.ts';

export function setupRouter(accounts: Accounts) {
  return {
    status: os.setup.status.handler(async () => ({ needed: !(await accounts.anyone()) })),
    createAdmin: os.setup.createAdmin.handler(({ input }) => accounts.createAdmin(input)),
  };
}
