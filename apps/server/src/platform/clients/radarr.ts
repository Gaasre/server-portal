import { z } from 'zod';
import { arrApi, Download, download, page, posterOf } from './arr.ts';
import { type ClientOptions, maybeTime } from './rest.ts';

const Movie = z.object({
  id: z.number(),
  title: z.string(),
  year: z.number().nullish(),
  inCinemas: maybeTime,
  digitalRelease: maybeTime,
  physicalRelease: maybeTime,
  hasFile: z.boolean().default(false),
  isAvailable: z.boolean().default(false),
});

const QueueRecord = Download.extend({
  movieId: z.number().nullish(),
  movie: z.object({ title: z.string() }).nullish(),
});

export type RadarrMovie = ReturnType<typeof movie>;

/** A movie with its three release dates, in milliseconds; a view picks the one that falls in its range. */
function movie(m: z.output<typeof Movie>) {
  return {
    id: m.id,
    title: m.title,
    year: m.year || null,
    inCinemas: m.inCinemas,
    digital: m.digitalRelease,
    physical: m.physicalRelease,
    available: m.isAvailable,
    downloaded: m.hasFile,
    poster: posterOf(m.id),
  };
}

/** Radarr's calendar, queue and missing movies. */
export function createRadarrClient(o: ClientOptions) {
  const { call, about, queueCount } = arrApi(o, 'Radarr');
  return {
    about,
    queueCount,
    image: call.image,

    /** Monitored movies with a release between two moments. */
    async calendar(from: Date, to: Date) {
      const list = await call('api/v3/calendar', z.array(Movie), {
        query: { start: from.toISOString(), end: to.toISOString(), unmonitored: false },
      });
      return list.map(movie);
    },

    /** The first downloads in the queue, and how many there are. */
    async queue(take: number) {
      const p = await call('api/v3/queue', page(QueueRecord), {
        query: { page: 1, pageSize: take, includeMovie: true },
      });
      const items = p.records.map((r) => ({
        ...download(r),
        title: r.movie?.title ?? r.title ?? '',
        poster: r.movieId ? posterOf(r.movieId) : null,
      }));
      return { total: p.totalRecords, items };
    },

    /** Monitored movies without a file, latest digital release first, and how many there are. */
    async missing(take: number) {
      const p = await call('api/v3/wanted/missing', page(Movie), {
        query: {
          page: 1,
          pageSize: take,
          sortKey: 'movieMetadata.digitalRelease',
          sortDirection: 'descending',
          monitored: true,
        },
      });
      return { total: p.totalRecords, items: p.records.map(movie) };
    },
  };
}

export type RadarrClient = ReturnType<typeof createRadarrClient>;
