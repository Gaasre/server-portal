import { z } from 'zod';
import { type ClientOptions, restApi, text } from './rest.ts';

const Status = z.object({ data: z.object({ bazarr_version: z.string() }) });

const Language = z.object({
  name: text,
  code2: text,
  forced: z.boolean().nullish(),
  hi: z.boolean().nullish(),
});
const languages = z
  .array(Language)
  .nullish()
  .transform((list) =>
    (list ?? []).map((l) => ({ code: l.code2, name: l.name, forced: !!l.forced, hi: !!l.hi })),
  );

const Episode = z.object({
  sonarrEpisodeId: z.number(),
  seriesTitle: text,
  episode_number: text,
  episodeTitle: text,
  missing_subtitles: languages,
});
const Movie = z.object({ radarrId: z.number(), title: text, missing_subtitles: languages });
const wanted = <T extends z.ZodType>(row: T) => z.object({ data: z.array(row), total: z.number() });

/**
 * Bazarr's episodes and movies missing subtitles. Each list also gives its total, which is
 * the number of items; `badges` is not used because it counts missing languages instead.
 */
export function createBazarrClient(o: ClientOptions) {
  const call = restApi({ http: o.http, url: o.url, headers: { 'X-API-KEY': o.key } });
  // Bazarr sends every row when asked for none, so a list always asks for at least one.
  const length = (take: number) => Math.max(1, take);
  return {
    async about() {
      const s = await call('api/system/status', Status, { own: true });
      return { version: s.data.bazarr_version };
    },

    /** The latest episodes missing subtitles, and how many there are. */
    async wantedEpisodes(take: number) {
      const w = await call('api/episodes/wanted', wanted(Episode), {
        query: { start: 0, length: length(take) },
      });
      const items = w.data.slice(0, take).map((e) => ({
        id: e.sonarrEpisodeId,
        series: e.seriesTitle,
        number: e.episode_number,
        title: e.episodeTitle,
        languages: e.missing_subtitles,
      }));
      return { total: w.total, items };
    },

    /** The latest movies missing subtitles, and how many there are. */
    async wantedMovies(take: number) {
      const w = await call('api/movies/wanted', wanted(Movie), { query: { start: 0, length: length(take) } });
      const items = w.data
        .slice(0, take)
        .map((m) => ({ id: m.radarrId, title: m.title, languages: m.missing_subtitles }));
      return { total: w.total, items };
    },
  };
}

export type BazarrClient = ReturnType<typeof createBazarrClient>;
