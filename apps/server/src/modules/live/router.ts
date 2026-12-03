import { os } from '../../rpc.ts';
import type { Guards } from '../auth/middleware.ts';
import type { Live } from './hub.ts';

export function liveRouter(live: Live, { signedIn, adminOnly }: Guards) {
  return {
    watch: os.live.watch.use(signedIn).handler(({ signal }) => live.watch(signal)),
    act: os.live.act
      .use(adminOnly)
      .handler(({ input }) => live.act(input.widgetId, input.action, input.input)),
  };
}
