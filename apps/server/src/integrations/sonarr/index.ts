import { createSonarrClient } from '../../platform/clients/sonarr.ts';
import { type IntegrationServerPart, short } from '../part.ts';

export const sonarr: IntegrationServerPart = {
  async check({ http }, t) {
    const about = await createSonarrClient({ http, ...t }).about();
    return `Sonarr ${short(about.version)}`;
  },
  image: ({ http }, t, path) => createSonarrClient({ http, ...t }).image(path),
};
