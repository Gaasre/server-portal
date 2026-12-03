import type { JellyfinItem as Item, JellyfinViews } from '@server-portal/contract';
import { createJellyfinClient, type JellyfinItem } from '../../platform/clients/jellyfin.ts';
import { type Detail, type IntegrationServerPart, type LoadContext, posters, short } from '../part.ts';

/** Rows per size. A Small tile counts streams and shows nothing of what was added. */
const TAKE = {
  streams: { count: 0, line: 1, list: 3, full: 4 },
  latest: { count: 0, line: 1, list: 5, full: 8 },
} satisfies Record<string, Record<Detail, number>>;

const MINUTE = 60_000;

const itemOf = (ctx: LoadContext) => {
  const poster = posters(ctx);
  return (i: JellyfinItem): Item => ({
    id: i.id,
    kind: i.kind,
    title: i.series ?? i.title,
    episode:
      i.kind === 'episode' && i.season !== null && i.episode !== null
        ? { season: i.season, number: i.episode }
        : null,
    year: i.year,
    addedAt: i.addedAt,
    poster: poster(i.poster),
  });
};

export const jellyfin: IntegrationServerPart = {
  async check({ http }, t) {
    const about = await createJellyfinClient({ http, ...t }).about();
    return `Jellyfin ${short(about.version)}${about.server ? ` on ${about.server}` : ''}`;
  },

  /**
   * Now playing is asked again every 10 seconds while someone watches and every minute
   * otherwise; with nobody watching it sends what was added lately, so the tile is never
   * blank. Recently added is asked again every 15 minutes.
   */
  async load(ctx) {
    const client = createJellyfinClient({ http: ctx.deps.http, ...ctx.target });
    const item = itemOf(ctx);
    if (ctx.view === 'recentlyAdded') {
      const items = await client.latest(Math.max(1, TAKE.latest[ctx.detail]));
      const data: JellyfinViews['recentlyAdded'] = { items: ctx.detail === 'count' ? [] : items.map(item) };
      return { data, nextMs: 15 * MINUTE };
    }
    const all = await client.nowPlaying();
    const take = TAKE.latest[ctx.detail];
    const latest = !all.length && take ? (await client.latest(take)).map(item) : [];
    const data: JellyfinViews['nowPlaying'] = {
      total: all.length,
      streams: all.slice(0, TAKE.streams[ctx.detail]).map((s) => ({
        id: `${s.user} ${s.device} ${s.item.id}`,
        user: s.user,
        device: s.device,
        paused: s.paused,
        progress: s.progress,
        position: s.position,
        runtime: s.runtime,
        item: item(s.item),
      })),
      latest,
    };
    return { data, nextMs: all.length ? 10_000 : MINUTE };
  },

  image: ({ http }, t, path) => createJellyfinClient({ http, ...t }).image(path),
};
