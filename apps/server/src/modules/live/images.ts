import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { mkdirSync, readdirSync, rmSync, statSync, utimesSync } from 'node:fs';
import { join } from 'node:path';
import type { IntegrationId } from '@server-portal/contract';
import type { ClientDeps, IntegrationServerPart, Target } from '../../integrations/part.ts';
import type { Logger } from '../../platform/logger.ts';

const MAX_BYTES = 1024 * 1024;
const CACHE_CAP = 100 * 1024 * 1024;
/** A TMDB file name, such as `/abc.jpg`. Anything else is refused, so the route cannot reach another address. */
const TMDB_FILE = /^\/[A-Za-z0-9_-]+\.(jpg|png)$/;

type Source = 'app' | 'tmdb';

/** The image types the cache keeps, told by their first bytes rather than by what the app says. */
function typeOf(b: Uint8Array) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
  const text = (from: number, to: number) => String.fromCharCode(...b.subarray(from, to));
  if (text(0, 4) === 'RIFF' && text(8, 12) === 'WEBP') return 'image/webp';
  return null;
}

/**
 * Posters and photos for connected tiles. A loader never hands the browser an address:
 * it hands it a reference to the tile and the image's path, signed so it cannot be forged.
 * Each image is fetched once with the tile's key and kept in `cache/images`, capped at 100 MB.
 */
export function createImages(deps: {
  dataDir: string;
  secret: string;
  /** The tile a reference points at, with its app's address and key, if it is still connected. */
  target: (widgetId: string) => (Target & { integration: IntegrationId }) | undefined;
  parts: Record<IntegrationId, IntegrationServerPart>;
  clients: ClientDeps;
  log: Logger;
}) {
  const dir = join(deps.dataDir, 'cache', 'images');
  mkdirSync(dir, { recursive: true });
  const key = createHmac('sha256', deps.secret).update('live images').digest();
  const sign = (payload: string) => createHmac('sha256', key).update(payload).digest().subarray(0, 16);
  const fetching = new Map<string, Promise<Uint8Array | null>>();

  function ref(widgetId: string, source: Source, path: string) {
    const payload = Buffer.from(JSON.stringify([widgetId, source, path])).toString('base64url');
    return `/api/live/images/${payload}.${sign(payload).toString('base64url')}`;
  }

  /** The tile, source and path a reference names, or null when its signature does not match. */
  function read(reference: string) {
    const [payload = '', mac = ''] = reference.split('.');
    const given = Buffer.from(mac, 'base64url');
    const wanted = sign(payload);
    if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) return null;
    try {
      const [widgetId, source, path] = JSON.parse(Buffer.from(payload, 'base64url').toString());
      return { widgetId: String(widgetId), source: source as Source, path: String(path) };
    } catch {
      return null;
    }
  }

  async function download(widgetId: string, source: Source, path: string) {
    const target = deps.target(widgetId);
    if (!target) return null;
    if (source === 'tmdb') {
      if (!TMDB_FILE.test(path)) return null;
      const reply = await deps.clients.http({ url: `https://image.tmdb.org/t/p/w185${path}`, bytes: true });
      return reply.status === 200 ? (reply.bytes ?? null) : null;
    }
    const part = deps.parts[target.integration];
    return part.image ? part.image(deps.clients, target, path) : null;
  }

  return {
    ref,

    /** The image a reference names, from the cache or fetched once. Null for a forged reference or a failed fetch. */
    async serve(reference: string): Promise<{ bytes: Uint8Array; type: string } | null> {
      const found = read(reference);
      if (!found) return null;
      const file = join(dir, createHash('sha256').update(JSON.stringify(found)).digest('hex'));
      const cached = Bun.file(file);
      if (await cached.exists()) {
        const now = new Date();
        utimesSync(file, now, now);
        const bytes = await cached.bytes();
        return { bytes, type: typeOf(bytes)! };
      }
      // Two requests for the same missing image share one fetch.
      let pending = fetching.get(file);
      if (!pending) {
        pending = download(found.widgetId, found.source, found.path)
          .catch(() => null)
          .finally(() => fetching.delete(file));
        fetching.set(file, pending);
      }
      const bytes = await pending;
      const type = bytes && bytes.length <= MAX_BYTES ? typeOf(bytes) : null;
      if (!bytes || !type) return null;
      if (!(await cached.exists())) await Bun.write(file, bytes);
      return { bytes, type };
    },

    /** Removes the least recently served images until the cache is under its cap. */
    sweep(cap = CACHE_CAP) {
      const files = readdirSync(dir).map((name) => {
        const s = statSync(join(dir, name));
        return { name, size: s.size, used: s.mtimeMs };
      });
      let total = files.reduce((sum, f) => sum + f.size, 0);
      let removed = 0;
      for (const f of files.sort((a, b) => a.used - b.used)) {
        if (total <= cap) break;
        rmSync(join(dir, f.name), { force: true });
        total -= f.size;
        removed++;
      }
      if (removed) deps.log.info('Trimmed the image cache', { images: removed });
    },
  };
}

export type Images = ReturnType<typeof createImages>;
