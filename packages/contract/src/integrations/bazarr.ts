import { z } from 'zod';

/** An episode or a movie that lacks subtitles, with the languages it lacks. */
export const BazarrItem = z.object({
  id: z.number(),
  title: z.string(),
  /** Null for a movie, or an episode whose number Bazarr did not give. */
  episode: z.object({ season: z.number(), number: z.number() }).nullable(),
  /** Each language once, as its two-letter code and its name. */
  languages: z.array(z.object({ code: z.string(), name: z.string() })),
});
export type BazarrItem = z.infer<typeof BazarrItem>;

const Wanted = z.object({ total: z.number(), items: z.array(BazarrItem) });

/** What Bazarr's view sends. Each list holds only the rows the tile's size shows. */
export const bazarrViews = {
  /** How many episodes and movies lack subtitles, then the latest of each. */
  missingSubtitles: z.object({ episodes: Wanted, movies: Wanted }),
};
export type BazarrViews = { [V in keyof typeof bazarrViews]: z.infer<(typeof bazarrViews)[V]> };
