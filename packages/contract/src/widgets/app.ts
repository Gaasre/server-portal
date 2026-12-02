import { z } from 'zod';
import { IconId, Tint } from '../icons.ts';

/** An address a tile can open. Only http and https, so a `javascript:` link never reaches a tile. */
export const Link = z
  .string()
  .trim()
  .max(2048, 'Use a shorter address.')
  .pipe(z.url({ protocol: /^https?$/, error: 'Use an address that starts with http:// or https://.' }));

/** The app tile: an app's name, its two links, its icon and whether the server checks that it is up. */
export const AppSettings = z
  .object({
    name: z.string().trim().min(1, 'Add a name.').max(60, 'Use at most 60 characters.'),
    homeUrl: Link.optional(),
    internetUrl: Link.optional(),
    description: z.string().trim().max(120, 'Use at most 120 characters.').optional(),
    /** Left out for no icon, and the tile shows the name's first letter. */
    iconId: IconId.optional(),
    /** The colour read from the icon, left out when it has none. */
    tint: Tint.optional(),
    statusCheck: z.boolean(),
  })
  .refine((s) => s.homeUrl || s.internetUrl, {
    message: 'Add a home link or an internet link.',
    path: ['homeUrl'],
  });
export type AppSettings = z.infer<typeof AppSettings>;

export const appKind = {
  settings: AppSettings,
  sizes: ['small', 'wide', 'tall', 'large'],
} as const;
