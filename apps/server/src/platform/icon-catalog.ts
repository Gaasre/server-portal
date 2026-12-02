/** One icon of the catalog, as the portal needs it. */
export type CatalogEntry = {
  name: string;
  aliases: string[];
  format: 'svg' | 'png';
  /** The file drawn for a light background, which is what the icon plate always is. */
  file: string;
};

/** The Dashboard Icons catalog. Tests hand in a fake with a few icons. */
export type IconCatalog = {
  /** Every icon in the catalog. Throws when the catalog cannot be reached. */
  list(): Promise<CatalogEntry[]>;
  /** The bytes of one icon. Throws when they cannot be fetched. */
  download(entry: CatalogEntry): Promise<Uint8Array<ArrayBuffer>>;
};

const BASE = 'https://cdn.jsdelivr.net/gh/homarr-labs/dashboard-icons';
const MAX_BYTES = 4 * 1024 * 1024;
const SAFE = /^[a-z0-9][a-z0-9._-]*$/i;

type Metadata = Record<string, { base?: string; aliases?: unknown; colors?: { dark?: unknown } }>;

async function get(url: string, timeout: number) {
  const res = await fetch(url, { signal: AbortSignal.timeout(timeout), redirect: 'error' });
  if (!res.ok) throw new Error(`The icon catalog answered ${res.status}`);
  return res;
}

export function dashboardIcons(): IconCatalog {
  return {
    async list() {
      const meta = (await (await get(`${BASE}/metadata.json`, 20_000)).json()) as Metadata;
      return Object.entries(meta).flatMap(([name, m]) => {
        if ((m.base !== 'svg' && m.base !== 'png') || !SAFE.test(name)) return [];
        // A "dark" variant is drawn in dark colours, for light backgrounds.
        const dark = typeof m.colors?.dark === 'string' && SAFE.test(m.colors.dark) ? m.colors.dark : name;
        const aliases = Array.isArray(m.aliases) ? m.aliases.filter((a) => typeof a === 'string') : [];
        return [{ name, aliases, format: m.base, file: dark }];
      });
    },

    async download(entry) {
      const res = await get(`${BASE}/${entry.format}/${entry.file}.${entry.format}`, 10_000);
      if (Number(res.headers.get('content-length') ?? 0) > MAX_BYTES)
        throw new Error('The icon is too large');
      const bytes = new Uint8Array(await res.arrayBuffer());
      if (bytes.length > MAX_BYTES) throw new Error('The icon is too large');
      return bytes;
    },
  };
}
