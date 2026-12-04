import type { Widget } from '@server-portal/contract';
import {
  findByLabelText,
  findByRole,
  findByText,
  fireEvent,
  getByRole,
  getByText,
  queryByRole,
  waitFor,
} from '@testing-library/dom';
import { describe, expect, test, vi } from 'vitest';
import { type AppWidget, jellyfin, renderBoard, sonarr } from './render.tsx';

describe('board', () => {
  test('a member sees the tiles but no Edit button', async () => {
    renderBoard('member');
    await findByText(document.body, 'Jellyfin');
    expect(queryByRole(document.body, 'button', { name: 'Edit' })).toBeNull();
  });

  test('a tile with one link opens it in a new tab', async () => {
    renderBoard('member');
    await findByText(document.body, 'Jellyfin');
    const link = document.querySelector('a[data-open="home"]');
    expect(link?.getAttribute('href')).toBe('http://nas.local:8096');
    expect(link?.getAttribute('target')).toBe('_blank');
  });

  test('a tile shows the status the server reports', async () => {
    renderBoard('member', [jellyfin], {
      statuses: [{ id: jellyfin.id, status: 'down', checkedAt: Date.now() }],
    });
    expect(await findByRole(document.body, 'img', { name: 'Not answering' })).toBeTruthy();
  });

  test('in edit mode an arrow key moves the focused tile one place', async () => {
    const moves: unknown[] = [];
    renderBoard('admin', [jellyfin, sonarr], {
      calls: { widgets: { move: async (input: unknown) => moves.push(input) } },
    });
    await findByText(document.body, 'Jellyfin');
    getByRole(document.body, 'button', { name: /Edit/ }).click();
    const change = await findByRole(document.body, 'button', { name: 'Change Jellyfin' });
    change.focus();
    fireEvent.keyDown(change, { key: 'ArrowRight' });
    await waitFor(() => expect(moves).toEqual([{ id: 'w1', to: 1 }]));
  });
});

describe('search', () => {
  test('typing filters the tiles by name and description', async () => {
    renderBoard('member', [jellyfin, { ...sonarr, settings: { ...sonarr.settings, description: 'Series' } }]);
    await findByText(document.body, 'Jellyfin');
    fireEvent.input(getByRole(document.body, 'searchbox'), { target: { value: 'series' } });
    const shown = [...document.querySelectorAll('li[data-sortable-id]:not([hidden]) h2')].map(
      (h) => h.textContent,
    );
    expect(shown).toEqual(['Sonarr']);
  });

  test('Enter opens the home link of the first match, and Shift+Enter its internet link', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    renderBoard('member', [
      { ...jellyfin, settings: { ...jellyfin.settings, internetUrl: 'https://jellyfin.example.com' } },
    ]);
    await findByText(document.body, 'Jellyfin');
    const box = getByRole(document.body, 'searchbox');
    fireEvent.input(box, { target: { value: 'jelly' } });
    fireEvent.keyDown(box, { key: 'Enter' });
    fireEvent.keyDown(box, { key: 'Enter', shiftKey: true });
    expect(open.mock.calls.map((c) => c[0])).toEqual([
      'http://nas.local:8096',
      'https://jellyfin.example.com',
    ]);
    open.mockRestore();
  });
});

