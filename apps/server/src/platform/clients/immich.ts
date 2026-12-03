import { z } from 'zod';
import { type ClientOptions, restApi } from './rest.ts';

const About = z.object({ version: z.string() });
const Statistics = z.object({ photos: z.number(), videos: z.number(), usage: z.number() });
const Storage = z.object({ diskSizeRaw: z.number(), diskUseRaw: z.number() });
const Memory = z.object({
  type: z.string(),
  data: z.object({ year: z.number().optional() }).nullish(),
  assets: z.array(z.object({ id: z.string(), type: z.string() })),
});

/** Immich's library numbers and its "On this day" memory. Statistics need an admin's key. */
export function createImmichClient(o: ClientOptions) {
  const call = restApi({ http: o.http, url: o.url, headers: { 'x-api-key': o.key } });
  return {
    image: call.image,

    /** The version and the photo count. Asking for statistics proves the key is an admin's. */
    async about() {
      const about = await call('api/server/about', About, { own: true });
      const stats = await call('api/server/statistics', Statistics);
      return { version: about.version.replace(/^v/, ''), photos: stats.photos };
    },

    /** Photos, videos, the space they use, and the disk they live on, in bytes. */
    async library() {
      const [stats, disk] = await Promise.all([
        call('api/server/statistics', Statistics),
        call('api/server/storage', Storage),
      ]);
      return {
        photos: stats.photos,
        videos: stats.videos,
        usage: stats.usage,
        disk: { size: disk.diskSizeRaw, used: disk.diskUseRaw },
      };
    },

    /** The key owner's first "On this day" photo for the local date of `day`, with its year, or null when there is none. */
    async onThisDay(day: Date) {
      const pad = (n: number) => String(n).padStart(2, '0');
      const date = `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
      const memories = await call('api/memories', z.array(Memory), {
        query: { for: date, type: 'on_this_day' },
      });
      for (const m of memories) {
        const photo = m.assets.find((a) => a.type === 'IMAGE');
        if (m.type === 'on_this_day' && photo) {
          return { year: m.data?.year ?? null, photo: `api/assets/${photo.id}/thumbnail?size=preview` };
        }
      }
      return null;
    },
  };
}

export type ImmichClient = ReturnType<typeof createImmichClient>;
