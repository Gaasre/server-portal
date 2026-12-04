import { z } from 'zod';

/** One of the newest documents: its title and when it was added. */
export const DocumentsItem = z.object({ title: z.string(), addedAt: z.number() });
export type DocumentsItem = z.infer<typeof DocumentsItem>;

/** What a documents app's view sends. */
export const documentsViews = {
  /** The library's numbers, what was added on each of the last seven days, and the newest documents. */
  library: z.object({
    documents: z.number(),
    /** Bytes the originals use. */
    bytes: z.number(),
    /** Documents whose previews or text are still being made. */
    processing: z.number(),
    /** How many documents were added on each of the last seven days, today last, by the app's own date. */
    week: z.array(z.object({ date: z.string(), count: z.number() })),
    /** The newest documents, newest first: only as many as the tile's size shows. */
    recent: z.array(DocumentsItem),
    tags: z.number(),
    types: z.number(),
    people: z.number(),
  }),
};
export type DocumentsViews = { [V in keyof typeof documentsViews]: z.infer<(typeof documentsViews)[V]> };
