import { z } from 'zod';
import { AppProblem } from '../app-http.ts';
import { type ClientOptions, maybeText, under } from './rest.ts';
import type { SocketLink, TrueNasSocket } from './truenas-socket.ts';

/**
 * TrueNAS speaks two dialects over its WebSocket API, with the same method names:
 * JSON-RPC 2.0 at `/api/current` from 25.04, and the older middleware protocol at
 * `/websocket` on 24.04 and 24.10. The client tries them in this order.
 */
const DIALECTS = [
  { name: 'jsonrpc', path: 'api/current' },
  { name: 'legacy', path: 'websocket' },
] as const;
type Dialect = (typeof DIALECTS)[number]['name'];

const REALTIME = 'reporting.realtime';

type Connection = {
  call(method: string, params?: unknown[]): Promise<unknown>;
  /** Listens to an event source until TrueNAS ends it (`onGone`). Resolves to a function that stops listening. */
  subscribe(name: string, onFields: (fields: unknown) => void, onGone: () => void): Promise<() => void>;
  close(): void;
};

/** A TrueNAS error, in either dialect, as a typed problem. Only its errno name and reason are kept. */
function problemOf(error: unknown) {
  const e = (error ?? {}) as {
    code?: number;
    errname?: string;
    reason?: string;
    data?: { errname?: string };
  };
  const name = e.errname ?? e.data?.errname;
  if (name === 'EACCES' || name === 'ENOTAUTHENTICATED') return new AppProblem('refused');
  if (e.code === -32601) return new AppProblem('unexpected', 'method does not exist');
  return new AppProblem('failed', name ?? 'call failed');
}

/** Opens one socket in one dialect and shakes hands. Rejects when the socket does not open. */
async function open(
  socket: TrueNasSocket,
  url: string,
  dialect: Dialect,
  callMs: number,
  onDrop: () => void,
): Promise<Connection> {
  const pending = new Map<string, { resolve(v: unknown): void; reject(p: AppProblem): void; timer: Timer }>();
  const listeners = new Map<string, { onFields(fields: unknown): void; onGone(): void }>();
  /** The older protocol names a subscription by its id when it ends it. */
  const subscriptions = new Map<string, string>();
  let next = 0;
  let closed = false;

  const settle = (id: unknown, result: unknown, error?: unknown) => {
    const p = pending.get(String(id));
    if (!p) return;
    pending.delete(String(id));
    clearTimeout(p.timer);
    if (error) p.reject(problemOf(error));
    else p.resolve(result);
  };

  const receive = (text: string) => {
    let m: Record<string, unknown>;
    try {
      m = JSON.parse(text);
    } catch {
      return;
    }
    // An event: `collection_update` in JSON-RPC, `added` or `changed` in the older protocol.
    const event = (dialect === 'jsonrpc' && m.method === 'collection_update' ? m.params : m) as {
      msg?: string;
      collection?: string;
      fields?: unknown;
    };
    if ((event?.msg === 'added' || event?.msg === 'changed') && event.collection) {
      listeners.get(event.collection)?.onFields(event.fields);
      return;
    }
    if (dialect === 'jsonrpc' && m.method === 'notify_unsubscribed') {
      listeners.get((m.params as { collection?: string })?.collection ?? '')?.onGone();
      return;
    }
    if (dialect === 'jsonrpc') return settle(m.id, m.result, m.error);
    if (m.msg === 'nosub' && !pending.has(String(m.id))) {
      listeners.get(subscriptions.get(String(m.id)) ?? '')?.onGone();
      return;
    }
    if (m.msg === 'connected') return settle('hello', true);
    if (m.msg === 'failed') return settle('hello', null, { reason: 'handshake refused' });
    if (m.msg === 'ready' && Array.isArray(m.subs)) for (const id of m.subs) settle(id, true);
    if (m.msg === 'result' || m.msg === 'nosub') settle(m.id, m.result, m.error);
  };

  const link: SocketLink = await socket(url, {
    message: receive,
    closed() {
      closed = true;
      for (const id of [...pending.keys()]) settle(id, null, { reason: 'socket closed' });
      onDrop();
    },
  });

  const request = (id: string, frame: object) =>
    new Promise<unknown>((resolve, reject) => {
      if (closed) return reject(new AppProblem('unreachable', 'socket closed'));
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new AppProblem('unreachable', 'no answer in time'));
      }, callMs);
      pending.set(id, { resolve, reject, timer });
      link.send(JSON.stringify(frame));
    });

  const call = (method: string, params: unknown[] = []) => {
    const id = String(++next);
    return request(
      id,
      dialect === 'jsonrpc' ? { jsonrpc: '2.0', id, method, params } : { id, msg: 'method', method, params },
    );
  };

  if (dialect === 'legacy') {
    try {
      await request('hello', { msg: 'connect', version: '1', support: ['1'] });
    } catch (err) {
      link.close();
      throw err;
    }
  }

  return {
    call,
    async subscribe(name, onFields, onGone) {
      listeners.set(name, { onFields, onGone });
      const stop = () => listeners.delete(name);
      if (dialect === 'jsonrpc') {
        const subscription = await call('core.subscribe', [name]);
        return () => {
          stop();
          call('core.unsubscribe', [subscription]).catch(() => {});
        };
      }
      const id = String(++next);
      subscriptions.set(id, name);
      await request(id, { id, msg: 'sub', name });
      return () => {
        stop();
        if (!closed) link.send(JSON.stringify({ msg: 'unsub', id }));
      };
    },
    close: () => link.close(),
  };
}

