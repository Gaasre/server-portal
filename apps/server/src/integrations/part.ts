import type { IntegrationId, Size } from '@server-portal/contract';
import type { z } from 'zod';
import type { AppHttp } from '../platform/app-http.ts';
import type { TrueNasSocket } from '../platform/clients/truenas-socket.ts';

/** What every integration's clients are built from. Tests hand in fakes. */
export type ClientDeps = { http: AppHttp; socket: TrueNasSocket };

/** Where a connected tile's app answers, and its key. */
export type Target = { url: string; key: string };

/** How much of a view a tile's size shows: Small a count, Wide a line, Tall a list, Large the full view. */
export type Detail = 'count' | 'line' | 'list' | 'full';
export const DETAIL: Record<Size, Detail> = { small: 'count', wide: 'line', tall: 'list', large: 'full' };

/** A connected app tile that has a key, with where its app answers. */
export type AppTarget = {
  id: string;
  integration: IntegrationId;
  view: string;
  size: Size;
  options: { onThisDay?: boolean };
} & Target;

/** What a loader needs to fetch one tile's view. */
export type LoadContext = {
  deps: ClientDeps;
  target: Target;
  view: string;
  detail: Detail;
  options: { onThisDay?: boolean };
  /** The portal's address for an image the app serves at `path`, signed so the browser can only ask for this one. */
  image(path: string): string;
  /** The portal's address for a TMDB poster, such as `/abc.jpg`, fetched at 185 px. */
  tmdb(file: string): string;
};

/** A view's data, and how long until it should be fetched again, which the answer decides. */
export type Loaded = { data: unknown; nextMs: number };

/** One thing the admin can do from a tile, with its input's schema. */
export type Action = {
  input: z.ZodType;
  run(ctx: { deps: ClientDeps; target: Target }, input: unknown): Promise<void>;
};

/** The server half of an integration: what the server does for one kind of app. */
export type IntegrationServerPart = {
  /** Asks the app who it is with this key, and says what it found in one line, such as "Sonarr 4.0.11". */
  check(deps: ClientDeps, target: Target): Promise<string>;
  /** Fetches what a tile shows. Left out until the integration's views are built. */
  load?(ctx: LoadContext): Promise<Loaded>;
  actions?: Record<string, Action>;
  /** Fetches an image the app serves, with the tile's key, for the image cache. */
  image?(deps: ClientDeps, target: Target, path: string): Promise<Uint8Array>;
};

/** Posters go only to the sizes that show them: Wide and Large. */
export const posters = (ctx: LoadContext) => (path: string | null) =>
  path && (ctx.detail === 'line' || ctx.detail === 'full') ? ctx.image(path) : null;

/** A version without its build number: "v4.0.11.2680" becomes "4.0.11". */
export const short = (version: string) => version.replace(/^v/, '').split('.').slice(0, 3).join('.');
