import { describe, expect, test } from 'bun:test';
import { iconUrl } from '@server-portal/contract';
import { testApp } from './helpers.ts';

async function asAdmin() {
  const t = testApp();
  const admin = await t.withAdmin();
  const cookie = await t.sessionCookie('alex@example.com', 'admin-password');
  const get = (path: string) => t.app.request(`http://localhost${path}`, { headers: { cookie } });
  const upload = (body: string | Uint8Array<ArrayBuffer>, who = cookie) =>
    t.app.request('http://localhost/api/icons', { method: 'PUT', headers: { cookie: who }, body });
  return { ...t, admin, get, upload };
}

describe('icons', () => {
  test('search finds an app by name or alias, and suggests a clear match', async () => {
    const { admin } = await asAdmin();
    expect(await admin.icons.search({ query: 'Jellyfin' })).toEqual({
      available: true,
      names: ['jellyfin', 'jellyfin-vue'],
      suggestion: 'jellyfin',
    });
    expect((await admin.icons.search({ query: 'media request' })).names).toEqual(['overseerr']);
    expect((await admin.icons.search({ query: 'ell' })).suggestion).toBeNull();
  });

  test('search says so when the catalog cannot be reached', async () => {
    const { admin, iconCatalog } = await asAdmin();
    iconCatalog.down = true;
    expect(await admin.icons.search({ query: 'plex' })).toMatchObject({ available: false, names: [] });
  });

  test('a picked icon is stored once and served with the sandbox policy', async () => {
    const { admin, iconCatalog, get } = await asAdmin();
    const first = await admin.icons.pick({ name: 'sonarr' });
    const again = await admin.icons.pick({ name: 'sonarr' });
    expect(again.id).toBe(first.id);
    expect(iconCatalog.downloads).toBe(1);

    const res = await get(iconUrl(first.id));
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('image/svg+xml');
    expect(res.headers.get('content-security-policy')).toBe('sandbox');
    expect(await res.text()).toContain('<svg');
  });

  test('an upload that is not an image, or is over 1 MB, is refused', async () => {
    const { upload, get } = await asAdmin();
    expect((await upload('<script>alert(1)</script>')).status).toBe(415);
    expect((await upload(new Uint8Array(1024 * 1024 + 1))).status).toBe(413);

    const ok = await upload('<?xml version="1.0"?>\n<svg xmlns="http://www.w3.org/2000/svg"></svg>');
    expect(ok.status).toBe(201);
    const { id } = (await ok.json()) as { id: string };
    expect((await get(iconUrl(id))).headers.get('content-type')).toBe('image/svg+xml');
  });

  test('a member can see icons but not add them', async () => {
    const t = await asAdmin();
    const member = await t.withMember(t.admin);
    const cookie = await t.sessionCookie('sam@example.com', 'member-password');
    expect(member.icons.pick({ name: 'plex' })).rejects.toMatchObject({ code: 'FORBIDDEN' });
    expect((await t.upload('<svg></svg>', cookie)).status).toBe(403);

    const { id } = await t.admin.icons.pick({ name: 'plex' });
    const res = await t.app.request(`http://localhost${iconUrl(id)}`, { headers: { cookie } });
    expect(res.headers.get('content-type')).toBe('image/png');
  });

  test('the sweep keeps the icons tiles use and deletes the rest', async () => {
    const { admin, background, get } = await asAdmin();
    const used = await admin.icons.pick({ name: 'sonarr' });
    const unused = await admin.icons.pick({ name: 'plex' });
    const settings = { name: 'Sonarr', homeUrl: 'http://nas.local:8989', statusCheck: true, iconId: used.id };
    await admin.widgets.create({ kind: 'app', settings });

    background.sweep(Date.now() + 2 * 60 * 60 * 1000);
    expect((await get(iconUrl(used.id))).status).toBe(200);
    expect((await get(iconUrl(unused.id))).status).toBe(404);
  });
});
