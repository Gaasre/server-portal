import type { TrueNasViews } from '@server-portal/contract';
import type { AppProblem } from '../../platform/app-http.ts';
import {
  createTrueNasClient,
  type TrueNasClient,
  type TrueNasStats,
} from '../../platform/clients/truenas.ts';
import type { ClientDeps, Detail, IntegrationServerPart, Target } from '../part.ts';
import { short } from '../part.ts';

const LIVE_MS = 5_000;
/** Pools, alerts, app updates and uptime change slowly: asked for every 2 minutes. */
const SLOW_MS = 2 * 60_000;
/** The live readings stop this long after the last board stopped asking. */
const LINGER_MS = 20_000;
/** The first reading usually comes within 2 s of subscribing. */
const FIRST_MS = 4_000;
/** Readings kept for a live line: two minutes at one every 5 s. */
const HISTORY = 24;
/** Pools a Tall or Large tile has room for, the unhealthy ones first. */
const POOLS = 4;
/** Alerts a Large tile has room for, the most serious first. */
const ALERTS = 3;
const SEVERITY = ['critical', 'error', 'warning', 'notice', 'info'];
const rank = (level: string) => {
  const i = SEVERITY.indexOf(level);
  return i < 0 ? SEVERITY.length : i;
};

type Slow = {
  at: number;
  alerts: { level: string; text: string }[];
  pools?: Awaited<ReturnType<TrueNasClient['pools']>>;
  updates?: number;
  uptime?: { seconds: number; at: number };
};

/** One TrueNAS's live readings, shared by every tile connected to it with the same key. */
type Watch = {
  deps: ClientDeps;
  client: TrueNasClient;
  latest: TrueNasStats | null;
  history: { cpu: number[]; memory: number[]; temp: number[]; at: number };
  problem: AppProblem | null;
  stop: (() => void) | null;
  first: Promise<void>;
  linger?: Timer;
  slow?: Slow;
};

const watches = new Map<string, Watch>();

/** Memory used by services: what is neither free nor the ZFS cache, which gives itself back. */
const memoryOf = (s: TrueNasStats) =>
  s.memory.total
    ? Math.min(1, Math.max(0, (s.memory.total - s.memory.available - s.memory.arc) / s.memory.total))
    : 0;

/** Stops the live readings and forgets the last one, so a stale reading is never sent as live. */
function quiet(w: Watch) {
  w.stop?.();
  w.stop = null;
  w.latest = null;
}

function watchOf(deps: ClientDeps, target: Target) {
  const id = `${target.url} ${target.key}`;
  const had = watches.get(id);
  if (had?.deps === deps) return had;
  if (had) quiet(had);
  had?.client.close();
  const w: Watch = {
    deps,
    client: createTrueNasClient({ http: deps.http, socket: deps.socket, ...target }),
    latest: null,
    history: { cpu: [], memory: [], temp: [], at: 0 },
    problem: null,
    stop: null,
    first: Promise.resolve(),
  };
  watches.set(id, w);
  return w;
}

/** Listens to the live readings, unless it already does. A stream that ended starts again. */
function listen(w: Watch) {
  if (w.stop) return;
  w.problem = null;
  let settle = () => {};
  w.first = new Promise((resolve) => {
    settle = resolve;
  });
  w.stop = w.client.watchStats(
    (s) => {
      w.latest = s;
      settle();
    },
    (p) => {
      w.problem = p;
      w.stop = null;
      w.latest = null;
      settle();
    },
  );
}

/** Keeps one reading every 5 s, however many tiles ask. */
function remember(w: Watch, s: TrueNasStats) {
  const h = w.history;
  if (Date.now() - h.at < LIVE_MS - 500) return;
  h.at = Date.now();
  const push = (list: number[], v: number) => {
    list.push(v);
    if (list.length > HISTORY) list.shift();
  };
  push(h.cpu, s.cpu / 100);
  push(h.memory, memoryOf(s));
  if (s.temp !== null) push(h.temp, s.temp);
}

/** What changes slowly, fetched again once it is 2 minutes old or a larger size needs more of it. */
async function slowOf(w: Watch, detail: Detail) {
  const pools = detail === 'list' || detail === 'full';
  const more = detail === 'full';
  const s = w.slow;
  if (s && Date.now() - s.at < SLOW_MS && (!pools || s.pools) && (!more || s.updates !== undefined)) return s;
  const [alerts, poolList, updates, info] = await Promise.all([
    w.client.alerts(),
    pools ? w.client.pools() : undefined,
    more ? w.client.appUpdates() : undefined,
    more ? w.client.info() : undefined,
  ]);
  w.slow = {
    at: Date.now(),
    alerts: alerts
      .map((a) => ({ level: a.level, text: a.text }))
      .sort((a, b) => rank(a.level) - rank(b.level)),
    pools: poolList,
    updates,
    uptime: info && { seconds: info.uptime, at: Date.now() },
  };
  return w.slow;
}

export const truenas: IntegrationServerPart = {
  async check({ http, socket }, t) {
    const client = createTrueNasClient({ http, socket, ...t });
    try {
      const about = await client.about();
      return `TrueNAS ${short(about.version)} on ${about.hostname}`;
    } finally {
      client.close();
    }
  },

  /**
   * A Small tile counts alerts every 2 minutes. Larger sizes show the live readings, which
   * TrueNAS sends about every 2 s; the tile is given them every 5 s, while a board asks.
   */
  async load(ctx) {
    const w = watchOf(ctx.deps, ctx.target);
    const live = ctx.detail !== 'count';
    if (live) {
      listen(w);
      clearTimeout(w.linger);
      w.linger = setTimeout(() => quiet(w), LINGER_MS);
      w.linger.unref?.();
      if (!w.latest) await Promise.race([w.first, Bun.sleep(FIRST_MS)]);
      if (w.problem) throw w.problem;
    }
    const slow = await slowOf(w, ctx.detail);
    const s = live ? w.latest : null;
    if (s) remember(w, s);
    const full = ctx.detail === 'full';
    const pools = ctx.detail === 'list' || full ? (slow.pools ?? []) : [];
    const data: TrueNasViews['server'] = {
      alertCount: slow.alerts.length,
      alerts: full ? slow.alerts.slice(0, ALERTS) : [],
      cpu: s ? s.cpu / 100 : null,
      memory: s ? memoryOf(s) : null,
      temp: s?.temp ?? null,
      history: full
        ? { cpu: [...w.history.cpu], memory: [...w.history.memory], temp: [...w.history.temp] }
        : null,
      pools: [...pools]
        .sort((a, b) => Number(a.healthy) - Number(b.healthy))
        .slice(0, POOLS)
        .map((p) => ({ name: p.name, healthy: p.healthy, status: p.status, used: p.used, size: p.size })),
      updates: full ? (slow.updates ?? null) : null,
      uptime:
        full && slow.uptime ? Math.round(slow.uptime.seconds + (Date.now() - slow.uptime.at) / 1000) : null,
    };
    return { data, nextMs: live ? LIVE_MS : SLOW_MS };
  },
};
