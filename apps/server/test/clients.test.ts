import { describe, expect, test } from 'bun:test';
import { createAppHttp } from '../src/platform/app-http.ts';
import { createBazarrClient } from '../src/platform/clients/bazarr.ts';
import { createDocumentsClient } from '../src/platform/clients/documents.ts';
import { createImmichClient } from '../src/platform/clients/immich.ts';
import { createJellyfinClient } from '../src/platform/clients/jellyfin.ts';
import { createOverseerrClient } from '../src/platform/clients/overseerr.ts';
import { createRadarrClient } from '../src/platform/clients/radarr.ts';
import { createSonarrClient } from '../src/platform/clients/sonarr.ts';
import { fakeApp, Reply } from './fake-app.ts';

const KEY = 'test-key';
const at = (iso: string) => Date.parse(iso);
/** True when every request the fake app got carried `header: value`. */
const allSent = (requests: { headers?: Record<string, string> }[], header: string, value: string) =>
  requests.length > 0 && requests.every((r) => r.headers?.[header] === value);

describe('app clients', () => {
  test('Sonarr: calendar, queue and missing episodes, under a base path', async () => {
    const episode = {
      id: 11,
      seriesId: 3,
      seasonNumber: 2,
      episodeNumber: 5,
      title: 'The Return',
      airDateUtc: '2026-12-03T20:00:00Z',
      hasFile: false,
      series: { title: 'Example Show' },
    };
    const app = fakeApp({
      'GET /sonarr/api/v3/calendar': [episode],
      'GET /sonarr/api/v3/queue': {
        totalRecords: 3,
        records: [
          {
            id: 7,
            seriesId: 3,
            size: 1000,
            sizeleft: 250,
            estimatedCompletionTime: '2026-12-03T20:10:00Z',
            status: 'downloading',
            trackedDownloadState: 'downloading',
            quality: { quality: { name: 'WEBDL-1080p' } },
            series: { title: 'Example Show' },
            episode: { seasonNumber: 2, episodeNumber: 5, title: 'The Return' },
          },
        ],
      },
      'GET /sonarr/api/v3/wanted/missing': { totalRecords: 12, records: [episode] },
    });
    const sonarr = createSonarrClient({ http: app.http, url: 'http://nas.local/sonarr/', key: KEY });

    const shown = {
      id: 11,
      series: 'Example Show',
      season: 2,
      episode: 5,
      title: 'The Return',
      airsAt: at('2026-12-03T20:00:00Z'),
      downloaded: false,
      poster: 'api/v3/mediacover/3/poster-250.jpg',
    };
    expect(await sonarr.calendar(new Date(), new Date())).toEqual([shown]);
    expect(await sonarr.queue(1)).toEqual({
      total: 3,
      items: [
        {
          id: 7,
          state: 'downloading',
          progress: 0.75,
          eta: at('2026-12-03T20:10:00Z'),
          quality: 'WEBDL-1080p',
          series: 'Example Show',
          season: 2,
          episode: 5,
          title: 'The Return',
          poster: 'api/v3/mediacover/3/poster-250.jpg',
        },
      ],
    });
    expect(await sonarr.missing(1)).toEqual({ total: 12, items: [shown] });
    expect(allSent(app.requests, 'X-Api-Key', KEY)).toBe(true);
  });

  test('Radarr: calendar, queue and missing movies', async () => {
    const movie = {
      id: 4,
      title: 'Example Movie',
      year: 2026,
      inCinemas: '2026-11-01T00:00:00Z',
      digitalRelease: '2026-12-04T00:00:00Z',
      hasFile: false,
      isAvailable: true,
    };
    const app = fakeApp({
      'GET /api/v3/calendar': [movie],
      'GET /api/v3/queue': {
        totalRecords: 1,
        records: [
          {
            id: 9,
            movieId: 4,
            size: 4000,
            sizeleft: 4000,
            status: 'queued',
            quality: { quality: { name: 'Bluray-2160p' } },
            movie: { title: 'Example Movie' },
          },
        ],
      },
      'GET /api/v3/wanted/missing': { totalRecords: 2, records: [movie] },
    });
    const radarr = createRadarrClient({ http: app.http, url: 'http://nas.local:7878', key: KEY });

    const shown = {
      id: 4,
      title: 'Example Movie',
      year: 2026,
      inCinemas: at('2026-11-01T00:00:00Z'),
      digital: at('2026-12-04T00:00:00Z'),
      physical: null,
      available: true,
      downloaded: false,
      poster: 'api/v3/mediacover/4/poster-250.jpg',
    };
    expect(await radarr.calendar(new Date(), new Date())).toEqual([shown]);
    expect((await radarr.queue(1)).items).toEqual([
      {
        id: 9,
        state: 'waiting',
        progress: 0,
        eta: null,
        quality: 'Bluray-2160p',
        title: 'Example Movie',
        poster: 'api/v3/mediacover/4/poster-250.jpg',
      },
    ]);
    expect(await radarr.missing(1)).toEqual({ total: 2, items: [shown] });
  });

  test('Overseerr: requests with their stage, a title with its poster, and Approve', async () => {
    const app = fakeApp({
      'GET /api/v1/request': {
        pageInfo: { results: 5 },
        results: [
          {
            id: 21,
            status: 1,
            type: 'movie',
            media: { tmdbId: 550, status: 2 },
            requestedBy: { displayName: 'Sam' },
            createdAt: '2026-12-02T18:00:00.000Z',
          },
          {
            id: 20,
            status: 2,
            type: 'tv',
            media: { tmdbId: 1399, status: 4 },
            requestedBy: { displayName: 'Alex' },
            createdAt: '2026-12-01T18:00:00.000Z',
          },
        ],
      },
      'GET /api/v1/movie/550': { title: 'Example Movie', posterPath: '/poster.jpg' },
      'POST /api/v1/request/21/approve': { id: 21, status: 2 },
    });
    const overseerr = createOverseerrClient({ http: app.http, url: 'http://nas.local:5055', key: KEY });

    expect(await overseerr.requests(2)).toEqual({
      total: 5,
      items: [
        {
          id: 21,
          stage: 'pending',
          type: 'movie',
          tmdbId: 550,
          by: 'Sam',
          at: at('2026-12-02T18:00:00.000Z'),
        },
        {
          id: 20,
          stage: 'partial',
          type: 'tv',
          tmdbId: 1399,
          by: 'Alex',
          at: at('2026-12-01T18:00:00.000Z'),
        },
      ],
    });
    expect(await overseerr.details('movie', 550)).toEqual({ title: 'Example Movie', poster: '/poster.jpg' });
    await overseerr.approve(21);
    expect(app.requests.at(-1)?.method).toBe('POST');
    expect(allSent(app.requests, 'X-Api-Key', KEY)).toBe(true);
  });

  test('Bazarr: episodes and movies missing subtitles, and their totals', async () => {
    const app = fakeApp({
      'GET /api/episodes/wanted': {
        data: [
          {
            seriesTitle: 'Example Show',
            episode_number: '2x5',
            episodeTitle: 'The Return',
            missing_subtitles: [{ name: 'French', code2: 'fr', code3: 'fra', forced: false, hi: false }],
            sonarrSeriesId: 3,
            sonarrEpisodeId: 11,
          },
        ],
        total: 8,
      },
      'GET /api/movies/wanted': {
        data: [{ title: 'Example Movie', missing_subtitles: [], radarrId: 4 }],
        total: 3,
      },
    });
    const bazarr = createBazarrClient({ http: app.http, url: 'http://nas.local:6767', key: KEY });

    expect(await bazarr.wantedEpisodes(1)).toEqual({
      total: 8,
      items: [
        {
          id: 11,
          series: 'Example Show',
          number: '2x5',
          title: 'The Return',
          languages: [{ code: 'fr', name: 'French', forced: false, hi: false }],
        },
      ],
    });
    // A count alone still asks for one row, because Bazarr sends every row when asked for none.
    expect(await bazarr.wantedMovies(0)).toEqual({ total: 3, items: [] });
    expect(app.requests.at(-1)?.url).toContain('length=1');
    expect(allSent(app.requests, 'X-API-KEY', KEY)).toBe(true);
  });

  test('Jellyfin: streams playing now and the latest additions', async () => {
    const app = fakeApp({
      'GET /Sessions': [
        {
          UserName: 'Sam',
          DeviceName: 'Living room TV',
          NowPlayingItem: {
            Id: 'e1',
            Name: 'The Return',
            Type: 'Episode',
            SeriesName: 'Example Show',
            SeriesId: 's1',
            SeriesPrimaryImageTag: 'tag',
            ParentIndexNumber: 2,
            IndexNumber: 5,
            RunTimeTicks: 36_000_000_000,
          },
          PlayState: { PositionTicks: 9_000_000_000, IsPaused: false },
        },
        { UserName: 'Alex', DeviceName: 'Phone' },
      ],
      'GET /Items': {
        Items: [
          {
            Id: 'm1',
            Name: 'Example Movie',
            Type: 'Movie',
            ProductionYear: 2026,
            DateCreated: '2026-12-02T10:00:00.0000000Z',
            ImageTags: { Primary: 'tag' },
          },
        ],
      },
    });
    const jellyfin = createJellyfinClient({ http: app.http, url: 'http://nas.local:8096', key: KEY });

    expect(await jellyfin.nowPlaying()).toEqual([
      {
        user: 'Sam',
        device: 'Living room TV',
        paused: false,
        progress: 0.25,
        position: 900_000,
        runtime: 3_600_000,
        item: {
          id: 'e1',
          kind: 'episode',
          title: 'The Return',
          series: 'Example Show',
          season: 2,
          episode: 5,
          year: null,
          addedAt: null,
          poster: 'Items/s1/Images/Primary?fillWidth=185&quality=80',
        },
      },
    ]);
    expect(await jellyfin.latest(1)).toEqual([
      {
        id: 'm1',
        kind: 'movie',
        title: 'Example Movie',
        series: null,
        season: null,
        episode: null,
        year: 2026,
        addedAt: at('2026-12-02T10:00:00Z'),
        poster: 'Items/m1/Images/Primary?fillWidth=185&quality=80',
      },
    ]);
    expect(allSent(app.requests, 'Authorization', `MediaBrowser Token="${KEY}"`)).toBe(true);
  });

  test('Immich: library numbers and the first photo on this day', async () => {
    const app = fakeApp({
      'GET /api/server/statistics': { photos: 12000, videos: 800, usage: 5e11, usageByUser: [] },
      'GET /api/server/storage': { diskSizeRaw: 4e12, diskUseRaw: 1e12, diskAvailableRaw: 3e12 },
      'GET /api/memories': [
        {
          type: 'on_this_day',
          data: { year: 2019 },
          assets: [
            { id: 'v1', type: 'VIDEO' },
            { id: 'p1', type: 'IMAGE' },
          ],
        },
      ],
    });
    const immich = createImmichClient({ http: app.http, url: 'http://nas.local:2283', key: KEY });

    expect(await immich.library()).toEqual({
      photos: 12000,
      videos: 800,
      usage: 5e11,
      disk: { size: 4e12, used: 1e12 },
    });
    expect(await immich.onThisDay(new Date(2026, 11, 3))).toEqual({
      year: 2019,
      photo: 'api/assets/p1/thumbnail?size=preview',
    });
    expect(app.requests.at(-1)?.url).toContain('for=2026-12-03');
    expect(allSent(app.requests, 'x-api-key', KEY)).toBe(true);
  });

  test('Documents: the stats, with the key as a bearer token', async () => {
    const app = fakeApp({
      'GET /api/stats': {
        documents: 1284,
        storageBytes: 4.2e9,
        processing: 2,
        addedLast7Days: [
          { date: '2026-12-03', count: 0 },
          { date: '2026-12-04', count: 3 },
        ],
        recent: [
          { title: 'Electricity bill', addedAt: '2026-12-04T09:30:00Z', url: 'http://nas.local:8080/d/1' },
        ],
        tags: 48,
        types: 12,
        people: 31,
      },
    });
    const docs = createDocumentsClient({ http: app.http, url: 'http://nas.local:8080', key: KEY });

    expect(await docs.stats()).toEqual({
      documents: 1284,
      bytes: 4.2e9,
      processing: 2,
      week: [
        { date: '2026-12-03', count: 0 },
        { date: '2026-12-04', count: 3 },
      ],
      recent: [{ title: 'Electricity bill', addedAt: at('2026-12-04T09:30:00Z') }],
      tags: 48,
      types: 12,
      people: 31,
    });
    expect(allSent(app.requests, 'Authorization', `Bearer ${KEY}`)).toBe(true);
  });
});

