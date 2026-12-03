import type { WidgetStatus } from '@server-portal/contract';
import type { HttpProbe } from '../../platform/http-probe.ts';
import type { Logger } from '../../platform/logger.ts';

/** A widget to check, and the address its check uses. */
export type StatusTarget = { id: string; url: string };

const EVERY_MS = 60_000;
const AT_ONCE = 6;

/**
 * Checks every target once a minute and keeps only the latest answer, in memory.
 * Any reply below 500 is up; a 5xx, a timeout or no connection is down.
 */
export function createStatus(deps: { probe: HttpProbe; targets: () => StatusTarget[]; log: Logger }) {
  const results = new Map<string, WidgetStatus>();
  // The address each result must come from. A check that finishes after its tile
  // changed or went away is dropped instead of overwriting a newer answer.
  const current = new Map<string, string>();
  // When a connected tile's own data call last said whether its app answers.
  const reported = new Map<string, number>();

  async function check(target: StatusTarget) {
    const code = await deps.probe(target.url);
    if (current.get(target.id) !== target.url) return;
    const status = code !== null && code < 500 ? 'up' : 'down';
    const before = results.get(target.id)?.status;
    results.set(target.id, { id: target.id, status, checkedAt: Date.now() });
    if (before && before !== status) deps.log.info('App status changed', { widget: target.id, status });
  }

  /** Checks every target, six at a time, and forgets widgets that no longer have a check. */
  async function runRound() {
    const targets = deps.targets();
    const ids = new Set(targets.map((t) => t.id));
    for (const id of current.keys()) {
      if (!ids.has(id)) {
        current.delete(id);
        results.delete(id);
        reported.delete(id);
      }
    }
    for (const t of targets) current.set(t.id, t.url);
    const due = targets.filter((t) => Date.now() - (reported.get(t.id) ?? 0) >= EVERY_MS);
    let next = 0;
    const worker = async () => {
      while (next < due.length) await check(due[next++]!);
    };
    await Promise.all(Array.from({ length: Math.min(AT_ONCE, due.length) }, worker));
  }

  /** Checks one widget right away, after it was added or its links changed. Never throws. */
  async function checkOne(id: string) {
    try {
      const target = deps.targets().find((t) => t.id === id);
      if (!target) {
        current.delete(id);
        results.delete(id);
        return;
      }
      if (current.get(id) !== target.url) results.delete(id);
      current.set(id, target.url);
      await check(target);
    } catch (err) {
      deps.log.error('Status check failed', { widget: id, err });
    }
  }

  /** Runs a round now and then every minute, skipping a tick while the last round is still going. Returns a stop function. */
  function start() {
    let running = false;
    const tick = async () => {
      if (running) return;
      running = true;
      try {
        await runRound();
      } catch (err) {
        deps.log.error('Status round failed', { err });
      } finally {
        running = false;
      }
    };
    void tick();
    const timer = setInterval(tick, EVERY_MS);
    return () => clearInterval(timer);
  }

  /**
   * A connected tile's data call doubles as its check: the round skips a tile that
   * reported in the last minute. Only a tile with its check on shows a status.
   */
  function report(id: string, up: boolean) {
    if (!current.has(id)) return;
    reported.set(id, Date.now());
    results.set(id, { id, status: up ? 'up' : 'down', checkedAt: Date.now() });
  }

  return {
    list: () => [...results.values()],
    report,
    runRound,
    checkOne,
    start,
  };
}

export type StatusService = ReturnType<typeof createStatus>;
