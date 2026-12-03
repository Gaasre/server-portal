import { expect, test } from 'bun:test';
import { fakeApp } from './fake-app.ts';
import { testApp, watch } from './helpers.ts';

test('with nobody watching, Now playing sends what was added lately', async () => {
  const app = fakeApp({
    'GET /System/Info': { Version: '10.10.3', ServerName: 'nas' },
    'GET /Sessions': [{ UserName: 'Sam', DeviceName: 'Phone' }],
    'GET /Items': {
      Items: [
        {
          Id: 'm1',
          Name: 'Night Ferry',
          Type: 'Movie',
          ProductionYear: 2026,
          DateCreated: '2026-12-02T10:00:00Z',
        },
      ],
    },
  });
  const t = testApp({ deps: { appHttp: app.http } });
  const admin = await t.withAdmin();
  const tile = await admin.widgets.create({
    kind: 'app',
    settings: {
      name: 'Jellyfin',
      homeUrl: 'http://nas.local:8096',
      statusCheck: true,
      connection: { integration: 'jellyfin', view: 'nowPlaying' },
    },
    apiKey: 'key',
  });
  await admin.widgets.resize({ id: tile.id, size: 'tall' });
  const board = await watch(admin);
  expect(board.got[0]?.data).toMatchObject({
    total: 0,
    streams: [],
    latest: [{ title: 'Night Ferry', year: 2026 }],
  });
  await board.close();
});
