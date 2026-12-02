import type { Account, Widget, WidgetStatus } from '@server-portal/contract';
import { render } from '@solidjs/web';
import { afterEach } from 'vitest';
import { type Api, ApiContext } from '../src/api.ts';
import { BoardPage } from '../src/features/board/BoardPage.tsx';

let dispose: (() => void) | undefined;
afterEach(() => {
  dispose?.();
  document.body.innerHTML = '';
});

export const jellyfin: Widget = {
  id: 'w1',
  kind: 'app',
  size: 'small',
  settings: { name: 'Jellyfin', homeUrl: 'http://nas.local:8096', statusCheck: true },
};

export const sonarr: Widget = {
  id: 'w2',
  kind: 'app',
  size: 'small',
  settings: { name: 'Sonarr', homeUrl: 'http://nas.local:8989', statusCheck: false },
};

/** The board page for an account, over an API that answers with these widgets and statuses, and any other calls given. */
export function renderBoard(
  role: Account['role'],
  widgets: Widget[] = [jellyfin],
  { statuses = [], calls = {} }: { statuses?: WidgetStatus[]; calls?: object } = {},
) {
  const api = {
    board: { get: async () => ({ widgets }) },
    status: { list: async () => statuses },
    ...calls,
  } as unknown as Api;
  const account: Account = { id: 'a1', name: 'Sam', email: 'sam@example.com', role };
  const root = document.createElement('div');
  document.body.append(root);
  dispose = render(
    () => (
      <ApiContext value={api}>
        <BoardPage account={account} menu={null} />
      </ApiContext>
    ),
    root,
  );
}
