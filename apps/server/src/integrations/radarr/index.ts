import type { ArrItem } from '@server-portal/contract';
import { createRadarrClient, type RadarrMovie } from '../../platform/clients/radarr.ts';
import { comingUp, missing, queue, TAKE, week } from '../arr.ts';
import { type IntegrationServerPart, posters, short } from '../part.ts';

type Release = NonNullable<ArrItem['release']>;

const releases = (m: RadarrMovie): [Release, number | null][] => [
  ['cinemas', m.inCinemas],
  ['digital', m.digital],
  ['disc', m.physical],
];

/** The first of a movie's releases that falls between two moments: what Coming up shows it for. */
function firstIn(m: RadarrMovie, from: number, to: number) {
  const inside = releases(m).filter(([, at]) => at !== null && at >= from && at <= to);
  return inside.sort((a, b) => (a[1] ?? 0) - (b[1] ?? 0))[0] ?? null;
}

/** The latest release that is already out: since when a missing movie could have been downloaded. */
function latestOut(m: RadarrMovie, now: number) {
  const out = releases(m).filter(([, at]) => at !== null && at <= now);
  return out.sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))[0] ?? null;
}

export const radarr: IntegrationServerPart = {
  async check({ http }, t) {
    const about = await createRadarrClient({ http, ...t }).about();
    return `Radarr ${short(about.version)}`;
  },

  async load(ctx) {
    const client = createRadarrClient({ http: ctx.deps.http, ...ctx.target });
    const poster = posters(ctx);
    const item = (m: RadarrMovie, release: [Release, number | null] | null): ArrItem => ({
      id: m.id,
      title: m.title,
      episode: null,
      year: m.year,
      at: release?.[1] ?? null,
      release: release?.[0] ?? null,
      downloaded: m.downloaded,
      poster: poster(m.poster),
    });
    const now = Date.now();

    if (ctx.view === 'queue') {
      if (ctx.detail === 'count') return queue(await client.queueCount(), [], ctx.detail);
      const q = await client.queue(TAKE.queue[ctx.detail]);
      const items = q.items.map((d) => ({
        id: d.id,
        title: d.title,
        episode: null,
        state: d.state,
        progress: d.progress,
        eta: d.eta,
        quality: d.quality,
        poster: poster(d.poster),
      }));
      return queue(q.total, items, ctx.detail);
    }
    if (ctx.view === 'missing') {
      const m = await client.missing(TAKE.missing[ctx.detail]);
      return missing(
        m.total,
        m.items.map((movie) => item(movie, latestOut(movie, now))),
        ctx.detail,
      );
    }
    const [from, to] = week(now);
    const list = await client.calendar(from, to);
    return comingUp(list.map((movie) => item(movie, firstIn(movie, from.getTime(), to.getTime()))));
  },

  image: ({ http }, t, path) => createRadarrClient({ http, ...t }).image(path),
};
