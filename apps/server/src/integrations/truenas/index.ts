import { createTrueNasClient } from '../../platform/clients/truenas.ts';
import { type IntegrationServerPart, short } from '../part.ts';

export const truenas: IntegrationServerPart = {
  async check({ http, socket }, t) {
    const client = createTrueNasClient({ http, socket, ...t });
    try {
      const about = await client.about();
      return `TrueNAS ${short(about.version)} on ${about.hostname}`;
    } finally {
      client.close();
    }
  },
};
