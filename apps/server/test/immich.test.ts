import { expect, test } from 'bun:test';
import { fakeApp } from './fake-app.ts';
import { testApp, watch } from './helpers.ts';

test('only a Large Immich tile with On this day turned on gets the photo', async () => {
  const app = fakeApp({
    'GET /api/server/about': { version: 'v1.123.0' },
    'GET /api/server/statistics': { photos: 12000, videos: 800, usage: 5e11 },
    'GET /api/server/storage': { diskSizeRaw: 4e12, diskUseRaw: 1e12 },
    'GET /api/memories': [
      { type: 'on_this_day', data: { year: 2019 }, assets: [{ id: 'p1', type: 'IMAGE' }] },
    ],
  });
  const t = testApp({ deps: { appHttp: app.http } });
  const admin = await t.withAdmin();
  const tile = async (onThisDay: boolean) => {
    const w = await admin.widgets.create({
      kind: 'app',
      settings: {
        name: 'Immich',
        homeUrl: 'http://nas.local:2283',
        statusCheck: true,
        connection: { integration: 'immich', view: 'library', options: { onThisDay } },
      },
      apiKey: 'key',
    });
    await admin.widgets.resize({ id: w.id, size: 'large' });
    return w.id;
  };
  const on = await tile(true);
  const off = await tile(false);
  const board = await watch(admin);
  const sent = (id: string) => board.got.find((d) => d.id === id)?.data;
  expect(sent(on)).toMatchObject({ photos: 12000, used: 5e11, disk: 4e12, onThisDay: { year: 2019 } });
  expect(sent(off)).toMatchObject({ photos: 12000, onThisDay: null });
  await board.close();
});
