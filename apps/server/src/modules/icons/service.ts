import { mkdirSync, renameSync, rmSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ORPCError } from '@orpc/server';
import { ICON_MAX_BYTES } from '@server-portal/contract';
import { eq, lt } from 'drizzle-orm';
import type { Db } from '../../platform/db.ts';
import type { CatalogEntry, IconCatalog } from '../../platform/icon-catalog.ts';
import type { Logger } from '../../platform/logger.ts';
import { icon } from './tables.ts';

type Format = (typeof icon.$inferSelect)['format'];

const TYPES: Record<Format, string> = {
  svg: 'image/svg+xml',
  png: 'image/png',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
};

const RESULTS = 24;
const INDEX_MAX_AGE = 7 * 24 * 60 * 60_000;
const RETRY_AFTER = 60_000;
const KEEP_RECENT = 60 * 60_000;
const UNREACHABLE = 'The icon catalog cannot be reached right now. Upload an image instead.';

const ascii = (b: Uint8Array, from: number, to: number) => String.fromCharCode(...b.subarray(from, to));
const SVG_START = /^\s*(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*|<!DOCTYPE[^>]*>\s*)*<svg[\s>]/i;

/** The kind of image these bytes are, read from the bytes themselves, never from a name. */
export function imageFormat(b: Uint8Array): Format | undefined {
  if (ascii(b, 0, 8) === '\x89PNG\r\n\x1a\n') return 'png';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg';
  if (ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 12) === 'WEBP') return 'webp';
  const head = new TextDecoder().decode(b.subarray(0, 4096)).replace(/^﻿/, '');
  if (SVG_START.test(head)) return 'svg';
  return undefined;
}

/** Lower case letters and digits only, so "Home Assistant" finds "home-assistant". */
const fold = (s: string) =>
  s
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

type Index = { fetchedAt: number; icons: CatalogEntry[] };
type Prepared = Index & {
  byName: Map<string, CatalogEntry>;
  keys: { name: string; folded: string; aliases: string[] }[];
};

function prepare(index: Index): Prepared {
  return {
    ...index,
    byName: new Map(index.icons.map((e) => [e.name, e])),
    keys: index.icons.map((e) => ({ name: e.name, folded: fold(e.name), aliases: e.aliases.map(fold) })),
  };
}

/**
 * Exact matches first, then prefixes, then the rest, names before aliases at each step:
 * aliases are often loose words such as "NAS" or "Media Server".
 */
function rank(k: Prepared['keys'][number], q: string) {
  if (k.folded === q) return 0;
  if (k.folded.startsWith(q)) return 1;
  if (k.aliases.includes(q)) return 2;
  if (k.aliases.some((a) => a.startsWith(q))) return 3;
  if (k.folded.includes(q)) return 4;
  if (k.aliases.some((a) => a.includes(q))) return 5;
  return undefined;
}

/** True when the name starts with the query as whole words, like "home-assistant-alt" for "home assistant". */
function startsWithWords(name: string, q: string) {
  let seen = 0;
  for (let i = 0; i < name.length; i++) {
    if (seen === q.length) return !/[a-z0-9]/i.test(name[i]!);
    if (/[a-z0-9]/i.test(name[i]!)) seen++;
  }
  return seen === q.length;
}

async function writeAtomic(path: string, data: string | Uint8Array) {
  const tmp = `${path}.${crypto.randomUUID()}.tmp`;
  await Bun.write(tmp, data);
  renameSync(tmp, path);
}

export type Icons = ReturnType<typeof createIcons>;

