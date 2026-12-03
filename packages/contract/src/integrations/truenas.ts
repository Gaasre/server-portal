import { z } from 'zod';

/** A storage pool: its health and how full it is, in bytes. */
export const TrueNasPool = z.object({
  name: z.string(),
  healthy: z.boolean(),
  status: z.string(),
  used: z.number(),
  size: z.number(),
});
export type TrueNasPool = z.infer<typeof TrueNasPool>;

/** What TrueNAS's view sends. Each size gets only what it shows. */
export const truenasViews = {
  server: z.object({
    /** Active alerts: how many, and for Large the first few. */
    alertCount: z.number(),
    alerts: z.array(z.object({ level: z.string(), text: z.string() })),
    /** CPU use and memory used by services, from 0 to 1, and the CPU temperature in °C. Null before the first reading. */
    cpu: z.number().nullable(),
    memory: z.number().nullable(),
    temp: z.number().nullable(),
    /** The last two minutes of readings, one every 5 s, for Large's live lines. */
    history: z
      .object({ cpu: z.array(z.number()), memory: z.array(z.number()), temp: z.array(z.number()) })
      .nullable(),
    pools: z.array(TrueNasPool),
    /** How many apps have an update waiting, and how long the server has been up in seconds: Large only. */
    updates: z.number().nullable(),
    uptime: z.number().nullable(),
  }),
};
export type TrueNasViews = { [V in keyof typeof truenasViews]: z.infer<(typeof truenasViews)[V]> };
