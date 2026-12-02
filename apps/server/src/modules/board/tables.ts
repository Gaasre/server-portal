import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

const time = (name: string) => integer(name, { mode: 'timestamp_ms' });

/** Every widget on the board, in order. A removed one keeps its row for an hour, so it can be restored. */
export const widget = sqliteTable(
  'widget',
  {
    id: text('id').primaryKey(),
    kind: text('kind').notNull(),
    size: text('size').notNull(),
    position: integer('position').notNull(),
    /** Checked against the kind's schema on every write. */
    settings: text('settings', { mode: 'json' }).notNull(),
    createdAt: time('created_at').notNull(),
    updatedAt: time('updated_at').notNull(),
    removedAt: time('removed_at'),
  },
  (t) => [index('widget_order').on(t.removedAt, t.position)],
);
