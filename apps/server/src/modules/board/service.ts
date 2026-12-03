import { ORPCError } from '@orpc/server';
import { kinds, type NewWidget, type Size, type Widget, type WidgetSettings } from '@server-portal/contract';
import { and, asc, eq, isNotNull, isNull, lt, max } from 'drizzle-orm';
import type { Db } from '../../platform/db.ts';
import { widget } from './tables.ts';

/** How long a removed widget can be restored before the sweep deletes it. */
export const KEEP_REMOVED_MS = 60 * 60 * 1000;

type Row = typeof widget.$inferSelect;

const toWidget = (row: Row) =>
  ({ id: row.id, kind: row.kind, size: row.size, settings: row.settings }) as Widget;

const gone = () =>
  new ORPCError('NOT_FOUND', { message: 'That tile is no longer on the board. Reload the page.' });

/**
 * The board as an ordered list: positions count from 0, and the browser does the placing.
 * `onSaved` hears about every widget that is added, changed or restored.
 */
export function createBoard(db: Db, hooks: { onSaved?: (widget: Widget) => void } = {}) {
  const saved = (w: Widget) => {
    hooks.onSaved?.(w);
    return w;
  };
  const onBoard = isNull(widget.removedAt);

  function live(id: string) {
    const row = db
      .select()
      .from(widget)
      .where(and(eq(widget.id, id), onBoard))
      .get();
    if (!row) throw gone();
    return row;
  }

  function set(id: string, values: Partial<Row>) {
    return toWidget(
      db
        .update(widget)
        .set({ ...values, updatedAt: new Date() })
        .where(eq(widget.id, id))
        .returning()
        .get(),
    );
  }

  return {
    /** One widget on the board. */
    get: (id: string) => toWidget(live(id)),

    list(): Widget[] {
      return db
        .select()
        .from(widget)
        .where(onBoard)
        .orderBy(asc(widget.position), asc(widget.createdAt))
        .all()
        .map(toWidget);
    },

    create(input: NewWidget): Widget {
      const now = new Date();
      const last = db
        .select({ position: max(widget.position) })
        .from(widget)
        .where(onBoard)
        .get();
      const row = db
        .insert(widget)
        .values({
          id: Bun.randomUUIDv7(),
          kind: input.kind,
          size: kinds[input.kind].start,
          position: (last?.position ?? -1) + 1,
          settings: input.settings,
          createdAt: now,
          updatedAt: now,
        })
        .returning()
        .get();
      return saved(toWidget(row));
    },

    update(input: WidgetSettings): Widget {
      if (live(input.id).kind !== input.kind)
        throw new ORPCError('BAD_REQUEST', { message: 'A tile keeps its kind.' });
      return saved(set(input.id, { settings: input.settings }));
    },

    resize(id: string, size: Size): Widget {
      const kind = live(id).kind as keyof typeof kinds;
      if (!(kinds[kind].sizes as readonly string[]).includes(size)) {
        throw new ORPCError('BAD_REQUEST', { message: 'This tile does not come in that size.' });
      }
      return set(id, { size });
    },

    /** Takes the widget out of the order, puts it back at `to`, and renumbers the board in one go. */
    move(id: string, to: number) {
      live(id);
      db.transaction((tx) => {
        const ids = tx
          .select({ id: widget.id })
          .from(widget)
          .where(onBoard)
          .orderBy(asc(widget.position), asc(widget.createdAt))
          .all()
          .map((r) => r.id)
          .filter((other) => other !== id);
        ids.splice(Math.min(to, ids.length), 0, id);
        ids.forEach((each, position) => {
          tx.update(widget).set({ position }).where(eq(widget.id, each)).run();
        });
      });
    },

    remove(id: string) {
      live(id);
      db.update(widget).set({ removedAt: new Date() }).where(eq(widget.id, id)).run();
    },

    restore(id: string): Widget {
      const row = db
        .select()
        .from(widget)
        .where(and(eq(widget.id, id), isNotNull(widget.removedAt)))
        .get();
      if (!row) throw gone();
      return saved(set(id, { removedAt: null }));
    },

    /** Deletes widgets removed longer ago than they can be restored. */
    /** The icon of every widget, removed ones included, so an icon stays while Undo can bring its tile back. */
    iconIds(): string[] {
      return db
        .select({ settings: widget.settings })
        .from(widget)
        .all()
        .flatMap(({ settings }) => {
          const id = (settings as { iconId?: unknown }).iconId;
          return typeof id === 'string' ? [id] : [];
        });
    },

    sweep(now = Date.now()) {
      db.delete(widget)
        .where(lt(widget.removedAt, new Date(now - KEEP_REMOVED_MS)))
        .run();
    },
  };
}

export type Board = ReturnType<typeof createBoard>;
