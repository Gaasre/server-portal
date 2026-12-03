import { ORPCError } from '@orpc/server';
import type { AppProblem as AppProblemKind, IntegrationId, Size, TileData } from '@server-portal/contract';
import type { ClientDeps, Detail, IntegrationServerPart, Target } from '../../integrations/part.ts';
import { AppProblem } from '../../platform/app-http.ts';
import type { Clock } from '../../platform/clock.ts';
import type { Logger } from '../../platform/logger.ts';

/** A connected tile as the hub needs it. */
export type LiveTarget = {
  id: string;
  integration: IntegrationId;
  view: string;
  size: Size;
  options: { onThisDay?: boolean };
} & Target;

/** Tries again after 1, 2 and 5 minutes, then every 10. */
const BACK_OFF_MS = [60_000, 120_000, 300_000, 600_000];
const AT_ONCE = 4;
const DETAIL: Record<Size, Detail> = { small: 'count', wide: 'line', tall: 'list', large: 'full' };

type Job = {
  target: LiveTarget;
  /** Everything that decides what the job fetches. A new plan starts the job afresh. */
  plan: string;
  data: unknown;
  at: number | null;
  problem?: AppProblemKind;
  hash: number | bigint | null;
  failures: number;
  dueAt: number;
  running: boolean;
  /** Asked for again while it ran, after an action: runs again as soon as it ends. */
  again?: boolean;
};

type Watcher = { push(t: TileData): void };

/**
 * One job per connected tile, run only while at least one board watches, and shared by
 * every board. Each job asks its integration for what the tile's size shows; only a
 * changed answer is sent on. Live data is kept in memory only.
 */
