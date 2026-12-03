import { createBazarrClient } from '../../platform/clients/bazarr.ts';
import { type IntegrationServerPart, short } from '../part.ts';

export const bazarr: IntegrationServerPart = {
  async check({ http }, t) {
    const about = await createBazarrClient({ http, ...t }).about();
    return `Bazarr ${short(about.version)}`;
  },
};