const Info = z
  .object({ version: z.string(), hostname: z.string(), uptime_seconds: z.number() })
  .transform((i) => ({
    version: i.version.replace(/^TrueNAS-SCALE-/, ''),
    hostname: i.hostname,
    uptime: Math.round(i.uptime_seconds),
  }));

const Pool = z.object({
  name: z.string(),
  status: z.string(),
  healthy: z.boolean(),
  size: z.number().nullish(),
  allocated: z.number().nullish(),
});

const Alert = z.object({
  level: z.string(),
  formatted: maybeText,
  dismissed: z.boolean().default(false),
  datetime: z.object({ $date: z.number() }).nullish().catch(null),
});

const flag = z.boolean().nullish();
const Chart = z.object({ update_available: flag, container_images_update_available: flag });
const App = z.object({ upgrade_available: flag, image_updates_available: flag });

/** `reporting.realtime` from 25.04 on. */
const StatsNow = z.object({
  cpu: z.object({ cpu: z.object({ usage: z.number(), temp: z.number().nullish() }) }),
  memory: z.object({
    physical_memory_total: z.number(),
    physical_memory_available: z.number(),
    arc_size: z.number().nullish(),
  }),
});

/** `reporting.realtime` on 24.04 and 24.10. */
const StatsBefore = z.object({
  cpu: z.object({
    average: z.object({ usage: z.number() }),
    temperature_celsius: z.record(z.string(), z.number().nullable()).nullish(),
  }),
  virtual_memory: z.object({ total: z.number(), available: z.number() }),
  zfs: z.object({ arc_size: z.number().nullish() }).nullish(),
});

/** Live readings: CPU use in percent, CPU temperature in °C, and memory in bytes, with the ZFS cache apart. */
export type TrueNasStats = {
  cpu: number;
  temp: number | null;
  memory: { total: number; available: number; arc: number };
};

/** Reads one realtime event in either shape. Null when the shape is unknown, `skip` while TrueNAS has no data yet. */
function statsOf(fields: unknown): TrueNasStats | null | 'skip' {
  if ((fields as { failed_to_connect?: unknown })?.failed_to_connect === true) return 'skip';
  const now = StatsNow.safeParse(fields);
  if (now.success) {
    const { cpu, memory: m } = now.data;
    return {
      cpu: cpu.cpu.usage,
      temp: cpu.cpu.temp ?? null,
      memory: {
        total: m.physical_memory_total,
        available: m.physical_memory_available,
        arc: m.arc_size ?? 0,
      },
    };
  }
  const before = StatsBefore.safeParse(fields);
  if (!before.success) return null;
  const { cpu, virtual_memory: vm, zfs } = before.data;
  const temps = Object.values(cpu.temperature_celsius ?? {}).filter(
    (t): t is number => typeof t === 'number',
  );
  return {
    cpu: cpu.average.usage,
    temp: temps.length ? temps.reduce((a, b) => a + b, 0) / temps.length : null,
    memory: { total: vm.total, available: vm.available, arc: zfs?.arc_size ?? 0 },
  };
}

/** 24.04 lists its apps with `chart.release.query`; 24.10 replaced it with `app.query`. */
function hasChartReleases(version: string) {
  const [major = 0, minor = 0] = (version.match(/(\d+)\.(\d+)/)?.slice(1) ?? []).map(Number);
  return major < 24 || (major === 24 && minor < 10);
}

export type TrueNasOptions = ClientOptions & {
  socket: TrueNasSocket;
  /** How long the socket stays open after its last call or watcher. */
  idleMs?: number;
  /** How long a call may wait for its answer. */
  callMs?: number;
};

/**
 * TrueNAS SCALE over the WebSocket API its own web UI uses, because only that API
 * streams live readings. One socket opens on the first call, is shared by every call
 * and watcher, and closes once it has been idle for `idleMs`. Only ever over https.
 */
