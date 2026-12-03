import { z } from 'zod';
import { AppProblem } from '../app-http.ts';
import { type ClientOptions, maybeText, maybeTime, restApi } from './rest.ts';

const Status = z.object({ appName: z.string(), version: z.string() });
const QueueStatus = z.object({ totalCount: z.number() });

/** One page of a list, as Sonarr and Radarr send it. */
export const page = <T extends z.ZodType>(record: T) =>
  z.object({ totalRecords: z.number(), records: z.array(record) });

/** The download fields of a queue record, which both apps share. */
export const Download = z.object({
  id: z.number(),
  title: maybeText,
  size: z.number().default(0),
  sizeleft: z.number().default(0),
  estimatedCompletionTime: maybeTime,
  status: z.string().default('unknown'),
  trackedDownloadState: maybeText,
  quality: z.object({ quality: z.object({ name: z.string() }) }).nullish(),
});

/** Where a download stands: moving, waiting its turn, being imported, or stuck on an error. */
export type DownloadState = 'downloading' | 'waiting' | 'importing' | 'stuck';

/** A queue record as the views need it. `eta` is when it should finish, in milliseconds. */
export function download(r: z.output<typeof Download>) {
  const tracked = r.trackedDownloadState ?? '';
  const state: DownloadState = ['importPending', 'importing', 'imported'].includes(tracked)
    ? 'importing'
    : ['failed', 'warning'].includes(r.status) ||
        ['failed', 'failedPending', 'importBlocked'].includes(tracked)
      ? 'stuck'
      : r.status === 'downloading'
        ? 'downloading'
        : 'waiting';
  const done = r.size > 0 ? (r.size - r.sizeleft) / r.size : 0;
  return {
    id: r.id,
    state,
    progress: Math.min(1, Math.max(0, done)),
    eta: r.estimatedCompletionTime,
    quality: r.quality?.quality.name ?? null,
  };
}

/** The 250 px poster Sonarr or Radarr keeps for a series or a movie, as a path under the app's address. */
export const posterOf = (id: number) => `api/v3/mediacover/${id}/poster-250.jpg`;

/** What Sonarr and Radarr share: the same API under `/api/v3`, with the key in `X-Api-Key`. */
export function arrApi(o: ClientOptions, appName: 'Sonarr' | 'Radarr') {
  const call = restApi({ http: o.http, url: o.url, headers: { 'X-Api-Key': o.key } });
  return {
    call,
    /** The app's version. Sonarr's address given to the Radarr client, or the reverse, is not that app. */
    async about() {
      const s = await call('api/v3/system/status', Status, { own: true });
      if (s.appName.toLowerCase() !== appName.toLowerCase()) throw new AppProblem('notThisApp', s.appName);
      return { version: s.version };
    },
    /** How many items wait in the download queue, for a badge. */
    async queueCount() {
      return (await call('api/v3/queue/status', QueueStatus)).totalCount;
    },
  };
}
