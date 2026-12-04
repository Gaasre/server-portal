import { z } from 'zod';
import { type ClientOptions, restApi, text, time } from './rest.ts';

const Stats = z.object({
  documents: z.number(),
  storageBytes: z.number(),
  processing: z.number(),
  addedLast7Days: z.array(z.object({ date: z.string(), count: z.number() })),
  recent: z.array(z.object({ title: text, addedAt: time })),
  tags: z.number(),
  types: z.number(),
  people: z.number(),
});

/**
 * A documents app's numbers, from the one call it serves for dashboards: `GET /api/stats` with
 * the key as a bearer token. The key reads those numbers and nothing else.
 */
export function createDocumentsClient(o: ClientOptions) {
  const call = restApi({ http: o.http, url: o.url, headers: { Authorization: `Bearer ${o.key}` } });
  const stats = (own: boolean) => call('api/stats', Stats, { own });
  return {
    /** The app has no version to say, so the check says how many documents it holds. */
    async about() {
      const s = await stats(true);
      return { documents: s.documents, bytes: s.storageBytes };
    },

    /** The library's numbers, the last seven days of additions, today last, and the newest documents. */
    async stats() {
      const s = await stats(false);
      return {
        documents: s.documents,
        bytes: s.storageBytes,
        processing: s.processing,
        week: s.addedLast7Days.slice(-7),
        recent: s.recent,
        tags: s.tags,
        types: s.types,
        people: s.people,
      };
    },
  };
}

export type DocumentsClient = ReturnType<typeof createDocumentsClient>;
