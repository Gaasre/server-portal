import { expect, test } from 'bun:test';
import type { AppHttp } from '../src/platform/app-http.ts';
import { fakeApp } from './fake-app.ts';
import { testApp, watch } from './helpers.ts';

const DAY = 24 * 60 * 60_000;
const at = (days: number) => new Date(Date.now() + days * DAY).toISOString();

test("Coming up merges the board's Sonarr and Radarr weeks by date", async () => {
  const sonarr = fakeApp({
    'GET /api/v3/system/status': { appName: 'Sonarr', version: '4.0.11' },
    'GET /api/v3/calendar': [
      {
        id: 11,
        seriesId: 3,
        seasonNumber: 2,
        episodeNumber: 5,
        airDateUtc: at(3),
        hasFile: false,
        series: { title: 'Kestrel' },
      },
    ],
  });
  const radarr = fakeApp({
    'GET /api/v3/system/status': { appName: 'Radarr', version: '5.4.0' },
    'GET /api/v3/calendar': [{ id: 4, title: 'Night Ferry', digitalRelease: at(1) }],
  });
  // Each fake answers at its own port.
  const http: AppHttp = (req) => (new URL(req.url).port === '8989' ? sonarr : radarr).http(req);
  const admin = await testApp({ deps: { appHttp: http } }).withAdmin();
  for (const [name, port] of [
    ['Sonarr', 8989],
    ['Radarr', 7878],
  ] as const) {
    await admin.widgets.create({
      kind: 'app',
      settings: {
        name,
        homeUrl: `http://nas.local:${port}`,
        statusCheck: true,
        connection: { integration: name === 'Sonarr' ? 'sonarr' : 'radarr', view: 'queue' },
      },
      apiKey: 'key',
    });
  }
  const week = await admin.widgets.create({ kind: 'comingUp', settings: {} });
  const board = await watch(admin);
  expect(board.got.find((d) => d.id === week.id)?.data).toMatchObject({
    sources: 2,
    items: [
      { title: 'Night Ferry', from: 'radarr', release: 'digital' },
      { title: 'Kestrel', from: 'sonarr', episode: { season: 2, number: 5 } },
    ],
  });
  await board.close();
});
