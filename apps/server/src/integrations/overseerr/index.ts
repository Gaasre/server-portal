import { createOverseerrClient } from '../../platform/clients/overseerr.ts';
import { type IntegrationServerPart, short } from '../part.ts';

export const overseerr: IntegrationServerPart = {
  async check({ http }, t) {
    const about = await createOverseerrClient({ http, ...t }).about();
    return `Overseerr ${short(about.version)}, ${about.requests.toLocaleString('en')} requests`;
  },
};
