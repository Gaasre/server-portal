import { eventIterator, oc } from '@orpc/contract';
import { z } from 'zod';
import { AppProblem } from './integrations/index.ts';

/** A connected tile's latest data. What `data` holds is each integration's view. */
export const TileData = z.object({
  id: z.string(),
  /** The view `data` is for, so a tile whose view just changed waits for the new one. */
  view: z.string(),
  /** The last answer, kept when a later try fails, or null before the first one. */
  data: z.unknown(),
  /** When `data` was fetched, in UTC milliseconds, or null before the first answer. */
  at: z.number().nullable(),
  /** Why the latest try failed, until one works again. */
  problem: AppProblem.optional(),
});
export type TileData = z.infer<typeof TileData>;

export const live = {
  /**
   * Every connected tile's data, then each tile whose data changes, for as long as the board
   * stays open. Everyone signed in can watch. The apps are only called while a board watches.
   */
  watch: oc.output(eventIterator(TileData)),
  /** Runs one of a connected tile's actions, such as approving a request. Only the admin can. */
  act: oc.input(z.object({ widgetId: z.string(), action: z.string(), input: z.unknown() })),
};
