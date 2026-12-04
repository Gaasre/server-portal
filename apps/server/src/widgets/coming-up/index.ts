import type { ArrViews, ComingUpData, ComingUpItem } from '@server-portal/contract';
import { DETAIL } from '../../integrations/part.ts';
import type { WidgetServerPart } from '../registry.ts';

/** At most this many, soonest first, so a busy week stays a few kilobytes. */
const MOST = 30;

/**
 * The server half of Coming up: it reads the week of every Sonarr and Radarr tile connected on
 * the board, asks each app once, and merges them by date. It has no key of its own and no
 * status check. Asked again every 15 minutes.
 */
export const comingUpWidget: WidgetServerPart<'comingUp'> = {
  live(widget, { parts, clients, apps, imageRef }) {
    const asked = new Set<string>();
    const sources = apps.filter((a) => {
      if (a.integration !== 'sonarr' && a.integration !== 'radarr') return false;
      // Two tiles of the same app, such as its queue and its calendar, are asked once.
      const app = `${a.integration} ${a.url}`;
      if (asked.has(app)) return false;
      asked.add(app);
      return true;
    });
    const detail = DETAIL[widget.size];
    return {
      id: widget.id,
      view: 'week',
      plan: JSON.stringify([
        widget.size,
        sources.map((s) => [s.id, s.integration, s.url, Bun.hash(s.key).toString()]),
      ]),
      async load() {
        const answers = await Promise.allSettled(
          sources.map(async (s) => {
            const loaded = await parts[s.integration].load?.({
              deps: clients,
              target: { url: s.url, key: s.key },
              view: 'comingUp',
              detail,
              options: {},
              image: (path) => imageRef(s.id, 'app', path),
              tmdb: (file) => imageRef(s.id, 'tmdb', file),
            });
            const items = (loaded?.data as ArrViews['comingUp'] | undefined)?.items ?? [];
            // Only Large shows posters.
            return items.map(
              (i): ComingUpItem => ({
                ...i,
                poster: detail === 'full' ? i.poster : null,
                from: s.integration as ComingUpItem['from'],
              }),
            );
          }),
        );
        const got = answers.flatMap((a) => (a.status === 'fulfilled' ? [a.value] : []));
        // One app that does not answer leaves the other's week; with none answering, the tile says why.
        const failed = answers.find((a) => a.status === 'rejected');
        if (failed && !got.length) throw failed.reason;
        const data: ComingUpData = {
          items: got
            .flat()
            .sort((a, b) => (a.at ?? 0) - (b.at ?? 0) || a.title.localeCompare(b.title))
            .slice(0, MOST),
          sources: sources.length,
        };
        return { data, nextMs: 15 * 60_000 };
      },
    };
  },
};
