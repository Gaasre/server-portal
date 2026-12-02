import { oc } from '@orpc/contract';
import { z } from 'zod';

/** A stored icon, served at `iconUrl(id)`. */
export const IconId = z.uuid();
export type IconId = z.infer<typeof IconId>;

/**
 * The one colour a tile takes from its icon, read in the browser when the icon is chosen.
 * Only this exact shape is accepted, so nothing else can reach a style attribute.
 */
export const Tint = z.string().regex(/^oklch\(0\.74 0\.\d{3} \d{1,3}\)$/, 'This is not a tint.');
export type Tint = z.infer<typeof Tint>;

/** The largest image an upload may be. */
export const ICON_MAX_BYTES = 1024 * 1024;

/** Where the browser loads a stored icon. */
export const iconUrl = (id: IconId) => `/api/icons/${id}`;

/** Where the picker shows a catalog icon before it is picked. */
export const catalogIconUrl = (name: string) => `/api/icons/catalog/${encodeURIComponent(name)}`;

const CatalogName = z.string().trim().min(1).max(100);

export const icons = {
  /**
   * Catalog icons whose name or alias matches the query: exact matches first, then prefixes, then the rest.
   * `suggestion` is the icon to preselect for an app of that name, when one fits well.
   * `available` is false when the catalog cannot be reached.
   */
  search: oc.input(z.object({ query: z.string().trim().max(100) })).output(
    z.object({
      available: z.boolean(),
      names: z.array(z.string()),
      suggestion: z.string().nullable(),
    }),
  ),
  /** Copies a catalog icon into the data folder, once, and returns its id. */
  pick: oc.input(z.object({ name: CatalogName })).output(z.object({ id: IconId })),
};
