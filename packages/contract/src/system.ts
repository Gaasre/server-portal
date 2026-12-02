import { oc } from '@orpc/contract';
import { z } from 'zod';

export const SystemInfo = z.object({
  name: z.literal('Server Portal'),
  version: z.string(),
});
export type SystemInfo = z.infer<typeof SystemInfo>;

export const system = {
  info: oc.output(SystemInfo),
};
