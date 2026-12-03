import { z } from 'zod';
import { arrApi, Download, download, page, posterOf } from './arr.ts';
import { type ClientOptions, maybeText, maybeTime } from './rest.ts';

const Episode = z.object({
  id: z.number(),
  seriesId: z.number(),
  seasonNumber: z.number(),
  episodeNumber: z.number(),
  title: maybeText,
  airDateUtc: maybeTime,
  hasFile: z.boolean().default(false),
  series: z.object({ title: z.string() }),
});

const QueueRecord = Download.extend({
  seriesId: z.number().nullish(),
  series: z.object({ title: z.string() }).nullish(),
  episode: z.object({ seasonNumber: z.number(), episodeNumber: z.number(), title: maybeText }).nullish(),
});

export type SonarrEpisode = ReturnType<typeof episode>;

function episode(e: z.output<typeof Episode>) {
  return {
    id: e.id,
    series: e.series.title,
    season: e.seasonNumber,
    episode: e.episodeNumber,
    title: e.title,
    airsAt: e.airDateUtc,
    downloaded: e.hasFile,
    poster: posterOf(e.seriesId),
  };
}

/** Sonarr's calendar, queue and missing episodes. */
export function createSonarrClient(o: ClientOptions) {
  const { call, about, queueCount } = arrApi(o, 'Sonarr');
  return {
    about,
    queueCount,
    image: call.image,

    /** Monitored episodes airing between two moments, with their series. */
    async calendar(from: Date, to: Date) {
      const list = await call('api/v3/calendar', z.array(Episode), {
        query: { start: from.toISOString(), end: to.toISOString(), includeSeries: true, unmonitored: false },
      });
      return list.map(episode);
    },

    /** The first downloads in the queue, and how many there are. */
    async queue(take: number) {
      const p = await call('api/v3/queue', page(QueueRecord), {
        query: { page: 1, pageSize: take, includeSeries: true, includeEpisode: true },
      });
      const items = p.records.map((r) => ({
        ...download(r),
        series: r.series?.title ?? r.title ?? '',
        season: r.episode?.seasonNumber ?? null,
        episode: r.episode?.episodeNumber ?? null,
        title: r.episode?.title ?? null,
        poster: r.seriesId ? posterOf(r.seriesId) : null,
      }));
      return { total: p.totalRecords, items };
    },

    /** The latest aired episodes that are monitored and not downloaded, and how many there are. */
    async missing(take: number) {
      const p = await call('api/v3/wanted/missing', page(Episode), {
        query: {
          page: 1,
          pageSize: take,
          sortKey: 'episodes.airDateUtc',
          sortDirection: 'descending',
          includeSeries: true,
          monitored: true,
        },
      });
      return { total: p.totalRecords, items: p.records.map(episode) };
    },
  };
}

export type SonarrClient = ReturnType<typeof createSonarrClient>;
