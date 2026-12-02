import { os } from '../../rpc.ts';
import type { Guards } from '../auth/middleware.ts';
import type { Icons } from './service.ts';

export function iconsRouter(icons: Icons, { adminOnly }: Guards) {
  return {
    search: os.icons.search.use(adminOnly).handler(({ input }) => icons.search(input.query)),
    pick: os.icons.pick.use(adminOnly).handler(({ input }) => icons.pick(input.name)),
  };
}
