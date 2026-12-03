import { z } from 'zod';

/** What Immich's view sends. */
export const immichViews = {
  /** Photos and videos, the space they use on their disk, and on Large, when it is turned on, a photo from this day. */
  library: z.object({
    photos: z.number(),
    videos: z.number(),
    /** Bytes the library uses, and the size of the disk it lives on. */
    used: z.number(),
    disk: z.number(),
    /**
     * The key owner's first photo taken on this day in an earlier year, as a signed reference, with
     * that year. Sent only to a Large tile whose admin turned it on, and null when there is none.
     */
    onThisDay: z.object({ photo: z.string(), year: z.number().nullable() }).nullable(),
  }),
};
export type ImmichViews = { [V in keyof typeof immichViews]: z.infer<(typeof immichViews)[V]> };
