import { createImmichClient } from '../../platform/clients/immich.ts';
import { type IntegrationServerPart, short } from '../part.ts';

export const immich: IntegrationServerPart = {
  async check({ http }, t) {
    const about = await createImmichClient({ http, ...t }).about();
    return `Immich ${short(about.version)}, ${about.photos.toLocaleString('en')} photos`;
  },
  image: ({ http }, t, path) => createImmichClient({ http, ...t }).image(path),
};