export function createTrueNasClient(o: TrueNasOptions) {
  if (new URL(o.url).protocol !== 'https:') throw new Error('TrueNAS is only called over https');
  const idleMs = o.idleMs ?? 30_000;
  const callMs = o.callMs ?? 10_000;

  let connecting: Promise<Connection> | null = null;
  let live: Connection | null = null;
  let busy = 0;
  let idle: Timer | undefined;
  let version: string | null = null;
  const watchers = new Set<(p: AppProblem) => void>();

  async function connect(): Promise<Connection> {
    // A plain request first, so an address that does not answer fails fast, and one that
    // answers but takes no TrueNAS socket is known to be something else.
    const answered = await o.http({ url: o.url }).then(
      () => true,
      () => false,
    );
    if (!answered) throw new AppProblem('unreachable');
    for (const d of DIALECTS) {
      const url = under(o.url, d.path).replace(/^https:/, 'wss:');
      let c: Connection;
      try {
        c = await open(o.socket, url, d.name, callMs, () => dropped(c));
      } catch {
        continue;
      }
      try {
        if ((await c.call('auth.login_with_api_key', [o.key])) !== true) throw new AppProblem('refused');
      } catch (err) {
        c.close();
        throw err;
      }
      live = c;
      return c;
    }
    throw new AppProblem('notThisApp', 'no TrueNAS socket');
  }

  function dropped(c: Connection) {
    if (live !== c) return;
    live = null;
    connecting = null;
    for (const end of [...watchers]) end(new AppProblem('unreachable', 'socket closed'));
  }

  function connection() {
    clearTimeout(idle);
    connecting ??= connect().catch((err) => {
      connecting = null;
      throw err;
    });
    return connecting;
  }

  /** Closes the socket once nothing has used it for `idleMs`. */
  function rest() {
    clearTimeout(idle);
    if (busy === 0 && watchers.size === 0 && connecting) idle = setTimeout(close, idleMs);
  }

  function close() {
    clearTimeout(idle);
    const c = live;
    live = null;
    connecting = null;
    c?.close();
  }

  async function call<S extends z.ZodType>(
    method: string,
    params: unknown[],
    schema: S,
  ): Promise<z.output<S>> {
    busy++;
    try {
      const reply = await (await connection()).call(method, params);
      const parsed = schema.safeParse(reply);
      if (!parsed.success) throw new AppProblem('unexpected', `${method} answered in an unknown shape`);
      return parsed.data;
    } finally {
      busy--;
      rest();
    }
  }

  async function info() {
    const i = await call('system.info', [], Info);
    version = i.version;
    return i;
  }

  return {
    async about() {
      const i = await info();
      return { version: i.version, hostname: i.hostname };
    },

    /** The version, the host name and the uptime in seconds. */
    info,

    /** Each pool's health and space, in bytes. */
    async pools() {
      const pools = await call('pool.query', [], z.array(Pool));
      return pools.map((p) => ({
        name: p.name,
        healthy: p.healthy,
        status: p.status,
        size: p.size ?? 0,
        used: p.allocated ?? 0,
      }));
    },

    /** The alerts not dismissed, with their level in lower case. */
    async alerts() {
      const alerts = await call('alert.list', [], z.array(Alert));
      return alerts
        .filter((a) => !a.dismissed)
        .map((a) => ({
          level: a.level.toLowerCase(),
          text: a.formatted ?? '',
          at: a.datetime?.$date ?? null,
        }));
    },

    /** How many apps have an update waiting. */
    async appUpdates() {
      const v = version ?? (await info()).version;
      if (hasChartReleases(v)) {
        const select = ['name', 'update_available', 'container_images_update_available'];
        const charts = await call('chart.release.query', [[], { select }], z.array(Chart));
        return charts.filter((c) => c.update_available || c.container_images_update_available).length;
      }
      const select = ['name', 'upgrade_available', 'image_updates_available'];
      const apps = await call('app.query', [[], { select }], z.array(App));
      return apps.filter((a) => a.upgrade_available || a.image_updates_available).length;
    },

    /**
     * Streams live readings to `onStats` as TrueNAS sends them, about every 2 s, until the
     * returned function is called. `onEnd` hears once if the stream stops on its own.
     */
    watchStats(onStats: (s: TrueNasStats) => void, onEnd: (p: AppProblem) => void) {
      let stop: (() => void) | null = null;
      let ended = false;
      const finish = () => {
        ended = true;
        watchers.delete(end);
        stop?.();
        rest();
      };
      const end = (p: AppProblem) => {
        if (ended) return;
        finish();
        onEnd(p);
      };
      watchers.add(end);
      connection()
        .then((c) =>
          c.subscribe(
            REALTIME,
            (fields) => {
              const s = statsOf(fields);
              if (s === null) end(new AppProblem('unexpected', `${REALTIME} answered in an unknown shape`));
              else if (s !== 'skip' && !ended) onStats(s);
            },
            () => end(new AppProblem('failed', `${REALTIME} ended`)),
          ),
        )
        .then(
          (unsubscribe) => {
            if (ended) unsubscribe();
            else stop = unsubscribe;
          },
          (err) => end(err instanceof AppProblem ? err : new AppProblem('unreachable')),
        );
      return () => {
        if (!ended) finish();
      };
    },

    /** Closes the socket now. The next call opens a new one. */
    close,
  };
}

export type TrueNasClient = ReturnType<typeof createTrueNasClient>;
