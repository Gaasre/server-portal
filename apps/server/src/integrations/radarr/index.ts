import { createRadarrClient } from '../../platform/clients/radarr.ts';
import { type IntegrationServerPart, short } from '../part.ts';

export const radarr: IntegrationServerPart = {
  async check({ http }, t) {
    const about = await createRadarrClient({ http, ...t }).about();
    return `Radarr ${short(about.version)}`;
  },
  image: ({ http }, t, path) => createRadarrClient({ http, ...t }).image(path),
};
