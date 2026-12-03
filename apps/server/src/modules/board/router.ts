import { os } from '../../rpc.ts';
import type { Guards } from '../auth/middleware.ts';
import type { Connections } from '../connections/service.ts';
import type { Board } from './service.ts';

export function boardRouter(board: Board, connections: Connections, { signedIn, adminOnly }: Guards) {
  return {
    board: {
      get: os.board.get.use(signedIn).handler(() => ({ widgets: connections.withKeyFlags(board.list()) })),
    },
    widgets: {
      // A connected tile's app is asked before the write, and its key is saved after it.
      create: os.widgets.create.use(adminOnly).handler(async ({ input }) => {
        const checked = await connections.check(input);
        const widget = board.create(input);
        connections.save(widget, input.apiKey);
        return { ...connections.withKeyFlags([widget])[0]!, checked };
      }),
      update: os.widgets.update.use(adminOnly).handler(async ({ input }) => {
        const checked = await connections.check(input, board.get(input.id));
        const widget = board.update(input);
        connections.save(widget, input.apiKey);
        return { ...connections.withKeyFlags([widget])[0]!, checked };
      }),
      resize: os.widgets.resize.use(adminOnly).handler(({ input }) => board.resize(input.id, input.size)),
      move: os.widgets.move.use(adminOnly).handler(({ input }) => board.move(input.id, input.to)),
      remove: os.widgets.remove.use(adminOnly).handler(({ input }) => board.remove(input.id)),
      restore: os.widgets.restore.use(adminOnly).handler(({ input }) => board.restore(input.id)),
    },
  };
}
