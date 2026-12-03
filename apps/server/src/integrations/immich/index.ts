import type { ImmichViews } from '@server-portal/contract';
import { createImmichClient } from '../../platform/clients/immich.ts';
import { type IntegrationServerPart, short } from '../part.ts';

export const immich: IntegrationServerPart = {
  async check({ http }, t) {
    const about = await createImmichClient({ http, ...t }).about();
    return `Immich ${short(about.version)}, ${about.photos.toLocaleString('en')} photos`;
  },

  /**
   * The library's numbers, asked for again every 15 minutes. "On this day" is asked for only by a
   * Large tile whose admin turned it on, because it shows the key owner's own photos to everyone.
   */
  async load(ctx) {
    const client = createImmichClient({ http: ctx.deps.http, ...ctx.target });
    const day = ctx.detail === 'full' && ctx.options.onThisDay ? client.onThisDay(new Date()) : null;
    const [lib, memory] = await Promise.all([client.library(), day]);
    const data: ImmichViews['library'] = {
      photos: lib.photos,
      videos: lib.videos,
      used: lib.usage,
      disk: lib.disk.size,
      onThisDay: memory && { photo: ctx.image(memory.photo), year: memory.year },
    };
    return { data, nextMs: 15 * 60_000 };
  },

  image: ({ http }, t, path) => createImmichClient({ http, ...t }).image(path),
};