/** Stored icons in the data folder, and the catalog they are picked from. */
export function createIcons(opts: {
  db: Db;
  dataDir: string;
  catalog: IconCatalog;
  log: Logger;
  now?: () => number;
}) {
  const { db, catalog, log } = opts;
  const now = opts.now ?? Date.now;
  const dir = join(opts.dataDir, 'icons');
  mkdirSync(dir, { recursive: true });
  const indexFile = join(dir, 'catalog.json');
  const pathOf = (row: { id: string; format: Format }) => join(dir, `${row.id}.${row.format}`);

  let index: Prepared | undefined;
  let refreshing: Promise<void> | undefined;
  let failedAt = Number.NEGATIVE_INFINITY;

  async function refresh() {
    try {
      const fresh: Index = { fetchedAt: now(), icons: await catalog.list() };
      await writeAtomic(indexFile, JSON.stringify(fresh));
      index = prepare(fresh);
      log.info('Icon catalog updated', { icons: fresh.icons.length });
    } catch (err) {
      failedAt = now();
      log.warn('The icon catalog cannot be reached', { err });
    }
  }

  /** The catalog's index: kept in memory and in the data folder, and fetched again once a week. */
  async function catalogIndex() {
    if (!index) {
      const saved = await readFile(indexFile, 'utf8').then(JSON.parse, () => undefined);
      if (saved) index = prepare(saved);
    }
    const stale = !index || now() - index.fetchedAt > INDEX_MAX_AGE;
    if (stale && now() - failedAt > RETRY_AFTER) {
      refreshing ??= refresh().finally(() => {
        refreshing = undefined;
      });
    }
    // An old index answers at once while the new one loads.
    if (!index && refreshing) await refreshing;
    return index;
  }

  async function entry(name: string) {
    const idx = await catalogIndex();
    if (!idx) throw new ORPCError('SERVICE_UNAVAILABLE', { message: UNREACHABLE });
    const found = idx.byName.get(name);
    if (!found) throw new ORPCError('NOT_FOUND', { message: 'The catalog has no icon by that name.' });
    return found;
  }

  async function download(e: CatalogEntry) {
    let bytes: Uint8Array<ArrayBuffer>;
    try {
      bytes = await catalog.download(e);
    } catch (err) {
      log.warn('An icon could not be downloaded', { icon: e.name, err });
      throw new ORPCError('SERVICE_UNAVAILABLE', { message: UNREACHABLE });
    }
    if (imageFormat(bytes) !== e.format) {
      throw new ORPCError('BAD_GATEWAY', { message: 'The catalog sent something that is not an icon.' });
    }
    return bytes;
  }

  const picking = new Map<string, Promise<{ id: string }>>();

  async function copy(name: string) {
    const e = await entry(name);
    const bytes = await download(e);
    const id =
      db.select({ id: icon.id }).from(icon).where(eq(icon.name, name)).get()?.id ?? Bun.randomUUIDv7();
    const row = { id, source: 'catalog' as const, name, format: e.format, pickedAt: new Date(now()) };
    await writeAtomic(pathOf(row), bytes);
    db.insert(icon)
      .values(row)
      .onConflictDoUpdate({ target: icon.id, set: { format: row.format, pickedAt: row.pickedAt } })
      .run();
    return { id };
  }

  return {
    async search(query: string) {
      const q = fold(query);
      const idx = await catalogIndex();
      if (!idx) return { available: false, names: [], suggestion: null };
      if (!q) return { available: true, names: [], suggestion: null };
      const hits: { name: string; rank: number }[] = [];
      for (const k of idx.keys) {
        const r = rank(k, q);
        if (r !== undefined) hits.push({ name: k.name, rank: r });
      }
      hits.sort((a, b) => a.rank - b.rank || a.name.length - b.name.length || a.name.localeCompare(b.name));
      const top = hits.slice(0, RESULTS);
      // Preselect only what clearly is that app: its exact name, or a name that starts with its words.
      const best = top[0];
      const clear = best && (best.rank === 0 || (best.rank === 1 && startsWithWords(best.name, q)));
      const suggestion = clear ? best.name : null;
      return { available: true, names: top.map((h) => h.name), suggestion };
    },

    /** Copies a catalog icon into the data folder. Picking one already there reuses it. */
    async pick(name: string) {
      const stored = db.select().from(icon).where(eq(icon.name, name)).get();
      if (stored && (await Bun.file(pathOf(stored)).exists())) {
        db.update(icon)
          .set({ pickedAt: new Date(now()) })
          .where(eq(icon.id, stored.id))
          .run();
        return { id: stored.id };
      }
      let job = picking.get(name);
      if (!job) {
        job = copy(name).finally(() => picking.delete(name));
        picking.set(name, job);
      }
      return job;
    },

    /** A catalog icon's bytes, for the picker to show before anything is stored. */
    async preview(name: string) {
      const e = await entry(name);
      return { bytes: await download(e), type: TYPES[e.format] };
    },

    /** Stores an uploaded image, once its first bytes show it is one. */
    async upload(bytes: Uint8Array): Promise<{ id: string } | { refused: string; status: 413 | 415 }> {
      if (bytes.length > ICON_MAX_BYTES) return { refused: 'Use an image up to 1 MB.', status: 413 };
      const format = imageFormat(bytes);
      if (!format) return { refused: 'Use a PNG, JPEG, WebP or SVG image.', status: 415 };
      const row = { id: Bun.randomUUIDv7(), source: 'upload' as const, format, pickedAt: new Date(now()) };
      await writeAtomic(pathOf(row), bytes);
      db.insert(icon).values(row).run();
      return { id: row.id };
    },

    /** A stored icon's file and type, or undefined. */
    async file(id: string) {
      const row = db.select().from(icon).where(eq(icon.id, id)).get();
      if (!row) return undefined;
      const file = Bun.file(pathOf(row));
      return (await file.exists()) ? { file, type: TYPES[row.format] } : undefined;
    },

    /** Deletes the icons no widget uses, except those picked or uploaded in the hour before `at`. */
    removeUnused(inUse: Iterable<string>, at = now()) {
      const keep = new Set(inUse);
      const old = db
        .select()
        .from(icon)
        .where(lt(icon.pickedAt, new Date(at - KEEP_RECENT)))
        .all();
      const unused = old.filter((row) => !keep.has(row.id));
      for (const row of unused) {
        db.delete(icon).where(eq(icon.id, row.id)).run();
        rmSync(pathOf(row), { force: true });
      }
      if (unused.length) log.info('Removed unused icons', { icons: unused.length });
      return unused.length;
    },
  };
}
