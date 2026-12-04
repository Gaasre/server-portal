import { z } from 'zod';
import { ArrItem } from '../integrations/arr.ts';

/**
 * Coming up: the week of the board's Sonarr and Radarr tiles in one calendar. It has nothing to
 * set: it reads every Sonarr and Radarr tile that is connected.
 */
export const ComingUpSettings = z.object({});
export type ComingUpSettings = z.infer<typeof ComingUpSettings>;

/** It lands at Wide, the smallest size that shows the week. */
export const comingUpKind = {
  settings: ComingUpSettings,
  sizes: ['small', 'wide', 'tall', 'large'],
  start: 'wide',
} as const;

/** One episode or movie of the week, and which app it came from. */
export const ComingUpItem = ArrItem.extend({ from: z.enum(['sonarr', 'radarr']) });
export type ComingUpItem = z.infer<typeof ComingUpItem>;

/**
 * What a Coming up tile receives: from a day ago to eight days ahead, soonest first. The
 * browser picks today and the next six days in its own time zone. `sources` counts the tiles
 * it read, so a tile with none can say so.
 */
export const ComingUpData = z.object({ items: z.array(ComingUpItem), sources: z.number() });
export type ComingUpData = z.infer<typeof ComingUpData>;
