import { type OverseerrRequest, type OverseerrViews, overseerrActions } from '@server-portal/contract';
import { AppProblem } from '../../platform/app-http.ts';
import { createOverseerrClient, type OverseerrClient } from '../../platform/clients/overseerr.ts';
import type { Detail, IntegrationServerPart } from '../part.ts';
import { short } from '../part.ts';

const DAY = 24 * 60 * 60_000;
/** Rows per size: Small and Wide show counts only. */
const TAKE: Record<Detail, number> = { count: 0, line: 0, list: 4, full: 6 };

type Details = { title: string; poster: string | null };
/** Titles and posters, by app address and TMDB id. They hardly change, so each is asked for once a day. */
const known = new Map<string, { details: Details; until: number }>();

async function detailsOf(client: OverseerrClient, url: string, type: 'movie' | 'tv', tmdbId: number) {
  const key = `${url} ${type} ${tmdbId}`;
  const hit = known.get(key);
  if (hit && hit.until > Date.now()) return hit.details;
  try {
    const details = await client.details(type, tmdbId);
    known.set(key, { details, until: Date.now() + DAY });
    return details;
  } catch (err) {
    // A title TMDB no longer knows keeps its row; a key or a network problem fails the view.
    if (err instanceof AppProblem && (err.kind === 'failed' || err.kind === 'unexpected')) {
      return { title: type === 'movie' ? 'A movie' : 'A series', poster: null };
    }
    throw err;
  }
}

export const overseerr: IntegrationServerPart = {
  async check({ http }, t) {
    const about = await createOverseerrClient({ http, ...t }).about();
    return `Overseerr ${short(about.version)}, ${about.requests.toLocaleString('en')} requests`;
  },

  /** The counts, then for Tall and Large the latest requests, pending first. Asked again every 2 minutes. */
  async load(ctx) {
    const client = createOverseerrClient({ http: ctx.deps.http, ...ctx.target });
    const c = await client.counts();
    const take = TAKE[ctx.detail];
    let items: OverseerrRequest[] = [];
    if (take) {
      const pending = c.pending ? (await client.requests(take, 'pending')).items : [];
      const latest = (await client.requests(take)).items.filter((r) => r.stage !== 'pending');
      items = await Promise.all(
        [...pending, ...latest].slice(0, take).map(async (r) => {
          const d = await detailsOf(client, ctx.target.url, r.type, r.tmdbId);
          const poster = ctx.detail === 'full' && d.poster ? ctx.tmdb(d.poster) : null;
          return { id: r.id, title: d.title, type: r.type, by: r.by, stage: r.stage, poster };
        }),
      );
    }
    const data: OverseerrViews['requests'] = {
      counts: { pending: c.pending, processing: c.processing, available: c.available },
      items,
    };
    return { data, nextMs: 2 * 60_000 };
  },

  actions: {
    approve: {
      input: overseerrActions.approve,
      run: ({ deps, target }, input) =>
        createOverseerrClient({ http: deps.http, ...target }).approve((input as { id: number }).id),
    },
    decline: {
      input: overseerrActions.decline,
      run: ({ deps, target }, input) =>
        createOverseerrClient({ http: deps.http, ...target }).decline((input as { id: number }).id),
    },
  },
};
