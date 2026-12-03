import { z } from 'zod';
import { ApiKey } from '../integrations/index.ts';
import { AppSettings, appKind } from './app.ts';
import { ComingUpSettings, comingUpKind } from './coming-up.ts';

export { AppSettings, Connection, connectionUrl, Link } from './app.ts';
export { ComingUpData, ComingUpItem, ComingUpSettings } from './coming-up.ts';

/** Small is 1×1 cells, wide 2×1, tall 1×2 and large 2×2. */
export const Size = z.enum(['small', 'wide', 'tall', 'large']);
export type Size = z.infer<typeof Size>;

/** Every kind of widget the board can hold. A new kind adds one line here, then one in each app's registry. */
export const kinds = {
  app: appKind,
  comingUp: comingUpKind,
} as const satisfies Record<string, { settings: z.ZodType; sizes: readonly Size[]; start: Size }>;

export type WidgetKind = keyof typeof kinds;

const id = z.string();

/** A connected tile's key is never sent back: `keySaved` only says that one is stored. */
const keySaved = z.literal(true).optional();

/** A string saves a new key, null removes it, and leaving it out keeps the one saved. */
const apiKey = ApiKey.nullable().optional();

export const Widget = z.discriminatedUnion('kind', [
  z.object({ id, kind: z.literal('app'), size: Size, settings: AppSettings, keySaved }),
  z.object({ id, kind: z.literal('comingUp'), size: Size, settings: ComingUpSettings }),
]);
export type Widget = z.infer<typeof Widget>;

/** A new widget lands at the end of the board, at its kind's starting size. */
export const NewWidget = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('app'), settings: AppSettings, apiKey }),
  z.object({ kind: z.literal('comingUp'), settings: ComingUpSettings }),
]);
export type NewWidget = z.infer<typeof NewWidget>;

export const WidgetSettings = z.discriminatedUnion('kind', [
  z.object({ id, kind: z.literal('app'), settings: AppSettings, apiKey }),
  z.object({ id, kind: z.literal('comingUp'), settings: ComingUpSettings }),
]);
export type WidgetSettings = z.infer<typeof WidgetSettings>;

/** A saved widget, and what its app said when its connection was checked, such as "Sonarr 4.0.11". */
export const SavedWidget = z.intersection(Widget, z.object({ checked: z.string().optional() }));
export type SavedWidget = z.infer<typeof SavedWidget>;
