import { z } from 'zod';

/** A signed reference to an image the portal serves, sent only to the sizes that show posters. */
const Poster = z.string().nullable();

/** Which episode of a series. */
const EpisodeNumber = z.object({ season: z.number(), number: z.number() });

/** An episode in Sonarr, or a movie in Radarr, as their lists show it. */
export const ArrItem = z.object({
  id: z.number(),
  /** The series, or the movie. */
  title: z.string(),
  /** Which episode, for Sonarr. */
  episode: EpisodeNumber.nullable(),
  /** The movie's year, for Radarr. */
  year: z.number().nullable(),
  /** When it airs or comes out, or when it did, in UTC milliseconds. */
  at: z.number().nullable(),
  /** Which of a movie's releases `at` is. */
  release: z.enum(['cinemas', 'digital', 'disc']).nullable(),
  downloaded: z.boolean(),
  poster: Poster,
});
export type ArrItem = z.infer<typeof ArrItem>;

/** One download in Sonarr's or Radarr's queue. */
export const ArrDownload = z.object({
  id: z.number(),
  title: z.string(),
  episode: EpisodeNumber.nullable(),
  /** Moving, waiting its turn, being imported, or stuck on an error. */
  state: z.enum(['downloading', 'waiting', 'importing', 'stuck']),
  /** From 0 to 1. */
  progress: z.number(),
  /** When it should finish, in UTC milliseconds. */
  eta: z.number().nullable(),
  quality: z.string().nullable(),
  poster: Poster,
});
export type ArrDownload = z.infer<typeof ArrDownload>;

/**
 * What each Sonarr and Radarr view sends. A list holds only the rows the tile's size shows,
 * and none for a Small tile, which shows a count.
 */
export const arrViews = {
  /**
   * What airs or comes out from a day ago to eight days ahead, soonest first. The browser
   * picks today and the next seven days in its own time zone.
   */
  comingUp: z.object({ items: z.array(ArrItem) }),
  /** The first downloads in the queue, and how many there are. */
  queue: z.object({ total: z.number(), items: z.array(ArrDownload) }),
  /** The latest monitored items that are out and not downloaded, and how many there are. */
  missing: z.object({ total: z.number(), items: z.array(ArrItem) }),
};
export type ArrViews = { [V in keyof typeof arrViews]: z.infer<(typeof arrViews)[V]> };
