import type { Widget, WidgetKind } from '@server-portal/contract';
import { appWidget } from './app/index.ts';

type SettingsOf<K extends WidgetKind> = Extract<Widget, { kind: K }>['settings'];

/** The server half of a widget kind: what the server does for it. */
export type WidgetServerPart<K extends WidgetKind> = {
  /** The address the status check uses, or undefined when this widget has no check. */
  statusUrl?: (settings: SettingsOf<K>) => string | undefined;
};

/** Every kind the server knows. A kind missing here fails the type check. */
export const widgetParts: { [K in WidgetKind]: WidgetServerPart<K> } = {
  app: appWidget,
};

/** The address a widget's status check uses, if it has one. */
export function statusUrlOf(widget: Widget): string | undefined {
  const part = widgetParts[widget.kind] as WidgetServerPart<WidgetKind>;
  return part.statusUrl?.(widget.settings);
}
