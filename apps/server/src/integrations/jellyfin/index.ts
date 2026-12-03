import { createJellyfinClient } from '../../platform/clients/jellyfin.ts';
import { type IntegrationServerPart, short } from '../part.ts';

export const jellyfin: IntegrationServerPart = {
  async check({ http }, t) {
    const about = await createJellyfinClient({ http, ...t }).about();
    return `Jellyfin ${short(about.version)}${about.server ? ` on ${about.server}` : ''}`;
  },
  image: ({ http }, t, path) => createJellyfinClient({ http, ...t }).image(path),
};
