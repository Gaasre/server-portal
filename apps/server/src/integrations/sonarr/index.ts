import type { ArrItem } from '@server-portal/contract';
import { createSonarrClient, type SonarrEpisode } from '../../platform/clients/sonarr.ts';
import { comingUp, missing, queue, TAKE, week } from '../arr.ts';
import { type IntegrationServerPart, posters, short } from '../part.ts';

export const sonarr: IntegrationServerPart = {
  async check({ http }, t) {
    const about = await createSonarrClient({ http, ...t }).about();
    return `Sonarr ${short(about.version)}`;
  },

  async load(ctx) {
    const client = createSonarrClient({ http: ctx.deps.http, ...ctx.target });
    const poster = posters(ctx);
    const item = (e: SonarrEpisode): ArrItem => ({
      id: e.id,
      title: e.series,
      episode: { season: e.season, number: e.episode },
      year: null,
      at: e.airsAt,
      release: null,
      downloaded: e.downloaded,
      poster: poster(e.poster),
    });

    if (ctx.view === 'queue') {
      if (ctx.detail === 'count') return queue(await client.queueCount(), [], ctx.detail);
      const q = await client.queue(TAKE.queue[ctx.detail]);
      const items = q.items.map((d) => ({
        id: d.id,
        title: d.series,
        episode: d.season !== null && d.episode !== null ? { season: d.season, number: d.episode } : null,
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
      return missing(m.total, m.items.map(item), ctx.detail);
    }
    return comingUp((await client.calendar(...week(Date.now()))).map(item));
  },

  image: ({ http }, t, path) => createSonarrClient({ http, ...t }).image(path),
};
