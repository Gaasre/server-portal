import { ORPCError } from '@orpc/server';
import {
  type AppProblem as AppProblemKind,
  type AppSettings,
  connectionUrl,
  type IntegrationId,
  integrations,
  type Widget,
} from '@server-portal/contract';
import { eq } from 'drizzle-orm';
import type { ClientDeps, IntegrationServerPart } from '../../integrations/part.ts';
import { AppProblem } from '../../platform/app-http.ts';
import type { Db } from '../../platform/db.ts';
import { widgetSecret } from './tables.ts';

/** What the form says when the app does not take the connection. */
const WORDS: Record<AppProblemKind, (app: string) => string> = {
  unreachable: (app) => `${app} did not answer. Check the address and that ${app} is running.`,
  refused: (app) => `${app} refused the key.`,
  notThisApp: (app) => `That address is not ${app}.`,
  failed: (app) => `${app} answered with an error. Try again in a moment.`,
  unexpected: (app) => `${app} answered in a way this version doesn’t understand.`,
};

/** Connected tiles' keys, and the check that a key works before anything is saved. */
export function createConnections(deps: {
  db: Db;
  clients: ClientDeps;
  parts: Record<IntegrationId, IntegrationServerPart>;
}) {
  const { db } = deps;
  const keyOf = (widgetId: string) =>
    db.select().from(widgetSecret).where(eq(widgetSecret.widgetId, widgetId)).get()?.apiKey ?? null;

  return {
    keyOf,

    /** Every saved key, by widget. For the server's own use only. */
    keys: () =>
      new Map(
        db
          .select()
          .from(widgetSecret)
          .all()
          .map((r) => [r.widgetId, r.apiKey]),
      ),

    /** Marks the widgets that have a key saved. The key itself never leaves the server. */
    withKeyFlags<W extends Widget>(widgets: W[]): W[] {
      const saved = new Set(
        db
          .select({ id: widgetSecret.widgetId })
          .from(widgetSecret)
          .all()
          .map((r) => r.id),
      );
      return widgets.map((w) => (saved.has(w.id) ? { ...w, keySaved: true } : w));
    },

    /**
     * Runs before a write. When the connection's app, its address or the key changes, asks the
     * app with the key and returns what it found; a problem refuses the write. `before` is the
     * tile as saved, for an update.
     */
    async check(
      next: { settings: AppSettings; apiKey?: string | null },
      before?: { id: string; settings: AppSettings },
    ): Promise<string | undefined> {
      const c = next.settings.connection;
      if (!c) return undefined;
      const key = next.apiKey === undefined && before ? keyOf(before.id) : next.apiKey;
      if (!key) throw new ORPCError('BAD_REQUEST', { message: 'Paste the API key.' });
      const url = connectionUrl(next.settings)!;
      const same =
        before?.settings.connection?.integration === c.integration &&
        connectionUrl(before.settings) === url &&
        next.apiKey === undefined;
      if (same) return undefined;
      try {
        return await deps.parts[c.integration].check(deps.clients, { url, key });
      } catch (err) {
        if (!(err instanceof AppProblem)) throw err;
        const message = WORDS[err.kind](integrations[c.integration].name);
        throw new ORPCError('BAD_REQUEST', { message, data: { problem: err.kind } });
      }
    },

    /** Runs after a write: saves a new key, or removes it when asked or when the tile is no longer connected. */
    save(widget: Widget, apiKey: string | null | undefined) {
      if (widget.kind !== 'app' || !widget.settings.connection || apiKey === null) {
        db.delete(widgetSecret).where(eq(widgetSecret.widgetId, widget.id)).run();
      } else if (apiKey !== undefined) {
        const row = { widgetId: widget.id, apiKey, setAt: new Date() };
        db.insert(widgetSecret)
          .values(row)
          .onConflictDoUpdate({ target: widgetSecret.widgetId, set: { apiKey, setAt: row.setAt } })
          .run();
      }
    },
  };
}

export type Connections = ReturnType<typeof createConnections>;
