import { z } from 'zod';

/**
 * Every app a tile can connect to, with the views it offers. The first view is the
 * default. What each view returns joins this file as each app is wired up.
 */
export const integrations = {
  sonarr: { name: 'Sonarr', views: ['comingUp', 'queue', 'missing'] },
  radarr: { name: 'Radarr', views: ['comingUp', 'queue', 'missing'] },
  overseerr: { name: 'Overseerr', views: ['requests'] },
  bazarr: { name: 'Bazarr', views: ['missingSubtitles'] },
  jellyfin: { name: 'Jellyfin', views: ['nowPlaying', 'recentlyAdded'] },
  immich: { name: 'Immich', views: ['library'] },
  truenas: { name: 'TrueNAS', views: ['server'] },
  documents: { name: 'Documents', views: ['library'] },
} as const;

export type IntegrationId = keyof typeof integrations;
export const IntegrationId = z.enum(Object.keys(integrations) as [IntegrationId, ...IntegrationId[]]);

/** What can go wrong when the portal calls an app. */
export const AppProblem = z.enum(['unreachable', 'refused', 'notThisApp', 'failed', 'unexpected']);
export type AppProblem = z.infer<typeof AppProblem>;

/** An app's API key. Sent to the server only, and never sent back. */
export const ApiKey = z.string().trim().min(1, 'Paste the API key.').max(512, 'That key is too long.');

export * from './arr.ts';
export * from './bazarr.ts';
export * from './documents.ts';
export * from './immich.ts';
export * from './jellyfin.ts';
export * from './overseerr.ts';
export * from './truenas.ts';
