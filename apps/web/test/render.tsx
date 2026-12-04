import type { Account, TileData, Widget, WidgetStatus } from '@server-portal/contract';
import { render } from '@solidjs/web';
import { afterEach, vi } from 'vitest';
import { type Api, ApiContext } from '../src/api.ts';
import { BoardPage } from '../src/features/board/BoardPage.tsx';

let dispose: (() => void) | undefined;
afterEach(() => {
  dispose?.();
  document.body.innerHTML = '';
});

/** An app tile, as the tests build them. */
export type AppWidget = Extract<Widget, { kind: 'app' }>;

export const jellyfin: AppWidget = {
  id: 'w1',
  kind: 'app',
  size: 'small',
  settings: { name: 'Jellyfin', homeUrl: 'http://nas.local:8096', statusCheck: true },
};

export const sonarr: AppWidget = {
  id: 'w2',
  kind: 'app',
  size: 'small',
  settings: { name: 'Sonarr', homeUrl: 'http://nas.local:8989', statusCheck: false },
};

/** A live stream that sends these tiles' data, then stays open. */
async function* stream(tiles: TileData[]) {
  yield* tiles;
  await new Promise(() => {});
}

/** The board page for an account, over an API that answers with these widgets, statuses and live data, and any other calls given. Returns the API, to see what was called. */
export function renderBoard(
  role: Account['role'],
  widgets: Widget[] = [jellyfin],
  {
    statuses = [],
    live = [],
    calls = {},
  }: { statuses?: WidgetStatus[]; live?: TileData[]; calls?: object } = {},
) {
  const api = {
    board: { get: async () => ({ widgets }) },
    status: { list: async () => statuses },
    live: { watch: async () => stream(live), act: vi.fn(async () => {}) },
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
  return api;
}
