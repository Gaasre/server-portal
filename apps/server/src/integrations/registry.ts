import type { IntegrationId } from '@server-portal/contract';
import { bazarr } from './bazarr/index.ts';
import { documents } from './documents/index.ts';
import { immich } from './immich/index.ts';
import { jellyfin } from './jellyfin/index.ts';
import { overseerr } from './overseerr/index.ts';
import type { IntegrationServerPart } from './part.ts';
import { radarr } from './radarr/index.ts';
import { sonarr } from './sonarr/index.ts';
import { truenas } from './truenas/index.ts';

/** Every integration the server knows. One missing here fails the type check. */
export const integrationParts: { [I in IntegrationId]: IntegrationServerPart } = {
  sonarr,
  radarr,
  overseerr,
  bazarr,
  jellyfin,
  immich,
  truenas,
  documents,
};