describe('connected tiles', () => {
  const queue: AppWidget = {
    ...sonarr,
    size: 'wide',
    keySaved: true,
    settings: { ...sonarr.settings, connection: { integration: 'sonarr', view: 'queue' } },
  };
  const download = {
    id: 7,
    title: 'Kestrel',
    episode: { season: 1, number: 3 },
    state: 'downloading',
    progress: 0.6,
    eta: null,
    quality: '1080p',
    poster: null,
  };

  test('a connected tile shows what its app sends', async () => {
    const data = { total: 3, items: [download] };
    renderBoard('member', [queue], { live: [{ id: queue.id, view: 'queue', data, at: Date.now() }] });
    expect(await findByText(document.body, 'Kestrel')).toBeTruthy();
    expect(getByText(document.body, 'S01 E03')).toBeTruthy();
  });

  test('a tile whose app stopped answering keeps its data and says how old it is', async () => {
    const data = { total: 1, items: [download] };
    const at = Date.now() - 12 * 60_000;
    renderBoard('member', [queue], {
      live: [{ id: queue.id, view: 'queue', data, at, problem: 'unreachable' }],
    });
    expect(await findByText(document.body, '12 min ago')).toBeTruthy();
    expect(getByText(document.body, 'Kestrel')).toBeTruthy();
  });

  test('a Now playing tile with nobody watching shows what was added lately', async () => {
    const playing: AppWidget = {
      ...sonarr,
      size: 'tall',
      keySaved: true,
      settings: {
        ...sonarr.settings,
        name: 'Jellyfin',
        connection: { integration: 'jellyfin', view: 'nowPlaying' },
      },
    };
    const item = {
      id: 'm1',
      kind: 'movie',
      title: 'Night Ferry',
      episode: null,
      year: 2026,
      addedAt: Date.now(),
      poster: null,
    };
    const data = { total: 0, streams: [], latest: [item] };
    renderBoard('member', [playing], {
      live: [{ id: playing.id, view: 'nowPlaying', data, at: Date.now() }],
    });
    expect(await findByText(document.body, 'Recently added')).toBeTruthy();
    expect(getByText(document.body, 'Night Ferry')).toBeTruthy();
  });

  test('the admin approves a pending request from its tile', async () => {
    const requests: AppWidget = {
      ...sonarr,
      size: 'tall',
      keySaved: true,
      settings: {
        ...sonarr.settings,
        name: 'Overseerr',
        connection: { integration: 'overseerr', view: 'requests' },
      },
    };
    const data = {
      counts: { pending: 1, processing: 0, available: 0 },
      items: [{ id: 12, title: 'Night Ferry', type: 'movie', by: 'Sam', stage: 'pending', poster: null }],
    };
    const api = renderBoard('admin', [requests], {
      live: [{ id: requests.id, view: 'requests', data, at: Date.now() }],
    });
    fireEvent.click(await findByRole(document.body, 'button', { name: 'Approve Night Ferry' }));
    expect(api.live.act).toHaveBeenCalledWith({
      widgetId: requests.id,
      action: 'approve',
      input: { id: 12 },
    });
  });

  test('a key the form cannot send says why', async () => {
    const nas: AppWidget = {
      ...sonarr,
      settings: { ...sonarr.settings, name: 'TrueNAS', homeUrl: 'http://nas.local:81' },
    };
    renderBoard('admin', [nas]);
    (await findByRole(document.body, 'button', { name: /Edit/ })).click();
    (await findByRole(document.body, 'button', { name: 'Change TrueNAS' })).click();
    fireEvent.input(await findByLabelText(document.body, 'API key'), { target: { value: 'key' } });
    const save = getByRole(document.body, 'button', { name: 'Save key' }) as HTMLButtonElement;
    await waitFor(() => expect(save.disabled).toBe(false));
    save.click();
    expect(
      await findByText(
        document.body,
        'TrueNAS is only called over https. Change the link to its https address.',
      ),
    ).toBeTruthy();
  });
});

describe('Coming up', () => {
  test("Coming up lays out Sonarr's and Radarr's week by day", async () => {
    const week: Widget = { id: 'w-week', kind: 'comingUp', size: 'tall', settings: {} };
    const noon = new Date();
    noon.setHours(12, 0, 0, 0);
    const item = { year: null, downloaded: false, poster: null };
    const items = [
      { ...item, id: 4, from: 'radarr', title: 'Night Ferry', episode: null, release: 'digital', at: +noon },
      {
        ...item,
        id: 4,
        from: 'sonarr',
        title: 'Kestrel',
        episode: { season: 2, number: 5 },
        release: null,
        at: +noon + 24 * 60 * 60_000,
      },
    ];
    renderBoard('member', [week], {
      live: [{ id: week.id, view: 'week', data: { items, sources: 2 }, at: Date.now() }],
    });
    expect(await findByRole(document.body, 'img', { name: /^\w+: 1, \w+: 1, \w+: 0/ })).toBeTruthy();
    expect(getByText(document.body, 'Movie · Digital')).toBeTruthy();
    expect(getByText(document.body, 'Tomorrow')).toBeTruthy();
    expect(getByText(document.body, 'S02 E05 · 12:00')).toBeTruthy();
  });
});
