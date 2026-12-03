import { z } from 'zod';
import { type ClientOptions, maybeText, maybeTime, restApi, text } from './rest.ts';

/** Jellyfin counts time in ticks of 100 ns. */
const TICKS_PER_MS = 10_000;

const Info = z.object({ Version: z.string(), ServerName: text });

const Item = z.object({
  Id: z.string(),
  Name: text,
  Type: z.string(),
  SeriesName: maybeText,
  SeriesId: maybeText,
  SeriesPrimaryImageTag: maybeText,
  ParentIndexNumber: z.number().nullish(),
  IndexNumber: z.number().nullish(),
  ProductionYear: z.number().nullish(),
  RunTimeTicks: z.number().nullish(),
  DateCreated: maybeTime,
  ImageTags: z.record(z.string(), z.string()).nullish(),
});

const Session = z.object({
  UserName: maybeText,
  DeviceName: maybeText,
  NowPlayingItem: Item.nullish(),
  PlayState: z.object({ PositionTicks: z.number().nullish(), IsPaused: z.boolean().nullish() }).nullish(),
});

/** The primary image at 185 px wide: the series poster for an episode, else the item's own. */
function posterOf(i: z.output<typeof Item>) {
  const id = i.SeriesId && i.SeriesPrimaryImageTag ? i.SeriesId : i.ImageTags?.Primary ? i.Id : null;
  return id ? `Items/${id}/Images/Primary?fillWidth=185&quality=80` : null;
}

export type JellyfinItem = ReturnType<typeof item>;

function item(i: z.output<typeof Item>) {
  return {
    id: i.Id,
    kind: i.Type === 'Movie' ? 'movie' : i.Type === 'Episode' ? 'episode' : 'other',
    title: i.Name,
    series: i.SeriesName,
    season: i.ParentIndexNumber ?? null,
    episode: i.IndexNumber ?? null,
    year: i.ProductionYear ?? null,
    addedAt: i.DateCreated,
    poster: posterOf(i),
  } as const;
}

/** Jellyfin's streams playing now and its latest additions. */
export function createJellyfinClient(o: ClientOptions) {
  const call = restApi({
    http: o.http,
    url: o.url,
    headers: { Authorization: `MediaBrowser Token="${o.key}"` },
  });
  return {
    image: call.image,

    async about() {
      const info = await call('System/Info', Info, { own: true });
      return { version: info.Version, server: info.ServerName };
    },

    /** Every stream playing now: who, on what, and how far along, with times in milliseconds. */
    async nowPlaying() {
      const sessions = await call('Sessions', z.array(Session), { query: { activeWithinSeconds: 960 } });
      return sessions.flatMap((s) => {
        const i = s.NowPlayingItem;
        if (!i) return [];
        const at = s.PlayState?.PositionTicks ?? 0;
        const progress = i.RunTimeTicks ? Math.min(1, at / i.RunTimeTicks) : 0;
        return [
          {
            user: s.UserName ?? '',
            device: s.DeviceName ?? '',
            paused: !!s.PlayState?.IsPaused,
            progress,
            position: Math.round(at / TICKS_PER_MS),
            runtime: i.RunTimeTicks ? Math.round(i.RunTimeTicks / TICKS_PER_MS) : null,
            item: item(i),
          },
        ];
      });
    },

    /** The latest movies and episodes added, newest first. */
    async latest(take: number) {
      const reply = await call('Items', z.object({ Items: z.array(Item) }), {
        query: {
          SortBy: 'DateCreated',
          SortOrder: 'Descending',
          IncludeItemTypes: 'Movie,Episode',
          Recursive: true,
          IsMissing: false,
          Limit: take,
          Fields: 'DateCreated',
          EnableTotalRecordCount: false,
          EnableUserData: false,
          ImageTypeLimit: 1,
          EnableImageTypes: 'Primary',
        },
      });
      return reply.Items.map(item);
    },
  };
}

export type JellyfinClient = ReturnType<typeof createJellyfinClient>;