describe('app problems', () => {
  test('a refused key is refused', async () => {
    const app = fakeApp({ 'GET /api/v3/queue/status': new Reply(401), 'GET /api/v3/queue': new Reply(403) });
    const sonarr = createSonarrClient({ http: app.http, url: 'http://nas.local:8989', key: KEY });
    await expect(sonarr.queueCount()).rejects.toMatchObject({ kind: 'refused' });
    await expect(sonarr.queue(3)).rejects.toMatchObject({ kind: 'refused' });
  });

  test('an address that is another app, or not an app, is not this app', async () => {
    const radarr = fakeApp({ 'GET /api/v3/system/status': { appName: 'Radarr', version: '5.14.0' } });
    const page = fakeApp({ 'GET /api/system/status': new Reply(200) });
    const sonarr = createSonarrClient({ http: radarr.http, url: 'http://nas.local:7878', key: KEY });
    const bazarr = createBazarrClient({ http: page.http, url: 'http://nas.local:6767', key: KEY });
    const jellyfin = createJellyfinClient({ http: fakeApp({}).http, url: 'http://nas.local:8096', key: KEY });
    await expect(sonarr.about()).rejects.toMatchObject({ kind: 'notThisApp' });
    await expect(bazarr.about()).rejects.toMatchObject({ kind: 'notThisApp' });
    await expect(jellyfin.about()).rejects.toMatchObject({ kind: 'notThisApp' });
  });

  test('a reply in a shape the client does not know is unexpected', async () => {
    const app = fakeApp({ 'GET /api/v1/request/count': { pending: 'three' } });
    const overseerr = createOverseerrClient({ http: app.http, url: 'http://nas.local:5055', key: KEY });
    await expect(overseerr.counts()).rejects.toMatchObject({ kind: 'unexpected' });
  });

  test('an app that does not answer in time is unreachable', async () => {
    const server = Bun.serve({ port: 0, fetch: () => new Promise<Response>(() => {}) });
    try {
      const http = createAppHttp({ timeoutMs: 50 });
      await expect(http({ url: server.url.href })).rejects.toMatchObject({ kind: 'unreachable' });
    } finally {
      server.stop(true);
    }
  });

  test('a redirect is not followed, so the key never goes to another address', async () => {
    let followed = false;
    const server = Bun.serve({
      port: 0,
      fetch(req) {
        if (new URL(req.url).pathname === '/elsewhere') followed = true;
        return Response.redirect('/elsewhere', 302);
      },
    });
    try {
      const reply = await createAppHttp()({ url: server.url.href, headers: { 'X-Api-Key': KEY } });
      expect(reply.status).toBe(302);
      expect(followed).toBe(false);
    } finally {
      server.stop(true);
    }
  });
});
