import type { Size, Status, TileData, Widget, WidgetKind } from '@server-portal/contract';
import type { Component } from 'solid-js';
import { appWidget } from './app/index.ts';
import { comingUpWidget } from './coming-up/index.tsx';

export type { Status };
/** The two ways to reach an app: on the home network or over the internet. */
export type Which = 'home' | 'internet';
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
  /** On the first search match: the link that Enter opens. */
  aim?: Which;
  /** A connected tile's latest data, once the board's stream has sent it. */
  live?: TileData;
  /** The admin is told in one line what to fix; a member sees a plain tile. */
  admin: boolean;
  /** The time, moved on every minute, for ages and for what counts as today. */
  now: number;
  /** Runs one of a connected tile's actions. Given to the admin only. */
  act?: (action: string, input: unknown) => Promise<void>;
};

export type FormProps<K extends WidgetKind> = {
  /** The saved settings when changing a widget, left out when adding one. Read once. */
  initial?: SettingsOf<K>;
  /** Called with the settings whenever they are valid, and with undefined while something needs fixing. */
  onChange: (settings: SettingsOf<K> | undefined) => void;
  /** Show what needs fixing: at once when changing, after the first try when adding. */
  showErrors: boolean;
  /**
   * Given when changing a widget: saves the settings with a new API key at once, and resolves
   * with what the app said, such as "Sonarr 4.0.11". A refused key rejects with the reason.
   */
  connect?: (settings: SettingsOf<K>, apiKey: string) => Promise<string | undefined>;
  /** Whether the widget has an API key saved. */
  keySaved?: boolean;
};

/** The web half of a widget kind: how its tile looks and how it is set up. */
export type WidgetPart<K extends WidgetKind> = {
  /** How the + tile offers it: its name, one line on what it is, and the glyph on its plate. */
  choice: { name: string; text: string; glyph: Component };
  /**
   * Added through a sheet with this title and button, or at once with these settings when
   * there is nothing to ask.
   */
  adding: { title: string; button: string } | { settings: SettingsOf<K> };
  /** What to call one widget of this kind, as in "Jellyfin removed". */
  title: (settings: SettingsOf<K>) => string;
  /** The words search matches, such as the name and the description. */
  words: (settings: SettingsOf<K>) => string;
  /** The links Enter can open from search. */
  links: (settings: SettingsOf<K>) => { [W in Which]?: string };
  Tile: Component<TileProps<K>>;
  /** Left out for a kind with nothing to set but its size. */
  SettingsForm?: Component<FormProps<K>>;
  /** The line under the size in its sheet, when it says more than that changes save by themselves. */
  note?: string;
};

/** Every kind the board can draw. A kind missing here fails the type check. */
export const widgetParts: { [K in WidgetKind]: WidgetPart<K> } = {
  app: appWidget,
  comingUp: comingUpWidget,
};

/** The part for a widget, typed loosely enough to render any kind. */
export function partOf(kind: WidgetKind) {
  return widgetParts[kind] as unknown as WidgetPart<WidgetKind>;
}
