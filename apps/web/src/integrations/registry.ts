import type { Connection, IntegrationId } from '@server-portal/contract';
import type { Component } from 'solid-js';
import { radarr, sonarr } from './arr/index.tsx';
import { bazarr } from './bazarr/index.tsx';
import { documents } from './documents/index.tsx';
import { immich } from './immich/index.tsx';
import { jellyfin } from './jellyfin/index.tsx';
import type { BadgeKind } from './kit/kit.tsx';
import { overseerr } from './overseerr/index.tsx';
import { truenas } from './truenas/index.tsx';

/** The sizes that show a view. A Small tile shows only its badge. */
export type ViewSize = 'wide' | 'tall' | 'large';

/** A Small tile's count, shown only above zero. */
export type BadgeOf = { kind: BadgeKind; count: number; label: string };

/** Runs one of a tile's actions, such as approving a request. Rejects when the app did not take it. */
export type Act = (action: string, input: unknown) => Promise<void>;

/** What a view draws from. Only the admin's views get `act`. */
export type ViewProps<D> = { data: D; size: ViewSize; now: number; act?: Act };

/** One view of an app, drawn from the data its loader sends. */
export type ViewPart<D> = {
  label: string;
  /** What the tile calls the view for this data, when it changes with it. */
  name?(data: D): string;
  /** What a Small tile counts, or null for nothing to count. */
  badge(data: D, now: number): BadgeOf | null;
  /** The view in one line, for a Wide tile too low for its rows. */
  line(data: D, now: number): string;
  /** The view at Wide, Tall and Large. It stays mounted as its data changes, so bars glide. */
  Body: Component<ViewProps<D>>;
};

/** The web half of an integration: how its views look and how its tile is connected. */
export type IntegrationWebPart = {
  name: string;
  /** A tile whose name matches is preselected as this app in its settings. */
  guess: RegExp;
  /** Where to find the key, said under the key field. */
  keyHint: string;
  /** The view's options the admin turns on and off, such as Immich's "On this day". */
  switches?: { option: keyof NonNullable<Connection['options']>; label: string }[];
  // Each view reads its own data shape; the tile hands it what the server sent for that view.
  // biome-ignore lint/suspicious/noExplicitAny: the registry holds views of every shape.
  views: Record<string, ViewPart<any>>;
};

/**
 * The integrations the board can draw. An app joins as its views are built; until then a tile
 * connected to it stays a plain tile.
 */
export const integrationParts: Partial<Record<IntegrationId, IntegrationWebPart>> = {
  sonarr,
  radarr,
  overseerr,
  bazarr,
  jellyfin,
  immich,
  truenas,
  documents,
};

/** The app a tile most likely is, from its name, for the settings form to preselect. */
export const guessIntegration = (name: string) =>
  (Object.keys(integrationParts) as IntegrationId[]).find((id) => integrationParts[id]?.guess.test(name));
