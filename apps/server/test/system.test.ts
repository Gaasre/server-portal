import { describe, expect, test } from 'bun:test';
import { testApp } from './helpers.ts';

describe('system', () => {
  test('reports the version without signing in', async () => {
    const { client } = testApp();
    expect(await client().system.info()).toEqual({ name: 'Server Portal', version: '0.0.0-test' });
  });

  test('refuses API calls on a name the portal does not know', async () => {
    const { app } = testApp({ env: { PUBLIC_URL: 'https://portal.example.com' } });
    const res = await app.request('http://evil.example.net/rpc/system/info', { method: 'POST' });
    expect(res.status).toBe(421);
  });
});
