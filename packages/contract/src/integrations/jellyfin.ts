import { z } from 'zod';

/** A movie or an episode in Jellyfin. */
export const JellyfinItem = z.object({
  id: z.string(),
  kind: z.enum(['movie', 'episode', 'other']),
  /** The series for an episode, else the item's own name. */
  title: z.string(),
  episode: z.object({ season: z.number(), number: z.number() }).nullable(),
  year: z.number().nullable(),
  /** When it was added, in UTC milliseconds. */
  addedAt: z.number().nullable(),
  /** A signed reference to its poster, sent only to the sizes that show posters. */
  poster: z.string().nullable(),
});
export type JellyfinItem = z.infer<typeof JellyfinItem>;

/** Someone watching something now. */
export const JellyfinStream = z.object({
  id: z.string(),
  user: z.string(),
  device: z.string(),
  paused: z.boolean(),
  /** From 0 to 1. */
  progress: z.number(),
  /** How far along, and how long it runs, in milliseconds. */
  position: z.number(),
  runtime: z.number().nullable(),
  item: JellyfinItem,
});
export type JellyfinStream = z.infer<typeof JellyfinStream>;

/** What each Jellyfin view sends. Lists hold only the rows the tile's size shows. */
export const jellyfinViews = {
  /** The streams playing now and how many there are. With nobody watching, what was added lately. */
  nowPlaying: z.object({
    total: z.number(),
    streams: z.array(JellyfinStream),
    latest: z.array(JellyfinItem),
  }),
  /** The latest movies and episodes, newest first. */
  recentlyAdded: z.object({ items: z.array(JellyfinItem) }),
};
export type JellyfinViews = { [V in keyof typeof jellyfinViews]: z.infer<(typeof jellyfinViews)[V]> };
