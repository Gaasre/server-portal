import { z } from 'zod';
import { IconId, Tint } from '../icons.ts';
import { IntegrationId, integrations } from '../integrations/index.ts';

/** An address a tile can open. Only http and https, so a `javascript:` link never reaches a tile. */
export const Link = z
  .string()
  .trim()
  .max(2048, 'Use a shorter address.')
  .pipe(z.url({ protocol: /^https?$/, error: 'Use an address that starts with http:// or https://.' }));

/** A tile connected to its app: which app, which view, and where its API answers when not on the home link. */
export const Connection = z
  .object({
    integration: IntegrationId,
    view: z.string(),
    apiUrl: Link.optional(),
    /** Immich's "On this day", off until the admin turns it on. */
    options: z.object({ onThisDay: z.boolean().optional() }).optional(),
  })
  .refine((c) => (integrations[c.integration].views as readonly string[]).includes(c.view), {
    message: 'Pick one of this app’s views.',
    path: ['view'],
  });
export type Connection = z.infer<typeof Connection>;

/** Where the portal calls a connected app: the API address, else the home link, else the internet link. */
export const connectionUrl = (s: {
  homeUrl?: string;
  internetUrl?: string;
  connection?: { apiUrl?: string };
}) => s.connection?.apiUrl ?? s.homeUrl ?? s.internetUrl;

/** The app tile: an app's name, its two links, its icon, whether the server checks that it is up, and its connection. */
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
    /** Left out for a tile that only links to its app. */
    connection: Connection.optional(),
  })
  .refine((s) => s.homeUrl || s.internetUrl, {
    message: 'Add a home link or an internet link.',
    path: ['homeUrl'],
  })
  // TrueNAS revokes a key that arrives over plain http, so an http address is never stored for it.
  .refine((s) => s.connection?.integration !== 'truenas' || connectionUrl(s)?.startsWith('https:'), {
    message: 'TrueNAS is only called over https. Use an https address.',
    path: ['connection'],
  });
export type AppSettings = z.infer<typeof AppSettings>;

export const appKind = {
  settings: AppSettings,
  sizes: ['small', 'wide', 'tall', 'large'],
  start: 'small',
} as const;
