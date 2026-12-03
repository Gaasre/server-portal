import type { IntegrationId, Widget, WidgetKind } from '@server-portal/contract';
import type { AppTarget, ClientDeps, IntegrationServerPart } from '../integrations/part.ts';
import type { LiveTarget } from '../modules/live/hub.ts';
import { appWidget } from './app/index.ts';
import { comingUpWidget } from './coming-up/index.ts';

type WidgetOf<K extends WidgetKind> = Extract<Widget, { kind: K }>;

/** What a widget kind needs to build the job that keeps its tile fresh. */
export type LiveContext = {
  parts: Record<IntegrationId, IntegrationServerPart>;
  clients: ClientDeps;
  /** The board's connected app tiles that have a key. */
  apps: AppTarget[];
  /** Signs a reference to an image of an app tile, which the image route fetches with that tile's key. */
  imageRef: (widgetId: string, source: 'app' | 'tmdb', path: string) => string;
};

/** The server half of a widget kind: what the server does for it. */
export type WidgetServerPart<K extends WidgetKind> = {
  /** The address the status check uses, or undefined when this widget has no check. */
  statusUrl?: (settings: WidgetOf<K>['settings']) => string | undefined;
  /** The job that keeps the tile's data fresh, or undefined for a tile without live data. */
  live?: (widget: WidgetOf<K>, ctx: LiveContext) => LiveTarget | undefined;
};

/** Every kind the server knows. A kind missing here fails the type check. */
export const widgetParts: { [K in WidgetKind]: WidgetServerPart<K> } = {
  app: appWidget,
  comingUp: comingUpWidget,
};

const partOf = (kind: WidgetKind) => widgetParts[kind] as WidgetServerPart<WidgetKind>;

/** The address a widget's status check uses, if it has one. */
export const statusUrlOf = (widget: Widget) => partOf(widget.kind).statusUrl?.(widget.settings);

/** The jobs that keep the board's tiles fresh, one per tile with live data. */
export const liveTargetsOf = (widgets: Widget[], ctx: LiveContext) =>
  widgets.flatMap((w) => partOf(w.kind).live?.(w, ctx) ?? []);
