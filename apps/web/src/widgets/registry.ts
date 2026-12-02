import type { Size, Widget, WidgetKind } from '@server-portal/contract';
import type { Component } from 'solid-js';
import { appWidget } from './app/index.ts';

export type Status = 'up' | 'down' | 'unknown';
export type WidgetOf<K extends WidgetKind> = Extract<Widget, { kind: K }>;
export type SettingsOf<K extends WidgetKind> = WidgetOf<K>['settings'];

export type TileProps<K extends WidgetKind> = {
  widget: WidgetOf<K>;
  /** The size to draw, which runs ahead of the saved one while the tile is being resized. */
  size: Size;
  /** Left out while the widget has no status, or before the first check. */
  status?: Status;
  /** In edit mode a tile is moved and changed, not opened. */
  editing: boolean;
};

export type FormProps<K extends WidgetKind> = {
  /** The saved settings when changing a widget, left out when adding one. Read once. */
  initial?: SettingsOf<K>;
  /** Called with the settings whenever they are valid, and with undefined while something needs fixing. */
  onChange: (settings: SettingsOf<K> | undefined) => void;
  /** Show what needs fixing: at once when changing, after the first try when adding. */
  showErrors: boolean;
};

/** The web half of a widget kind: how its tile looks and how it is set up. */
export type WidgetPart<K extends WidgetKind> = {
  /** The title of the sheet that adds one, and the label of its button. */
  adding: { title: string; button: string };
  /** What to call one widget of this kind, as in "Jellyfin removed". */
  title: (settings: SettingsOf<K>) => string;
  Tile: Component<TileProps<K>>;
  SettingsForm: Component<FormProps<K>>;
};

/** Every kind the board can draw. A kind missing here fails the type check. */
export const widgetParts: { [K in WidgetKind]: WidgetPart<K> } = {
  app: appWidget,
};

/** The part for a widget, typed loosely enough to render any kind. */
export function partOf(kind: WidgetKind) {
  return widgetParts[kind] as unknown as WidgetPart<WidgetKind>;
}
