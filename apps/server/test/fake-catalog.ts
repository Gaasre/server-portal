import type { CatalogEntry, IconCatalog } from '../src/platform/icon-catalog.ts';

const svg = (colour: string) =>
  new TextEncoder().encode(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><rect fill="${colour}" width="8" height="8"/></svg>`,
  );
const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);

const ICONS: CatalogEntry[] = [
  { name: 'jellyfin', aliases: [], format: 'svg', file: 'jellyfin' },
  { name: 'jellyfin-vue', aliases: [], format: 'svg', file: 'jellyfin-vue' },
  { name: 'overseerr', aliases: ['Media Request'], format: 'svg', file: 'overseerr' },
  { name: 'sonarr', aliases: [], format: 'svg', file: 'sonarr-dark' },
  { name: 'plex', aliases: [], format: 'png', file: 'plex' },
];

/** A catalog of a few icons that never touches the network. `down` makes it unreachable. */
export function fakeCatalog() {
  const fake = {
    down: false as boolean,
    downloads: 0,
    async list() {
      if (fake.down) throw new Error('unreachable');
      return ICONS;
    },
    async download(entry) {
      if (fake.down) throw new Error('unreachable');
      fake.downloads++;
      return entry.format === 'png' ? png : svg('#00a4dc');
    },
  } satisfies IconCatalog & { down: boolean; downloads: number };
  return fake;
}
