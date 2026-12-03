import { describe, expect, test } from 'bun:test';
import type { AppHttp } from '../src/platform/app-http.ts';
import { createTrueNasClient, type TrueNasStats } from '../src/platform/clients/truenas.ts';
import { fakeTrueNas } from './fake-truenas.ts';
import { testApp, watch } from './helpers.ts';

const KEY = 'test-key';
const URL_ = 'https://nas.local';
/** The TrueNAS web page answers plain https. */
const page: AppHttp = async () => ({ status: 302, json: undefined });

const pools = [
  { name: 'tank', status: 'ONLINE', healthy: true, size: 8e12, allocated: 6e12, topology: {} },
  { name: 'fast', status: 'DEGRADED', healthy: false, size: 1e12, allocated: 2e11 },
];
const alerts = [
  {
    level: 'WARNING',
    formatted: 'Pool fast is DEGRADED',
    dismissed: false,
    datetime: { $date: 1764790000000 },
  },
  { level: 'INFO', formatted: 'An old note', dismissed: true, datetime: { $date: 1764700000000 } },
];

/** Opens a client on a fake TrueNAS and waits for its first live reading. */
async function firstReading(nas: ReturnType<typeof fakeTrueNas>, fields: unknown) {
  const client = createTrueNasClient({ http: page, url: URL_, key: KEY, socket: nas.socket });
  const reading = new Promise<TrueNasStats>((resolve, reject) => {
    client.watchStats(resolve, reject);
  });
  await Bun.sleep(5);
  nas.state.emit(fields);
  return { client, reading: await reading };
}

describe('TrueNAS client', () => {
  test('25.04 and later: JSON-RPC at /api/current', async () => {
    const nas = fakeTrueNas({
      dialect: 'jsonrpc',
      key: KEY,
      answers: {
        'system.info': { version: '25.04.2.1', hostname: 'truenas', uptime_seconds: 86400.6 },
        'pool.query': pools,
        'alert.list': alerts,
        'app.query': [
          { name: 'jellyfin', upgrade_available: true, image_updates_available: false },
          { name: 'immich', upgrade_available: false, image_updates_available: false },
        ],
      },
    });
    const { client, reading } = await firstReading(nas, {
      cpu: { cpu: { usage: 12.5, temp: 48 }, cpu0: { usage: 10, temp: 47 } },
      memory: { physical_memory_total: 32e9, physical_memory_available: 8e9, arc_size: 16e9 },
    });

    expect(reading).toEqual({ cpu: 12.5, temp: 48, memory: { total: 32e9, available: 8e9, arc: 16e9 } });
    expect(await client.info()).toEqual({ version: '25.04.2.1', hostname: 'truenas', uptime: 86401 });
    expect(await client.pools()).toEqual([
      { name: 'tank', healthy: true, status: 'ONLINE', size: 8e12, used: 6e12 },
      { name: 'fast', healthy: false, status: 'DEGRADED', size: 1e12, used: 2e11 },
    ]);
    expect(await client.alerts()).toEqual([
      { level: 'warning', text: 'Pool fast is DEGRADED', at: 1764790000000 },
    ]);
    expect(await client.appUpdates()).toBe(1);
    expect(nas.state.opened).toEqual(['/api/current']);
    client.close();
  });

  test('24.04: falls back to the older protocol at /websocket', async () => {
    const nas = fakeTrueNas({
      dialect: 'legacy',
      key: KEY,
      answers: {
        'system.info': { version: 'TrueNAS-SCALE-24.04.2.3', hostname: 'truenas', uptime_seconds: 60 },
        'chart.release.query': [
          { name: 'jellyfin', update_available: false, container_images_update_available: true },
        ],
      },
    });
    const { client, reading } = await firstReading(nas, {
      cpu: { '0': { usage: 30 }, average: { usage: 25 }, temperature_celsius: { cpu0: 40, cpu1: 50 } },
      virtual_memory: { total: 16e9, available: 4e9, percent: 75 },
      zfs: { arc_size: 6e9 },
      memory: { classes: { arc: 6e9 } },
    });

    expect(reading).toEqual({ cpu: 25, temp: 45, memory: { total: 16e9, available: 4e9, arc: 6e9 } });
    expect((await client.about()).version).toBe('24.04.2.3');
    expect(await client.appUpdates()).toBe(1);
    expect(nas.state.opened).toEqual(['/websocket']);
    client.close();
  });

  test('a refused key is refused', async () => {
    const nas = fakeTrueNas({ dialect: 'jsonrpc', key: 'another-key', answers: {} });
    const client = createTrueNasClient({ http: page, url: URL_, key: KEY, socket: nas.socket });
    await expect(client.about()).rejects.toMatchObject({ kind: 'refused' });
  });

  test('an address that answers but takes no TrueNAS socket is not TrueNAS', async () => {
    const socket = async () => {
      throw new Error('404');
    };
    const client = createTrueNasClient({ http: page, url: URL_, key: KEY, socket });
    await expect(client.about()).rejects.toMatchObject({ kind: 'notThisApp' });
  });

  test('the socket closes once nothing has used it for a while', async () => {
    const nas = fakeTrueNas({
      dialect: 'jsonrpc',
      key: KEY,
      answers: { 'system.info': { version: '25.04.2.1', hostname: 'truenas', uptime_seconds: 1 } },
    });
    const client = createTrueNasClient({ http: page, url: URL_, key: KEY, socket: nas.socket, idleMs: 20 });
    await client.info();
    expect(nas.state.closed).toBe(0);
    await Bun.sleep(40);
    expect(nas.state.closed).toBe(1);
  });
});

describe('TrueNAS tile', () => {
  test('a TrueNAS tile shows the live readings TrueNAS sends', async () => {
    const nas = fakeTrueNas({
      dialect: 'legacy',
      key: 'key',
      answers: {
        'system.info': { version: '24.04.2.3', hostname: 'nas', uptime_seconds: 60 },
        'alert.list': [],
      },
    });
    const t = testApp({
      deps: { appHttp: async () => ({ status: 302, json: undefined }), trueNasSocket: nas.socket },
    });
    const admin = await t.withAdmin();
    const tile = await admin.widgets.create({
      kind: 'app',
      settings: {
        name: 'TrueNAS',
        homeUrl: 'https://nas.local',
        statusCheck: true,
        connection: { integration: 'truenas', view: 'server' },
      },
      apiKey: 'key',
    });
    await admin.widgets.resize({ id: tile.id, size: 'wide' });
    const board = await watch(admin);
    await Bun.sleep(20);
    nas.state.emit({
      cpu: { average: { usage: 12 }, temperature_celsius: { cpu0: 42, cpu1: 44 } },
      virtual_memory: { total: 32e9, available: 8e9 },
      zfs: { arc_size: 16e9 },
    });
    await Bun.sleep(20);
    expect(board.got.at(-1)?.data).toMatchObject({ cpu: 0.12, memory: 0.25, temp: 43 });
    await board.close();
  });
});
