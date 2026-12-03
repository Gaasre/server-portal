import { z } from 'zod';

/** Where a request stands, from asking to watching. */
export const RequestStage = z.enum(['pending', 'declined', 'failed', 'processing', 'partial', 'available']);
export type RequestStage = z.infer<typeof RequestStage>;

/** One request, as Overseerr's list shows it. */
export const OverseerrRequest = z.object({
  id: z.number(),
  title: z.string(),
  type: z.enum(['movie', 'tv']),
  /** Who asked for it. */
  by: z.string(),
  stage: RequestStage,
  /** A signed reference to its poster, sent only to a Large tile. */
  poster: z.string().nullable(),
});
export type OverseerrRequest = z.infer<typeof OverseerrRequest>;

/** What Overseerr's view sends. The list holds only the rows the tile's size shows. */
export const overseerrViews = {
  /** How many requests wait, are on their way and are ready, then the latest requests, pending first. */
  requests: z.object({
    counts: z.object({ pending: z.number(), processing: z.number(), available: z.number() }),
    items: z.array(OverseerrRequest),
  }),
};
export type OverseerrViews = { [V in keyof typeof overseerrViews]: z.infer<(typeof overseerrViews)[V]> };

/** What the admin can do from an Overseerr tile: approve or decline a pending request. */
export const overseerrActions = {
  approve: z.object({ id: z.number() }),
  decline: z.object({ id: z.number() }),
};
export type OverseerrAction = keyof typeof overseerrActions;
