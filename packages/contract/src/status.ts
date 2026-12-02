import { oc } from '@orpc/contract';
import { z } from 'zod';

/** Whether an app answered its last check. Unknown until the first check lands. */
export const Status = z.enum(['up', 'down', 'unknown']);
export type Status = z.infer<typeof Status>;

export const WidgetStatus = z.object({
  id: z.string(),
  status: Status.exclude(['unknown']),
  /** When the last check finished, in UTC milliseconds. */
  checkedAt: z.number(),
});
export type WidgetStatus = z.infer<typeof WidgetStatus>;

export const status = {
  /** The latest check of every widget that has one. A widget missing from the list is unknown. */
  list: oc.output(z.array(WidgetStatus)),
};
