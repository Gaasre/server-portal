import { expect, test } from 'bun:test';
import { fakeApp } from './fake-app.ts';
import { handClock, testApp, watch } from './helpers.ts';

test('approving a request tells Overseerr, and every tile of it moves on', async () => {
  const request = (status: number, media: number) => ({
    id: 12,
    status,
    type: 'movie',
    media: { tmdbId: 603, status: media },
    requestedBy: { displayName: 'Sam' },
    createdAt: '2026-12-01T10:00:00.000Z',
  });
  const app = fakeApp({
    'GET /api/v1/status': { version: '1.33.2' },
    'GET /api/v1/request/count': { total: 1, pending: 1 },
    'GET /api/v1/request': { pageInfo: { results: 1 }, results: [request(1, 2)] },
    'GET /api/v1/movie/603': { title: 'Night Ferry', posterPath: '/night-ferry.jpg' },
    'POST /api/v1/request/12/approve': {},
  });
  const hand = handClock();
  const t = testApp({ deps: { appHttp: app.http, clock: hand.clock } });
  const admin = await t.withAdmin();
  const add = () =>
    admin.widgets.create({
      kind: 'app',
      settings: {
        name: 'Overseerr',
        homeUrl: 'http://nas.local:5055',
        statusCheck: true,
        connection: { integration: 'overseerr', view: 'requests' },
      },
      apiKey: 'key',
    });
  const list = await add();
  const badge = await add();
  await admin.widgets.resize({ id: list.id, size: 'tall' });
  const board = await watch(admin);
  const last = (id: string) => board.got.findLast((tile) => tile.id === id)?.data;
  expect(last(list.id)).toMatchObject({ items: [{ title: 'Night Ferry', by: 'Sam', stage: 'pending' }] });

  // What Overseerr answers once the request is approved.
  app.answers['GET /api/v1/request/count'] = { total: 1, processing: 1 };
  app.answers['GET /api/v1/request'] = { pageInfo: { results: 1 }, results: [request(2, 3)] };
  await admin.live.act({ widgetId: list.id, action: 'approve', input: { id: 12 } });
  await hand.turn(0);
  expect(app.requests.some((r) => r.method === 'POST' && r.url.endsWith('/request/12/approve'))).toBe(true);
  expect(last(list.id)).toMatchObject({ items: [{ stage: 'processing' }] });
  expect(last(badge.id)).toMatchObject({ counts: { pending: 0 } });
  await board.close();
});