export function createLive(deps: {
  targets: () => LiveTarget[];
  parts: Record<IntegrationId, IntegrationServerPart>;
  clients: ClientDeps;
  clock: Clock;
  log: Logger;
  /** Hears whether each call reached its app, so the status check can skip that tile. */
  report?: (id: string, up: boolean) => void;
  /** Signs a reference to one of a tile's images. */
  imageRef: (widgetId: string, source: 'app' | 'tmdb', path: string) => string;
}) {
  const { clock } = deps;
  const jobs = new Map<string, Job>();
  const watchers = new Set<Watcher>();
  let running = 0;
  let cancel: (() => void) | null = null;

  const tile = (id: string, j: Job): TileData => ({
    id,
    view: j.target.view,
    data: j.data ?? null,
    at: j.at,
    ...(j.problem ? { problem: j.problem } : {}),
  });
  const publish = (id: string, j: Job) => {
    for (const w of watchers) w.push(tile(id, j));
  };

  /** Matches the jobs to the connected tiles: new ones start at once, gone ones stop. */
  function sync() {
    const now = clock.now();
    const seen = new Set<string>();
    for (const target of deps.targets()) {
      if (!deps.parts[target.integration].load) continue;
      seen.add(target.id);
      const key = Bun.hash(target.key).toString();
      const plan = JSON.stringify([
        target.integration,
        target.view,
        target.size,
        target.url,
        key,
        target.options,
      ]);
      const job = jobs.get(target.id);
      if (job?.plan === plan) continue;
      jobs.set(target.id, {
        target,
        plan,
        data: null,
        at: null,
        hash: null,
        failures: 0,
        dueAt: now,
        running: false,
      });
    }
    for (const id of jobs.keys()) if (!seen.has(id)) jobs.delete(id);
  }

  async function run(id: string, job: Job) {
    const { target } = job;
    const part = deps.parts[target.integration];
    job.running = true;
    running++;
    try {
      const loaded = await part.load!({
        deps: deps.clients,
        target: { url: target.url, key: target.key },
        view: target.view,
        detail: DETAIL[target.size],
        options: target.options,
        image: (path) => deps.imageRef(id, 'app', path),
        tmdb: (file) => deps.imageRef(id, 'tmdb', file),
      });
      deps.report?.(id, true);
      if (jobs.get(id) !== job) return;
      const hash = Bun.hash(JSON.stringify(loaded.data));
      const changed = hash !== job.hash || job.problem !== undefined;
      Object.assign(job, { data: loaded.data, at: clock.now(), hash, problem: undefined, failures: 0 });
      job.dueAt = clock.now() + loaded.nextMs;
      if (changed) publish(id, job);
    } catch (err) {
      const problem = err instanceof AppProblem ? err.kind : 'failed';
      if (!(err instanceof AppProblem)) deps.log.error('Live data failed', { widget: id, err });
      // Any reply below 500 means the app is up, even one that refused the key.
      deps.report?.(id, problem !== 'unreachable' && problem !== 'failed');
      if (jobs.get(id) !== job) return;
      job.failures++;
      job.dueAt = clock.now() + BACK_OFF_MS[Math.min(job.failures, BACK_OFF_MS.length) - 1]!;
      if (job.problem !== problem) {
        job.problem = problem;
        publish(id, job);
      }
    } finally {
      job.running = false;
      running--;
      if (job.again) {
        job.again = false;
        job.dueAt = clock.now();
      }
      schedule();
    }
  }

  /** Starts every due job, four at a time, then sleeps until the next one is due. Idle while nobody watches. */
  function schedule() {
    cancel?.();
    cancel = null;
    if (watchers.size === 0) return;
    const now = clock.now();
    const waiting = [...jobs].filter(([, j]) => !j.running).sort(([, a], [, b]) => a.dueAt - b.dueAt);
    for (const [id, job] of waiting) {
      if (running >= AT_ONCE || job.dueAt > now) break;
      void run(id, job);
    }
    const next = [...jobs.values()]
      .filter((j) => !j.running && j.dueAt > now)
      .sort((a, b) => a.dueAt - b.dueAt)[0];
    if (next) cancel = clock.after(next.dueAt - now, schedule);
  }

  return {
    /**
     * Streams the data of every connected tile, then each change, until the stream is closed
     * or `signal` aborts. While at least one stream is open, the jobs run. Written by hand
     * rather than as a generator, so closing it stops the jobs at once instead of waiting
     * for the next change.
     */
    watch(signal?: AbortSignal): AsyncIteratorObject<TileData, undefined, unknown> {
      const queue: TileData[] = [];
      let waiting: ((r: IteratorResult<TileData, undefined>) => void) | null = null;
      let open = true;
      const watcher: Watcher = {
        push(t) {
          if (!waiting) return void queue.push(t);
          const resolve = waiting;
          waiting = null;
          resolve({ done: false, value: t });
        },
      };
      const close = () => {
        if (!open) return;
        open = false;
        signal?.removeEventListener('abort', close);
        watchers.delete(watcher);
        waiting?.({ done: true, value: undefined });
        waiting = null;
        schedule();
      };
      signal?.addEventListener('abort', close);
      watchers.add(watcher);
      sync();
      for (const [id, job] of jobs) if (job.at !== null || job.problem) queue.push(tile(id, job));
      schedule();
      const iterator: AsyncIteratorObject<TileData, undefined, unknown> = {
        next: async () => {
          if (queue.length) return { done: false, value: queue.shift()! };
          if (!open) return { done: true, value: undefined };
          return new Promise((resolve) => (waiting = resolve));
        },
        return: async () => {
          close();
          return { done: true, value: undefined };
        },
        [Symbol.asyncIterator]: () => iterator,
        [Symbol.asyncDispose]: async () => close(),
      };
      return iterator;
    },

    /** The board changed: picks up new, changed and removed tiles, and fetches the new ones now. */
    refresh() {
      sync();
      schedule();
    },

    /**
     * Runs a tile's action with its key, then fetches every tile of that app again, so each
     * of its tiles on every board shows the result.
     */
    async act(widgetId: string, action: string, input: unknown) {
      const target = deps.targets().find((t) => t.id === widgetId);
      const run = target && deps.parts[target.integration].actions?.[action];
      if (!target || !run) throw new ORPCError('BAD_REQUEST', { message: 'This tile cannot do that.' });
      const parsed = run.input.safeParse(input);
      if (!parsed.success) throw new ORPCError('BAD_REQUEST', { message: 'This tile cannot do that.' });
      try {
        await run.run({ deps: deps.clients, target: { url: target.url, key: target.key } }, parsed.data);
      } catch (err) {
        if (!(err instanceof AppProblem)) throw err;
        throw new ORPCError('BAD_GATEWAY', {
          message: 'The app did not take that. Try again.',
          data: { problem: err.kind },
        });
      }
      for (const job of jobs.values()) {
        if (job.target.integration !== target.integration || job.target.url !== target.url) continue;
        if (job.running) job.again = true;
        else job.dueAt = clock.now();
      }
      schedule();
    },

    /** Stops the timer. Jobs keep their data. */
    stop() {
      cancel?.();
      cancel = null;
    },
  };
}

export type Live = ReturnType<typeof createLive>;
