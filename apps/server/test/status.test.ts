import { describe, expect, test } from 'bun:test';
import type { AppSettings } from '@server-portal/contract';
import { testApp } from './helpers.ts';

/** A portal whose apps answer with these status codes, or not at all (null or missing). */
async function portal(answers: Record<string, number | null>) {
  const t = testApp({ deps: { probe: async (url) => answers[url] ?? null } });
  const admin = await t.withAdmin();
  const add = (name: string, links: Partial<AppSettings>, statusCheck = true) =>
    admin.widgets.create({ kind: 'app', settings: { name, statusCheck, ...links } });
  const statusOf = async (id: string) => {
    await t.status.runRound();
    return (await admin.status.list()).find((s) => s.id === id)?.status;
  };
  return { add, statusOf };
}

describe('status', () => {
  test('any reply below 500 is up, login pages and redirects included', async () => {
    const p = await portal({
      'http://nas.local:1': 200,
      'http://nas.local:2': 302,
      'http://nas.local:3': 401,
    });
    for (const port of [1, 2, 3]) {
      const tile = await p.add(`App ${port}`, { homeUrl: `http://nas.local:${port}` });
      expect(await p.statusOf(tile.id)).toBe('up');
    }
  });

  test('a 5xx or no answer is down', async () => {
    const p = await portal({ 'http://nas.local:1': 503 });
    const failing = await p.add('Failing', { homeUrl: 'http://nas.local:1' });
    const silent = await p.add('Silent', { homeUrl: 'http://nas.local:2' });
    expect(await p.statusOf(failing.id)).toBe('down');
    expect(await p.statusOf(silent.id)).toBe('down');
  });

  test('checks the home link, or the internet link when there is none', async () => {
    const p = await portal({ 'http://nas.local:1': 200, 'https://away.example.com': 200 });
    const both = await p.add('Both', {
      homeUrl: 'http://nas.local:1',
      internetUrl: 'https://gone.example.com',
    });
    const away = await p.add('Away', { internetUrl: 'https://away.example.com' });
    expect(await p.statusOf(both.id)).toBe('up');
    expect(await p.statusOf(away.id)).toBe('up');
  });

  test('a tile with its check off is not checked', async () => {
    const p = await portal({ 'http://nas.local:1': 200 });
    const tile = await p.add('Quiet', { homeUrl: 'http://nas.local:1' }, false);
    expect(await p.statusOf(tile.id)).toBeUndefined();
  });
});
