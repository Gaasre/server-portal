import { os } from '../../rpc.ts';
import type { Guards } from '../auth/middleware.ts';
import type { Connections } from '../connections/service.ts';
import type { Board } from './service.ts';

/** `changed` hears about every write that changes what a tile shows. */
export function boardRouter(
  board: Board,
  connections: Connections,
  { signedIn, adminOnly }: Guards,
  changed: () => void = () => {},
) {
  const after = <T>(result: T) => {
    changed();
    return result;
  };
  return {
    board: {
      get: os.board.get.use(signedIn).handler(() => ({ widgets: connections.withKeyFlags(board.list()) })),
    },
    widgets: {
      // A connected tile's app is asked before the write, and its key is saved after it.
      create: os.widgets.create.use(adminOnly).handler(async ({ input }) => {
        const checked = input.kind === 'app' ? await connections.check(input) : undefined;
        const widget = board.create(input);
        connections.save(widget, input.kind === 'app' ? input.apiKey : undefined);
        return after({ ...connections.withKeyFlags([widget])[0]!, checked });
      }),
      update: os.widgets.update.use(adminOnly).handler(async ({ input }) => {
        const before = board.get(input.id);
        const checked =
          input.kind === 'app' && before.kind === 'app' ? await connections.check(input, before) : undefined;
        const widget = board.update(input);
        connections.save(widget, input.kind === 'app' ? input.apiKey : undefined);
        return after({ ...connections.withKeyFlags([widget])[0]!, checked });
      }),
      resize: os.widgets.resize
        .use(adminOnly)
        .handler(({ input }) => after(board.resize(input.id, input.size))),
      move: os.widgets.move.use(adminOnly).handler(({ input }) => board.move(input.id, input.to)),
      remove: os.widgets.remove.use(adminOnly).handler(({ input }) => after(board.remove(input.id))),
      restore: os.widgets.restore.use(adminOnly).handler(({ input }) => after(board.restore(input.id))),
    },
  };
}
