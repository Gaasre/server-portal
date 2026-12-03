import type { AppSettings } from '@server-portal/contract';
import { DETAIL } from '../../integrations/part.ts';
import type { WidgetServerPart } from '../registry.ts';

/**
 * The server half of the app tile: its status check uses the home link, or the internet link
 * when there is none, and a connected tile's data comes from its integration.
 */
export const appWidget: WidgetServerPart<'app'> = {
  statusUrl: (s: AppSettings) => (s.statusCheck ? (s.homeUrl ?? s.internetUrl) : undefined),

  live(widget, { parts, clients, apps, imageRef }) {
    const t = apps.find((a) => a.id === widget.id);
    const load = t && parts[t.integration].load;
    if (!t || !load) return undefined;
    const target = { url: t.url, key: t.key };
    return {
      id: t.id,
      view: t.view,
      plan: JSON.stringify([t.integration, t.view, t.size, t.url, Bun.hash(t.key).toString(), t.options]),
      app: { integration: t.integration, ...target },
      load: () =>
        load({
          deps: clients,
          target,
          view: t.view,
          detail: DETAIL[t.size],
          options: t.options,
          image: (path) => imageRef(t.id, 'app', path),
          tmdb: (file) => imageRef(t.id, 'tmdb', file),
        }),
    };
  },
};
