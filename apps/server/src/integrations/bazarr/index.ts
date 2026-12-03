import type { BazarrItem, BazarrViews } from '@server-portal/contract';
import { createBazarrClient } from '../../platform/clients/bazarr.ts';
import type { Detail, IntegrationServerPart } from '../part.ts';
import { short } from '../part.ts';

/** Rows of each list per size: Small and Wide show counts only; Tall mixes five, Large has two columns. */
const TAKE: Record<Detail, number> = { count: 0, line: 0, list: 5, full: 6 };

type Missing = { id: number; title: string; languages: { code: string; name: string }[] };

/** Bazarr numbers episodes as "1x03". */
const episodeOf = (number: string) => {
  const m = number.match(/^(\d+)x(\d+)$/);
  return m ? { season: Number(m[1]), number: Number(m[2]) } : null;
};

/** Each language once, by its code: Bazarr can list a language once for each kind of subtitle it lacks. */
const once = (languages: Missing['languages']) =>
  languages
    .filter((l, i) => languages.findIndex((o) => o.code === l.code) === i)
    .map(({ code, name }) => ({ code, name }));

const itemOf = (m: Missing, episode: BazarrItem['episode']): BazarrItem => ({
  id: m.id,
  title: m.title,
  episode,
  languages: once(m.languages),
});

export const bazarr: IntegrationServerPart = {
  async check({ http }, t) {
    const about = await createBazarrClient({ http, ...t }).about();
    return `Bazarr ${short(about.version)}`;
  },

  /** Both counts, then for Tall and Large the latest of each. Asked again every 2 minutes. */
  async load(ctx) {
    const client = createBazarrClient({ http: ctx.deps.http, ...ctx.target });
    const take = TAKE[ctx.detail];
    const [episodes, movies] = await Promise.all([client.wantedEpisodes(take), client.wantedMovies(take)]);
    const data: BazarrViews['missingSubtitles'] = {
      episodes: {
        total: episodes.total,
        items: episodes.items.map((e) => itemOf({ ...e, title: e.series }, episodeOf(e.number))),
      },
      movies: { total: movies.total, items: movies.items.map((m) => itemOf(m, null)) },
    };
    return { data, nextMs: 2 * 60_000 };
  },
};
