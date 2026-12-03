import { z } from 'zod';
import { type ClientOptions, maybeText, restApi, text, time } from './rest.ts';

const Status = z.object({ version: z.string() });
const count = z.number().default(0);
const Counts = z.object({
  total: count,
  pending: count,
  approved: count,
  declined: count,
  processing: count,
  available: count,
});

const Request = z.object({
  id: z.number(),
  /** 1 pending, 2 approved, 3 declined, 4 failed; Jellyseerr adds 5 completed. */
  status: z.number(),
  type: z.enum(['movie', 'tv']),
  /** 1 unknown, 2 pending, 3 processing, 4 partly available, 5 available; later ones mean gone. */
  media: z.object({ tmdbId: z.number(), status: z.number().default(1) }),
  requestedBy: z.object({ displayName: text }).nullish(),
  createdAt: time,
});
const Requests = z.object({ pageInfo: z.object({ results: z.number() }), results: z.array(Request) });

const Movie = z.object({ title: z.string(), posterPath: maybeText });
const Show = z.object({ name: z.string(), posterPath: maybeText });

/** Where a request stands, from asking to watching. */
export type RequestStage = 'pending' | 'declined' | 'failed' | 'processing' | 'partial' | 'available';

function stageOf(r: z.output<typeof Request>): RequestStage {
  if (r.status === 1) return 'pending';
  if (r.status === 3) return 'declined';
  if (r.status === 4) return 'failed';
  if (r.media.status === 5) return 'available';
  if (r.media.status === 4) return 'partial';
  return 'processing';
}

/** Which requests to list, as Overseerr names its filters. */
export type RequestFilter = 'all' | 'pending' | 'processing' | 'available';

/** Overseerr's requests, and Approve and Decline. Jellyseerr and Seerr speak the same API. */
export function createOverseerrClient(o: ClientOptions) {
  const call = restApi({ http: o.http, url: o.url, headers: { 'X-Api-Key': o.key } });
  return {
    /** The version, and how many requests there are. The status call needs no key, so the count proves the key. */
    async about() {
      const s = await call('api/v1/status', Status, { own: true });
      const c = await call('api/v1/request/count', Counts);
      return { version: s.version, requests: c.total };
    },

    /** How many requests are in each stage. */
    counts: () => call('api/v1/request/count', Counts),

    /** The latest requests, newest first, and how many match. Titles and posters come from `details`. */
    async requests(take: number, filter: RequestFilter = 'all') {
      const p = await call('api/v1/request', Requests, { query: { take, skip: 0, filter, sort: 'added' } });
      const items = p.results.map((r) => ({
        id: r.id,
        stage: stageOf(r),
        type: r.type,
        tmdbId: r.media.tmdbId,
        by: r.requestedBy?.displayName ?? '',
        at: r.createdAt,
      }));
      return { total: p.pageInfo.results, items };
    },

    /** A title and its TMDB poster path, such as `/abc.jpg`, or null when TMDB has none. */
    async details(type: 'movie' | 'tv', tmdbId: number) {
      if (type === 'movie') {
        const m = await call(`api/v1/movie/${tmdbId}`, Movie);
        return { title: m.title, poster: m.posterPath };
      }
      const s = await call(`api/v1/tv/${tmdbId}`, Show);
      return { title: s.name, poster: s.posterPath };
    },

    approve: async (id: number) =>
      void (await call(`api/v1/request/${id}/approve`, z.unknown(), { method: 'POST' })),
    decline: async (id: number) =>
      void (await call(`api/v1/request/${id}/decline`, z.unknown(), { method: 'POST' })),
  };
}

export type OverseerrClient = ReturnType<typeof createOverseerrClient>;
