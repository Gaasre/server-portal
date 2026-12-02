import { os } from '../../rpc.ts';
import type { Guards } from '../auth/middleware.ts';
import type { Board } from './service.ts';

export function boardRouter(board: Board, { signedIn, adminOnly }: Guards) {
  return {
    board: {
      get: os.board.get.use(signedIn).handler(() => ({ widgets: board.list() })),
    },
    widgets: {
      create: os.widgets.create.use(adminOnly).handler(({ input }) => board.create(input)),
      update: os.widgets.update.use(adminOnly).handler(({ input }) => board.update(input)),
      resize: os.widgets.resize.use(adminOnly).handler(({ input }) => board.resize(input.id, input.size)),
      move: os.widgets.move.use(adminOnly).handler(({ input }) => board.move(input.id, input.to)),
      remove: os.widgets.remove.use(adminOnly).handler(({ input }) => board.remove(input.id)),
      restore: os.widgets.restore.use(adminOnly).handler(({ input }) => board.restore(input.id)),
    },
  };
}
