import { describe, expect, test } from 'bun:test';
import type { Widget } from '@server-portal/contract';
import { KEEP_REMOVED_MS } from '../src/modules/board/service.ts';
import { testApp } from './helpers.ts';

const app = (name: string) => ({
  kind: 'app' as const,
  settings: { name, homeUrl: `http://nas.local:${name.length}000`, statusCheck: true },
});

const names = (board: { widgets: Widget[] }) =>
  board.widgets.map((w) => (w.kind === 'app' ? w.settings.name : 'Coming up'));

describe('board', () => {
  test('a new tile lands at the end, at the small size', async () => {
    const admin = await testApp().withAdmin();
    await admin.widgets.create(app('Jellyfin'));
    const added = await admin.widgets.create(app('Sonarr'));
    expect(added.size).toBe('small');
    expect(names(await admin.board.get())).toEqual(['Jellyfin', 'Sonarr']);
  });

  test('moving a tile puts it at its new place', async () => {
    const admin = await testApp().withAdmin();
    await admin.widgets.create(app('Jellyfin'));
    await admin.widgets.create(app('Sonarr'));
    const radarr = await admin.widgets.create(app('Radarr'));
    await admin.widgets.move({ id: radarr.id, to: 0 });
    expect(names(await admin.board.get())).toEqual(['Radarr', 'Jellyfin', 'Sonarr']);
  });

  test('a removed tile can be restored until the sweep', async () => {
    const t = testApp();
    const admin = await t.withAdmin();
    const tile = await admin.widgets.create(app('Jellyfin'));
    await admin.widgets.remove({ id: tile.id });
    expect(names(await admin.board.get())).toEqual([]);
    await admin.widgets.restore({ id: tile.id });
    expect(names(await admin.board.get())).toEqual(['Jellyfin']);
    await admin.widgets.remove({ id: tile.id });
    t.board.sweep(Date.now() + KEEP_REMOVED_MS + 1);
    expect(admin.widgets.restore({ id: tile.id })).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  test('a link must be http or https', async () => {
    const admin = await testApp().withAdmin();
    const bad = {
      kind: 'app' as const,
      settings: { name: 'Bad', homeUrl: 'javascript:alert(1)', statusCheck: true },
    };
    expect(admin.widgets.create(bad)).rejects.toMatchObject({ code: 'BAD_REQUEST' });
  });

  test('a member sees the board but cannot change it', async () => {
    const t = testApp();
    const admin = await t.withAdmin();
    await admin.widgets.create(app('Jellyfin'));
    const member = await t.withMember(admin);
    expect(names(await member.board.get())).toEqual(['Jellyfin']);
    expect(member.widgets.create(app('Sonarr'))).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });
});
