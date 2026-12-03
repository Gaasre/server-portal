import type { ArrDownload, ArrItem, ArrViews } from '@server-portal/contract';
import type { Detail, LoadContext, Loaded } from './part.ts';

/** The rules Sonarr's and Radarr's views share: how many rows each size shows, and when to ask again. */

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

/** Rows per size. A Small tile shows a count, and Missing still asks for one row to learn the total. */
export const TAKE = {
  queue: { count: 0, line: 1, list: 4, full: 6 },
  missing: { count: 1, line: 1, list: 5, full: 6 },
} satisfies Record<string, Record<Detail, number>>;

/** Coming up's window: from a day ago, so every time zone's today is in it, to eight days ahead. */
export function week(now: number): [Date, Date] {
  return [new Date(now - DAY), new Date(now + 8 * DAY)];
}

/** Posters go only to the sizes that show them: Wide and Large. */
export const posters = (ctx: LoadContext) => (path: string | null) =>
  path && (ctx.detail === 'line' || ctx.detail === 'full') ? ctx.image(path) : null;

const loaded = <V extends keyof ArrViews>(data: ArrViews[V], nextMs: number): Loaded => ({ data, nextMs });

/** Soonest first, and at most 20, so a busy week stays a few kilobytes. Asked again every 15 minutes. */
export const comingUp = (items: ArrItem[]) =>
  loaded<'comingUp'>(
    {
      items: items
        .filter((i) => i.at !== null)
        .sort((a, b) => (a.at ?? 0) - (b.at ?? 0))
        .slice(0, 20),
    },
    15 * MINUTE,
  );

/**
 * Asked again in 10 seconds while a download runs, and in 5 minutes otherwise. A Small tile
 * only knows how many wait, so it counts any as running.
 */
export function queue(total: number, items: ArrDownload[], detail: Detail) {
  const running = detail === 'count' ? total > 0 : items.some((i) => i.state === 'downloading');
  return loaded<'queue'>({ total, items }, running ? 10_000 : 5 * MINUTE);
}

/** Asked again every 2 minutes. A Small tile gets the total only. */
export const missing = (total: number, items: ArrItem[], detail: Detail) =>
  loaded<'missing'>({ total, items: detail === 'count' ? [] : items }, 2 * MINUTE);
