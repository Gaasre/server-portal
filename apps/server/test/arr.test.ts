import { describe, expect, test } from 'bun:test';
import type { IntegrationId } from '@server-portal/contract';
import { fakeApp } from './fake-app.ts';
import { handClock, testApp, watch } from './helpers.ts';

const DAY = 24 * 60 * 60_000;

/** A portal with one Tall tile connected to a fake Sonarr or Radarr that answers `answers`. */
async function portal(integration: IntegrationId, view: string, answers: Record<string, unknown>) {
  const appName = integration === 'sonarr' ? 'Sonarr' : 'Radarr';
  const app = fakeApp({ 'GET /api/v3/system/status': { appName, version: '4.0.11' }, ...answers });
  const hand = handClock();
  const t = testApp({ deps: { appHttp: app.http, clock: hand.clock } });
  const admin = await t.withAdmin();
  const tile = await admin.widgets.create({
    kind: 'app',
    settings: {
      name: appName,
      homeUrl: 'http://nas.local:8989',
      statusCheck: true,
      connection: { integration, view },
    },
    apiKey: 'key',
  });
  await admin.widgets.resize({ id: tile.id, size: 'tall' });
  const calls = (path: string) => app.requests.filter((r) => new URL(r.url).pathname === path).length;
  return { admin, calls, turn: hand.turn };
}

describe('Sonarr and Radarr', () => {
  test('a queue with a running download is asked about again after 10 seconds', async () => {
    const p = await portal('sonarr', 'queue', {
      'GET /api/v3/queue': {
        totalRecords: 1,
        records: [
          {
            id: 7,
            seriesId: 3,
            size: 100,
            sizeleft: 40,
            status: 'downloading',
            series: { title: 'Kestrel' },
            episode: { seasonNumber: 1, episodeNumber: 3, title: 'The Ridge' },
          },
        ],
      },
    });
    const board = await watch(p.admin);
    expect(board.got[0]?.data).toMatchObject({
      total: 1,
      items: [{ title: 'Kestrel', episode: { season: 1, number: 3 }, state: 'downloading', progress: 0.6 }],
    });
    await p.turn(10_000);
    expect(p.calls('/api/v3/queue')).toBe(2);
    await board.close();
  });

  test('a movie comes up for the release that falls in the week', async () => {
    const at = (days: number) => new Date(Date.now() + days * DAY).toISOString();
    const p = await portal('radarr', 'comingUp', {
      'GET /api/v3/calendar': [
        { id: 4, title: 'Night Ferry', inCinemas: at(-60), digitalRelease: at(3), physicalRelease: at(40) },
      ],
    });
    const board = await watch(p.admin);
    expect(board.got[0]?.data).toMatchObject({ items: [{ title: 'Night Ferry', release: 'digital' }] });
    await board.close();
  });
});
