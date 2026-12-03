import { describe, expect, test } from 'bun:test';
import type { TileData } from '@server-portal/contract';
import type { IntegrationServerPart, LoadContext } from '../src/integrations/part.ts';
import { AppProblem } from '../src/platform/app-http.ts';
import type { Clock } from '../src/platform/clock.ts';
import { testApp } from './helpers.ts';

/** A clock that moves only when a test turns it. */
function handClock() {
  let now = 1_000_000;
  let timers: { at: number; fn: () => void }[] = [];
  const clock: Clock = {
    now: () => now,
    after(ms, fn) {
      const timer = { at: now + ms, fn };
      timers.push(timer);
      return () => {
        timers = timers.filter((t) => t !== timer);
      };
    },
  };
  /** Moves the time on, runs what fell due, and lets the jobs it started finish. */
  async function turn(ms: number) {
    now += ms;
    for (const t of timers.filter((t) => t.at <= now)) {
      timers = timers.filter((other) => other !== t);
      t.fn();
    }
    await Bun.sleep(5);
  }
  return { clock, turn };
}

/** A portal with a fake Sonarr whose loader answers `answer()` and asks again after a minute. */
async function portal(answer: (ctx: LoadContext) => unknown, more: Partial<IntegrationServerPart> = {}) {
  const hand = handClock();
  let loads = 0;
  const sonarr: IntegrationServerPart = {
    check: async () => 'Sonarr 4.0.11',
    async load(ctx) {
      loads++;
      return { data: answer(ctx), nextMs: 60_000 };
    },
    ...more,
  };
  const t = testApp({ deps: { clock: hand.clock, integrations: { sonarr } } });
  const admin = await t.withAdmin();
  const tile = await admin.widgets.create({
    kind: 'app',
    settings: {
      name: 'Sonarr',
      homeUrl: 'http://nas.local:8989',
      statusCheck: true,
      connection: { integration: 'sonarr', view: 'queue' },
    },
    apiKey: 'sonarr-key',
  });
  return { t, admin, tile, loads: () => loads, turn: hand.turn };
}

/** Opens a board's stream and collects what it sends. */
async function watch(client: Awaited<ReturnType<typeof portal>>['admin']) {
  const stream = await client.live.watch();
  const got: TileData[] = [];
  // Closing the stream ends this loop with an abort, as when a tab closes.
  (async () => {
    for await (const tile of stream) got.push(tile);
  })().catch(() => {});
  await Bun.sleep(5);
  return { got, close: () => stream.return() };
}

describe('live data', () => {
  test('nothing is fetched while no board is open', async () => {
    const p = await portal(() => ({ queued: 1 }));
    await p.turn(10 * 60_000);
    expect(p.loads()).toBe(0);
    const board = await watch(p.admin);
    await board.close();
    await Bun.sleep(5);
    expect(p.loads()).toBe(1);
    await p.turn(10 * 60_000);
    expect(p.loads()).toBe(1);
  });

  test('a board gets a tile’s data once, then again only when it changes', async () => {
    let queued = 1;
    const p = await portal(() => ({ queued }));
    const board = await watch(p.admin);
    expect(board.got.map((t) => t.data)).toEqual([{ queued: 1 }]);
    await p.turn(60_000);
    expect(p.loads()).toBe(2);
    expect(board.got).toHaveLength(1);
    queued = 2;
    await p.turn(60_000);
    expect(board.got.map((t) => t.data)).toEqual([{ queued: 1 }, { queued: 2 }]);
    await board.close();
  });

  test('a failing app keeps its last data, says why, and is asked again later', async () => {
    let up = true;
    const p = await portal(() => {
      if (!up) throw new AppProblem('unreachable');
      return { queued: 1 };
    });
    const board = await watch(p.admin);
    up = false;
    await p.turn(60_000);
    expect(board.got.at(-1)).toMatchObject({ data: { queued: 1 }, problem: 'unreachable' });
    const tries = p.loads();
    await p.turn(59_000);
    expect(p.loads()).toBe(tries);
    await p.turn(2 * 60_000);
    expect(p.loads()).toBe(tries + 1);
    await board.close();
  });

  test('a member cannot run a tile’s actions', async () => {
    const p = await portal(() => ({}));
    const member = await p.t.withMember(p.admin);
    const act = member.live.act({ widgetId: p.tile.id, action: 'approve', input: { id: 1 } });
    await expect(act).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });
});

describe('images', () => {
  const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);

  /** A board whose Sonarr tile shows one poster, and a way to ask the portal for it. */
  async function poster() {
    let fetched = 0;
    const p = await portal((ctx) => ({ poster: ctx.image('api/v3/mediacover/1/poster-250.jpg') }), {
      async image() {
        fetched++;
        return JPEG;
      },
    });
    const board = await watch(p.admin);
    await board.close();
    const ref = (board.got[0]!.data as { poster: string }).poster;
    const cookie = await p.t.sessionCookie('alex@example.com', 'admin-password');
    const get = (path: string) => p.t.app.request(`http://localhost${path}`, { headers: { cookie } });
    return { ref, get, fetched: () => fetched };
  }

  test('a poster is fetched from the app once, then served from the cache', async () => {
    const img = await poster();
    const first = await img.get(img.ref);
    expect(first.headers.get('content-type')).toBe('image/jpeg');
    expect(first.headers.get('content-security-policy')).toBe('sandbox');
    expect(new Uint8Array(await first.arrayBuffer())).toEqual(JPEG);
    expect((await img.get(img.ref)).status).toBe(200);
    expect(img.fetched()).toBe(1);
  });

  test('a reference changed by hand is refused', async () => {
    const img = await poster();
    const [payload, mac] = img.ref.split('/').at(-1)!.split('.');
    const [id] = JSON.parse(Buffer.from(payload!, 'base64url').toString());
    const forged = Buffer.from(JSON.stringify([id, 'app', 'api/v3/system/status'])).toString('base64url');
    expect((await img.get(`/api/live/images/${forged}.${mac}`)).status).toBe(404);
    expect(img.fetched()).toBe(0);
  });
});
