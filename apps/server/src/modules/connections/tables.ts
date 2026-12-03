import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { widget } from '../board/tables.ts';

/**
 * A connected tile's API key, apart from its settings so it never travels with the board.
 * Not encrypted: protecting the data folder is the host's job. Goes with its tile.
 */
export const widgetSecret = sqliteTable('widget_secret', {
  widgetId: text('widget_id')
    .primaryKey()
    .references(() => widget.id, { onDelete: 'cascade' }),
  apiKey: text('api_key').notNull(),
  setAt: integer('set_at', { mode: 'timestamp_ms' }).notNull(),
});
