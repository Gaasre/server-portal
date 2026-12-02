import type { AppSettings } from '@server-portal/contract';
import type { WidgetServerPart } from '../registry.ts';

/** The server half of the app tile: its status check uses the home link, or the internet link when there is none. */
export const appWidget: WidgetServerPart<'app'> = {
  statusUrl: (s: AppSettings) => (s.statusCheck ? (s.homeUrl ?? s.internetUrl) : undefined),
};
