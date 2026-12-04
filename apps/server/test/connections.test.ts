import { describe, expect, test } from 'bun:test';
import { fakeApp } from './fake-app.ts';
import { testApp } from './helpers.ts';

const KEY = 'sonarr-key';

/** A portal whose Sonarr at nas.local:8989 takes only `KEY`. */
async function portal() {
  const sonarr = fakeApp({ 'GET /api/v3/system/status': { appName: 'Sonarr', version: '4.0.11.2680' } });
  const http: typeof sonarr.http = (req) =>
    req.headers?.['X-Api-Key'] === KEY ? sonarr.http(req) : Promise.resolve({ status: 401, json: undefined });
  const t = testApp({ deps: { appHttp: http } });
  return { admin: await t.withAdmin() };
}

const connected = (settings: object = {}) => ({
  name: 'Sonarr',
  homeUrl: 'http://nas.local:8989',
  statusCheck: true,
  connection: { integration: 'sonarr' as const, view: 'comingUp' },
  ...settings,
});

describe('connected tiles', () => {
  test('a working key is saved and says what it found, but never comes back', async () => {
    const { admin } = await portal();
    const saved = await admin.widgets.create({ kind: 'app', settings: connected(), apiKey: KEY });
    expect(saved.checked).toBe('Sonarr 4.0.11');
    const [tile] = (await admin.board.get()).widgets;
    expect(tile).toMatchObject({ keySaved: true });
    expect(JSON.stringify(tile)).not.toContain(KEY);
  });

  test('a key the app refuses is not saved', async () => {
    const { admin } = await portal();
    const save = admin.widgets.create({ kind: 'app', settings: connected(), apiKey: 'wrong-key' });
    await expect(save).rejects.toMatchObject({
      message: 'Sonarr refused the key.',
      data: { problem: 'refused' },
    });
    expect((await admin.board.get()).widgets).toEqual([]);
  });

  test('a TrueNAS connection over plain http is refused', async () => {
    const { admin } = await portal();
    const settings = connected({
      name: 'TrueNAS',
      homeUrl: 'http://nas.local',
      connection: { integration: 'truenas', view: 'server' },
    });
    const err = await admin.widgets.create({ kind: 'app', settings, apiKey: KEY }).catch((e) => e);
    expect(err.data.issues[0].message).toBe('TrueNAS is only called over https. Use an https address.');
  });
});
