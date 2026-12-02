import { os } from '../../rpc.ts';
import type { Guards } from '../auth/middleware.ts';
import type { StatusService } from './service.ts';

export function statusRouter(status: StatusService, { signedIn }: Guards) {
  return {
    list: os.status.list.use(signedIn).handler(() => status.list()),
  };
}
