import { z } from 'zod';
import { AppSettings, appKind } from './app.ts';

export { AppSettings, Link } from './app.ts';

/** Small is 1×1 cells, wide 2×1, tall 1×2 and large 2×2. */
export const Size = z.enum(['small', 'wide', 'tall', 'large']);
export type Size = z.infer<typeof Size>;

/** Every kind of widget the board can hold. A new kind adds one line here, then one in each app's registry. */
export const kinds = {
  app: appKind,
} as const satisfies Record<string, { settings: z.ZodType; sizes: readonly Size[] }>;

export type WidgetKind = keyof typeof kinds;

const id = z.string();

export const Widget = z.discriminatedUnion('kind', [
  z.object({ id, kind: z.literal('app'), size: Size, settings: AppSettings }),
]);
export type Widget = z.infer<typeof Widget>;

/** A new widget lands at the end of the board at the small size. */
export const NewWidget = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('app'), settings: AppSettings }),
]);
export type NewWidget = z.infer<typeof NewWidget>;

export const WidgetSettings = z.discriminatedUnion('kind', [
  z.object({ id, kind: z.literal('app'), settings: AppSettings }),
]);
export type WidgetSettings = z.infer<typeof WidgetSettings>;
